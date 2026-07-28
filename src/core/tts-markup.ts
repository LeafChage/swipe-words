/**
 * The `!tts[<text>](<lang>[, <flag>...])` inline markup a note can put inside
 * its `front` / `back-*` frontmatter values to mark a phrase as speakable, e.g.
 *
 *   back-例文: '!tts[This is an apple.](en-US, auto)'
 *
 * Shaped like a markdown image/link on purpose: the bracketed part is what
 * the card actually displays, the parenthesised part is how to read it.
 *
 * Parsing lives here (no Obsidian, no React) so the notation can change
 * without touching the UI, and so it stays testable with `bun test`.
 */

export type Segment =
  | { kind: "text", text: string }
  | {
    kind: "tts",
    text: string,
    lang: string,
    // `auto`: read this out as soon as the card side becomes visible, rather
    // than waiting to be tapped.
    autoPlay: boolean,
  };

// The displayed text and the language are both required. Anything that doesn't
// match exactly (a missing language, unbalanced brackets, ...) is deliberately
// left alone as plain text rather than silently swallowed.
const TTS_TAG = /!tts\[([^\]\n]+)\]\(([^)\n]+)\)/g;

// Written bare and lower-case, exactly like the language key: `(en-US, auto)`.
// Neither `"auto"` nor `AUTO` counts.
const AUTO_PLAY_FLAG = "auto";

// `en-US, auto` -> ["en-US", "auto"]. Empty entries are kept rather than
// dropped so that a leading comma can't quietly promote a flag into the
// language slot.
const parseOptions = (raw: string): string[] =>
  raw.split(",").map((option) => option.trim());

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
      const [lang, ...flags] = parseOptions(match[2]!);

      // Leaving `cursor` where it is folds this match back into the next
      // plain-text slice, so a blank-argument tag stays visible as written.
      if (text === "" || !lang) continue;

      if (match.index > cursor) {
        segments.push({ kind: "text", text: source.slice(cursor, match.index) });
      }
      segments.push({
        kind: "tts",
        text,
        lang,
        // unknown flags are ignored: a typo shouldn't stop the phrase showing
        autoPlay: flags.includes(AUTO_PLAY_FLAG),
      });
      cursor = match.index + match[0].length;
    }

    if (cursor < source.length) {
      segments.push({ kind: "text", text: source.slice(cursor) });
    }

    return segments;
  },
} as const;
