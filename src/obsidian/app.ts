import type { App, TFile } from "obsidian";
import type { DeckSetting } from "./settings";
import { File } from "./x";
import { XArray } from "@/x";
import { ReviewState } from "@/core/review";
import { Deck } from "@/core/deck";
import type { Rating } from "@/core/rating";
import { ISODateString } from "@/core/iso-date-string";

export interface IObsidianRepository {
  findAllFiles: () => TFile[],
  // the deck to start a session with: learned cards due today or earlier, plus
  // up to `newCardsCount` not-yet-learned ones (see `CardPhase`).
  findInitialCards: () => TFile[],
  rate: (file: TFile, rating: Rating) => Promise<void>,
  showQuizzFront: (file: TFile) => Promise<string>,
  showQuizzBack: (file: TFile) => Promise<string>,
}

// frontmatter keys ReviewState is persisted under
const DUE_KEY = "sw-due";
const INTERVAL_KEY = "sw-interval";
const EASE_KEY = "sw-ease";

// frontmatter keys a card's front/back are read from
const FRONT_KEY = "front";
const BACK_PREFIX = "back-";

export class ObsidianRepository implements IObsidianRepository {
  // one repository per deck: the folder and its budget are handed in rather
  // than read from the settings, so several decks can be open side by side.
  public constructor(
    private readonly app: App,
    private readonly deck: DeckSetting,
  ) {
  }

  public findAllFiles = (): TFile[] => {
    const promptDir = this.app.vault.getAbstractFileByPath(this.deck.path);
    if (!File.isFolder(promptDir)) {
      return [];
    }
    return File.loadFilesInFolder(promptDir);
  }

  // null = no (complete) sw-* review frontmatter yet, i.e. never presented.
  private readReviewState = (file: TFile): ReviewState | null => {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const due = fm?.[DUE_KEY];
    const intervalDays = fm?.[INTERVAL_KEY];
    const ease = fm?.[EASE_KEY];

    if (ISODateString.is(due) && typeof intervalDays === "number" && typeof ease === "number") {
      return { cardId: file.path, due, intervalDays, ease };
    }
    return null;
  }

  public findInitialCards = (): TFile[] => {
    const entries = this.findAllFiles().map((file) => ({
      card: file,
      id: file.path,
      // `ctime` can be rewritten by a sync client re-creating the file, which
      // reorders untouched cards but costs nothing else.
      createdAt: file.stat.ctime,
      state: this.readReviewState(file),
    }));

    // which cards are picked is deterministic (`Deck.select`); the order they
    // are asked in isn't, so the deck can't be answered from position alone.
    return XArray.shuffle(Deck.select(entries, new Date(), this.deck.newCardsCount));
  }

  public rate = async (file: TFile, rating: Rating): Promise<void> => {
    const current = this.readReviewState(file) ?? ReviewState.new(file.path, new Date());
    const updated = ReviewState.updateSchedule(current, rating, new Date());

    await this.app.fileManager.processFrontMatter(file, (fm) => {
      fm[DUE_KEY] = updated.due;
      fm[INTERVAL_KEY] = updated.intervalDays;
      fm[EASE_KEY] = updated.ease;
    });
  }

  public showQuizzFront = (file: TFile): Promise<string> => {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const front = fm?.[FRONT_KEY];
    // frontmatter is untyped: `front: 2026` parses as a number, and the tts
    // markup parser needs a real string.
    return Promise.resolve(front == null ? "" : String(front));
  }

  public showQuizzBack = (file: TFile): Promise<string> => {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
    const text = Object.keys(fm)
      .filter((key) => key.startsWith(BACK_PREFIX))
      .map((key) => `- **${key.slice(BACK_PREFIX.length)}**: ${fm[key]}`)
      .join("\n");
    return Promise.resolve(text);
  }
}

