import { describe, expect, test } from "bun:test";
import { SwipeWordsPluginSettings } from "./settings";

describe("SwipeWordsPluginSettings.from", () => {
  test("keeps decks that are already in the current shape", () => {
    const decks = [
      { path: "english/vocab", newCardsCount: 20 },
      { path: "kanji", newCardsCount: 5 },
    ];
    expect(SwipeWordsPluginSettings.from({ decks })).toEqual({ decks });
  })

  test("turns the pre-decks single folder into the first deck", () => {
    expect(SwipeWordsPluginSettings.from({ quizzDirectory: "vocab", newCardsCount: 20 }))
      .toEqual({ decks: [{ path: "vocab", newCardsCount: 20 }] });
  })

  test("migrates a folder that never had a count, without inventing one", () => {
    expect(SwipeWordsPluginSettings.from({ quizzDirectory: "vocab" }))
      .toEqual({ decks: [{ path: "vocab", newCardsCount: 0 }] });
  })

  test("has no decks when nothing was ever configured", () => {
    expect(SwipeWordsPluginSettings.from(null)).toEqual({ decks: [] });
    expect(SwipeWordsPluginSettings.from({})).toEqual({ decks: [] });
    expect(SwipeWordsPluginSettings.from({ quizzDirectory: "" })).toEqual({ decks: [] });
  })

  test("drops entries that aren't decks rather than handing them on", () => {
    const stored = { decks: [{ path: "ok", newCardsCount: 1 }, { path: "no count" }, null] };
    expect(SwipeWordsPluginSettings.from(stored))
      .toEqual({ decks: [{ path: "ok", newCardsCount: 1 }] });
  })
})
