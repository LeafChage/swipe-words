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
      { kind: "tts", text: "This is an apple.", lang: "en-US" },
    ]);
  });

  it("keeps the surrounding text around a tag", () => {
    expect(TtsMarkup.parse("say !tts[hello](en) now")).toEqual([
      { kind: "text", text: "say " },
      { kind: "tts", text: "hello", lang: "en" },
      { kind: "text", text: " now" },
    ]);
  });

  it("parses several tags in one value", () => {
    expect(TtsMarkup.parse("!tts[apple](en) / !tts[りんご](ja-JP)")).toEqual([
      { kind: "tts", text: "apple", lang: "en" },
      { kind: "text", text: " / " },
      { kind: "tts", text: "りんご", lang: "ja-JP" },
    ]);
  });

  it("trims padding inside the brackets", () => {
    expect(TtsMarkup.parse("!tts[  hello  ](  en-US  )")).toEqual([
      { kind: "tts", text: "hello", lang: "en-US" },
    ]);
  });

  it("keeps quotes and punctuation in the spoken text", () => {
    expect(TtsMarkup.parse('!tts[He said "hi", then left.](en-US)')).toEqual([
      { kind: "tts", text: 'He said "hi", then left.', lang: "en-US" },
    ]);
  });

  it("does not carry lastIndex over between calls", () => {
    const source = "a !tts[one](en) b";
    expect(TtsMarkup.parse(source)).toEqual(TtsMarkup.parse(source));
  });

  describe("malformed tags stay plain text", () => {
    const cases = [
      ["a missing language", "!tts[hello]"],
      ["an empty language", "!tts[hello]()"],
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
