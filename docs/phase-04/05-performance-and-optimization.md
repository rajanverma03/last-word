# Phase 04.05. Performance

**On this Mac the whole chapter runs at 120 FPS at every tested size, Retina included, and a key press shows within the 50 ms target.** This is a fast computer. A slower one has not been tested.

| Setup | Value |
|---|---|
| Date | 30 December 2026 |
| Computer | MacBook Pro, Apple M4, 16 GB, macOS 27.3.1, plugged in |
| Display | Built-in, 120 Hz |
| Browser | Chrome 159, new empty profile, visible window, audio output muted by the test tool |
| Build | Production build, signed Rive file, runtime 2.61.0. Page sizes emulated by Chrome |

The tables below were measured one signed build before the last. The last one only moved the wrong-key shake to its own layer and removed two light changes from reduced motion. The frame cost table is from the last build.

## Frames, one full chapter for each row

| Page | Speed | FPS | Median | 95% | 99% | Worst | Over 16.7 ms |
|---|---|---|---|---|---|---|---|
| 1920 x 1080 | 40 WPM | 120 | 8.3 ms | 9.7 ms | 10.2 ms | 10.4 ms | 0 of 11,796 |
| 1920 x 1080 | 80 WPM | 120 | 8.3 ms | 9.7 ms | 10.2 ms | 10.4 ms | 0 of 10,290 |
| 1920 x 1080 | 120 WPM | 120 | 8.3 ms | 9.8 ms | 10.2 ms | 10.4 ms | 0 of 9,784 |
| 1440 x 900 | 80 WPM | 120 | 8.3 ms | 9.8 ms | 10.2 ms | 10.4 ms | 0 of 10,295 |
| 1366 x 768 | 80 WPM | 120 | 8.3 ms | 9.8 ms | 10.2 ms | 10.4 ms | 0 of 10,286 |
| 1920 x 1080 at 2x | 80 WPM | 120 | 8.3 ms | 9.7 ms | 10.2 ms | 10.4 ms | 0 of 10,286 |

Script takes 1.0 to 1.2 ms a frame. There were no long tasks and no console messages.

## Key press to changed frame

| Page | Median | 95% | Worst | Presses |
|---|---|---|---|---|
| 1920 x 1080 | 24 ms | 24 ms | 32 ms | 258 |
| 1512 x 860 at 2x (this MacBook) | 32 ms | 40 ms | 40 ms | 258 |
| 1920 x 1080 at 2x | 32 ms | 40 ms | 40 ms | 258 |

Phase 02 had 64 ms at 2x. The cause was found in Phase 03: the canvas was larger than the 3D picture inside it. Phase 04 keeps that fix and adds nothing to the path of a key: it goes from the event through the rules to the view model in the same call, about 0.03 ms, and the letter changes in the next drawn frame, in all 56 presses checked.

A smaller picture would save about 8 ms more at 2x (24 ms median at 3.0 million pixels). It was left at 3.7 million, because the target is met and small text would get softer.

These figures come from Chrome's Event Timing, in steps of 8 ms. They end when the browser presents the frame, not when the screen lights up.

## Room to spare

Cost of one frame with the display limit off:

| | Phase 03 build | Phase 04 build | Change |
|---|---|---|---|
| 1920 x 1080, oxygen | 4.29 ms | 4.74 ms | +10% |
| 1920 x 1080 at 2x, oxygen | 6.94 ms | 7.69 ms | +11% |

No step of the chapter is much heavier than another: 4.1 to 5.0 ms at 1080p, 2.6 to 3.0 ms at 1366 x 768, 6.4 to 7.8 ms at 2x.

The file `performance.json` also has rows called "uncapped" at about 128 FPS for every page size. Something in that test other than drawing set the pace, so they say nothing about headroom and are not used here.

## Loading and memory

| | Result | Target |
|---|---|---|
| Playable at 50 Mbps, empty cache | 3.3 s in all three runs, including the Rive splash | 5 s |
| Playable from this Mac | 2.6 s | |
| Download | 5.1 MB compressed, of which sound is 1.9 MB | 15 MB |
| Script memory over 5 replays | 3.70 to 4.09 MB, levelling off | No growth |
| Rive memory | 13.7 MB, constant | No growth |

Sound is never waited for. If it arrives late, the game has already started.

## Not measured

Graphics memory, battery use, real network conditions, any other computer, and 4K displays.
