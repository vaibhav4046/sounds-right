# Code tour

Plain-English notes for explaining the code to mentors. Read the "60-second answers" first.

## 60-second answers

**"What does `reduce` do?"** (`src/core/machine.ts`)
It is the whole solo game in one pure function. It takes the current state, an action (like PICK or CHECK) and the rounds, and returns the next state. If an action is not allowed right now, for example checking a fourth claim or checking during writing, it returns the same state unchanged. Because it is pure, we test every rule without a browser.

**"How do the stars work?"** (`src/core/scoring.ts`)
Three rules. Star 1: your decision matched what your checks found. Hold if you found something made up, post only after two or more checks that all came back found, and ask if you are still unsure. No checks, no star. Star 2: your first check was a number, a name or a quote, and not a vague "not sure" line. Star 3: every made-up claim in your article was checked. One test runs every article, every check order and every decision (9,963 cases). It proves no decision always wins.

**"How does online mode stay consistent?"** (`server/royaleService.ts`, `src/core/royale.ts`)
Every move goes to one serverless function. It opens a database transaction, locks that room's row (`SELECT ... FOR UPDATE`), runs the pure `reduceRoyale` function, saves the result and commits. If 40 phones press a button at the same moment, the database applies them one at a time. Nobody's move is lost, and everyone sees the same state. Phones poll every 1.5 seconds and ignore anything older than what they already have.

**"Did AI write this?"**
We used Claude Code as a pair programmer and say exactly how in the README. We designed the game, the star rules and the architecture. Ask us about any file.

## Layers

| Folder | Job | Rule |
|---|---|---|
| `src/core/` | Game rules as pure functions | No React, no browser, no timers, no `Math.random`. ESLint enforces it |
| `src/content/` | Round data and the checks that guard it | zod schema, kind-words test, child-safety checks for shared rounds |
| `src/ui/` | React screens that show state and send actions | Screens hold no game rules |
| `server/` | Two serverless functions on Vercel | Uses the same core rules as the browser |

## core/ (one line each)

| File | What it does |
|---|---|
| `types.ts` | The shared shapes: Round, Slot, Option, GameState, Action |
| `machine.ts` | `reduce`: the solo game state machine. `checksLeft`, `currentRound` |
| `scoring.ts` | `scoreRound` (the 3 stars), `outcomeFor`, `verdictForKind`, `evidenceDecision` |
| `article.ts` | Builds the article from your picks. `countFabricated` |
| `shuffle.ts` | Seeded random and shuffle, so a seed always gives the same order |
| `daily.ts` | Today's round (same for the whole class) and story order |
| `rewards.ts` | Streaks, badges and ranks |
| `avatar.ts` | Pip's locker items and what unlocks them |
| `classCode.ts` | Class codes and their seeds |
| `room.ts` | Same-device live leaderboard and random safe nicknames |
| `royale.ts` | `reduceRoyale`: online AI vs Humans. Roles rotate, humans are spread across AI articles, points, practice bots |
| `summary.ts` | The teacher summary table and text |
| `session.ts` | Picks which rounds a game plays: 4 per story, the daily round, or a class code's set |
| `run.ts` | Saves a game after every move and restores it after Back or a refresh |

## content/

| File | What it does |
|---|---|
| `rounds/*.json` | The rounds. True claims carry a `source` link |
| `schema.ts` | zod rules: 4 slots, 3 to 4 options, one blank, a made-up and a true or unsure option per slot, no duplicate ids |
| `loader.ts` | Loads every round file for the app |
| `catalog.ts` | The same rounds for the server. A test checks both lists match |
| `share.ts` | Extra checks for pupil-made rounds: no links, emails, phone numbers or emoji |
| `templates.ts` | The Minecraft example and a blank round for the Round Maker |

## server/

| File | What it does |
|---|---|
| `royaleService.ts` | Create, join and play rooms. Row-locked transactions, hashed tokens, server-made nicknames, rooms deleted after 6 hours |
| `roundsService.ts` | Save a pupil-made round under a share code, and load it again |
| `handlers/*.ts` | Thin adapters for Vercel. `npm run build:api` bundles them into `api/` |

## Tests worth showing

- `src/core/scoring.exhaustive.test.ts`: every article × check order × decision.
- `src/core/royale.test.ts`: a 100-player room, roles rotating fairly, cheating attempts, host leaving, a solo host with bots.
- `scripts/royale-smoke.mjs`: 12 or 40 real players hitting the live server at the same moment.
- `tests/e2e/`: browser tests, including keyboard-only play, phone layouts and axe accessibility scans.
