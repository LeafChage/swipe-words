# Swipe Words

A Tinder/Anki-style flashcard view for [Obsidian](https://obsidian.md).
Point it at a folder of notes — each note becomes a flashcard — and swipe or tap through them with SM-2-style spaced repetition scheduling.

## Usage

1. Install the plugin and enable it.
2. In plugin settings, set **Quizz Directory** to the folder of notes you want to study.
3. Run the **"Open Swipe words view"** command (Command Palette) to open the swipe view.
4. Tap **Show** to flip a card and reveal its answer, then rate it **Again / Hard / Good / Easy** — this schedules when the card is next due.

### Note format

Each note in the quizz directory is one flashcard:

- **Front**: the note's `front` frontmatter field.
- **Back**: one row per `back-<label>` frontmatter key, shown in the order they're written in the file, e.g.:

  ```yaml
  ---
  tags: [vocab]
  front: example
  back-meaning: "a thing characteristic of its kind, or illustrating a rule"
  back-synonyms: "instance / illustration / case"
  ---
  ```

  Repeated labels need unique key names (e.g. `back-meaning①`/ `back-meaning②`).
- **Scheduling**: the plugin manages `sw-due`, `sw-interval`, `sw-ease` frontmatter automatically once you rate a card for the first time — don't edit these by hand.

### Text-to-speech

The `front` value and any `back-*` value can mark a phrase as speakable with
`!tts[<text>](<lang>[, auto])`. The bracketed text is what the card displays —
tapping it (or the 🔊 next to it) reads it aloud in the given language:

```yaml
---
front: '!tts[decision](en-US, auto)'
back-意味: '!tts[決断](ja-JP) (けつだん)'
back-例文: 'A conclusion reached after consideration. !tts[It was a hard decision.](en-US)'
---
```

- `<lang>` is a BCP-47 tag (`en-US`, `en-GB`, `ja-JP`, …) and is required. A
  matching system voice is used when one is installed, otherwise the speech
  engine picks its own fallback for that language.
- `auto` makes the phrase read itself as soon as its side becomes visible —
  the question when the card reaches the top of the stack, the answer when you
  flip it. Without it, the phrase only speaks when tapped. Write it bare and
  lower-case, like the language: `"auto"` and `AUTO` aren't recognised.
- If a side has several `auto` phrases only the first one plays; tap the rest.
- A value can mix plain text and several tags; only the tagged parts become
  tappable.
- Anything that isn't a well-formed tag is left visible exactly as written,
  never silently dropped.
- Because YAML reads a leading `!` as a tag indicator, wrap the value in
  quotes (`'…'`) whenever it *starts* with `!tts`.
- Speech uses the Web Speech API and your OS's built-in voices: it works
  offline and nothing is sent anywhere.
- Browsers refuse to speak until you've interacted with the page. Normally
  opening the view is interaction enough, but if the view is already open when
  Obsidian starts, the first card shows a **Tap to enable sound** button
  instead of playing. Tapping it plays that phrase and lifts the restriction
  for the rest of the session.

## Development

- `bun install` — install dependencies
- `bun run dev` — watch build (writes to `dist/`)
- `bun run dev:web` — browser-only dev environment (`LocalRepository`/
  `LocalUI`, no real Obsidian needed) at `http://localhost:3000`
- `bun run build` — one-off build (TS bundle + Tailwind CSS)
- `bun test` — run the test suite (`bun test <file>` for a single file)

## Release

Bump `version` in `manifest.json`, then manually run the **Release**
GitHub Actions workflow (`workflow_dispatch`). It builds with `bun run build:release` and uploads `swipe-card.<version>.zip` to a GitHub Release.

## Roadmap / known limitations

- **No reshuffle after finishing the stack** — rating a card "Again" keeps it due today, but once the stack empties there's currently no way to bring those cards back in the same session; you have to reopen the view.
- **Review history isn't persisted** — `ReviewLog` (an ease/interval/due diff per review, `src/core/log.ts`) exists but nothing writes it anywhere yet.
- **No "detail view"** — there's no way to see a card's full note content beyond the flipped `back-*` summary. A fuller detail screen using Obsidian's native markdown rendering (`src/obsidian/markdown-modal.ts`) is planned but not wired up to any UI trigger yet.
- **No real swipe gesture** — despite the name, cards are advanced by tapping the Again / Hard / Good / Easy buttons; the fly-off animation is button-triggered. Touch-drag-to-swipe (`onTouchStart`/`onPointerMove`) isn't implemented yet.

