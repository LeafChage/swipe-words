import type { TFile } from "obsidian";
import { addDays } from "date-fns";
import type { IObsidianRepository } from "@/obsidian/app";
import type { Rating } from "@/core/rating";
import { ReviewState } from "@/core/review";
import { Deck } from "@/core/deck";
import { CardText } from "@/core/card-text";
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
  // defaults to `basename`; set it to exercise !tts markup on the front. A
  // list stands for the list form a note may write it in — same shape the
  // frontmatter hands over, so the harness runs the real `CardText.from`.
  front?: string | string[];
  // undefined = an `unseen` card that has never been reviewed yet.
  review?: ReviewState;
}

interface LocalCard {
  basename: string;
  back: string;
  front?: string | string[];
  // undefined = an `unseen` card that has never been reviewed yet.
  review?: ReviewState;
  // stands in for `TFile.stat.ctime`: fixtures are "created" in the order they
  // are listed, which is the order `unseen` cards are drawn in.
  createdAt: number;
}

// only `again` has ever been pressed: due in the past, interval still 0
const failedDaysAgo = (basename: string, days: number): ReviewState => ({
  ...ReviewState.new(basename, new Date()),
  due: ISODateString.from(addDays(new Date(), -days)),
  intervalDays: 0,
});

// Never reviewed. These are drawn in the order listed here (see `createdAt`),
// and only after `learning` has taken its share of the budget — so with the
// default budget of 6 and 3 learning cards, exactly the first three show up.
export const DEFAULT_LOCAL_NEW_FIXTURES: LocalCardFixture[] = [
  // `auto` on both sides: the word reads itself aloud as the card comes up,
  // the example sentence when the card is flipped
  { basename: "apple", front: "!tts[apple](en-US, auto)", back: "- **意味**: りんご\n- **例文**: !tts[A common, round fruit with red, green, or yellow skin.](en-US, auto)" },
  // a front written as a list, one entry per line, with an empty entry for the
  // gap and a tts tag on the last line
  {
    basename: "multi-line front",
    front: ["Fill in the blank:", "", "I ____ to the station !tts[every morning](en-US)"],
    back: "- **答え**: walk\n- **note**: the front of this card is a list, not a single line.",
  },
  // mixed plain text and two tts tags in different languages, to exercise
  // segment splitting in the browser harness
  { basename: "decision", back: "- **意味**: !tts[決断](ja-JP) (けつだん)\n- **例文**: A conclusion or resolution reached after consideration. → !tts[It was a hard decision.](en-US)" },
  // from here on the budget is spent: these stay out of the deck until the
  // learning cards above have graduated
  { basename: "run", back: "- **意味**: 走る (はしる)\n- **例文**: To move at a speed faster than a walk." },
  { basename: "library", back: "- **意味**: 図書館 (としょかん)\n- **例文**: A place where books are kept for people to read or borrow." },
  { basename: "beautiful", back: "- **意味**: 美しい (うつくしい)\n- **例文**: Pleasing to look at; attractive." },
];
export const DEFAULT_LOCAL_FIXTURES: LocalCardFixture[] = [
  ...DEFAULT_LOCAL_NEW_FIXTURES,
  // `learning`: rated before, but only ever `again`, so `sw-interval` is still
  // 0. These are what the "new card" definition is about — they spend the
  // budget before any untouched card does, oldest failure first, and the three
  // of them always come up together instead of a random sample.
  {
    basename: "learning: failed 3 days ago",
    back: "- **note**: oldest failure, so this one leads the learning queue.",
    review: failedDaysAgo("learning: failed 3 days ago", 3),
  },
  {
    basename: "learning: failed 2 days ago",
    back: "- **note**: second in the learning queue.",
    review: failedDaysAgo("learning: failed 2 days ago", 2),
  },
  {
    basename: "learning: failed today",
    back: "- **note**: `again` moved `due` to today, which puts it last of the three.",
    review: failedDaysAgo("learning: failed today", 0),
  },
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
    // small on purpose: the default fixtures hold more unlearned cards than
    // this, so the budget is visibly doing something.
    newCardsCount = 6,
  ) {
    this.cards = fixtures.map((f, index) => ({
      basename: f.basename,
      back: f.back,
      front: f.front,
      review: f.review,
      createdAt: index,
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

  // the very same `Deck.select` the plugin runs, so the harness shows the real
  // selection rather than a second implementation of it that can drift
  public findInitialCards = (): TFile[] => {
    const selected = Deck.select(
      this.cards.map((card) => ({
        card,
        id: card.basename,
        createdAt: card.createdAt,
        state: card.review ?? null,
      })),
      new Date(),
      this.newCardsCount,
    );

    const phaseOf = (card: LocalCard) => ReviewState.phase(card.review ?? null);
    console.log(
      `[LocalRepository] budget ${this.newCardsCount}, picked ${selected.length} of ${this.cards.length}`,
      "\n  in deck:", selected.map((c) => `${c.basename} (${phaseOf(c)})`),
      "\n  left out:", this.cards.filter((c) => !selected.includes(c))
        .map((c) => `${c.basename} (${phaseOf(c)})`),
    );
    return XArray.shuffle(selected).map(toTFile);
  }

  public rate = async (file: TFile, rating: Rating): Promise<void> => {
    const card = this.findCard(file);
    const current = card.review ?? ReviewState.new(card.basename, new Date());
    card.review = ReviewState.updateSchedule(current, rating, new Date());
    console.log("[LocalRepository] rated", rating, "->", card.basename, card.review);
  }

  public showQuizzFront = (file: TFile): Promise<string> => {
    return Promise.resolve(CardText.from(this.findCard(file).front ?? file.basename));
  }

  public showQuizzBack = (file: TFile): Promise<string> => {
    return Promise.resolve(this.findCard(file).back);
  }
}
