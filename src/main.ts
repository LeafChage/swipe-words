import { Notice, Plugin } from 'obsidian';
import { SwipeWordsView, SwipeWordsViewType, type SwipeWordsViewState } from './obsidian/view';
import { DEFAULT_SETTINGS, SwipeWordsPluginSettings, type DeckSetting } from './obsidian/settings';
import { SwipeWordsPluginSettingTab } from './obsidian/settings-tab';
import { DeckSuggestion } from './obsidian/deck-suggestion';

export interface OfferableSetting {
  settings: SwipeWordsPluginSettings;
}

export interface SaveableSetting extends OfferableSetting {
  saveSetting<
    K extends keyof SwipeWordsPluginSettings,
    V extends SwipeWordsPluginSettings[K]
  >(key: K, value: V): Promise<void>
}

export class SwipeWordsPlugin extends Plugin implements SaveableSetting {
  public settings: SwipeWordsPluginSettings = DEFAULT_SETTINGS;

  public override onload = async () => {
    await this.loadSettings();

    this.registerView(SwipeWordsViewType, (leaf) => new SwipeWordsView(leaf, this));
    this.addCommand({
      id: "swipe-words-open-view",
      name: "Open Swipe words view",
      callback: () => {
        void this.openDeck();
      }
    })
    this.addSettingTab(new SwipeWordsPluginSettingTab(this.app, this))
  }

  public override onunload = async () => {
    this.app.workspace.detachLeavesOfType(SwipeWordsViewType);
  }

  public loadSettings = async () => {
    this.settings = SwipeWordsPluginSettings.from(await this.loadData());
  }

  public saveSetting = async <
    K extends keyof SwipeWordsPluginSettings,
    V extends SwipeWordsPluginSettings[K]
  >(key: K, value: V): Promise<void> => {
    this.settings[key] = value;
    await this.saveData(this.settings);
  }

  /**
   * The command asks which deck to open, unless there is nothing to ask.
   */
  public openDeck = async () => {
    const decks = this.settings.decks;

    if (decks.length === 0) {
      new Notice("Swipe Words: add a deck folder in the plugin settings first.");
      return;
    }
    if (decks.length === 1) {
      await this.activateView(decks[0]!);
      return;
    }
    new DeckSuggestion(this.app, decks, (deck) => void this.activateView(deck)).open();
  }

  public activateView = async (deck: DeckSetting) => {
    // A second view of the same folder would let one card be rated twice from
    // two separate stacks, so an already-open deck is revealed, not reopened.
    const opened = this.app.workspace
      .getLeavesOfType(SwipeWordsViewType)
      .find((leaf) => leaf.getViewState().state?.directory === deck.path);
    if (opened) {
      this.app.workspace.revealLeaf(opened);
      return;
    }

    const leaf = this.app.workspace.getLeaf("tab")
    if (!leaf) return;

    const state: SwipeWordsViewState = { directory: deck.path };
    await leaf.setViewState({
      type: SwipeWordsViewType,
      active: true,
      state,
    });

    this.app.workspace.revealLeaf(leaf);
  }
}

export default SwipeWordsPlugin;
