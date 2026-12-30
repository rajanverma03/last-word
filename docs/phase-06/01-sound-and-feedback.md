# Phase 06. Sound of real materials, and stronger feedback

**Every key press is now answered at once by sound, light and movement.** The studio asked for this on 30 December 2026: the Phase 05 video felt generated, the keys should click like real ones, and playing should feel as engaging as the reference video the studio sent. The story, the commands and their times are unchanged.

## What the reference does

Read from its frames and its sound, not copied.

| Seen or measured in the reference | What it teaches |
|---|---|
| Every right key lights up, throws something upward and moves the word | One press needs several answers at the same moment |
| The combo and the score change with every key | Good typing has to be visible |
| A finished word gets one large hit | Rhythm: small, small, small, big |
| Most hits have their peak at 60 to 120 Hz and a sharp click at 1 to 4 kHz | The low end gives weight, the click gives touch |

The reference uses orange beams, rings, breaking letters, cartoon clouds, comic words and a score. None of these is used here.

## Sound

The old key sounds were filtered noise and plain tones. The new ones are built like real objects: a short blow wakes the pitches of a material, the desk answers a few milliseconds later, and a soft overload rounds it.

| Material | Heard in |
|---|---|
| Plastic cap, metal click leaf, spring, case | Every key, ten takes. Each key has its own pitch and side |
| Long hollow bar with a rattling wire | Space |
| Double cap on a steel plate | Enter |
| Lighter, higher plastic | A key coming back up |
| Wooden block | Right letter. Climbs a five-note scale with the chain |
| Rubber, then a relay that drops out | Wrong letter |
| Steel lever, latch and bell | Finished command |
| Toothed wheel | Finished word |
| Glass and steel | Lamps, terminal start |
| Handle, leather and water | Pump |
| Fist and steel plate | Knocks, bolts, keys that press themselves |

Keys now also click when nothing can be typed. Everything is still made by `tools/build-audio.mjs`, with no recordings and no licences.

## Feedback

| Moment | Answer |
|---|---|
| Any key | The 3D key springs back past its rest and settles |
| Right letter | It jumps off the screen. Sparks leave the pressed key, a small wave runs through its neighbours and the camera nods |
| Chain of 4 or more | Counted on the terminal. The keyboard glows more with each letter |
| Chain of 10 or more | The count turns amber, embers join the sparks and a chime plays every ten |
| Wrong letter | The typed letter falls off in red, the room lights red, the colours split and the view shakes for a moment |
| Finished command | The screen lights the room, steam leaves both sides of the terminal, a wave crosses the whole keyboard and the view pushes in |
| End card | Words a minute, share of right letters and best chain |

## Rules kept

- The command stays clearest: sparks fade to a glint in front of the screen, and a wrong letter falls below the line, not over it.
- Red light comes at most twice a second, however fast the mistakes are.
- Reduced motion turns off sparks, steam, camera movement, jumping letters and red light.
- Gameplay still decides everything. The scene only counts what the game reports.

## How it is built

`mix.ts` chooses sounds. `terminal.ts` counts the chain, finished commands and results. `room.as` throws up to 512 particles, drawn by the new `spark.wgsl`, which moves them on the GPU. No dependency was added.

## Checks

30 December 2026, MacBook Pro M4, macOS 27.3.1, Google Chrome 159. Scripts pressed the keys.

| Check | Result |
|---|---|
| Rule tests | 119 passed, 8 of them new |
| Scripted Chrome checks | 22 passed, no console messages. A clean run still takes 161 s |
| Sound output | 11 passed. No clipping, -16.5 LUFS, 68 different sounds in one run |
| Frame rate | 120 FPS in six full runs, from 1366 x 768 to 1920 x 1080 at 2x. No frame over 16.7 ms |
| Key press to frame, 95% | 32 ms or less in all six runs, in 8 ms steps |
| Second key press test, 1920 x 1080 at 2x | Median 24 ms, 95% 40 ms, longest 48 ms, with one frame of 41 ms |
| Time until playable, 50 Mbps, empty cache | 3.4 s, 6.9 MB |

The sound check and the second key press test ran before the last small change, which touched only spark brightness and the result line.

**Not checked:** nobody has listened to the new sounds, and no player has tried this version.

## Videos

Filmed again: the [trailer and full gameplay](../../README.md#videos). A script plays in both.

Data: [sound](data/audio-check.json), [performance](data/performance.json), [latency](data/latency.json).
