import type { OfferableSetting } from "@/main";
import type { App, TFile } from "obsidian";
import { File } from "./x";
import { XArray } from "@/x";
import { ReviewState } from "@/core/review";
import type { Rating } from "@/core/rating";
import { ISODateString } from "@/core/iso-date-string";

export interface IObsidianRepository {
  findAllFiles: () => TFile[],
  // the deck to start a session with: reviewed cards due today or earlier,
  // plus up to `newCardsCount` never-reviewed ("new") cards.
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
  public constructor(
    private readonly app: App,
    private readonly plugin: OfferableSetting,
  ) {
  }

  public findAllFiles = (): TFile[] => {
    const promptDir = this.app.vault.getAbstractFileByPath(this.plugin.settings.quizzDirectory ?? "");
    if (!File.isFolder(promptDir)) {
      return [];
    }
    return File.loadFilesInFolder(promptDir);
  }

  // null = a "new" card: no (complete) sw-* review frontmatter yet.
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
    const now = new Date();
    const all = this.findAllFiles();

    // reviewed cards whose due date is today or earlier
    const due = all.filter((file) => {
      const state = this.readReviewState(file);
      return state !== null && ISODateString.toDate(state.due) <= now;
    });

    // brand-new (never reviewed) cards, capped at newCardsCount
    const newCardsCount = this.plugin.settings.newCardsCount ?? 0;
    const newCards = XArray
      .shuffle(all.filter((file) => this.readReviewState(file) === null))
      .slice(0, newCardsCount);

    return XArray.shuffle([...due, ...newCards]);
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

