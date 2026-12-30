# Player test: facilitator guide, Chapter 01

> **Withdrawn on 30 December 2026.** The studio decided to finish the game without the player sessions. None was ever held. This page is kept as a record, and `playtest.html` is no longer part of the game. See [Phase 07](../../phase-07/01-the-end-of-the-story.md).

Updates the [Phase 03 plan](../../phase-03/02-player-test-plan.md) for the finished chapter. Where the two differ, use this one. Five new players, one at a time, about 20 minutes each.

## Before the first player

1. Same Mac, plugged in, same room, same volume, headphones or speakers the same for everyone.
2. Start the release build:

```bash
cd prototype && npm install && npm run build && npm run preview
```

3. In Google Chrome, open http://localhost:4173/playtest.html. Press **Delete all notes** once, before player 1 only.
4. Print five [observation sheets](observation-sheet.md).
5. Do not show the trailer or the gameplay video to anyone who will play.

Invite people who have not seen the game, a video of it or these documents. At least two should rarely play games. Mix slow and fast typists. For anyone under 18, get a parent's permission first.

## With each player

| Step | Do |
|---|---|
| 1. Permission | Read aloud: "We are testing the game, not you. The game notes your key presses. I write notes under a number, not your name. You can stop at any time." Wait for a yes. Ask separately before recording screen, voice or face |
| 2. Start | Press **Start player P1** (then P2 and so on). Full screen. Wait for the title, then seat the player |
| 3. Explain | Say only: "You play with the keyboard. Escape pauses. Please think aloud if you can. I can't answer questions until the end." |
| 4. Watch | Stay silent and fill in the sheet. If asked for help: "What would you try?" |
| 5. End card | Stay silent for 20 seconds |
| 6. Ask | The questions on the sheet, in order. Write their words, not your summary |
| 7. Save | Open playtest.html, press **Copy as CSV**, paste into a file named with the player's number |

**Do not** say "type", "count", "command", "deadline" or "oxygen", point at the screen, or react to mistakes.

## New in this version, and worth watching

| Moment | The question it answers |
|---|---|
| LIGHTS ON | Do they press Space without stopping? |
| The hand pump | Do they notice that each letter lifts the air? |
| The knocks | Do they understand that they must count? How long does it take? How many need the answer given away? |
| OPEN LOG ??? | Do they remember 214, or look at the note? |
| SEND HEAT TO DECK 04 | Do they notice that they are giving their own heat away? |
| STAY WITH ME | Do they notice that typing holds the line? |
| Story moments | Do they read, or press Enter to skip? |

Write down the clock time of the first key and of the end card. The difference is the real length of the chapter, which no script can measure.

## Reading the results

| Seen in | Do |
|---|---|
| 1 of 5 | Record it |
| 2 of 5 | Fix before release |
| 3 or more | Rethink that part |

| Goal | Enough when |
|---|---|
| Says what the player character needs, without help | 4 of 5 |
| First key is the right key | 4 of 5 |
| Names the deadline or the threat | 4 of 5 |
| Solves the knocks without the answer being given away | 3 of 5 |
| Retries without help after failing | Everyone who fails |
| Finishes the chapter | 4 of 5 |
| Mentions the person on Deck 04 unprompted | 4 of 5 |
| Wants to play another chapter, with a reason | 4 of 5 |

Five players show where the problems are. They do not give percentages. Copy each sheet into its own column of [the results](../03-player-validation-results.md), and keep what one person said apart from what several did.
