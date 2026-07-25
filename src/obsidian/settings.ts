export interface SwipeWordsPluginSettings {
  // quizzDirectory: directory that quizz files are stored.
  quizzDirectory: string;

  // newCardsCount: the number that new cards users can face in the next shuffle.
  newCardsCount: number;
}

export const DEFAULT_SETTINGS: Partial<SwipeWordsPluginSettings> = {}

type Self = SwipeWordsPluginSettings;
export const SwipeWordsPluginSettings = {
  is: (self: Partial<Self>): self is Self =>
    (self.quizzDirectory ?? "") !== "" && (self.newCardsCount ?? 0) > 0
} as const;


