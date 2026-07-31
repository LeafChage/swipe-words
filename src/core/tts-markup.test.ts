import { describe, expect, it } from "bun:test";
import { TtsMarkup } from "./tts-markup";

describe("TtsMarkup.parse", () => {
  it("returns a single text segment when there is no tag", () => {
    expect(TtsMarkup.parse("just a plain answer")).toEqual([
      { kind: "text", text: "just a plain answer" },
    ]);
  });

  it("returns nothing for an empty string", () => {
    expect(TtsMarkup.parse("")).toEqual([]);
  });

  it("parses a tag that is the whole value", () => {
    expect(TtsMarkup.parse("!tts[This is an apple.](en-US)")).toEqual([
      { kind: "tts", text: "This is an apple.", lang: "en-US", autoPlay: false },
    ]);
  });

  it("keeps the surrounding text around a tag", () => {
    expect(TtsMarkup.parse("say !tts[hello](en) now")).toEqual([
      { kind: "text", text: "say " },
      { kind: "tts", text: "hello", lang: "en", autoPlay: false },
      { kind: "text", text: " now" },
    ]);
  });

  it("parses several tags in one value", () => {
    expect(TtsMarkup.parse("!tts[apple](en) / !tts[りんご](ja-JP)")).toEqual([
      { kind: "tts", text: "apple", lang: "en", autoPlay: false },
      { kind: "text", text: " / " },
      { kind: "tts", text: "りんご", lang: "ja-JP", autoPlay: false },
    ]);
  });

  // a `front` (or `back-*`) written as a YAML block scalar arrives here with
  // its line breaks intact, and the card renders them as line breaks
  describe("multi-line values", () => {
    it("keeps the line breaks in the text between tags", () => {
      expect(TtsMarkup.parse("first line\nsecond line")).toEqual([
        { kind: "text", text: "first line\nsecond line" },
      ]);
    });

    it("finds a tag on each line", () => {
      expect(TtsMarkup.parse("!tts[apple](en)\n!tts[りんご](ja-JP)")).toEqual([
        { kind: "tts", text: "apple", lang: "en", autoPlay: false },
        { kind: "text", text: "\n" },
        { kind: "tts", text: "りんご", lang: "ja-JP", autoPlay: false },
      ]);
    });

    it("does not let a tag span a line break", () => {
      const source = "!tts[apple\nりんご](en)";
      expect(TtsMarkup.parse(source)).toEqual([{ kind: "text", text: source }]);
    });
  });

  it("trims padding inside the brackets", () => {
    expect(TtsMarkup.parse("!tts[  hello  ](  en-US  )")).toEqual([
      { kind: "tts", text: "hello", lang: "en-US", autoPlay: false },
    ]);
  });

  it("keeps quotes and punctuation in the spoken text", () => {
    expect(TtsMarkup.parse('!tts[He said "hi", then left.](en-US)')).toEqual([
      { kind: "tts", text: 'He said "hi", then left.', lang: "en-US", autoPlay: false },
    ]);
  });

  it("does not carry lastIndex over between calls", () => {
    const source = "a !tts[one](en) b";
    expect(TtsMarkup.parse(source)).toEqual(TtsMarkup.parse(source));
  });

  describe("the auto flag", () => {
    it("is off unless asked for", () => {
      expect(TtsMarkup.parse("!tts[hello](en-US)")).toEqual([
        { kind: "tts", text: "hello", lang: "en-US", autoPlay: false },
      ]);
    });

    it("is on when written bare and lower-case", () => {
      expect(TtsMarkup.parse("!tts[hello](en-US, auto)")).toEqual([
        { kind: "tts", text: "hello", lang: "en-US", autoPlay: true },
      ]);
    });

    it("tolerates padding around it", () => {
      expect(TtsMarkup.parse("!tts[hello](en-US ,   auto  )")).toEqual([
        { kind: "tts", text: "hello", lang: "en-US", autoPlay: true },
      ]);
    });

    it("can be set on some tags and not others", () => {
      expect(TtsMarkup.parse("!tts[apple](en, auto) / !tts[りんご](ja-JP)")).toEqual([
        { kind: "tts", text: "apple", lang: "en", autoPlay: true },
        { kind: "text", text: " / " },
        { kind: "tts", text: "りんご", lang: "ja-JP", autoPlay: false },
      ]);
    });

    // Written bare and lower-case only, exactly like the language key. A value
    // that isn't recognised is ignored rather than hiding the phrase.
    describe("is not recognised", () => {
      const cases = [
        ["quoted", '!tts[hello](en-US, "auto")'],
        ["upper-case", "!tts[hello](en-US, AUTO)"],
        ["capitalised", "!tts[hello](en-US, Auto)"],
        ["misspelt", "!tts[hello](en-US, atuo)"],
      ] as const;

      for (const [name, source] of cases) {
        it(`when ${name}`, () => {
          expect(TtsMarkup.parse(source)).toEqual([
            { kind: "tts", text: "hello", lang: "en-US", autoPlay: false },
          ]);
        });
      }
    });
  });

  describe("malformed tags stay plain text", () => {
    const cases = [
      ["a missing language", "!tts[hello]"],
      ["an empty language", "!tts[hello]()"],
      ["a blank language", "!tts[hello](  )"],
      ["a flag with no language", "!tts[hello](, auto)"],
      ["an empty text", "!tts[](en-US)"],
      ["a blank text", "!tts[   ](en-US)"],
      ["a missing closing bracket", "!tts[hello(en-US)"],
      ["a bare tag name", "!tts"],
      ["a plain markdown link", "[hello](en-US)"],
    ] as const;

    for (const [name, source] of cases) {
      it(`leaves ${name} untouched`, () => {
        expect(TtsMarkup.parse(source)).toEqual([{ kind: "text", text: source }]);
      });
    }
  });
});
