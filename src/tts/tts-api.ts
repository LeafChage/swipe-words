/**
 * Text-to-speech, kept behind an interface like `IObsidianRepository`/`UIAPI`
 * so the React layer never touches a browser global directly.
 *
 * This is *not* an Obsidian concern — `WebSpeechTts` is plain browser code, so
 * the very same implementation backs both the plugin (`obsidian/view.tsx`) and
 * the browser-only dev harness (`frontend.tsx`); no local stand-in needed.
 */
export type Phrase = { text: string, lang: string };

export interface TtsAPI {
  // false when the platform has no speech synthesis at all; callers should
  // fall back to showing the text without a play affordance.
  isAvailable: () => boolean;
  // false while speaking on our own initiative would be refused; a tap on a
  // 🔊 is a user gesture and can always call `speak` regardless.
  canAutoPlay: () => boolean;
  // interrupts whatever is being said, then reads this phrase
  speak: (phrase: Phrase) => void;
}

const normalizeLang = (lang: string) => lang.toLowerCase().replace(/_/g, "-");

// `navigator.userActivation` is Chromium-only and missing from some TS DOM
// libs, so read it structurally instead of relying on the ambient type.
type WithUserActivation = { userActivation?: { hasBeenActive: boolean } };

/**
 * Backed by the Web Speech API, which Obsidian gives us for free on desktop
 * (Electron/Chromium) and on mobile (system webview). It speaks with the OS's
 * own voices: no network, no API key, nothing leaves the machine.
 */
export class WebSpeechTts implements TtsAPI {
  public isAvailable = (): boolean =>
    typeof window !== "undefined" && "speechSynthesis" in window;

  /**
   * Chromium refuses `speak()` until the document has seen a user gesture
   * ("sticky activation"), so a card side that comes up before the user has
   * touched anything must not try to speak itself — it would just be dropped
   * with `not-allowed`. One tap anywhere lifts this for the rest of the
   * session, which in Obsidian normally happens just by opening the view.
   *
   * WebKit (Obsidian mobile) has the same restriction but doesn't expose the
   * flag; there we optimistically try, and `speak` reports it if refused.
   */
  public canAutoPlay = (): boolean => {
    if (!this.isAvailable()) return false;
    return (navigator as Navigator & WithUserActivation)
      .userActivation?.hasBeenActive ?? true;
  }

  public speak = ({ text, lang }: Phrase): void => {
    if (!this.isAvailable()) return;

    // Drop whatever is still being said so rapid taps replace each other
    // instead of queueing up a backlog.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.onerror = this.reportError;

    const voice = this.findVoice(lang);
    if (voice) utterance.voice = voice;

    window.speechSynthesis.speak(utterance);
  }

  private reportError = (event: SpeechSynthesisErrorEvent): void => {
    switch (event.error) {
      // expected: every new phrase cancels the previous one
      case "interrupted":
      case "canceled":
        return;
      case "not-allowed":
        console.warn(
          "[swipe-words] speech was blocked — the browser wants a tap or key press in this view first.",
        );
        return;
      default:
        console.warn(`[swipe-words] speech failed: ${event.error}`);
    }
  }

  /**
   * `utterance.lang` alone is usually enough, but picking the voice explicitly
   * avoids the engine falling back to the UI locale. `getVoices()` is empty
   * until the voice list has loaded, in which case we just let `lang` decide.
   */
  private findVoice = (lang: string): SpeechSynthesisVoice | undefined => {
    const wanted = normalizeLang(lang);
    const voices = window.speechSynthesis.getVoices();

    return voices.find((v) => normalizeLang(v.lang) === wanted)
      // "en" should still match an "en-US" voice, and vice versa.
      ?? voices.find((v) => normalizeLang(v.lang).split("-")[0] === wanted.split("-")[0]);
  }
}
