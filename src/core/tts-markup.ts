/**
 * The `!tts[<text>](<lang>)` inline markup a note can put inside a `back-*`
 * frontmatter value to mark a phrase as speakable, e.g.
 *
 *   back-例文: '!tts[This is an apple.](en-US)'
 *
 * Shaped like a markdown image/link on purpose: the bracketed part is what
 * the card actually displays, the parenthesised part is how to read it.
 *
 * Parsing lives here (no Obsidian, no React) so the notation can change
 * without touching the UI, and so it stays testable with `bun test`.
 */

export type Segment =
  | { kind: "text", text: string }
  | { kind: "tts", text: string, lang: string };

// Both parts are required. Anything that doesn't match exactly (a missing
// language, unbalanced brackets, ...) is deliberately left alone as plain
// text rather than silently swallowed.
const TTS_TAG = /!tts\[([^\]\n]+)\]\(([^)\n]+)\)/g;

export const TtsMarkup = {
  parse: (source: string): Segment[] => {
    const segments: Segment[] = [];
    let cursor = 0;

    // `TTS_TAG` is a module-level /g regex, so reset it before each parse to
    // keep `lastIndex` from leaking between calls.
    TTS_TAG.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = TTS_TAG.exec(source)) !== null) {
      const text = match[1]!.trim();
      const lang = match[2]!.trim();
      // Leaving `cursor` where it is folds this match back into the next
      // plain-text slice, so a blank-argument tag stays visible as written.
      if (text === "" || lang === "") continue;

      if (match.index > cursor) {
        segments.push({ kind: "text", text: source.slice(cursor, match.index) });
      }
      segments.push({ kind: "tts", text, lang });
      cursor = match.index + match[0].length;
    }

    if (cursor < source.length) {
      segments.push({ kind: "text", text: source.slice(cursor) });
    }

    return segments;
  },
} as const;
