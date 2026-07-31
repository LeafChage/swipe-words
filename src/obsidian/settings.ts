/**
 * One deck: a folder of notes, studied on its own schedule and opened in its
 * own view. Several decks can be configured, and several can be open at once.
 */
export interface DeckSetting {
  // folder the cards are read from, vault-relative
  path: string;

  // how many not-yet-learned cards this deck may add to a session. Per deck
  // rather than shared: a deck of kanji and a deck of vocabulary aren't the
  // same amount of work per card.
  newCardsCount: number;
}

export interface SwipeWordsPluginSettings {
  decks: DeckSetting[];
}

export const DEFAULT_NEW_CARDS_COUNT = 20;

export const DEFAULT_SETTINGS: SwipeWordsPluginSettings = { decks: [] };

// what `saveData` wrote before decks existed: one folder, one count
type LegacySettings = {
  quizzDirectory?: unknown;
  newCardsCount?: unknown;
};

const isDeck = (value: unknown): value is DeckSetting =>
  typeof value === "object" && value !== null
  && typeof (value as DeckSetting).path === "string"
  && typeof (value as DeckSetting).newCardsCount === "number";

type Self = SwipeWordsPluginSettings;
export const SwipeWordsPluginSettings = {
  /**
   * Reads whatever `loadData` returned into the current shape, including the
   * single-folder settings written by earlier versions: the old folder becomes
   * the first deck and keeps its own count. A migration that dropped it would
   * be indistinguishable, to the user, from the plugin forgetting their setup.
   *
   * @param stored the raw `loadData()` result, of unknown vintage
   */
  from: (stored: unknown): Self => {
    if (typeof stored !== "object" || stored === null) {
      return { decks: [] };
    }

    const decks = (stored as Partial<Self>).decks;
    if (Array.isArray(decks)) {
      return { decks: decks.filter(isDeck) };
    }

    const { quizzDirectory, newCardsCount } = stored as LegacySettings;
    if (typeof quizzDirectory !== "string" || quizzDirectory === "") {
      return { decks: [] };
    }
    return {
      decks: [{
        path: quizzDirectory,
        // 0 was the effective count while the old setting sat empty, so the
        // migrated deck behaves exactly as it did before.
        newCardsCount: typeof newCardsCount === "number" ? newCardsCount : 0,
      }],
    };
  },
} as const;
