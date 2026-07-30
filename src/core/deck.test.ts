import { describe, expect, test } from "bun:test";
import { addDays } from "date-fns";
import { Deck, type DeckEntry } from "./deck";
import { DefaultEase, ReviewState } from "./review";
import { ISODateString } from "./iso-date-string";

const now = new Date(2026, 0, 10);

const entry = (
  id: string,
  { createdAt = 0, state = null }: Partial<Omit<DeckEntry<string>, "card" | "id">> = {},
): DeckEntry<string> => ({ card: id, id, createdAt, state });

const scheduled = (id: string, intervalDays: number, dueOffsetDays: number): ReviewState => ({
  cardId: id,
  due: ISODateString.from(addDays(now, dueOffsetDays)),
  intervalDays,
  ease: DefaultEase,
});

// only `again` has ever been pressed: still due, interval never left 0
const failed = (id: string, dueOffsetDays: number) => scheduled(id, 0, dueOffsetDays);

describe("Deck.select", () => {
  test("takes learned cards that are due, and leaves the ones that aren't", () => {
    const entries = [
      entry("due", { state: scheduled("due", 5, -1) }),
      entry("not due", { state: scheduled("not due", 5, 3) }),
    ];
    expect(Deck.select(entries, now, 0)).toEqual(["due"]);
  })

  test("counts a card that has only ever been failed against the budget", () => {
    const entries = [
      entry("failed", { state: failed("failed", 0) }),
      entry("unseen", { createdAt: 1 }),
    ];
    // the failed card is not free: with room for one, it is the one taken
    expect(Deck.select(entries, now, 1)).toEqual(["failed"]);
  })

  test("spends the budget on learning first, then tops up with unseen cards", () => {
    const entries = [
      entry("unseen b", { createdAt: 2 }),
      entry("unseen a", { createdAt: 1 }),
      entry("failed", { state: failed("failed", -1) }),
    ];
    expect(Deck.select(entries, now, 2)).toEqual(["failed", "unseen a"]);
  })

  test("orders learning by due, so the oldest failure comes first", () => {
    const entries = [
      entry("failed today", { state: failed("failed today", 0) }),
      entry("failed 3 days ago", { state: failed("failed 3 days ago", -3) }),
      entry("failed 2 days ago", { state: failed("failed 2 days ago", -2) }),
    ];
    expect(Deck.select(entries, now, 3))
      .toEqual(["failed 3 days ago", "failed 2 days ago", "failed today"]);
  })

  test("picks the same set every time it runs, so a backlog is worked through set by set", () => {
    const entries = [
      entry("failed b", { state: failed("failed b", -1) }),
      entry("failed a", { state: failed("failed a", -2) }),
      entry("failed c", { state: failed("failed c", 0) }),
    ];
    const first = Deck.select(entries, now, 2);
    expect(Deck.select([...entries].reverse(), now, 2)).toEqual(first);
  })

  test("never caps cards that are due", () => {
    const entries = [
      entry("due a", { state: scheduled("due a", 5, -1) }),
      entry("due b", { state: scheduled("due b", 5, -2) }),
      entry("unseen", { createdAt: 1 }),
    ];
    expect(Deck.select(entries, now, 0).sort()).toEqual(["due a", "due b"]);
  })
})
