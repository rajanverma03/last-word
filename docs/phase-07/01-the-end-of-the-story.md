# Phase 07. The end of the story, and the finished game

**LAST WORD is complete.** Chapter 02, DECK 04, ends the story with a choice the player types and two endings. This was the last planned phase.

*This page tells the whole ending.*

![The door of Deck 04, open](images/door.jpg)

## Decisions

The studio asked on 30 December 2026 to drop the five player sessions, go straight on and finish in as few phases as possible.

| Decision | Reason |
|---|---|
| The player sessions are withdrawn. None was held | The studio's decision. The session page and its timing notes are gone from the game, and the old plans are marked |
| One phase and one last chapter | Chapter 01 leaves one question open: the note says do not open, the voice says do not leave. One chapter can answer it |
| Same room | It is the best thing in the game. The new picture is the door itself, which opens |
| Two endings, reached by typing | The title promises that the player has the last word |
| The choice has no clock | It is a decision, not a test of speed |
| After an ending, Enter goes back to the choice | Nobody has to replay the game to see the other one |
| The place is saved in the browser | The game now takes too long for one lost tab to cost everything |

## The answer

Both messages were true. The hull of Deck 04 is open. Shift 214 heard the knocking, wrote the note, went down to close it and asked to be locked in. Shift 215 locked the door. The player is shift 215.

Help is 5 hours away. The air lasts 9 hours for one person and 4 for two.

## Chapter 02 as built

| Step | What happens | Player types | Time |
|---|---|---|---|
| Dark | The door, one bolt left. MAIN POWER GONE | | |
| 1. Power | Fan, lamps and corridor come back in steps | START BACKUP CELL | No limit |
| 2. Vents | Deck 04 loses air and the station feeds it. The column falls | SHUT VENT 1, 2, 3 | 20 s for all |
| 3. Ask | The keys write I HEAR YOU | WHY ARE YOU THERE | 14 s |
| 4. Repair | READ THE REST. The view moves to the note, which has the missing letters | D? N?T ?P?N 0? | No limit |
| The truth | I WROTE THE NOTE. THE HULL IS OPEN. I CAN CLOSE IT. LOCK ME IN. Then: DOOR LOCKED BY SHIFT 215. THAT IS YOU | | |
| 5. Memory | NOT YOUR FAULT | I REMEMBER NOW | No limit |
| 6. The call | One sentence typed by two people. Their keys move by themselves | CAN *ANYONE* HEAR *US*, WE *ARE* TWO | 22 s |
| Answered | HELP IN 5 HOURS. Then they write DO NOT OPEN IT | | |
| 7. The choice | Both commands on screen, the same size | OPEN THE DOOR or LEAVE IT SHUT | No limit |

| OPEN THE DOOR | LEAVE IT SHUT |
|---|---|
| PULL, PULL HARDER, DO NOT STOP: each word frees the bolt a little | They write DO NOT BE SORRY. The player answers YOU SAVED ME |
| The door slides open. Someone stands in the light of the broken hull | The knocks slow down |
| DO NOT LET GO. I HAVE YOU, HOLD ON TO ME: each letter gives time back | GOODBYE, answered with GOODBYE. Each letter puts out a light |
| AIR IN USE BY: 2. The first word they type at this keyboard is HELLO | AIR IN USE BY: 1. Help arrives. CREW FOUND: 1 |
| Five hours later: YOU BOTH BREATHED SLOWLY. CREW FOUND: 2 | |
| **The last word was HELLO** | **The last word was GOODBYE** |

## New ways to type

The exact rules are in [05](../research/05-ux-interaction-analysis.md).

- **Choice.** The first letter decides. Two wrong keys in a row give the choice back.
- **Shared sentence.** The other person types some words. Keys pressed meanwhile are not mistakes.
- **Missing letters.** Single letters are hidden and can be read in the room.

## The whole game

- Chapter 01 leads into Chapter 02.
- The title goes on from the last command. Once Chapter 01 is done, 1 and 2 pick a chapter.
- Restart in the menu goes to the start of the current chapter.
- Pages opened at a step for review never change a saved game.
- Screen readers hear the choice, the missing letters and both endings.

## How it is built

| Part | Change |
|---|---|
| `src/content/deck04.ts`, `story.ts` | The chapter, and both chapters joined |
| `src/core/` | Choice, shared words, gaps, steps that branch, chapters that lead on. Still no DOM and no rendering |
| `src/ui/progress.ts` | The saved place |
| `tools/build-room.mjs` | Door in two moving halves, the torn room behind it and the person |
| `room.wgsl`, `room.as` | The slide, and the cold light through the open door |
| `tools/build-audio.mjs` | Two new sounds: the door opening and shutting |

No dependency was added. The room has 128,305 triangles, under the limit of 150,000.

## Checks

30 December 2026, MacBook Pro M4, macOS 27.3.1, Google Chrome 159. Scripts pressed the keys.

| Check | Result |
|---|---|
| Rule tests | 152 passed. 34 are new, and the one about the player session notes is gone |
| Scripted Chrome checks | 26 passed, no console messages. One of them plays the whole game with both endings |
| Length, script without mistakes, up to the first ending | 5 min 18 s at 92 words a minute, 6 min 15 s at 40, 7 min 15 s at 25. A person needs longer |
| Sound output, both endings, each timed challenge failed once | 11 passed. No clipping, peak -1.0 dB, -16.5 LUFS, 72 different sounds |
| Frame rate, whole game | 120 FPS at 1920 x 1080, 1366 x 768 and 1920 x 1080 at 2x. One late frame of 50 ms in the 2x run, none in the others |
| Key press to frame, 95% | 32 ms in all three runs, in 8 ms steps |
| Memory over five replays | Page memory 4.3 to 4.5 MB, scene memory unchanged |
| Time until playable, 50 Mbps, empty cache | 3.4 s, 7.3 MB |

The sound check ran before two last corrections: old words stayed on the screen under new ones in two scenes, and the last card counted the endings one frame late. Neither touches sound.

**Not checked:** nobody has listened to the sound, and no player has tried the game. How hard it is, how clear the choice is and how the ending feels are therefore the studio's own judgement.

## Videos

In `artifacts/phase-07/video/` on the studio's Mac. A script plays in both.

| Video | Length | Contents |
|---|---|---|
| `last-word-trailer.mp4` | 1:49, 1080p60 | Both chapters. Stops as the door begins to open |
| `last-word-full-gameplay-1080p60.mp4` | 8:05, 1080p60 | The whole game and both endings, with the game's own sound |

## Open

- The Rive splash screen at the start needs a paid Rive plan to go away.
- The game is online at https://last-word-two.vercel.app since 31 December 2026. A push to GitHub does not update it. Run `vercel deploy --prod` in `prototype/`.
- The game is public on https://rajanverma03.itch.io/last-word since 31 December 2026, free and without payments. `npm run build:itch` makes `artifacts/last-word-itch.zip`, which is uploaded by hand. That build uses relative paths, and the game takes the keyboard focus when it runs inside another page. The page says that the graphics, sound, text and code were made with generative AI, because itch.io asks for it.
- The studio chose the licence on 31 December 2026: MIT for the program code, all rights reserved for the game itself. The reason is that others can read and reuse the code, while nobody may republish the game. See [LICENSE.md](../../LICENSE.md).

Data: [length](data/duration.json), [sound](data/audio-check.json), [performance](data/performance.json).
