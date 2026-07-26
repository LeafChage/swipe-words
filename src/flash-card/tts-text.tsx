import { useContext, type FC } from "react";
import { TtsContext } from "@/tts/context";

/**
 * A speakable phrase (`!tts[...](...)` in a note). The text itself is the tap
 * target — the 🔊 sits next to it purely to signal that it can be tapped.
 */
export const TtsText: FC<{ text: string, lang: string }> = ({ text, lang }) => {
  const tts = useContext(TtsContext);

  // No speech synthesis here: still show the phrase, just without the affordance.
  if (!tts?.isAvailable()) {
    return <span lang={lang}>{text}</span>;
  }

  return (
    <button
      type="button"
      lang={lang}
      aria-label={`Speak: ${text}`}
      onClick={() => tts.speak(text, lang)}
      className="inline rounded text-left underline decoration-dotted decoration-slate-300 underline-offset-4 transition hover:text-sky-600 hover:decoration-sky-400 active:opacity-60"
    >
      <span aria-hidden="true" className="mr-1 no-underline">🔊</span>
      {text}
    </button>
  );
};
