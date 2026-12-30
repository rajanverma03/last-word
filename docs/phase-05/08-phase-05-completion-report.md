# Phase 05 completion report

**Chapter 01, THE AWAKENING, is ready for release review, with complete sound, a chapter of 3 to 4 minutes, a trailer and a full gameplay video.** The five player sessions have no results yet, and nobody has listened to the sound. Chapter 02 has not been started.

![All screens](screenshots/00-overview.jpg)

## Run it

Needs Node 22.18 or newer and Google Chrome on a desktop computer.

```bash
cd "/Users/vayustudio/Desktop/LAST WORD/prototype" && npm install && npm run build && npm run preview
```

Open http://localhost:4173, turn the sound on and press any key.

## Watch

| Video | Length | File |
|---|---|---|
| Trailer | 1:24 | `artifacts/phase-05/video/last-word-awakening-trailer.mp4` |
| Full gameplay | 3:45 | `artifacts/phase-05/video/last-word-chapter-01-full-gameplay.mp4` |

1920 x 1080, 60 FPS, with sound. A script pressed the keys in both. [How they were made](04-video-production-and-editing.md).

## What changed

- **Sound:** 8 loops and 64 single sounds, all made for this project, with master, effects and ambience volumes.
- **Length:** six new typed moments, each with its own purpose. The six original challenges and their times are unchanged.
- **Polish:** light, camera and machines for each new moment, a cleaner ending shot, faster key response on Retina.
- **Tools:** automatic checks of the real sound output, of the length and of finished videos.

## Results

| | Result |
|---|---|
| Rule tests | 111 of 111 pass |
| Scripted checks in Chrome | 22 of 22 pass |
| Sound output checks | 11 of 11 pass |
| Length of a clean scripted run | 3:10 at 40 WPM, 3:40 at 25, 2:41 at 92 |
| Frame rate | 120 FPS at all six tested setups |
| Key press to changed frame, 95% | 32 ms or less. Target 50 |
| Playable at 50 Mbps | 3.4 s |

Measured on one MacBook Pro M4 with Chrome 159 on 30 December 2026. See [Chrome QA](06-chrome-qa-and-performance.md).

## Acceptance

| Criterion | State |
|---|---|
| All six original challenges work | Met |
| Playable from title to ending | Met |
| Sound design complete | Built and measured. **Not judged by ear** |
| Volume, mute and saved settings | Met |
| Picture and sound in step | Met, measured |
| Pacing reviewed, 3 to 5 minutes, honestly measured | Met for scripted runs. **Real players not measured** |
| Five player sessions | **Pending. 0 of 5 results** |
| Trailer and full gameplay video made and checked | Met. Checked by measurement and still frames |
| Chrome checks pass, performance measured | Met on this Mac |
| Nothing that worked was removed | Met |
| Documents complete | Met |

## Needed from the studio

1. Watch both videos and play once, with sound. Say what is too loud, too quiet or wrong.
2. Hold the five sessions with the [facilitator guide](player-test/facilitator-guide.md), or send the sheets if they were already held.
3. Decide on the Rive plan. Any paid plan, from $9 a month, removes the splash. [Options](05-final-visual-and-technical-polish.md#the-rive-splash).

## Documents

[Audio](01-audio-design-and-implementation.md), [length and pacing](02-gameplay-duration-and-pacing.md), [player validation](03-player-validation-results.md), [videos](04-video-production-and-editing.md), [polish](05-final-visual-and-technical-polish.md), [Chrome QA](06-chrome-qa-and-performance.md), [known issues](07-known-issues-and-release-limitations.md).
