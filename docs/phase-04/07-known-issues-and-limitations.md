# Phase 04.07. Known issues and limitations

## For the studio to decide or do

| # | Issue | Effect | What would close it |
|---|---|---|---|
| 1 | No player session has been recorded. The [Phase 03 results](../phase-03/04-player-test-results.md) are still pending | Times, difficulty, clarity and length are untested with people | Five sessions with the [test plan](../phase-03/02-player-test-plan.md) and `playtest.html` |
| 2 | The Rive splash shows at the start | It covers part of the title for a few seconds | A paid Rive plan and one new signed build. It must not be removed any other way |
| 3 | Nobody has judged the sound by ear | Balance may be wrong on real speakers | Listen once on a laptop and once on headphones. Levels are in `mix.ts` |
| 4 | A clean run lasts 1.5 to 2 minutes, shorter than the planned 3 to 5 | The chapter may feel short | Watch players first |

## Technical limits

| # | Limit |
|---|---|
| 5 | Measured on one fast Mac. No slower computer and no Windows computer has been tested |
| 6 | Chrome on a desktop only, as decided. Other browsers get no check and no message unless WebGL 2 is missing |
| 7 | Small text on the terminal is softer than page text on Retina, because the scene is drawn at up to 3.7 million pixels. Commands are not affected |
| 8 | Screen reader text is written and tested as text. It has not been heard with VoiceOver |
| 9 | Letters are A to Z, digits and common punctuation. Accented letters have no key in the model |
| 10 | Rive GPU Canvas is experimental. The runtime is pinned to 2.61.0, and an update needs the full browser test |
| 11 | Progress is not saved. Closing the page restarts the chapter. Settings are saved |
| 12 | The camera cannot leave the seat, because unseen sides of objects are left out of the model |
| 13 | The oxygen pipe crosses the edge of the Deck 04 door in the ending shot |

## Outside services and licences

| Item | Licence or terms |
|---|---|
| Rive runtime 2.61.0 | MIT |
| Rive CLI and signing | Rive's terms. Needs an account. 50 signed builds a month on this plan |
| Saira Condensed, Martian Mono | SIL Open Font License |
| Vite, TypeScript | MIT, Apache 2.0. Only used for building |
| Model, textures, sounds, story, code | Made for this project |

No material from HOT KEYS is used.
