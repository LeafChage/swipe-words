import { ItemView, WorkspaceLeaf, type ViewStateResult } from "obsidian";
import { App } from "../App";
import { createRoot, type Root } from "react-dom/client";
import { StrictMode } from "react";
import { RepositoryContext, UIAPIContext } from "./context";
import { ObsidianRepository } from "./app";
import type { OfferableSetting } from "@/main";
import { ObsidianUI } from "./api";
import { TtsContext } from "@/tts/context";
import { WebSpeechTts } from "@/tts/tts-api";
import type { DeckSetting } from "./settings";

export const SwipeWordsViewType = "swipe-word-view"

// what Obsidian persists for this view; the deck is looked up from the
// settings by path, so renaming a deck's budget doesn't need the workspace
export type SwipeWordsViewState = { directory: string };

const isViewState = (state: unknown): state is SwipeWordsViewState =>
    typeof state === "object" && state !== null
    && typeof (state as SwipeWordsViewState).directory === "string";

export class SwipeWordsView extends ItemView {
    private root?: Root
    private directory = "";
    private renderedDirectory?: string;

    constructor(
        leaf: WorkspaceLeaf,
        private readonly plugin: OfferableSetting,
    ) {
        super(leaf);
    }

    public override getViewType() {
        return SwipeWordsViewType;
    }

    public getDisplayText = () => {
        return this.directory === "" ? "Swipe Words" : `Swipe Words: ${this.directory}`;
    }

    /**
     * Obsidian stores this with the workspace and hands it back on restart, so
     * every open deck comes back as the deck it was rather than as a blank view.
     */
    public override getState(): Record<string, unknown> {
        return { directory: this.directory };
    }

    public override async setState(state: unknown, result: ViewStateResult): Promise<void> {
        if (isViewState(state)) {
            this.directory = state.directory;
        }
        // may arrive either side of onOpen, so both paths render
        this.render();
        await super.setState(state, result);
    }

    public override onOpen = async () => {
        const rootEl = this.contentEl.createDiv({ cls: "swipe-word-root" })
        this.root = createRoot(rootEl);
        this.render();
    }

    public override onClose = async () => {
        this.root?.unmount();
        this.root = undefined;
        this.renderedDirectory = undefined;
    }

    /**
     * The deck this view was opened for. A view restored after its deck was
     * removed from the settings keeps working as a plain review session: the
     * folder is still there, it just takes on nothing new.
     */
    private deck = (): DeckSetting =>
        this.plugin.settings.decks.find((deck) => deck.path === this.directory)
        ?? { path: this.directory, newCardsCount: 0 };

    private render = () => {
        // The repository identity is what `useFlashCards` keys its load on, so
        // re-rendering with a fresh one would rebuild the deck and throw away
        // the stack in progress. Only an actual change of deck may do that.
        if (!this.root || this.renderedDirectory === this.directory) return;
        this.renderedDirectory = this.directory;

        this.root.render(
            <StrictMode>
                <RepositoryContext.Provider value={new ObsidianRepository(this.app, this.deck())}>
                    <UIAPIContext.Provider value={new ObsidianUI(this.app)}>
                        <TtsContext.Provider value={new WebSpeechTts()}>
                            <App />
                        </TtsContext.Provider>
                    </UIAPIContext.Provider>
                </RepositoryContext.Provider>
            </StrictMode>
        );
    }
}
