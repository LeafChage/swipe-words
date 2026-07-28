import { useCallback, useContext, useEffect, useState } from "react";
import { TtsContext } from "@/tts/context";
import type { Phrase } from "@/tts/tts-api";
import { TtsMarkup } from "@/core/tts-markup";

// Only the first phrase marked `auto`: two of them can't be listened to at
// once anyway, and `speak` interrupts, so the rest would just be cut off.
const firstAutoPhrase = (source: string): Phrase | null => {
  const segment = TtsMarkup.parse(source)
    .find((s) => s.kind === "tts" && s.autoPlay);

  return segment?.kind === "tts"
    ? { text: segment.text, lang: segment.lang }
    : null;
};

/**
 * Speaks a card side as soon as it becomes visible. Adding the `auto` flag to
 * a tag (`!tts[hello](en-US, auto)`) is the opt-in — there is no setting.
 *
 * Visibility is decided by the caller, not here: the stack keeps the next
 * couple of cards mounted behind the top one, and the answer face stays in the
 * DOM (rotated away) while the question is showing, so neither mounting nor
 * rendering means "on screen". Pass `null` for a side that isn't being looked
 * at.
 *
 * @returns a play callback when the browser refused to let us speak unprompted
 *   (see `canAutoPlay`), so the caller can offer the gesture that lifts it —
 *   or `null` when there is nothing waiting, which is the normal case.
 */
export const useTtsAutoPlay = (visibleSource: string | null): (() => void) | null => {
  const tts = useContext(TtsContext);
  const [blocked, setBlocked] = useState<Phrase | null>(null);

  useEffect(() => {
    setBlocked(null);
    if (visibleSource === null || !tts?.isAvailable()) return;

    const phrase = firstAutoPhrase(visibleSource);
    if (phrase === null) return;

    if (tts.canAutoPlay()) {
      tts.speak(phrase);
      return;
    }
    // Nothing has been tapped in this document yet, so speaking now would just
    // be dropped. Hand the phrase back and let the UI ask for the tap.
    setBlocked(phrase);
  }, [visibleSource, tts]);

  const play = useCallback(() => {
    if (blocked === null) return;
    // this click is itself the gesture, so every later side auto-plays
    tts?.speak(blocked);
    setBlocked(null);
  }, [blocked, tts]);

  return blocked === null ? null : play;
};
