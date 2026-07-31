# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Swipe Words" (plugin id `swipe-words`) is an Obsidian plugin. It opens a
Tinder/Anki-style card view over a folder of notes: each note is a flashcard
(the `front` frontmatter key is the question, the `back-*` keys are the
answer), and rating a card Again/Hard/Good/Easy schedules when it is next
due, SM-2 style. It is built with Bun + React 18 + Tailwind and packaged as a
single CJS bundle Obsidian loads (`main.js` + `styles.css`).

## Commands

- `bun install` — install deps
- `bun run dev` — watch build (`build.ts` via `bun --watch`)
- `bun run dev:web` — browser-only dev server (`bun --hot ./src/index.html`);
  runs the React app against in-memory fixtures with no Obsidian involved
- `bun run build` — one-off build: TS bundle (`build:ts`) + Tailwind CSS (`build:css`)
- `bun run build:release` — `NODE_ENV=production` build. `build.ts` reads it to
  drop the sourcemap, and Bun inlines it, so the shipped bundle carries React's
  production build — `StrictMode` does not double-invoke effects there
- `bun run package` — copies `manifest.debug.json` in as `dist/manifest.json`
  and zips it with `dist/main.js dist/styles.css` into `swipe-card.zip`. That
  manifest is a *separate plugin* (`id: swipe-cards`, "Swipe Words Debug"), so
  the zip can be installed alongside the real one; the release workflow does
  not use it
- `bun run lint` — ESLint over `src/` plus `tsc --noEmit`; this is the
  typecheck entry point, and CI runs it on release
- `bun test` — run all tests (Bun's built-in test runner, files matched as `*.test.ts`)
- `bun test src/x/index.test.ts` — run a single test file

There is no `test` npm script — always invoke `bun test` directly.

Releases: bump `version` in `manifest.json`, then run `./release.bash`, which
tags the commit with that version and pushes the tag. The tag push triggers
the `Release` workflow (`.github/workflows/release.yaml`), which runs
`bun install`, `bun run lint`, `bun run build:release` and creates a **draft**
GitHub Release with `manifest.json`, `dist/styles.css` and `dist/main.js`
attached as loose files (not the zip). The workflow also declares
`workflow_dispatch`, but that path derives its tag name from `GITHUB_REF` and
so only behaves correctly when triggered by a tag.

## Architecture

The code is split into layers, and dependencies only point one direction:
`core/` + `tts/` ← `obsidian/` ← UI (`App.tsx`, `flash-card/`, `hooks/`).

- **`src/core/`** — plain TypeScript, no Obsidian or React imports. Domain
  logic for spaced repetition: `rating.ts` (`Rating` = again/hard/good/easy),
  `review.ts` (`ReviewState` plus `ReviewState.new`/`updateSchedule` — the
  ease/interval scheduling — and `CardPhase`/`ReviewState.phase`, which define
  a card as still unlearned while `intervalDays === 0`, i.e. until something
  other than `again` has been pressed on it), `deck.ts` (`Deck.select` — which
  cards a session starts with: every due learned card, then `newCardsCount`
  worth of unlearned ones, learning before unseen. Generic over the card type
  so both repositories share it; deterministic, callers shuffle the result),
  `log.ts` (`ReviewLog`, built with a
  fluent/telescoping builder), `iso-string.ts` / `iso-date-string.ts`
  (branded `ISOString` / `ISODateString` types), `diff.ts` (`{from, to}`
  shape used by `ReviewLog` fields), `card-text.ts` (`CardText.from` — reads a
  frontmatter value into the string a card side renders; a list becomes one
  line per entry, which is how a `front` spans several lines), `tts-markup.ts`
  (parser for the
  `!tts[text](lang)` inline notation). `ReviewState` is live — `rate()`
  drives it — but nothing persists `ReviewLog` anywhere yet. When extending
  review logic, keep it here and keep it Obsidian-free so it stays unit
  testable with `bun test`.
- **`src/obsidian/`** — the only layer allowed to import the `obsidian` API.
  - `app.ts`: `ObsidianRepository` implements `IObsidianRepository` — one
    instance per deck, built with the `DeckSetting` it serves rather than
    reading the settings itself, so several decks can be open at once. It
    reads files from that deck's folder; `findInitialCards` reads each
    file's review frontmatter and `stat.ctime` into `DeckEntry`s, hands them to
    `Deck.select`, and shuffles only the result — the selection itself is
    deterministic; `rate` runs
    `ReviewState.updateSchedule` and writes
    `sw-due` / `sw-interval` / `sw-ease` back via
    `app.fileManager.processFrontMatter`; `showQuizzFront` reads the `front`
    key through `CardText.from` (so it may be a scalar or a list of lines) and
    `showQuizzBack` renders every `back-<label>` key into
    `- **label**: value` lines.
  - `api.ts`: `ObsidianUI` implements `UIAPI` — thin wrapper around
    `Notice` and `MarkdownModal`. `markdownModal` has no UI trigger yet.
  - `context.tsx`: React contexts (`RepositoryContext`, `UIAPIContext`) that
    inject the above two into the component tree.
  - `view.tsx`: `SwipeWordsView extends ItemView` — mounts the React root and
    provides the context values. Which deck it shows lives in the *view state*
    (`{ directory }`, via `getState`/`setState`), which is what lets Obsidian
    restore every open deck on restart; the deck's budget is looked up from the
    settings by path at render time. `render()` is guarded on the directory
    actually changing: a fresh `ObsidianRepository` is what `useFlashCards`
    reloads on, so re-rendering for any other reason would throw away the stack
    in progress.
  - `settings.ts` / `settings-tab.ts` / `folder-suggestion.ts` /
    `deck-suggestion.ts`: settings are a list of `DeckSetting`
    (`{ path, newCardsCount }`), edited as add/remove rows with a folder-path
    autocomplete. `SwipeWordsPluginSettings.from` normalises whatever
    `loadData()` returns, including migrating the single pre-deck
    `quizzDirectory`/`newCardsCount` pair into the first deck — it is plain
    data, so `settings.test.ts` covers it. `DeckSuggestion` is the
    `FuzzySuggestModal` the open command shows when more than one deck exists.
  - `markdown-modal.ts`, `x.ts` (file/folder helpers).
- **`src/tts/`** — text-to-speech behind the `TtsAPI` interface, injected via
  `TtsContext`. Deliberately *not* under `obsidian/`: `WebSpeechTts` is plain
  Web Speech API code, so the same implementation backs both the plugin and
  the browser harness. Notes opt phrases in with `!tts[text](lang[, auto])` in
  the `front` value or a `back-*` value; `TtsMarkup.parse` splits the value and
  `flash-card/tts-text.tsx` renders the tagged parts as tappable text. The
  markup is the only place TTS is configured — there is no plugin setting. The
  `auto` flag (bare and lower-case, matched exactly) makes a side speak its
  first such phrase once visible (`hooks/useTtsAutoPlay.ts`); `speak` takes a
  single `Phrase` and interrupts, so a second `auto` on the same side is
  ignored rather than queued. `TtsAPI.canAutoPlay()` guards that: browsers
  drop an unprompted `speak()` until the document has sticky user activation.
  Rather than fail silently, `useTtsAutoPlay` hands the phrase back so
  `flash-card.tsx` can render a "Tap to enable sound" button — that tap is the
  gesture, so it plays the phrase *and* unblocks every later side. A tap on a
  🔊 always goes through for the same reason.
- **`src/main.ts`** — `SwipeWordsPlugin extends Plugin`, the Obsidian entry
  point. Registers the view, the "Open Swipe words view" command, and the
  settings tab; owns `settings` and persists them via `saveData`/`loadData`.
  The command runs `openDeck`: no decks → a `Notice`, one deck → open it, more
  → `DeckSuggestion`. `activateView` reveals an already-open leaf for that
  folder instead of opening a second one, since two stacks over the same deck
  could rate the same card twice.
  Implements `SaveableSetting`/`OfferableSetting` (defined here), which is
  the interface `obsidian/app.ts` and `obsidian/settings-tab.ts` depend on
  instead of importing the concrete plugin class.
- **UI** (`App.tsx`, `flash-card-component.tsx`, `hooks/useFlashCards.tsx`,
  `flash-card/*`) — React components, styled with Tailwind utility classes.
  `useFlashCards` takes `IObsidianRepository`/`UIAPI` as arguments (the
  contexts are read in `flash-card-component.tsx`), loads `findInitialCards`
  into `FlashCardProps[]`, and exposes `handleCardAction`, which rates the card
  and then either drops it from the stack or, for `again`, moves it to the very
  back with `attempt` bumped — the stack keys on `id:attempt`, so a card coming
  back around remounts unflipped instead of reappearing answer-side-up.
  `flash-card-stack.tsx` renders up to 3
  stacked cards with a scale/translate effect; `flash-card.tsx` flips between
  question and answer faces and plays a fly-off animation before calling
  `onRate` — despite the plugin's name there is no touch-drag gesture, the
  animation is button-triggered. Note that "rendered" is not "visible" here:
  the cards behind the top one stay mounted and the answer face stays in the
  DOM rotated away, so anything that reacts to a side being *seen* (TTS
  auto-play) has to be driven by `isTop`/`isFlipped`, not by mounting.
- **`src/local/`** — browser-only stand-ins used by `src/frontend.tsx` (the
  `dev:web` entry point): `LocalRepository` serves in-memory card fixtures
  and `LocalUI` fakes `Notice`/modal with console logs and a plain overlay.
  Keep the provider tree here in the same shape as `obsidian/view.tsx` so the
  harness stays representative — and route selection through the same
  `Deck.select` rather than reimplementing it, which is how the harness
  silently went on showing the old new-card rule once before. The fixtures are
  laid out to make that rule visible: three `learning` cards (rated, but only
  ever `again`) with staggered `due`s, five `unseen` ones drawn in list order,
  and a due/not-due pair, against a budget of 5 — so the deck is the three
  learning cards plus the first two unseen, and the console logs what was left
  out.
- **`src/x/`** — small generic utilities not specific to Obsidian or the
  domain (currently `XArray.shuffle`).

Everything in `obsidian/`, `core/` and `tts/` is defined behind an interface
(`IObsidianRepository`, `UIAPI`, `TtsAPI`, `SaveableSetting`) so the React
layer never imports Obsidian types or browser globals directly — keep new
features following that pattern rather than reaching for
`app.vault`/`app.workspace`/`window.*` from components.

`build.ts` bundles only `src/main.ts` as the entrypoint with `obsidian`
marked `external` (Obsidian provides it at runtime) and CJS/`node` target,
matching how Obsidian loads plugins.
