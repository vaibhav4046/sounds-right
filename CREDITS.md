# Credits

## Libraries

| Library | Use | Licence |
|---|---|---|
| React 18 | UI | MIT |
| Vite | Build and dev server | MIT |
| TypeScript | Language | Apache-2.0 |
| zod | Content schema | MIT |
| Vitest | Unit tests | MIT |
| Playwright | Browser tests, demo recording | Apache-2.0 |
| @axe-core/playwright | Accessibility scan in tests | MPL-2.0 |
| ESLint, typescript-eslint, Prettier | Code quality | MIT |
| @neondatabase/serverless | Database driver for online rooms and shared rounds | MIT |
| qrcode-generator | QR codes for joining rooms and sharing rounds | MIT |
| esbuild | Bundles the server functions | MIT |

## Fonts (self-hosted through Fontsource)

| Font | Use | Licence |
|---|---|---|
| Pixelify Sans | Headings and buttons | SIL Open Font License 1.1 |
| Atkinson Hyperlegible (Braille Institute) | Body text, chosen for readability | SIL Open Font License 1.1 |

## Art and media

- Pip, the town, Leo and every sprite are original, drawn as code in `src/ui/pixel` and `src/ui/scene` for this project.
- The gameplay video and screenshots were recorded from the game with `scripts/record-demo.mjs`.
- Character voices for Pip (voice "Laura"), Leo ("Will") and the guide ("Alice") were generated with ElevenLabs text to speech from lines we wrote (`src/ui/voice/lines.ts`).
- Sound effects are synthesised in code with the Web Audio API.
- No third-party images or music are used.

## Facts in the rounds

True claims are common, checkable facts (for example: teenagers need about 8 to 10 hours of sleep; octopuses have three hearts; the Great Wall is not visible to the naked eye from the Moon). Every made-up claim uses invented names only.
