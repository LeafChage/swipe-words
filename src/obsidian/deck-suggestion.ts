import { App, FuzzySuggestModal } from "obsidian";
import type { DeckSetting } from "./settings";

/**
 * The list the "Open Swipe words view" command shows when more than one deck
 * is configured. Picking one opens that deck; the decks already open are left
 * alone, so several can be studied side by side.
 */
export class DeckSuggestion extends FuzzySuggestModal<DeckSetting> {
  public constructor(
    app: App,
    private readonly decks: DeckSetting[],
    private readonly onChoose: (deck: DeckSetting) => void,
  ) {
    super(app);
    this.setPlaceholder("Which deck?");
  }

  public getItems = (): DeckSetting[] => this.decks;

  // the folder path is the deck's name; there is nothing else to call it
  public getItemText = (deck: DeckSetting): string => deck.path;

  public onChooseItem = (deck: DeckSetting): void => {
    this.onChoose(deck);
  }
}
