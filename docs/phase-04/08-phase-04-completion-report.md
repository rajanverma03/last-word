# Phase 04 completion report

**Chapter 01, THE AWAKENING, is complete and playable from the title to the end card, and is ready for review.** Chapter 02 has not been started.

![All screens](screenshots/00-overview.jpg)

[Recording of a full run](chapter-01.mp4), 2 minutes, no sound, with one failure and retry.

## Run it

Needs Node 22.18 or newer and Google Chrome on a desktop computer.

```bash
cd "/Users/vayustudio/Desktop/LAST WORD/prototype" && npm install && npm run build && npm run preview
```

Open http://localhost:4173.

## Play it

1. Press any key. The first word, WAKE, has no time limit.
2. Type the command on the ship's screen. The amber block is the next letter, and the same key is lit on the keyboard. Capitals do not matter.
3. Let one challenge run out to see the failure, then press Enter.
4. Watch the keyboard when it types by itself.
5. After the end card, Enter plays again. Escape opens the settings at any time.

To jump to one place, add `?debug&from=` and a step name: `oxygen`, `scan`, `heat`, `contact`, `line` or `ending`.

## Implemented

Six typed challenges, five story moments, opening, ending, end card and replay. Failure and retry for all five timed challenges. Commands of two lines. Settings menu. New soundscape. New room parts, ice, camera and light for each encounter. See [story and gameplay](02-chapter-01-story-and-gameplay.md).

## Preserved and changed

The renderer, Rive-first structure, typing rules, recovery and playtest notes were kept. The main changes are chapter data instead of one round, and light, words and sound moved into separate tested files. Reasons are in the [implementation summary](01-implementation-summary.md). No dependency was added.

## Results

| | Result |
|---|---|
| Rule tests | 93 of 93 pass |
| Scripted checks in Chrome | 20 of 20 pass |
| Frame rate, full chapter | 120 FPS at 1920 x 1080, 1440 x 900, 1366 x 768 and 1080p Retina |
| Key press to changed frame, 95% | 24 ms at 1080p, 40 ms on Retina. Target 50 |
| Playable at 50 Mbps | 3.3 s |
| Detail | 122,223 triangles. Limit 150,000 |
| Memory | Levels off over 5 replays |

Measured on one MacBook Pro M4 with Chrome 159 on 30 December 2026. See [tests](06-test-results.md) and [performance](05-performance-and-optimization.md).

## Acceptance

| # | Criterion | State |
|---|---|---|
| 1 | Playable from start to end | Met |
| 2 | Polished opening | Met. The Rive splash covers part of it |
| 3 | Typing is part of the environment | Met |
| 4 | All planned encounters | Met |
| 5 | Success, failure and retry | Met |
| 6 | Story progresses through play | Met |
| 7 | Real ending with a hook | Met |
| 8 | Rive and renderer work together reliably | Met on this Mac |
| 9 | Long commands readable | Met |
| 10 | Typing feedback measured and optimised | Met |
| 11 | Appropriate sound | Built and measured. **Not judged by ear** |
| 12 | Interface and accessibility | Met, except that no screen reader was tried |
| 13 | Performance in Chrome | Met on this Mac |
| 14 | Tests documented accurately | Met |
| 15 | Earlier work preserved | Met |
| 16 | Documentation and run instructions | Met |

"Met" is my own assessment. The studio's review decides.

## Remaining issues

1. **No player session is recorded.** The [five sessions](../phase-03/02-player-test-plan.md) are the most useful next step.
2. **The sound needs a listen** on speakers and headphones.
3. **The Rive splash** needs a paid Rive plan to go away.
4. **The chapter is short:** 82 to 98 seconds for a scripted run without mistakes, against a plan of 3 to 5 minutes.

The full list, with outside services and licences, is in [known issues](07-known-issues-and-limitations.md).

## Git

Everything is on the local branch `phase-04`. `main` holds the Phase 03 state. Nothing was pushed anywhere.
