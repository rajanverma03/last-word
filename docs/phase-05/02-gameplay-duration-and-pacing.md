# Phase 05.02. Gameplay length and pacing

**Target reached for a clean run at ordinary typing speeds: 3 min 10 s at 40 words a minute and 3 min 41 s at 25.** Phase 04 lasted 82 s in the same kind of scripted run. A very fast typist (92 WPM, no mistakes) finishes in 2 min 41 s, below the target. How long real players take is not known yet.

## How it was measured

`node tools/browser/duration.mjs` opens the release build in real Chrome, starts the chapter and presses keys at a steady speed with no mistakes. The clock is the game's own time from the first key to the end card. Nothing is skipped. MacBook Pro M4, macOS 27.3.1, Chrome 159, 30 December 2026. Numbers: [duration.json](data/duration.json).

| Scripted typing speed | Total | Story moments | Typing |
|---|---|---|---|
| 25 WPM | 220.5 s (3:41) | 135.2 s | 85.3 s |
| 40 WPM | 190.0 s (3:10) | 135.2 s | 54.8 s |
| 92 WPM | 161.4 s (2:41) | 135.2 s | 26.2 s |

**These are scripts, not people.** A script never reads, hesitates, misses a key, counts knocks or fails. All of those add time, and the Enter key can skip story moments that were already seen, which removes it.

## What each challenge is for

The six original challenges, their commands and their times are unchanged.

| Challenge | Time | Its own purpose | |
|---|---|---|---|
| WAKE | None | The first key. Typing works | Original |
| LIGHTS ON | None | The space key, with nothing at stake. Light walks down the corridor to Deck 04 | New |
| RESTORE OXYGEN | 18 s | The first deadline | Original |
| PUSH, PUSH AGAIN, KEEP PUSHING | 18 s | Rhythm. Every letter turns the fan and lifts the air | New |
| SCAN DECK 04 | 14 s | Curiosity. Numbers on the keyboard | Original |
| 2 1 4 | None | Listening. The command is not shown: the player counts the knocks | New |
| SEND HEAT TO STATION 03 | 20 s | A long command. The player saves themselves, and someone else gets cold | Original |
| WHO ARE YOU | 11 s | The shortest time. First contact | Original |
| OPEN LOG 214 | None | Memory. The number is hidden, and is written on the note on the desk | New |
| SEND HEAT TO DECK 04 | None | A cost. The player gives their own heat away | New |
| BOOST SIGNAL, KEEP LINE OPEN | 18 s | Two commands on one clock | Original |
| I AM HERE, STAY WITH ME | 10 s | Every letter adds 0.8 s. Typing literally keeps someone there | New |

Before, five of the six challenges asked for the same thing: type what is shown before the time ends. The new ones each ask for something else, and each one moves the story.

## What the new moments add to the story

- The knocks give a number. The number is on the note, and the stranger later says SHIFT 214.
- The crew log ends with DO NOT, and its entry is not finished. The chapter now opens, turns and closes on those two words.
- Sending heat to Deck 04 is what makes the power fail, so BOOST SIGNAL is now a result of the player's own act.

## Rules that kept it honest

- No typing was slowed down, and no time limit was made longer.
- Story moments that only wait were not added. In every added one, something new is said, heard or changed in the room.
- Someone who cannot hear the knocks sees a mark for each one. After two wrong keys, or 14 s without a key, a hidden letter is shown.

## If players find it too long

Cut in this order: LIGHTS ON with its short answer, then OPEN LOG 214 with the log. Everything is in `prototype/src/content/awakening.ts`. Do not cut the hand pump or STAY WITH ME: they carry the idea that typing keeps someone alive.
