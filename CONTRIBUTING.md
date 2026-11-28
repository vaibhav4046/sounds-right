# Contributing

## How to get a live test link for your change

1. **Push a branch to this repo. Do not fork.** Everyone on the team has write access.
   ```bash
   git switch -c my-change
   git push -u origin my-change
   ```
2. Open a pull request into `main`.
3. Vercel builds a **preview** of your branch and comments the link on the PR within about a minute. Open it on your phone or laptop to test. Online mode works in previews too.
4. CI runs lint, types, unit tests and the build. When it passes, the PR **merges itself** (squash) and deploys to https://sounds-right-pip.vercel.app.

Forks don't get previews, because a fork build could read the database secret.

## Before you push

```bash
git pull origin main
npm run lint && npm run typecheck && npx vitest run
```

## Rules that keep the game safe

- Game rules live in `src/core` and must stay pure: no React, no browser, no `Math.random`.
- True claims need a `source` link. Made-up claims use invented names only.
- Never use the words wrong, stupid, fail, idiot, dumb or liar in content.
- Write the PR title and description yourself. They become the commit message on `main`.
