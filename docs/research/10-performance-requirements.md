# 10. Performance requirements

Every number here is a **target**. LAST WORD has not been built, so nothing has been measured. No document, commit or message may say a target is met without a recorded measurement.

## Reference machine

| Item | Value |
|---|---|
| Computer | Apple M4 Mac, 16 GB (the studio's development machine) |
| Viewport | 1920 x 1080, checked at device pixel ratio 1 and 2 |
| Browser | Current stable Chrome |
| Conditions | Plugged in, visible foreground tab, production build |

An M4 is faster than many players' computers. **A second, slower machine with integrated graphics must be named before Phase 02 ends**, or "60 FPS" will only describe our own desk.

## Targets

| Measure | Target |
|---|---|
| Frame rate | 60 FPS |
| Frame time, 95th percentile | 16.7 ms or less |
| Frame time, 99th percentile | 25 ms or less |
| Main-thread script per frame | 4 ms or less on average |
| Key event to game-core result | 1 ms or less |
| Key event to first changed frame | 50 ms or less at the 95th percentile |
| Tasks over 50 ms during a phrase | None |
| Memory growth over 10 replays | No steady upward trend |
| First playable download, compressed | 15 MB or less |
| Load to typeable on 50 Mbps | 5 s or less |

Starting scene limits, to be revised after the proof: 150,000 visible triangles, 100 draw calls, 128 MB of texture memory, one shadow-casting light, and render resolution capped at 2x pixel ratio.

## Engineering rules

**During typing**

- No new objects, arrays or strings per key in the core. Reuse event records and preload content.
- No layout reads or DOM changes per key.
- Interrupt and restart animations. Never let a queue build up.
- Pool particles and sounds at load.

**Scene**

- Bake static lighting. Reserve real-time light for things the player changes.
- Merge static geometry by material and instance repeated parts, including keycaps.
- Use compressed textures with a tested fallback, and mipmaps throughout.
- Keep full-screen effects to a minimum and measure each one.
- Pause rendering when the tab is hidden.

**Resources**

- Give every GPU resource one owner and an explicit release point.
- Load chapter assets as a set and release them as a set.

## Failure handling

| Situation | Behaviour |
|---|---|
| Loading | Real progress, then a "press a key" step that also unlocks audio |
| File fails to load | Retry once, then explain and offer retry |
| WebGL 2 missing | Clear message naming supported browsers |
| Graphics context lost | Pause the clock immediately, rebuild, resume with a countdown. If rebuilding fails, keep progress and offer reload |
| Low frame rate | Lower render resolution first, then optional effects. Never change timer rules |
| Audio blocked | The game stays fully playable, with a visible sound state |

## How to measure

1. Record `requestAnimationFrame` intervals for 60 s of scripted typing at 40, 80 and 120 WPM. Report median, 95th, 99th percentile and maximum.
2. Confirm with a Chrome performance trace. Animation-frame intervals on their own do not show GPU cost or work done in a worker.
3. Measure input delay from `event.timeStamp` to the next presented frame, and check it once with a high-speed camera.
4. Use Rive's performance marks and `rive --bench` for the Rive file alone.
5. Compare heap snapshots before the first run and after the tenth.
6. Force context loss with `WEBGL_lose_context`.
7. Save each result with date, commit, machine, browser and display refresh rate.

### Browser matrix

| Browser | Level |
|---|---|
| Chrome, Edge | Full test each milestone |
| Safari, Firefox | Full playthrough each milestone |
| Mobile | Message only. Not supported in the prototype |

### A note on the reference

We sampled HOT KEYS page animation frames for six seconds: median 8.3 ms, 99th percentile 9.3 ms, on the M4 at 120 Hz. This is **not** the game's frame rate. Its canvas appears to be drawn outside the page's main thread, the scene was idle and the pane was hidden.
