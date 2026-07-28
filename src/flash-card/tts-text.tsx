import { useContext, type FC } from "react";
import { TtsContext } from "@/tts/context";
import { TtsMarkup } from "@/core/tts-markup";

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

  // The leading utilities only restate what Tailwind's preflight already says
  // for a <button>, and they have to: Obsidian's own `button` rule is unlayered,
  // so it outranks the preflight in `@layer base` whatever the specificity, and
  // only utilities carry the `important` flag `index.css` imports Tailwind with.
  // Without them the phrase renders as an Obsidian button, filled with
  // `--interactive-normal` — near-black under a dark theme.
  return (
    <button
      type="button"
      lang={lang}
      aria-label={`Speak: ${text}`}
      onClick={() => tts.speak({ text, lang })}
      className="border-0 bg-transparent p-0 text-inherit shadow-none [font:inherit] inline rounded text-left underline decoration-dotted decoration-slate-300 underline-offset-4 transition hover:text-sky-600 hover:decoration-sky-400 active:opacity-60"
    >
      {/* sized relative to the surrounding text so it stays subordinate on the
          card's big front heading as well as in the small answer rows */}
      <span aria-hidden="true" className="mr-1 text-[0.75em] no-underline">🔊</span>
      {text}
    </button>
  );
};

/**
 * Renders a raw note value: the `!tts[...](...)` parts become tappable, the
 * rest stays plain text.
 */
export const TtsMarkupText: FC<{ source: string | undefined }> = ({ source }) => {
  if (!source) return null;

  return (
    <>
      {TtsMarkup.parse(source).map((segment, i) =>
        segment.kind === "tts"
          ? <TtsText key={i} text={segment.text} lang={segment.lang} />
          : <span key={i}>{segment.text}</span>
      )}
    </>
  );
};
