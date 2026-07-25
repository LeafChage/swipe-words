import { App, PluginSettingTab, Setting } from "obsidian";
import { SwipeWordsPlugin, type SaveableSetting } from "../main";
import { FolderSuggestion } from "./folder-suggestion";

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
      .setName("Quizz Directory")
      .addText(text => {
        const onChange = async (value: string) => {
          this.plugin.settings.quizzDirectory = value;
          await this.plugin.saveSetting("quizzDirectory", value.trim());
        };

        text.setPlaceholder("where is your quizz directory")
          .setValue(this.plugin.settings.quizzDirectory ?? "")
          .onChange(onChange)

        new FolderSuggestion(this.app, text.inputEl, onChange);
      });

    new Setting(containerEl)
      .setName("New Cards Count")
      .setDesc("How many never-reviewed cards to add to each session")
      .addText(text => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";

        text.setPlaceholder("e.g. 20")
          .setValue(
            this.plugin.settings.newCardsCount != null
              ? String(this.plugin.settings.newCardsCount)
              : ""
          )
          .onChange(async (value) => {
            const n = Number(value);
            if (!Number.isInteger(n) || n < 0) return;
            this.plugin.settings.newCardsCount = n;
            await this.plugin.saveSetting("newCardsCount", n);
          });
      });
  }
}


