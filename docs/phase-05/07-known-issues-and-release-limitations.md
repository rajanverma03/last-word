# Phase 05.07. Known issues and release limitations

> **Withdrawn on 30 December 2026.** The studio decided to finish the game without the player sessions. None was ever held. This page is kept as a record, and `playtest.html` is no longer part of the game. See [Phase 07](../phase-07/01-the-end-of-the-story.md).

## For the studio to do or decide

| # | Issue | Effect | What closes it |
|---|---|---|---|
| 1 | Nobody has heard the game or the videos | Balance may be wrong on real speakers | Play the chapter and both videos once on a laptop and once on headphones. Levels are in `src/audio/mix.ts` |
| 2 | No results from the five player sessions | Difficulty, clarity, fun and real length are unknown | Hold them with the [guide](player-test/facilitator-guide.md), or send the sheets if they were held |
| 3 | The Rive splash shows at the start | It covers part of the title for a few seconds | A paid Rive plan and one new build. See [polish](05-final-visual-and-technical-polish.md#the-rive-splash) |
| 4 | A very fast, perfect typist finishes in under 3 minutes | 2 min 41 s at 92 WPM | Nothing, unless players say it is short |

## Limits of the new parts

| # | Limit |
|---|---|
| 5 | The knocks and the log number are the first tasks where the answer is not on the screen. Someone may not understand them. The answer appears after two wrong keys or 14 s, and no time limit runs |
| 6 | The number 214 is on the note, but the note is small. That is why the answer also appears by itself |
| 7 | Bluetooth headphones add their own delay between key and sound. The game cannot remove it |

## Technical limits

| # | Limit |
|---|---|
| 8 | Measured on one fast Mac. No slower computer, Windows computer or 4K screen was tested |
| 9 | Google Chrome on a desktop only, as decided |
| 10 | Rive GPU Canvas is experimental. The runtime is pinned to 2.61.0 |
| 11 | Screen reader text is tested as text. It has not been heard with a screen reader |
| 12 | Progress is not saved. Closing the page starts the chapter again. Settings are saved |
| 13 | The oxygen pipe crosses the edge of the Deck 04 door in the ending shot |
| 14 | Small terminal labels are softer than the commands on Retina |

## Videos

| # | Limit |
|---|---|
| 15 | A script pressed the keys. Do not call either video a person playing |
| 16 | They are only on this Mac, outside git. Make a copy |
| 17 | The full gameplay video starts after the Rive splash and shows no failure. The trailer shows one |
| 18 | They give the story away. Do not show them to test players |

## Licences

| Item | Terms |
|---|---|
| Rive runtime 2.61.0 | MIT |
| Rive CLI and signing | Rive's terms, free plan, 50 signed builds a month |
| Saira Condensed, Martian Mono | SIL Open Font License |
| Vite, TypeScript | MIT, Apache 2.0. Only used for building |
| Model, textures, all sounds, trailer music, story, code | Made for this project |

No material from HOT KEYS is used.
