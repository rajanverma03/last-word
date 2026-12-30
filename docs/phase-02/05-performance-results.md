# Phase 02.05. Performance results

**On this Mac the prototype holds 120 FPS while typing, with no dropped frames at normal resolution.** This is a fast computer. These numbers do not show how it runs on a typical player's machine.

| Setup | Value |
|---|---|
| Date | 30 December 2026 |
| Computer | MacBook Pro, Apple M4, 16 GB, macOS 27.3.1, plugged in |
| Display | Built-in, 120 Hz |
| Browser | Chrome 159, new empty profile, visible window |
| Build | Production, signed Rive file, runtime 2.61.0, sound on |
| Method | 60 seconds of scripted key events per row, playing full rounds |

Raw data: [performance-chrome.json](data/performance-chrome.json). Page sizes were emulated by Chrome.

## Frame time while typing

| Page size | Speed | FPS | Median | 95% | 99% | Worst | Over 25 ms |
|---|---|---|---|---|---|---|---|
| 1920 x 1080 | 40 WPM | 120 | 8.3 ms | 9.2 ms | 9.4 ms | 9.4 ms | 0 of 7,564 |
| 1920 x 1080 | 80 WPM | 120 | 8.3 ms | 9.3 ms | 9.4 ms | 9.5 ms | 0 of 7,255 |
| 1920 x 1080 | 120 WPM | 120 | 8.3 ms | 9.3 ms | 9.4 ms | 10.2 ms | 0 of 7,369 |
| 1440 x 900 | 80 WPM | 120 | 8.3 ms | 9.3 ms | 9.4 ms | 9.4 ms | 0 of 7,254 |
| 1366 x 768 | 80 WPM | 120 | 8.3 ms | 9.1 ms | 9.3 ms | 9.4 ms | 0 of 7,257 |
| 1920 x 1080 at 2x density | 80 WPM | 111 | 8.3 ms | 16.6 ms | 17.0 ms | 17.7 ms | 0 of 6,703 |

At 2x density the 3D scene is drawn at a capped 3.7 million pixels and scaled up. The terminal is part of the scene, so the cap also limits how sharp its text is.

## Room to spare

The same play with the display limit removed, 20 seconds each:

| Page size | Average frame | 95% |
|---|---|---|
| 1366 x 768 | 2.9 ms | 4.0 ms |
| 1920 x 1080 | 4.9 ms | 6.4 ms |
| 1920 x 1080 at 2x | 9.2 ms | 11.1 ms |

**[I]** A computer with about a third of this graphics speed should still reach 60 FPS at 1920 x 1080. That is an estimate, not a test.

## Against the Phase 01 targets

| Target | Result | Met |
|---|---|---|
| 60 FPS | 120, or 111 at 2x density | Yes, here |
| 95% of frames in 16.7 ms | 9.3 ms, or 16.6 ms at 2x | Yes |
| 99% of frames in 25 ms | 9.4 ms, or 17.0 ms at 2x | Yes |
| Script 4 ms a frame | 1.1 ms or less | Yes |
| Key to game rules in 1 ms | 0.3 ms at worst | Yes |
| Key to changed frame in 50 ms, 95% | 24 to 40 ms. At 2x density, 64 ms | **Not at 2x** |
| No task over 50 ms during a phrase | None, after one fix | Yes |
| No memory growth over 10 replays | Script memory 3.55 to 3.77 MB, levelling off. Rive memory fixed at 18.4 MB | Yes |
| Download 15 MB compressed | 3.7 MB | Yes |
| Playable in 5 s at 50 Mbps | 3.1 to 3.3 s, including the Rive splash | Yes |
| 150,000 triangles | 186,782 | **No** |

Key to changed frame comes from Chrome's Event Timing, which rounds to 8 ms. It ends when the browser presents a frame, not when the screen lights up.

Graphics memory was not measured. There were no console errors or warnings.

## Files

| File | Size | Compressed |
|---|---|---|
| Rive scene | 8.24 MB | 2.34 MB |
| Rive runtime | 2.87 MB | 1.19 MB |
| Page code | 0.40 MB | 0.10 MB |

## Not measured

A slower computer, integrated Intel or AMD graphics, Windows, Safari, Firefox, Edge, and screen delay with a high-speed camera.
