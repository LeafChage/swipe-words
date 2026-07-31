import { describe, expect, test } from "bun:test";
import { CardText } from "./card-text";

describe("CardText.from", () => {
  test("passes a plain value through", () => {
    expect(CardText.from("example")).toBe("example");
  })

  test("reads a value YAML typed for us, so the markup parser gets a string", () => {
    expect(CardText.from(2026)).toBe("2026");
    expect(CardText.from(true)).toBe("true");
  })

  test("joins a list into one line per entry", () => {
    expect(CardText.from(["Fill in the blank:", "I ____ to the station"]))
      .toBe("Fill in the blank:\nI ____ to the station");
  })

  test("keeps an empty entry as a blank line", () => {
    expect(CardText.from(["Fill in the blank:", null, "I ____ to the station"]))
      .toBe("Fill in the blank:\n\nI ____ to the station");
  })

  test("drops the trailing newline a block scalar carries", () => {
    expect(CardText.from("first line\nsecond line\n")).toBe("first line\nsecond line");
  })

  test("is empty when the key is missing", () => {
    expect(CardText.from(undefined)).toBe("");
    expect(CardText.from(null)).toBe("");
    expect(CardText.from([])).toBe("");
  })
})
