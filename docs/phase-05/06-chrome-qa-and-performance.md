# Phase 05.06. Chrome QA and performance

**On this Mac the chapter runs at 120 FPS at every tested size, and a key press shows within the 50 ms target.** All automatic checks pass on the release build.

30 December 2026. MacBook Pro M4, 16 GB, macOS 27.3.1, plugged in, built-in 120 Hz display. Google Chrome 159, new empty profile, visible window. Rive runtime 2.61.0. Page sizes are emulated by Chrome.

**Every run was a script pressing keys.** No person has tested this version.

## Checks

| Check | Result |
|---|---|
| `npm install`, `npm run build`, `npm run preview` | Work |
| Rule tests, `npm test` | 111 passed, 0 failed |
| Scripted Chrome checks, `npm run test:browser` | 22 passed, 0 failed, no console messages |
| Full run, title to end card, no mistakes | 161 s, complete |
| Sound output, `listen.mjs` | 11 passed, 0 failed. [Details](01-audio-design-and-implementation.md) |
| Length at three speeds, `duration.mjs` | 161, 190 and 220 s. [Details](02-gameplay-duration-and-pacing.md) |
| Both videos played to the end | Yes, no dropped frames. [Details](04-video-production-and-editing.md) |
| 34 screens at 1920 x 1080 | Looked at, correct. [Picture](screenshots/00-overview.jpg) |
| 1366 x 768 with reduced motion, 1440 x 900 | Looked at, readable. [Picture](screenshots/35-smaller-screens.jpg) |

New among the Chrome checks: hidden numbers show as question marks and are given away after two misses, and letters put time back on the line. The other 20 come from Phase 04. All seven timed challenges are failed, retried and passed.

## Frames, one full chapter for each row

| Page | Speed | FPS | Median | 99% | Worst | Over 16.7 ms |
|---|---|---|---|---|---|---|
| 1920 x 1080 | 40 WPM | 120 | 8.3 ms | 10.2 ms | 10.4 ms | 0 of 23,077 |
| 1920 x 1080 | 80 WPM | 120 | 8.3 ms | 10.2 ms | 10.4 ms | 0 of 20,033 |
| 1920 x 1080 | 120 WPM | 120 | 8.3 ms | 10.2 ms | 10.5 ms | 0 of 19,027 |
| 1440 x 900 | 80 WPM | 120 | 8.3 ms | 10.2 ms | 10.4 ms | 0 of 20,029 |
| 1366 x 768 | 80 WPM | 120 | 8.3 ms | 9.8 ms | 10.3 ms | 0 of 20,012 |
| 1920 x 1080 at 2x | 80 WPM | 120 | 8.3 ms | 10.2 ms | 10.4 ms | 0 of 20,032 |

## Key press to changed frame

| Page | Median | 95% | Worst | Presses |
|---|---|---|---|---|
| 1920 x 1080 | 24 ms | 32 ms | 40 ms | 290 |
| 1512 x 860 at 2x (this MacBook) | 24 ms | 32 ms | 32 ms | 290 |
| 1920 x 1080 at 2x | 24 ms | 24 ms | 32 ms | 290 |

These come from Chrome's Event Timing, in steps of 8 ms. They end when the browser presents the frame.

## Found and fixed

| Problem | Fix |
|---|---|
| On Retina the first measurement gave 48 to 56 ms for 95% of keys, and 64 ms over a full chapter, with one 41 ms frame | The largest picture went from 3.7 to 3.0 million pixels. A second measurement at 3.7 million gave 40 ms, so part of the first result was the Mac being busy, but the old size had too little room |
| One Chrome check then failed, because it expected the old size | The check now tests the new limit too, and all 22 were run again |
| A red lamp was cut by the edge in the ending | The camera turns slightly less |

The other rows above were measured before the size change. It only affects pages above 3.0 million pixels, so they still hold.

## Room to spare

Cost of one frame with the display limit off, for 23 moments of the chapter:

| Page | Cost |
|---|---|
| 1920 x 1080 | 4.1 to 5.2 ms |
| 1366 x 768 | 2.5 to 3.0 ms |
| 1920 x 1080 at 2x | 5.9 to 7.3 ms |

At 120 Hz a frame has 8.3 ms.

## Loading and memory

| | Result | Target |
|---|---|---|
| Playable at 50 Mbps, empty cache | 3.4 s in three runs, with the Rive splash | 5 s |
| Playable from this Mac | 2.6 s | |
| Download | 6.8 MB, of which sound is about 3.7 MB | 15 MB |
| Script memory over 5 replays | 3.8 to 4.3 MB, levelling off | No growth |
| Rive memory | 13.7 MB, constant | No growth |

Data: [performance](data/performance.json), [Retina after the fix](data/performance-retina.json), [latency](data/latency.json), [latency before the fix](data/latency-before.json), [frame cost](data/frame-cost.json).

## Not tested

Players, a slower computer, Windows, 4K, a real slow network, a screen reader, sound by ear, and any browser except Chrome.
