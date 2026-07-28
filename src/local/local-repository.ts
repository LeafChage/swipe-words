import type { TFile } from "obsidian";
import { addDays } from "date-fns";
import type { IObsidianRepository } from "@/obsidian/app";
import type { Rating } from "@/core/rating";
import { ReviewState } from "@/core/review";
import { ISODateString } from "@/core/iso-date-string";
import { XArray } from "@/x";

/**
 * Fixture shape for seeding LocalRepository — deliberately smaller than
 * TFile since nothing outside obsidian/app.ts and obsidian/x.ts touches
 * TFile fields besides `.name`/`.basename`/`.path` (see useFlashCards.tsx).
 */
export interface LocalCardFixture {
  basename: string;
  back: string;
  // defaults to `basename`; set it to exercise !tts markup on the front.
  front?: string;
  // undefined = a "new" card that has never been reviewed yet.
  review?: ReviewState;
}

interface LocalCard {
  basename: string;
  back: string;
  front?: string;
  // undefined = a "new" card that has never been reviewed yet.
  review?: ReviewState;
}

// new cards (no review state) — only `newCardsCount` of these join the deck
export const DEFAULT_LOCAL_NEW_FIXTURES: LocalCardFixture[] = [
  // `auto` on both sides: the word reads itself aloud as the card comes up,
  // the example sentence when the card is flipped
  { basename: "apple", front: "!tts[apple](en-US, auto)", back: "- **意味**: りんご\n- **例文**: !tts[A common, round fruit with red, green, or yellow skin.](en-US, auto)" },
  { basename: "run", back: "- **意味**: 走る (はしる)\n- **例文**: To move at a speed faster than a walk." },
  { basename: "library", back: "- **意味**: 図書館 (としょかん)\n- **例文**: A place where books are kept for people to read or borrow." },
  { basename: "beautiful", back: "- **意味**: 美しい (うつくしい)\n- **例文**: Pleasing to look at; attractive." },
  // mixed plain text and two tts tags in different languages, to exercise
  // segment splitting in the browser harness
  { basename: "decision", back: "- **意味**: !tts[決断](ja-JP) (けつだん)\n- **例文**: A conclusion or resolution reached after consideration. → !tts[It was a hard decision.](en-US)" },
];
export const DEFAULT_LOCAL_FIXTURES: LocalCardFixture[] = [
  ...DEFAULT_LOCAL_NEW_FIXTURES,
  {
    // reviewed and due today -> always in the deck
    basename: "due today example",
    back: "- **note**: This one was reviewed before and is due today, so it should show up.",
    review: {
      ...ReviewState.new("due today example", new Date()),
      due: ISODateString.from(addDays(new Date(), -1)),
      intervalDays: 1,
    },
  },
  {
    // reviewed but scheduled ahead -> should NOT show up
    basename: "not due yet example",
    back: "- **note**: This one is already scheduled a few days out, so it should not show up in the due list.",
    review: {
      ...ReviewState.new("not due yet example", new Date()),
      due: ISODateString.from(addDays(new Date(), 5)),
      intervalDays: 5,
    },
  },
];

// A fake TFile carries just enough shape for the UI to key off of
// (`.name`/`.basename`/`.path`); it is never passed through the real
// `obsidian` module, so it's safe to construct as a plain object and cast.
const toTFile = (card: LocalCard): TFile => ({
  path: card.basename,
  name: card.basename,
  basename: card.basename,
  extension: "md",
}) as unknown as TFile;

export class LocalRepository implements IObsidianRepository {
  private readonly cards: LocalCard[];
  private readonly newCardsCount: number;

  public constructor(
    fixtures: LocalCardFixture[] = DEFAULT_LOCAL_FIXTURES,
    newCardsCount = 10,
  ) {
    this.cards = fixtures.map((f) => ({
      basename: f.basename,
      back: f.back,
      front: f.front,
      review: f.review,
    }));
    this.newCardsCount = newCardsCount;
  }

  private findCard = (file: TFile): LocalCard => {
    const card = this.cards.find((c) => c.basename === file.basename);
    if (!card) {
      throw `unknown card: ${file.basename}`;
    }
    return card;
  }

  public findAllFiles = (): TFile[] => {
    return this.cards.map(toTFile);
  }

  public findInitialCards = (): TFile[] => {
    const now = new Date();

    // reviewed cards whose due date is today or earlier
    const due = this.cards.filter(
      (c) => c.review != null && ISODateString.toDate(c.review.due) <= now,
    );

    // brand-new (never reviewed) cards, capped at newCardsCount
    const newCards = XArray
      .shuffle(this.cards.filter((c) => c.review == null))
      .slice(0, this.newCardsCount);

    console.log(
      "[LocalRepository] due:", due.map((c) => c.basename),
      "new:", newCards.map((c) => c.basename),
    );
    return XArray.shuffle([...due, ...newCards]).map(toTFile);
  }

  public rate = async (file: TFile, rating: Rating): Promise<void> => {
    const card = this.findCard(file);
    const current = card.review ?? ReviewState.new(card.basename, new Date());
    card.review = ReviewState.updateSchedule(current, rating, new Date());
    console.log("[LocalRepository] rated", rating, "->", card.basename, card.review);
  }

  public showQuizzFront = (file: TFile): Promise<string> => {
    return Promise.resolve(this.findCard(file).front ?? file.basename);
  }

  public showQuizzBack = (file: TFile): Promise<string> => {
    return Promise.resolve(this.findCard(file).back);
  }
}
