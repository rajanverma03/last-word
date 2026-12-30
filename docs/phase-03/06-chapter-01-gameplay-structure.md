# Phase 03.06. Chapter 01 gameplay structure

**[P] A proposal, to be adjusted after the player tests.** It turns the [story](05-the-awakening-story-proposal.md) into one continuous sequence of three to five minutes, in one room and one seat.

## Overview

| # | Challenge | Player types | Letters and spaces | Time | The one new thing |
|---|---|---|---|---|---|
| 1 | Wake the terminal | WAKE | 4 | No limit | Typing the lit letter |
| 2 | Restore oxygen | RESTORE OXYGEN | 14 | 18 s | A deadline |
| 3 | Find the life sign | SCAN DECK 04 | 12 | 14 s | Numbers |
| 4 | Survive the cold | SEND HEAT TO STATION 03 | 23 | 20 s | A command on two lines |
| 5 | Make contact | WHO ARE YOU | 11 | 11 s | Someone types back |
| 6 | Hold the line | BOOST SIGNAL, then KEEP LINE OPEN | 12 + 14 | 18 s for both | Two commands on one clock |

Challenge 2 is the current prototype. The Phase 01 formula at 25 words a minute gives 8.2, 7.3, 12.5, 6.8 and 14.0 seconds for challenges 2 to 6. The proposed times start at about twice that and end at about 1.3 times. All need testing with players.

Rules that stay the same: a wrong key never removes progress, upper and lower case both work, Escape pauses, and the "no deadline" setting works throughout.

## 1. Wake the terminal

| | |
|---|---|
| Narrative purpose | Place the player. Show the unfinished sentence, DO NOT |
| Objective | Wake the terminal |
| Typing mechanic | Type the lit letter |
| Command | WAKE |
| Deadline | None |
| Environment | Each letter adds light: screen, keyboard, lamp, corridor |
| Success | Four correct letters |
| Failure | Not possible. After 8 seconds without a key, the lit key pulses more strongly |
| Reward | The room becomes visible, with the door at the end |
| Leads to | Start-up text reports that oxygen is falling |

## 2. Restore oxygen

| | |
|---|---|
| Narrative purpose | Make the danger personal |
| Objective | Get the air back before the reserve runs out |
| Typing mechanic | The same, under time |
| Command | RESTORE OXYGEN |
| Deadline | 18 s, shown by the column, bar and number. The room changes at half and at one fifth |
| Environment | Lamps die from the door towards the player, the window frosts, the fan slows |
| Success | Command finished in time |
| Failure | Light withdraws and the fan stops: LIFE SUPPORT LOST. Enter tries again from here |
| Reward | Light and air return. UNKNOWN LIFE SIGN, SEALED DECK 04 |
| Leads to | The oxygen column drops in double steps. Someone else is using it |

## 3. Find the life sign

| | |
|---|---|
| Narrative purpose | Turn relief into curiosity |
| Objective | Find out who is breathing |
| Typing mechanic | Numbers for the first time |
| Command | SCAN DECK 04 |
| Deadline | 14 s of scanner charge |
| Environment | One lamp comes on for each finished word, moving towards the door |
| Success | The last lamp reaches the door. Three knocks answer |
| Failure | The corridor goes dark: SCAN LOST. One knock. Try again from here |
| Reward | 1 PERSON. DOOR SEALED FROM: STATION 03 |
| Leads to | The scan has drained the heating |

## 4. Survive the cold

| | |
|---|---|
| Narrative purpose | Survival now has a cost to someone else |
| Objective | Keep the station from freezing |
| Typing mechanic | A longer command on two lines. See [the design](08-technical-risks-and-decisions.md#longer-commands) |
| Command | SEND HEAT TO STATION 03 |
| Deadline | 20 s, shown mainly by frost growing across the window |
| Environment | Frost, breath on the screen glass, colder light |
| Success | Frost draws back and warm light returns |
| Failure | Frost covers the glass: STATION 03 FROZEN. Try again from here |
| Reward | Warmth, and DECK 04 FALLING, -11 C |
| Leads to | A pause. Then the keyboard moves by itself: COLD |

## 5. Make contact

| | |
|---|---|
| Narrative purpose | The life sign becomes a person |
| Objective | Ask who they are before the signal fades |
| Typing mechanic | Nothing new to learn. The surprise is the reply |
| Command | WHO ARE YOU |
| Deadline | 11 s of signal. The text dims slightly but always stays readable |
| Environment | The room is quiet. Each correct letter makes the door lamp glow |
| Success | The question is sent |
| Failure | The signal drops: NO ANSWER. The knocks return and the player can ask again |
| Reward | The keys type SHIFT 214, the name on the note |
| Leads to | The reply uses the last of the power |

## 6. Hold the line

| | |
|---|---|
| Narrative purpose | The player now types for someone else |
| Objective | Keep the connection open until they finish |
| Typing mechanic | Two short commands on one clock. The second appears as soon as the first is done |
| Command | BOOST SIGNAL, KEEP LINE OPEN |
| Deadline | 18 s for both. The room gives up its light to the terminal |
| Environment | Fan, lamps and corridor go out one by one until only the screen and keyboard are lit |
| Success | Both commands finished |
| Failure | The screen fades on DO NOT and a cursor: LINE LOST. Try again from the first command |
| Reward | The keys finish the sentence: DO NOT LEAVE ME. One bolt opens |
| Leads to | Chapter 02, at the door |

## Pace

| Part | Length |
|---|---|
| Six challenges at the time limits, allowing 15 s for WAKE | About 1 min 36 s |
| Five story moments between them, 8 to 15 s each | About 40 to 75 s |
| Start-up and ending | About 40 s |
| **One clean run** | **About 3 to 3.5 min** |

A few retries bring it to about five minutes. Tension rises in 2, 4 and 6 and falls in 1, 3 and 5.

## Failure and retry

- Failure returns to the start of the current challenge, never the start of the chapter.
- One Enter restarts it, and typing is possible within three seconds.
- After two failures on the same challenge, offer more time. The player can refuse.
- Each failure shows one short line that fits the story.

Two Phase 01 ideas are left out: the one-key rescue and the three ship systems used as lives. Neither has been tested, and both add rules to a short chapter. Reconsider the rescue only if players say that failing feels sudden or unfair.

## At the end of the chapter

After success the prototype says PRESS ENTER TO PLAY AGAIN, which points backwards. The chapter should offer the next step first and replay second. Until Chapter 02 exists: "CHAPTER 02 IS NOT READY YET", then replay.

## What the player tests could change

| If players... | Then |
|---|---|
| Miss the first letter | Strengthen WAKE before anything else |
| Do not feel the deadline | Shorten challenge 2, not the later ones |
| Fail challenge 2 more than once | Lengthen every time |
| Do not notice the room | Put the room change closer to the terminal |
| Do not mention the door | Rework the reveal before building 3 to 6 |
