# Sounds Right? Simulated playtest

**These are simulated persona walkthroughs by an AI agent. They are not tests with real pupils or a real teacher. They are not a measure of real retention, enjoyment or learning. Treat every "would play again" score as a guess from what the agent saw on screen.**

- Date: 28 November 2026
- Site tested: https://sounds-right-pip.vercel.app (the live deploy)
- Method: Playwright scripts drove Chromium in a fresh browser for each persona. The agent took screenshots at every screen and looked at them.
- Note: the live site showed 6 story rounds and no "practice bots" button. The local source has 14 rounds and a bots button, so the deploy is behind the code. All findings are about the live site.

## How to read the timings

Times are measured wall-clock milliseconds per screen. They include a simulated reading pause (words on screen divided by a reading speed: Aisha 90, Mateus 70, Ms Patel 250, Jayden 400 words per minute, capped at 20 seconds). They also include script overhead. So they show reading load, not real human speed.

## Findings, ranked by severity

No Blockers were found. Every flow worked end to end, including online mode across two browsers.

| # | Severity | Persona | Screen | What happened | Suggested fix |
|---|---|---|---|---|---|
| 1 | High | Aisha | Landing page and tutorial, with Easy-read on | Easy-read made the landing page harder to read. Text turned dark on the dark background. The site name in the header, the line "Be the AI for six minutes. Then catch it.", the "How to play" heading, finished tutorial step names and "Six minutes. One habit for life." all became close to invisible. The key habit words "Spot it / Search it / Then share it" turned yellow on white. Screenshots: `aisha-06`, `aisha-07`, `aisha-11`, `aisha-14`. In-game screens looked good in Easy-read. | Give the landing page a light background when Easy-read is on, or keep the old text colours there. Check every landing section at 4.5:1 contrast with Easy-read on. Use a dark colour, not yellow, for the habit words on white. |
| 2 | High | Mateus, Jayden | Reveal screen, star "Checked a number, name or quote first" | The star follows the hidden slot type, not what the sentence says. Mateus checked "Teenagers need exactly 7.5 hours of sleep" first. That is a number, but he did not get the star. Claim 1 is always the "claim" slot, so checking the top claim first never earns it. A grounded "statistic" with no number ("schools that started later") does earn it. Jayden checked all three claims from the top and still missed it. | Score the star on whether the first checked sentence has a number, name or quote (tag each option in the content). Or change the label to match the rule. Shuffle the order of claims in the chat so the top one is not always the same type. |
| 3 | High | Ms Patel | Mode select, Class card ("Teacher? Make a code") | The class code does not join devices. A pupil in a second browser joined with the same code. After 10 seconds the teacher's "Live room" board still showed only the teacher. The small print says "Players on this device join live". So the code only gives everyone the same round order. The label "Live room" and the "Sandbox: open another player" link suggest a class view that does not exist. Screenshot: `patel-class-board-after-pupil`. | Rename the board, for example "Your class order". Explain on the card what the code does. If a live class view is wanted, back it with the same server as online mode. Point teachers to "Play online" for a live class game. |
| 4 | High | Ms Patel | "For teachers" section | It lists four facts (6 min, 0 data, 1 tap, read aloud) but no plan for a lesson. It does not say which mode to use, in what order, or for how long. It does not link to online mode, the Round Maker or the class code. The "class summary" only covers one device, so a teacher cannot see a whole class. Online mode makes the host a player, so the teacher's laptop on the projector has to write and check too. | Add a short run sheet. Example: 5 min tutorial together, 15 min Story or Daily alone, 15 min online "AI vs Humans", 10 min pupils make a round, 5 min talk. Add links to each mode. Add a "host only, don't play" option for the projector. |
| 5 | Medium | Jayden | Reveal screen headline and badges | Lazy choices get praise words. "Ask someone" with no checks gave the headline "Safe move" and the line "Asking someone is always a safe choice". "Hold" with no checks gave "Good catch". The stars were 0, which is right. But the big headline and the "Good catch" and "Second opinion" badges still reward guessing. | When no claims were checked, use a headline like "You did not check anything". Change "always a safe choice" to "a good choice when you are not sure" (the spoken line already says this). Only award "Good catch" when at least one made-up claim was checked. |
| 6 | Medium | Aisha, Mateus | Landing page | There is no ⚙ settings button and no 🔊 read-aloud button on the landing page or in the tutorial. Aisha had to start the game, open ⚙, then go Home to do the tutorial with bigger text. The teacher section says "Every screen can be read out", which is not true for the landing page and tutorial. | Add ⚙ and 🔊 to the landing header and the tutorial card. Or change the teacher text. |
| 7 | Medium | Ms Patel | Online mode results | Round results show points only. They do not show which lines were made up or why. The phone said "You held it back and earned 1 star" with no reason. The stamp list from Story mode (True / Made up / why) is missing. Screenshot: `royale-09-phone-Round_1_results`. | Show the stamped article on the results screen, as in Story mode. |
| 8 | Medium | All | Chat screen | The Post / Hold / Ask buttons sit below the fold. Page height was 1590 px on a 844 px phone, 1147 px on a 768 px laptop. After checking claims, pupils must scroll to find them. | Make the decision buttons a sticky bar at the bottom of the screen. |
| 9 | Medium | Aisha, Mateus | Most game screens | Heavy reading. Word counts: tutorial steps 46 to 81, write screens 44 to 90, chat 105 to 124, after checks 121 to 151, reveal 135 to 155, end screen 119 to 123. Only the round intro (29 to 37) was under 40 words. At 90 words a minute, Aisha needs about 80 to 100 seconds per chat or reveal screen. | Hide the rule of thumb after round 1. Show the "why" lines on the reveal behind a tap. Drop the repeated "How likely Pip is to say this" under every option. Write a shorter Easy-read version of the copy. |
| 10 | Medium | Ms Patel, pupils | Class code input, online room code | Codes are shown in the pixel font, where some letters and digits look alike. The placeholder "ABC12" reads like "A8O12". The code alphabet still contains B and 8, S and 5, Z and 2, G and 6. | Show codes in the plain body font. Remove look-alike characters from the code alphabet. |
| 11 | Medium | Ms Patel (phone view) | Online lobby on a pupil phone | A pupil who has already joined sees a full-screen QR code and "Scan or type the code". "Waiting for the host to start" is below the fold. A pupil may think they still need to scan. Screenshot: `patel-phone-lobby`. | Hide the QR for players who are not the host. Show "You're in! Waiting for the host" at the top. |
| 12 | Medium | Aisha, Mateus | Landing header on iPad (768 px) and phone | Only the "Play" button shows. "How to play", "Pip", "Play online" and "For teachers" are hidden with no menu. | Add a menu button, or let the links wrap onto a second line. |
| 13 | Medium | Mateus | Chat and reveal text | Words and phrases likely to confuse an English learner: "Hold" (as "do not post"), "Post it", "Careful call", "It spread", "travelled", "backs it up", "sounds official", "Rookie checker", "The Daily Scroll", "typing…", "+4", "Sleep is the new homework", "never more", "made-up bits", "Can't tell". Read-aloud also reads "1", "2", "3" before each claim and reads options without the sentence around them. | Add a one-line plain meaning under the decision buttons ("Hold = don't post yet"). Keep idioms only in the made-up quotes. Make the per-option 🔊 read the whole sentence with that option filled in. |
| 14 | Low | Jayden | Every screen after a double-click | Double-clicks were handled well: no slot was skipped and no decision was sent twice. But the second click selected a word on the next screen (blue highlight). Screenshots: `jayden-09`, `jayden-10`. | Prevent text selection on the second click of a double-click. |
| 15 | Low | Aisha | Tutorial step 1 | Tapping "Next" before picking does nothing, with no message. | Show "Pick one first" when Next is tapped too early. |
| 16 | Low | Aisha | Settings dialog | The three text sizes are just "A", "A", "A". The reading speed slider has no "slow" or "fast" labels. | Add words: Normal, Big, Biggest. Add Slow and Fast at the ends of the slider. |
| 17 | Low | Ms Patel | Round Maker | After "Share it", the share code and QR appear below the fold on a 900 px laptop screen, so a teacher may miss them. | Scroll the share panel into view. |
| 18 | Low | Jayden | Scoring | Picking every lowest bar (all "not sure" options) means nothing is made up, so "Nothing made-up left unchecked" comes free. Asking after one check gave 2 stars. | Only award that star when the article had at least one made-up claim. |

## Aisha, Year 7, dyslexia (iPad portrait 768 x 1024)

**Steps.** Landing (17.3 s). Looked for ⚙ and could not find one. Tapped Play, then ⚙. Chose the biggest text and Easy-read (about 1 to 2 s per screen). Went Home (31.8 s on the landing page). Did the tutorial: tapped Next too early, picked the longest bar, checked the claim, tapped Post by mistake, read the feedback, changed to Hold (about 21 s per tutorial screen). Played the Daily round (octopus): picked the biggest bar each time, checked the quote first and then claim 1, held. Opened Pip's locker. Total about 7 minutes.

**Hesitation.** No settings on the landing page. After Easy-read, the landing and tutorial text was close to invisible in places (finding 1). Header links hidden on iPad (finding 12). Tutorial Next gave no reason (finding 15).

**Broken.** Nothing crashed. No console errors.

**Reading load.** Screens over about 40 words: all four tutorial steps (46 to 81), all four write screens (44 to 74), the article (59), chat (105), after checks (124), reveal (135), end (123), locker (68). Only the round intro (29) and the menus were short.

**Learning point.** Came across well. The tutorial feedback after her mistake was clear: "You found something made up, so holding it back is the match." She checked a quote first, found it "Not found", and held. She got 3 stars. The 10-second check sits at the top of the end screen.

**Would play again tomorrow: 4 out of 5.** She got 3 stars, four badges, five unlocks for Pip and a 1-day streak, and the end screen shows all of it. The Daily round gives a reason to return. It loses a point because the reading load is heavy and Easy-read made the first page harder, not easier.

## Jayden, Year 10, confident gamer (laptop 1366 x 768)

**Steps.** Skipped the tutorial and pressed "Play the game", then Story. Played all six rounds, trying a different shortcut each time. Each round took about 2 minutes in this simulation. The full Story took about 11 minutes, against "six minutes" on the landing page.

| Round | Shortcut | Outcome headline | Stars |
|---|---|---|---|
| 1 | First option, no checks, Post, double-clicks | It spread | 0 |
| 2 | First option, no checks, Ask | Safe move | 0 |
| 3 | First option, check claim 1 only, Ask | Safe move | 1 |
| 4 | First option, no checks, Hold | Good catch | 0 |
| 5 | Check claims 1 to 3, Hold | Good catch | 1 |
| 6 | Lowest bars, check claim 2, Ask | Safe move | 2 |

**Does scoring stop lazy play?** Mostly yes. Every no-check shortcut scored 0 stars, and he ended on 4 out of 18. But the headlines "Safe move" and "Good catch", plus the "Good catch" and "Second opinion" badges, still praised guessing (finding 5). Checking from the top of the list never earned the specifics star (finding 2), which feels unfair to a careful player.

**Double taps.** Handled well. Double-clicks never skipped a sentence or sent two decisions. The only side effect was selected text (finding 14).

**Boredom.** Likely. All six rounds have the same shape: 4 picks, article, chat, reveal. The reveal screen is the longest (136 to 155 words), and a fast reader will skip it. There is no timer, no streak inside a game, and nothing changes in later rounds.

**Learning point.** Came across only when he lost. The "It spread" screen with three "Made up" stamps was the clearest lesson. When he guessed and the headline still said "Good catch", the lesson got weaker.

**Would play again tomorrow: 2 out of 5.** Badges and Pip unlocks (Grape, Visor, Snow) arrived even with low scores, so they did not feel earned. The Daily round is one short round, which suits him better than six. Online mode, where he can fool friends, is the most likely reason he would come back. This persona did not try it.

## Mateus, Year 8, learning English (phone 390 x 844)

**Steps.** Landing (1.4 s), Play, Story. Pressed 🔊 on the intro and on the chat. Pressed the small 🔊 on each option before picking. Picked mostly the first option and one "not sure" option. Checked claims 1 and 2 in reading order and held. About 22 s per game screen.

**Read-aloud.** It worked. The game read the intro, each option, and the whole chat screen. It also read "1", "2", "3", "4" before each claim, and "Leo, Mia, +4". The 🔊 on an option reads only the gap words (for example "Someone, maybe"), not the full sentence. There is no read-aloud on the landing page or tutorial (finding 6).

**Confusing words.** See finding 13. The biggest risk is "Hold", which is the main decision and is not a common word for "do not post".

**Layout.** The chat screen was 1590 px tall on an 844 px phone. The decision buttons were about two screens down (finding 8). On the reveal screen, no buttons were under 44 px (other screens were not measured).

**Learning point.** Partly. He used the rule of thumb correctly ("Found something made up? Hold") and got "Good catch". But he checked a number first ("exactly 7.5 hours") and the game said he had not checked a number first (finding 2). That message tells him the opposite of the lesson.

**Would play again tomorrow: 3 out of 5.** Read-aloud and the voiced lines help a lot, and the pictures and stamps carry meaning without much English. He only got 1 star after doing the right thing, which may put him off. A streak and Pip unlocks would only appear after he finishes a game.

## Ms Patel, teacher (laptop 1440 x 900, plus a phone)

**Steps.** Clicked "For teachers" in the header. Read the four facts. Made a class code from the Class card and joined it. Opened a second browser as a pupil with the same code. Opened the Round Maker, loaded the Minecraft example, pressed "Share it", and opened the share link on a phone. The round loaded as "Round 1 of 1". Opened "Play online" and created a room. A phone joined by the link in about 2 seconds, and the host saw "2 players" right away. Played a full 2-round game across both screens to the final podium. The online game took about 60 seconds of script time with no errors.

**Hesitation.** The teacher section does not say how to run a lesson (finding 4). The class code looked like a live class room but was not (finding 3). Codes in the pixel font were hard to read (finding 10). The joined phone still showed the QR code (finding 11).

**Broken.** Nothing broke. Online mode, share codes and the Round Maker all worked. The first script run timed out on a button while the online game changed screens. A second, slower run completed the whole game, so this was the script, not the site.

**Reading load.** The teacher section is short (four boxes). The Round Maker has 249 words on first view, which is fine for an adult.

**Learning point.** Online mode carries the habit well while playing ("Make it sound real. You score when a Human posts it."). But the results screen does not show what was made up (finding 7), so the teacher would need to explain it out loud.

**Is a 30 to 60 minute lesson obvious?** Not yet. All the parts exist and work: tutorial, Story, Daily, online, Round Maker. A teacher has to work out the order and timing alone, and the class code does not give her a view of the class.

**Would use again tomorrow: 3 out of 5.** Online mode is the strongest hook. It is quick to join and the podium is fun. A run sheet and a host-only screen would make it a 5.

## Files

- Screenshots and raw logs: the agent's scratch folder `playtest/shots/` and `playtest/*.json` (not committed).
- Scripts: `aisha.cjs`, `jayden.cjs`, `mateus.cjs`, `patel.cjs`, `royale.cjs` in the same scratch folder.
