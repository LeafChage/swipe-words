import { addDays } from "date-fns"
import type { Rating } from "./rating";
import { ISODateString } from "./iso-date-string";

export type ReviewState = {
  cardId: string;

  due: ISODateString;

  intervalDays: number;

  /**
   * @description
   * how easy to remember
   * if the words become "good", the word show up in intervalDays * ease
   */
  ease: number;
};

/**
 * Which pool a card is drawn from when a session deck is built.
 *
 * The line between "still unlearned" and "learned" is read off `intervalDays`,
 * not off whether the note has review frontmatter at all: `again` is the only
 * rating that yields 0 (see `updateIntervalAndEase`), and every other rating
 * yields at least 1, so `intervalDays === 0` says exactly "nothing but `again`
 * has ever been pressed on this". Classifying by "has no frontmatter" instead
 * would let a card escape the new-card budget the moment it is first failed.
 *
 * A mature card that lapses falls back to `learning` as well. That is
 * deliberate: nothing records "was learned once", and for the purpose of the
 * budget — how much unfamiliar material the user is taking on — a forgotten
 * card and an unseen one cost the same.
 */
export type CardPhase = "unseen" | "learning" | "review";

export const DefaultEase = 2.5
export const MinimumEase = 1.3
export const EaseControlSmallGap = 0.15
export const EaseControlBigGap = 0.2

const updateIntervalAndEase = ({ intervalDays, ease }: Pick<ReviewState, "intervalDays" | "ease">, rating: Rating): Pick<ReviewState, "intervalDays" | "ease"> => {
  switch (rating) {
    case "again": {
      return {
        intervalDays: 0,
        ease: Math.max(MinimumEase, ease - EaseControlBigGap)
      }
    }
    case "hard": {
      return {
        intervalDays: Math.max(1, Math.round(intervalDays * 1.2)),
        ease: Math.max(MinimumEase, ease - EaseControlSmallGap)
      }
    }
    case "good": {
      return {
        intervalDays: intervalDays === 0 ? 1 : Math.round(intervalDays * ease),
        ease: ease
      }
    }
    case "easy": {
      return {
        intervalDays: intervalDays === 0 ? 4 : Math.round(intervalDays * ease * 1.3),
        ease: ease + EaseControlSmallGap
      }
    }
  }
}

export const ReviewState = {
  /**
   * @returns a fresh, never-reviewed schedule that is due immediately
   */
  new: (cardId: string, now: Date): ReviewState => ({
    cardId,
    due: ISODateString.from(now),
    intervalDays: 0,
    ease: DefaultEase,
  }),

  /**
   * @param state null for a card with no review frontmatter yet
   */
  phase: (state: ReviewState | null): CardPhase =>
    state === null
      ? "unseen"
      : state.intervalDays === 0 ? "learning" : "review",

  /**
   * `due` is a whole day, so a card due earlier today is due now.
   */
  isDue: (state: ReviewState, now: Date): boolean =>
    ISODateString.toDate(state.due) <= now,

  /**
   * @returns new schedule updated with rating
   */
  updateSchedule: (card: ReviewState, rating: Rating, now: Date): ReviewState => {
    const { intervalDays, ease } = updateIntervalAndEase(card, rating);

    return {
      ...card,
      intervalDays,
      ease,
      due: ISODateString.from(addDays(now, intervalDays))
    };
  }
} as const;

