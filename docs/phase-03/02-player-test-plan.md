# Phase 03.02. Player test plan

> **Withdrawn on 30 December 2026.** The studio decided to finish the game without the player sessions. None was ever held. This page is kept as a record, and `playtest.html` is no longer part of the game. See [Phase 07](../phase-07/01-the-end-of-the-story.md).

Five new players, one at a time, about 15 minutes each. The aim is to learn what a first-time player understands without help.

**Status: ready to run. No session has taken place.**

## Who to invite

Five people who have not seen the prototype, a video of it or these documents. Aim for:

- At least two who rarely play games
- A mix of slow and fast typists
- All comfortable reading short English phrases

If anyone is under 18, get a parent's permission first.

## Before the first session

1. Use the same Mac, screen, room and volume for all five. Plug the Mac in.
2. Start the prototype:

```bash
cd prototype
```

```bash
npm run dev
```

3. In Google Chrome, open the address it prints and add `/playtest.html`, normally `http://localhost:5173/playtest.html`.
4. Run one practice session with someone who already knows the game. It does not count. Then press **Delete all notes**.
5. Print five copies of the [observation sheet](03-player-observation-template.md).

Do not change the build between players. If a technical fault forces a change, note which players saw which version.

## What the prototype records for you

Opening the game from **Start player P1** to **P5** records each round: time to the first key, whether it was right, every mistake, result, time left, pauses and wait before retrying. It stays in that Chrome profile and nothing is sent anywhere. The player sees no difference. You only need to watch the person.

After each session, open `playtest.html` again and press **Copy as CSV**.

## Permission and privacy

Read this aloud and wait for a yes:

> "We are testing the game, not you. The game notes your key presses during the rounds. I will write notes under a number, not your name. You can stop at any time."

- Ask separately before recording screen, voice or face. If the answer is no, take notes only.
- Write P1 to P5 on the sheets. Do not collect names, contact details or ages.
- Keep recordings on the studio's computer and delete them when the findings are written.

## Session steps

| Step | What you do |
|---|---|
| 1. Set up | Press **Start player** for the right number. Make Chrome full screen. Wait for the STANDBY screen, then seat the player |
| 2. Explain | Say only: "You play with the keyboard. Escape pauses. Please think aloud if you can. I can't answer questions until the end." |
| 3. Play | Say "Start whenever you like." Sit to the side and stay silent |
| 4. Watch | Fill in the sheet. Note the time, what they did and what they said |
| 5. After the ending | Stay silent for 20 seconds. See whether they read the ending, look at the door or retry by themselves |
| 6. Stop | Allow up to three rounds, then ask the questions |
| 7. Close | Thank them and copy the recorded data |

**Do not** say "type", "command", "deadline" or "oxygen", point at the screen, or react to mistakes. If they ask for help, say "What would you try?" Step in only for a technical fault, and write it down.

## Questions

Ask in this order and write down their words.

1. What did you think was happening?
2. What were you supposed to do?
3. Was the typing target easy to understand?
4. Did you feel pressure as the deadline approached?
5. Did the environment react clearly to your actions?
6. Was anything confusing or frustrating?
7. What did you expect to happen after the ending?
8. Would you play another round to discover what is behind Deck 04?

Questions 3, 4, 5 and 8 can be answered with yes or no, so follow each with **"What makes you say that?"** Question 8 names Deck 04, so ask it last. Note first whether the player mentioned the door unprompted. That is stronger evidence than a yes.

Finish with: "If you could change one thing, what would it be?"

## Visual check: the active character

This supplies the missing score in the [visual review](01-visual-quality-review.md). Watch the first round. If the first key is right and pressed without searching, mark "found at once". Time to first key includes reading and reaching, so it is not a measure of the one-second target by itself. For a direct check, show [this screenshot](screenshots/05-key-down.jpg) for one second after the interview and ask "Which letter comes next?" The answer is X. The player has seen the game by then, so treat this as support for the first-round observation, not a replacement.

Proposed scoring, for the studio to confirm: found at once by 4 or 5 players is 2 points, by 2 or 3 is 1 point, by fewer is 0.

## How to read the results

Five players show where the problems are. They do not give reliable percentages. These limits are proposals.

| Finding | Action |
|---|---|
| A problem seen in 1 of 5 | Record it |
| Seen in 2 of 5 | Fix before Chapter 01 is final |
| Seen in 3 or more | Rethink that part before Phase 04 |

| Goal | Ready for Chapter 01 when |
|---|---|
| Understands the objective without help | 4 of 5 |
| First key is the right key | 4 of 5 |
| Understands why the round ended | 5 of 5 |
| Retries without help after failing | Everyone who fails |
| Mentions the life sign, door or Deck 04 unprompted | 3 of 5 |
| Wants to continue, with a reason | 4 of 5 |

Typing speed is not a goal and is not reported.
