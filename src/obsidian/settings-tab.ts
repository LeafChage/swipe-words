import { App, PluginSettingTab, Setting } from "obsidian";
import { SwipeWordsPlugin, type SaveableSetting } from "../main";
import { FolderSuggestion } from "./folder-suggestion";
import { DEFAULT_NEW_CARDS_COUNT, type DeckSetting } from "./settings";

export class SwipeWordsPluginSettingTab extends PluginSettingTab {
  private readonly plugin: SaveableSetting
  constructor(app: App, plugin: SwipeWordsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  public display = () => {
    const { containerEl } = this;

    containerEl.empty();

    new Setting(containerEl)
      .setName("Decks")
      .setDesc(
        "Each deck is one folder of notes with its own schedule. The "
        + "\"Open Swipe words view\" command asks which one to open."
      )
      .addButton((button) =>
        button
          .setButtonText("Add deck")
          .setCta()
          .onClick(async () => {
            await this.saveDecks([
              ...this.plugin.settings.decks,
              { path: "", newCardsCount: DEFAULT_NEW_CARDS_COUNT },
            ]);
            this.display();
          }));

    this.plugin.settings.decks.forEach((deck, index) => {
      this.displayDeck(deck, index);
    });
  }

  private displayDeck = (deck: DeckSetting, index: number) => {
    new Setting(this.containerEl)
      .setName(deck.path === "" ? "New deck" : deck.path)
      .setDesc("Folder, and how many not-yet-learned cards a session may add")
      .addText((text) => {
        const onChange = async (value: string) => {
          await this.updateDeck(index, { path: value.trim() });
        };

        text.setPlaceholder("folder of notes")
          .setValue(deck.path)
          .onChange(onChange);

        new FolderSuggestion(this.app, text.inputEl, async (value) => {
          await onChange(value);
          // the row is titled after the path, so it has to be redrawn
          this.display();
        });
      })
      .addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";
        text.inputEl.ariaLabel = "New cards per session";

        text.setPlaceholder("new cards")
          .setValue(String(deck.newCardsCount))
          .onChange(async (value) => {
            const count = Number(value);
            if (!Number.isInteger(count) || count < 0) return;
            await this.updateDeck(index, { newCardsCount: count });
          });
      })
      .addExtraButton((button) =>
        button
          .setIcon("trash-2")
          .setTooltip("Remove this deck")
          .onClick(async () => {
            await this.saveDecks(
              this.plugin.settings.decks.filter((_, i) => i !== index));
            this.display();
          }));
  }

  private updateDeck = async (index: number, patch: Partial<DeckSetting>) => {
    await this.saveDecks(this.plugin.settings.decks.map((deck, i) =>
      i === index ? { ...deck, ...patch } : deck));
  }

  private saveDecks = async (decks: DeckSetting[]) => {
    this.plugin.settings.decks = decks;
    await this.plugin.saveSetting("decks", decks);
  }
}
