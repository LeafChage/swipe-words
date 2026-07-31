/**
 * The text of a card side, as it was written in a note's frontmatter.
 *
 * YAML hands these over untyped, and a question is not always one line, so a
 * value may be written either way:
 *
 *   front: example
 *   front:
 *     - Fill in the blank:
 *     - I ____ to the station every morning
 *
 * Both end up as one string, a list joined by line breaks — which is what the
 * card renders and what `TtsMarkup.parse` reads. Kept here, away from Obsidian,
 * so the accepted shapes are pinned by `bun test` rather than by a live vault.
 */
export const CardText = {
  from: (value: unknown): string => {
    if (value == null) {
      return "";
    }

    if (Array.isArray(value)) {
      // An empty list entry is a blank line, not a mistake to be swallowed:
      // it is the only way to space a question out.
      return value
        .map((line) => (line == null ? "" : String(line).trim()))
        .join("\n")
        .trim();
    }

    // `front: 2026` parses as a number, and the tts markup parser needs a real
    // string. The trailing newline a block scalar (`front: |`) always carries
    // is dropped, since it would render as an empty last line.
    return String(value).trim();
  },
} as const;
