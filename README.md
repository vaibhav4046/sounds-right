# Sounds Right?

**Be the AI for six minutes. Then catch it.**

A pixel-art browser game for pupils aged 11 to 16 (including pupils with SEND). You play **Pip**, an AI that writes a convincing article by picking the words that *sound* most likely. Then you play **Leo**, 15, whose friends want him to post it. You get three checks before you decide: post, hold or ask someone.

Built for **Challenge 04: Online safety and AI literacy** at the Beat Modules × CompSoc Hackathon, 28 November 2026.

**Play it:** https://sounds-right.vercel.app

![Landing page with the pixel town, the title and Pip](docs/screenshots/landing.png)

| Be the AI | Check before you post | See what was real |
|---|---|---|
| ![Writing as Pip](docs/screenshots/writing.png) | ![The group chat checks](docs/screenshots/chat.png) | ![The stamped reveal](docs/screenshots/reveal.png) |

---

## The skill we teach

Leo shared an article with convincing numbers, expert names and quotes. Some of it was made up by AI. Telling pupils "AI can be wrong" does not change what they do. So the game lets them **feel why it happens**, then **practise the check that catches it**:

1. **Spot it.** Find the numbers, names and quotes.
2. **Search it.** Look for them somewhere you trust.
3. **Then share it.** Or hold it, or ask someone.

Why "be the AI" works:

- The likelihood bars show that AI picks words because they sound likely, not because they are true. The most convincing options are often invented specifics.
- The pupil makes the fake themselves, so Part B is the consequence of their own choices. Nobody is blamed: **Pip** gets it wrong, not the pupil.
- Some claims are true. We want calibrated trust, not "trust nothing".

## How to play

1. **Be the AI.** Fill four blanks in an article. Each option shows how likely an AI is to say it.
2. **Be Leo.** Your friend asks you to post your facts in the class chat. Tap claims to check them. You have 3 checks.
3. **Decide.** Post it, hold it, or ask someone.
4. **Reveal.** Stamps show what was true, made up or unsure. You earn up to 3 stars:
   - ★ **Your call matched what you found.** Hold if you found a fake. Post only after 2 or more checks that all came back found. Ask if you're still not sure.
   - ★ **You checked a number, name or quote first.**
   - ★ **Nothing made-up was left unchecked.**

The landing page has a 60-second interactive tutorial that walks through all of this.

## Features

| | |
|---|---|
| **6 story rounds** | Sleep, AI chatbots, goldfish memory, the Great Wall, octopuses, lightning |
| **Daily round** | A new round every day. The whole class gets the same one. Streaks and a flame counter |
| **Class codes** | A teacher makes a code. Everyone who types it plays the same rounds in the same order. No server, so it works for any class size |
| **Pip's locker** | 26 looks: body colours, eye shapes, eye glows, toppers (headphones, halo, crown). Unlocked by stars, badges and streaks. Drag the 3D Pip to spin it |
| **Rewards** | Stars, 9 badges, 5 ranks from Rookie checker to Truth keeper, confetti on a perfect round |
| **Teacher summary** | Per-round table of what pupils checked and decided, with Copy as text. No names. Nothing leaves the device |
| **Accessibility** | Read aloud on every screen, keyboard only play, easy-read mode, 3 text sizes, less-movement mode, no timers, no fail screen, colour never the only signal, Atkinson Hyperlegible body font |
| **Privacy** | No login, no cookies, no analytics, no network calls. Only preferences and progress are saved, in the browser |

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run e2e          # browser tests (Playwright, needs the dev server on :5180)
npm run lint && npm run typecheck && npm run build
```

## Architecture

```
  content/           rounds/*.json  ──►  schema.ts (zod)  ──►  loader.ts
  (data)                                                      │ validated Round[]
                                                              ▼
  core/              types · machine (reduce) · scoring · article · daily
  (pure TypeScript)  rewards · avatar · classCode · shuffle · summary
                     no React, no DOM, no timers, no Math.random
                                                              │ GameState + dispatch(Action)
                                                              ▼
  ui/                App → landing/ · game/screens/ · pixel/ (Pip, sprites, 3D)
  (React)            scene/ (canvas town) · a11y/ (speech, prefs) · storage
```

**Dependency rule:** `ui → core ← content`. ESLint enforces it: `core/` cannot import React, the UI, the content layer or zod, and cannot touch `window`, `localStorage`, timers or `Math.random`.

- **One pure reducer** (`src/core/machine.ts`) is the only place game state changes. Illegal actions return the same state.
- **Scoring** (`src/core/scoring.ts`) is tested exhaustively: every article (81) × every check order (41) × every decision (3). The test proves no decision always wins and that deciding from evidence beats any fixed habit.
- **Content is data.** A zod schema rejects bad rounds with a clear message, and a test runs it over every file.
- **Pixel art is code.** Sprites are text grids rendered as run-length SVG rects. The town is painted once to offscreen canvases, so each frame only copies a few layers.

## Add a round in 5 steps

1. Copy `src/content/rounds/01-sleep.json` to a new file, for example `07-sharks.json`.
2. Change the `id`, topic, intro, friend line and lesson.
3. Write 4 slots (claim, statistic, expert, quote). Each needs at least one made-up option and one true or unsure option. Use only made-up names for made-up claims.
4. Run `npm test`. The schema tells you exactly what to fix.
5. Commit. The round appears in Story mode and the daily rotation.

## Testing

- **Unit tests (Vitest):** core rules, scoring (exhaustive), reducer transitions and illegal actions, streaks, badges, ranks, avatar unlocks, class codes, content schema, saved-data validation, read-aloud text cleaning.
- **Browser tests (Playwright):** full story, keyboard-only daily round, check limits, rapid repeat taps, back/forward/reload, blocked storage, phone and iPad layouts, reduced motion, teacher summary with a same-origin-only network check, settings persistence, tutorial, locker, class codes and an axe accessibility scan.
- **CI** runs lint, type check, unit tests with coverage and the build on every push.

## How we used AI

We used Claude Code as a pair programmer throughout. Being honest about it:

| Used AI for | Owned by us |
|---|---|
| Scaffolding and config, first drafts of components and tests | The idea, the game design, the star rules and the architecture |
| Drafting round content, then checking every true claim | Reviewing every true claim before presenting |
| Code review passes and adversarial browser tests that tried to break the game | Deciding which findings were real and fixing them |
| Recording the gameplay video and screenshots with a script | |

The Pip character, the town and all sprites are original and drawn in code for this project. Commits are small so the history shows how the game was built.

## Limitations and next steps

- Pip's likelihood bars are a simplified picture of how AI picks words. Real models are more complex, and some can search the web. That is why the habit we teach is *check*, not *never trust*.
- We have not tested with pupils yet. Next: test with 12 to 15 year olds, including pupils with SEND.
- Class codes share the same rounds, but results stay on each device. A teacher dashboard would need a backend and consent design.
- More rounds, written and fact-checked by teachers.

## Credits and licence

See [CREDITS.md](CREDITS.md). Code is under the [MIT licence](LICENSE).
