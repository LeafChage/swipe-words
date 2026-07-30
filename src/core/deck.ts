import { ReviewState } from "./review";

/**
 * One card as the deck builder sees it. Generic over `card` so this stays
 * Obsidian-free: the plugin passes `TFile`s, the browser harness passes its own
 * fixtures, and neither shape leaks in here.
 */
export type DeckEntry<T> = {
  card: T;
  // stable tiebreak, so cards with equal keys can't reorder between runs
  id: string;
  // unix ms; when the card was added to the collection
  createdAt: number;
  // null for a card that has never been reviewed
  state: ReviewState | null;
};

type Reviewed<T> = DeckEntry<T> & { state: ReviewState };

const isReviewed = <T>(entry: DeckEntry<T>): entry is Reviewed<T> =>
  entry.state !== null;

// Oldest failure first. `again` moves `due` to today, which sends the card to
// the back of this queue — the cross-session form of dropping it to the bottom
// of the deck.
const byDueThenId = <T>(a: Reviewed<T>, b: Reviewed<T>): number =>
  a.state.due.localeCompare(b.state.due) || a.id.localeCompare(b.id);

// The order the cards were added: a word list is worked through from the top.
const byCreatedThenId = <T>(a: DeckEntry<T>, b: DeckEntry<T>): number =>
  a.createdAt - b.createdAt || a.id.localeCompare(b.id);

export const Deck = {
  /**
   * The cards to start a session with: every learned card that is due, plus as
   * much not-yet-learned work as `budget` (the `newCardsCount` setting) allows.
   * Cards already in learning spend that budget first — `budget` stands for how
   * much unfamiliar material fits in one sitting, and a card that has only ever
   * been failed is exactly that. Anything past the budget waits for the next
   * session.
   *
   * The result is deterministic on purpose: a backlog larger than the budget is
   * then worked through set by set, instead of a different sample every time
   * the view is opened. Callers shuffle it themselves for presentation.
   */
  select: <T>(entries: DeckEntry<T>[], now: Date, budget: number): T[] => {
    const reviewed = entries.filter(isReviewed);

    // never capped: the schedule asked for these today, and they are material
    // the user has already taken on rather than new work.
    const due = reviewed.filter((entry) =>
      ReviewState.phase(entry.state) === "review"
      && ReviewState.isDue(entry.state, now));

    const learning = reviewed
      .filter((entry) => ReviewState.phase(entry.state) === "learning")
      .sort(byDueThenId);
    const unseen = entries
      .filter((entry) => ReviewState.phase(entry.state) === "unseen")
      .sort(byCreatedThenId);

    const unlearned = [...learning, ...unseen].slice(0, budget);

    return [...due, ...unlearned].map(({ card }) => card);
  },
} as const;
