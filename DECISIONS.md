# Decisions

Short notes on the choices that shaped the game.

**D1. The pupil plays the AI first.** None of Beat Modules' 11 games teaches *why* AI invents things. Making the fake yourself turns the check into the consequence of your own choices.

**D2. No live AI.** A fixed, hand-checked set of rounds is safe for under-16s, works offline, costs nothing and makes every outcome teachable.

**D3. Likelihood is independent of truth.** Every round has at least one slot where the most likely option is true, so "highest bar = fake" is never a rule a pupil can learn instead of checking. A test enforces this.

**D4. Pure core, thin UI.** All rules live in `src/core` as pure functions behind one reducer. ESLint blocks React, the DOM, timers and `Math.random` there. This makes the rules testable without a browser.

**D5. Star 1 rewards evidence, not caution.** The first version gave a star to "Ask" every time, which made it the best move whatever you found. A simulation of every article, check order and decision showed it. Now the decision must match the evidence: hold after finding a fake, post only after 2 or more checks all found, ask when unsure. No checks, no star. An exhaustive test proves no decision dominates.

**D6. No timers, no fail state.** Pip fails, not the pupil. This is a design choice for pupils with SEND, not a claim from pupil testing.

**D7. Daily rounds and class codes without a server.** Both use a seed (the date or the code), so every pupil gets the same rounds with no accounts and no data leaving the device.

**D8. Rewards that point back to the skill.** Badges and Pip's locker unlocks come from stars, streaks and badges like "Specifics first" and "Good catch", so the rewards celebrate checking, not speed.

**D9. Only preferences and progress are stored.** Saved data is validated field by field on load, so a corrupted save can never break the game.
