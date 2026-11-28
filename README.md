# Sounds Right?

**Be the AI for six minutes. Then catch it.**

A pixel-art browser game for pupils aged 11 to 16 (including pupils with SEND). You play **Pip**, an AI that writes a convincing article by picking the words that *sound* most likely. Then you play **Leo**, 15, whose friends want him to post it. You get three checks before you decide: post, hold or ask someone.

Built for **Challenge 04: Online safety and AI literacy** at the Beat Modules × CompSoc Hackathon, 28 November 2026.

**Play it:** https://sounds-right-pip.vercel.app

![Landing page with the pixel town, the title and Pip](docs/screenshots/landing.png)

| Be the AI | Check before you post | See what was real |
|---|---|---|
| ![Writing as Pip](docs/screenshots/writing.png) | ![The group chat checks](docs/screenshots/chat.png) | ![The stamped reveal](docs/screenshots/reveal.png) |

| Online: AI vs Humans | Join from a phone | Make your own round |
|---|---|---|
| ![Online lobby with room code and QR](docs/screenshots/online-lobby.png) | ![Phone joining the room](docs/screenshots/online-phone.png) | ![Round Maker](docs/screenshots/maker.png) |

| 60-second tutorial | Pip's locker |
|---|---|
| ![Interactive tutorial](docs/screenshots/tutorial.png) | ![Pip's locker](docs/screenshots/locker.png) |

---

## The skill we teach

Leo shared an article with convincing numbers, expert names and quotes. Some of it was made up by AI. Telling pupils "AI can be wrong" does not change what they do. So the game lets them **feel why it happens**, then **practise the check that catches it**:

1. **Spot it.** Find the numbers, names and quotes.
2. **Search it.** Look for them somewhere you trust.
3. **Then share it.** Or hold it, or ask someone.

Why "be the AI" works:

- The likelihood bars show that AI picks words because they sound likely, not because they are true. The most convincing options are often invented specifics.
- The pupil makes the fake themselves, so the check is the consequence of their own choices. Nobody is blamed: **Pip** gets it wrong, not the pupil.
- Some claims are true. We want calibrated trust, not "trust nothing".

## How to play

1. **Be the AI.** Fill four blanks in an article. Each option shows how likely an AI is to say it.
2. **Be Leo.** Your friend asks you to post your facts in the class chat. Tap claims to check them. You have 3 checks.
3. **Decide.** Post it, hold it, or ask someone.
4. **Reveal.** Stamps show what was true, made up or unsure. You earn up to 3 stars:
   - ★ **Your call matched what you found.** Hold if you found a fake. Post only after 2 or more checks that all came back found. Ask if you're still not sure. No checks, no star.
   - ★ **You checked a number, name or quote first.**
   - ★ **Nothing made-up was left unchecked.** If there were more made-up claims than checks, this star is earned when every check found one.

The landing page has a 60-second interactive tutorial that walks through all of this.

## Modes

| Mode | What it is |
|---|---|
| **Story** | 4 rounds per play from a library of 14: sleep, AI chatbots, goldfish, the Great Wall, octopuses, lightning, the Titanic, Harry Potter, Minecraft, the 100 m record, the first YouTube video, sharks and trees, Venus, bulls and red. Replays bring fresh rounds |
| **Daily round** | A new round every day, the same for the whole class. Streaks and a flame counter |
| **Class code** | A teacher makes a code. Everyone who types it plays the same rounds in the same order, with a live room leaderboard |
| **Online: AI vs Humans** | Host a room, players join by QR code or room code on any phone or laptop. About a third become **AIs** and write a convincing article. The rest are **Humans** who check one AI's article and decide. Roles swap every round, so everyone plays both sides. Live leaderboard and a podium with crowns. Nobody is knocked out. The host can add labelled practice bots to demo or play alone |
| **Round Maker** | Write your own round on anything (games, sport, music, animals), see a live preview, and share it by code or QR. A pop-culture example ("Is Minecraft good for your brain?") is built in |

## Rewards

Stars, 9 badges, 5 ranks from Rookie checker to Truth keeper, confetti on a perfect round, and **Pip's locker**: 26 looks (body colours, eye shapes, eye glows, headphones, a halo, a crown) unlocked by stars, badges and streaks. Drag the 3D Pip to spin it. Your Pip appears everywhere, including other players' screens online.

## Sound and voice

- **Character voices** (ElevenLabs): Pip, Leo and a guide speak at each step. The 19 lines are generated once by `scripts/make-voices.ts` and shipped as small MP3 files, so no API key ever reaches the browser.
- **Chiptune sound effects** made in code with the Web Audio API.
- **Sound is off by default**, so a classroom starts quiet. One button in the game bar turns voices and sounds on or off together.
- **Read aloud** on every screen uses the best voice on the device, one sentence at a time.

## Facts and sources

Every true claim links to a source (CDC, NIH, NASA, NOAA, Smithsonian, Guinness World Records, World Athletics, Britannica and others), shown on the reveal as "Check it yourself". A test fails if any true claim has no source. Made-up claims use invented names only and never put words in a real person's or brand's mouth.

## Progress is never lost

A story is saved after every move, in the browser only. Pressing Back or refreshing mid-round carries on where the pupil left off. A round can appear only once per game, so stars cannot be farmed by repeating one.

## Accessibility

Keyboard-only play, read aloud, easy-read mode, 3 text sizes, less-movement mode, no timers, no fail screen, colour never the only signal, focus moves to each new screen, Atkinson Hyperlegible body font. Automated axe scans run in the browser tests.

## Privacy and safety

- Solo and class modes send nothing anywhere. Only preferences and progress are saved, in the browser, and checked field by field on load.
- **Online rooms** store random nicknames (made by the server, never typed), Pip looks and scores in a Postgres database. Rooms are deleted after 6 hours. Player tokens are stored only as hashes.
- **Shared rounds** pass the same schema and kind-words checks as our own rounds, and block links, emails, phone numbers and emoji. They are shared by code only. There is no public list, so nothing a pupil makes is shown to strangers.

## Demo safety

The game works offline after the first visit (a small service worker caches it). Online mode wakes the database early and retries. Practice bots let one person demo AI vs Humans. See `DEMO.md` for the checklist and `docs/CODE_TOUR.md` for a plain-English tour of the code.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173 (online modes need DATABASE_URL in .env.local)
npm test             # unit tests (Vitest)
npm run e2e          # browser tests (Playwright, needs the dev server on :5180)
npm run lint && npm run typecheck && npm run build
node scripts/royale-smoke.mjs http://localhost:5180 12   # concurrent online test
```

## Architecture

```
  content/           rounds/*.json → schema.ts (zod) → loader.ts / catalog.ts
  (data)             share.ts (checks for pupil-made rounds) · templates.ts
                                         │ validated Round[]
                                         ▼
  core/              machine (reduce) · scoring · article · daily · rewards
  (pure TypeScript)  avatar · classCode · room · royale (reduceRoyale) · shuffle · summary
                     session (which rounds to play) · run (save and restore a game)
                     no React, no DOM, no timers, no Math.random
               ┌─────────────────────────┴─────────────────────────┐
               ▼                                                   ▼
  ui/  (React)                                        server/  (Vercel functions)
  landing · game · royale · maker · pixel             royaleService: row-locked transactions
  scene (canvas town) · a11y (speech, sound, voice)   roundsService: share codes
                                                       └──► Neon Postgres
```

**Dependency rule:** `ui → core ← content`, and `server → core`. ESLint enforces it: `core/` cannot import React, the UI, the content layer or zod, and cannot touch `window`, storage, timers or `Math.random`.

- **One pure reducer per game.** `reduce` runs solo play. `reduceRoyale` runs online rooms, on the server. Illegal moves return the same state.
- **Online consistency.** Every move runs in a database transaction that locks the room's row, applies `reduceRoyale` and saves the result. Simultaneous moves from many devices are applied one at a time, so everyone sees the same state. Phones poll every 1.5 seconds and ignore older versions.
- **Tested at scale.** Unit tests run a 100-player room. `scripts/royale-smoke.mjs` ran 12 and 40 simultaneous players against the live site with no lost moves.
- **Scoring is tested exhaustively.** Every article (81) × every check order (41) × every decision (3). The test proves no decision always wins, and that deciding from evidence beats any fixed habit.
- **Pixel art is code.** Sprites are text grids rendered as run-length SVG rects. The town is painted once to offscreen canvases, so each frame only copies a few layers.

## Add a round in 5 steps

1. Copy `src/content/rounds/01-sleep.json` to a new file, for example `07-sharks.json`.
2. Change the `id`, topic, intro, friend line and lesson.
3. Write 4 slots (claim, statistic, expert, quote). Each needs at least one made-up option and one true or unsure option. Use only made-up names for made-up claims.
4. Run `npm test`. The schema tells you exactly what to fix.
5. Add it to `src/content/catalog.ts` for online rooms (a test reminds you), then commit.

Pupils can also make rounds in the browser with the **Round Maker** and share them by code.

## Testing

- **Unit tests (Vitest):** core rules, exhaustive scoring, reducer transitions and illegal actions, streaks, badges, ranks, avatar unlocks, class codes, live room, the online royale reducer (roles, rotation, scoring, cheating, a 100-player room), content schema, share-safety checks, saved-data validation, read-aloud cleaning and voice choice.
- **Browser tests (Playwright):** full story, keyboard-only play, check limits, rapid repeat taps, back/forward/reload, blocked storage, phone and iPad layouts, reduced motion, teacher summary with a same-origin-only network check, settings, tutorial, locker, class codes, online rooms with several players, Round Maker sharing and axe accessibility scans.
- **Live smoke test:** concurrent players against the deployed API.
- **CI** runs lint, type check, unit tests with coverage and the build on every push.

## Working on this repo

See [CONTRIBUTING.md](CONTRIBUTING.md). Push a branch, open a pull request, and Vercel comments a preview link to test on any device. When CI passes, the pull request merges itself and the live site updates.

More docs: [code tour](docs/CODE_TOUR.md) · [demo checklist](DEMO.md) · [design decisions](DECISIONS.md) · [simulated playtest](docs/PLAYTEST_SIMULATED.md)

## How we used AI

We used Claude Code as a pair programmer throughout. Being honest about it:

| Used AI for | Owned by us |
|---|---|
| Scaffolding and config, first drafts of components and tests | The idea, the game design, the star rules and the architecture |
| Drafting round content | Reviewing every true claim before presenting |
| Code review passes and adversarial browser tests that tried to break the game | Deciding which findings were real and fixing them |
| Generating character voices with ElevenLabs, recording the demo video and screenshots with scripts | Casting and writing every voice line |

Pip, the town and all sprites are original and drawn in code for this project. Commits are small so the history shows how the game was built.

## Limitations and next steps

- Pip's likelihood bars are a simplified picture of how AI picks words. Real models are more complex, and some can search the web. That is why the habit we teach is *check*, not *never trust*.
- We have not tested with real pupils yet. We ran simulated persona walkthroughs with an AI agent (`docs/PLAYTEST_SIMULATED.md`) and fixed what they found, but that is not a substitute. Next: test with 12 to 15 year olds, including pupils with SEND, and measure whether they check before sharing a week later.
- Online rooms poll every 1.5 seconds. WebSockets would feel snappier for very large rooms.
- A moderated public library for pupil-made rounds, with teacher approval, is the safe next step before showing shared rounds to anyone without a code.

## Credits and licence

See [CREDITS.md](CREDITS.md). Code is under the [MIT licence](LICENSE).
