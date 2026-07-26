/**
 * Text-to-speech, kept behind an interface like `IObsidianRepository`/`UIAPI`
 * so the React layer never touches a browser global directly.
 *
 * This is *not* an Obsidian concern — `WebSpeechTts` is plain browser code, so
 * the very same implementation backs both the plugin (`obsidian/view.tsx`) and
 * the browser-only dev harness (`frontend.tsx`); no local stand-in needed.
 */
export interface TtsAPI {
  // false when the platform has no speech synthesis at all; callers should
  // fall back to showing the text without a play affordance.
  isAvailable: () => boolean;
  speak: (text: string, lang: string) => void;
}

const normalizeLang = (lang: string) => lang.toLowerCase().replace(/_/g, "-");

/**
 * Backed by the Web Speech API, which Obsidian gives us for free on desktop
 * (Electron/Chromium) and on mobile (system webview). It speaks with the OS's
 * own voices: no network, no API key, nothing leaves the machine.
 */
export class WebSpeechTts implements TtsAPI {
  public isAvailable = (): boolean =>
    typeof window !== "undefined" && "speechSynthesis" in window;

  public speak = (text: string, lang: string): void => {
    if (!this.isAvailable()) return;

    // Drop whatever is still being said so rapid taps replace each other
    // instead of queueing up a backlog.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;

    const voice = this.findVoice(lang);
    if (voice) utterance.voice = voice;

    window.speechSynthesis.speak(utterance);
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
