# Demo checklist

A 3 to 4 minute demo that cannot fail on stage.

## 10 minutes before

1. Open **https://sounds-right-pip.vercel.app** on the presenting laptop. Play one tutorial step so the game is cached for offline use.
2. Open **#royale**, press **Create room**, then **Add 3 practice bots**. Leave the tab open. This also wakes the database.
3. Keep the backup ready in a second tab: `public/media/gameplay.mp4` (or the landing page's "Watch a round" video).
4. Plan B for no internet: run `npm run build && npx vite preview` on the laptop. Story, Daily, Class code, the tutorial, the locker and the Round Maker preview all work offline. Online rooms and sharing need internet.
5. Turn the laptop volume up for Pip's voice, or press 🔈 in the game bar to mute it.

## The demo (lead with "be the AI")

1. **Hook (20 s).** "Leo, 15, shared an article with convincing numbers and expert quotes. Some of it was made up by AI. Telling teens 'AI can be wrong' doesn't change what they do. So for six minutes, you are the AI."
2. **Be the AI (60 s).** Play Story round 1. Point at the bars: "Pip picks words because they sound likely, not because they're true." Pick the exact statistic. Show that "I'm not sure" has the shortest bar.
3. **Check (45 s).** Spend checks on the number, the expert, then one true claim, so the audience sees 🔍 Not found **and** ✅ Found. Hold.
4. **Reveal (30 s).** Stamps land. Read the star rule: "Your call matched what you found." Point at "Check it yourself" source links.
5. **Online (30 s).** Switch to the room with bots. Start. Show roles: "Some players are AIs, everyone else is Human. Roles swap every round." Show the leaderboard.
6. **Close (15 s).** End card: Spot it. Search it. Then share it.

## Lines to keep honest

- "Ofcom found 4 in 10 teenage AI users would trust an AI-written article as much as or more than a human one." (Base: teenage AI users, not all teens.)
- "Pip's bars are a simplified picture of how AI picks words."
- "We haven't tested with pupils yet. We ran simulated persona walkthroughs and fixed what they found." Never say pupils tested it.
- If asked about AI: "We used AI coding tools as a pair programmer. Ask us about any file."
