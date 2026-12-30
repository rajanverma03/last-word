# Phase 03.08. Technical risks and decisions

Measured on 30 December 2026: MacBook Pro, Apple M4, built-in 120 Hz display, on power, Chrome 159. Raw numbers are in [data/](data/). **[V]** measured or tested, **[I]** inferred, **[P]** proposed.

## Input delay

**The 50 ms target is now met on this computer.** The time runs from the key press to the frame being presented, as Chrome's Event Timing reports it in steps of 8 ms. It does not include the time the display takes to light up.

| Page | Before: median / 95% / worst | After: median / 95% / worst |
|---|---|---|
| 1920 x 1080 at 2x | 56 / **64** / 72 ms | 24 / **32** / 32 ms |
| 1512 x 860 at 2x, a MacBook-sized window | 32 / 40 / 40 ms | 24 / 32 / 32 ms |
| 1920 x 1080 at 1x | 24 / 32 / 32 ms | 24 / 32 / 40 ms |

[V] 112 key events per row before, 224 after.

- [V] The terminal changed on the first animation frame every time. Game rules and animation were not the cause.
- [V] The canvas was larger than the 3D picture inside it. Matching the two sizes, with the 3D size unchanged, took the 95% figure from 64 to 40 ms. Reducing the 3D size instead gave no better result.
- [I] The extra pixels made frames queue on the graphics chip.
- [V] The remaining change to 32 ms appeared with the lighter model and final scene. Another run gave 40 ms, so read the result as 32 to 40 ms.

## Detail budget

| | Before | After | Limit |
|---|---|---|---|
| Triangles | 186,782 | **112,666** | 150,000 |
| Rive file | 8.24 MB | 5.49 MB (1.65 MB compressed) | |
| Rive memory | 18.4 MB | 12.9 MB | |
| Average frame, 1080p at 1x | 4.86 ms | 4.34 ms | |
| Average frame, 1080p at 2x | 9.18 ms | 7.29 ms | |
| Frame rate, 1080p at 2x | 111 FPS | 120 FPS | 60 |

Only triangles that face away from the seated player were removed. They still block light, so the shadows are the same. In a comparison of five game states no missing parts were seen, and no story object was removed.

This works because the player never leaves the seat. **If a later chapter moves the camera, widen `EYE_BOX` in `prototype/tools/build-room.mjs` and rebuild the room.**

Frame times and memory were measured just before the last small dust change. Input delay was measured on the final build.

## Gameplay improvements

Ordered by the brief's priorities. No new mechanics.

| Area | Finding | Status |
|---|---|---|
| 1. Active command | The lit key's letter faded in its pulse. Dust crossed the command | **Fixed** |
| 1. Active command | Commands over 14 characters run off the screen | Designed below. Build in Chapter 01 |
| 2. Key feedback | 64 ms delay on a large Retina page | **Fixed** |
| 3. Deadline | Shown by column, bar, number and light. Whether players notice is unknown | Wait for player tests |
| 4. Storytelling | The clipboard note was unreadable | **Improved.** Still hard to read at 1x |
| 5. Success and failure | After success the only prompt is to replay | Fix with the chapter end screen |
| 6. Retry | One key, works in the recorded round | Wait for player tests |
| 7. Performance | Over the detail limit | **Fixed** |

## Longer commands

**[P] Recommended: break long commands into two lines at a word, and keep the letters large.** Today SEND HEAT TO STATION 03 [runs off both sides of the screen](screenshots/long-command-today.jpg).

The mock-ups below use the game's fonts and sizes but are drawings, not the running game.

![First line active](screenshots/long-command-mockup-line1.png)
![Second line active](screenshots/long-command-mockup-line2.png)

| Need | Rule |
|---|---|
| Short commands | 14 characters or fewer keep today's layout exactly |
| Word grouping | Lines break only between words, with up to 13 letters and spaces on each, plus the space that ends the line |
| Readability | The active line is about 100 units high, against 106 today. It never shrinks further |
| Active character | One letter in the same amber block as today. The space at the end of a line is shown as a visible mark |
| Progress | Finished letters turn green, as today, and the terminal shows LINE 1 OF 2 |
| Eye movement | Nothing moves while a line is being typed. Lines change only at a line break |
| Next line | Always visible, smaller at about 64 units and dimmer |
| Immersion | Everything stays on the ship's terminal |
| Limit | Two lines, about 26 characters. Longer thoughts become two commands |

Other options considered:

| Option | Why not |
|---|---|
| Shrink the text to fit | 23 characters would be about 60% of today's size. The brief rules this out |
| Scroll the text sideways | The letters move while the player reads them |
| Show one word at a time | Largest letters, but hides the sentence, and the sentence is the story |

Test it at M1 with the fourth challenge: a new player should find the first letter of line two within a second.

## Risks

| Risk | Likelihood | Effect | Response |
|---|---|---|---|
| Players do not understand the first screen | Unknown | High | Run the five sessions before production |
| A slower computer misses 60 FPS or 50 ms | Medium | High | Test one before M2. Lower the 3D size first, then dust and frost |
| Rive GPU Canvas changes or breaks | Medium | High | Keep exact versions. Upgrade only between milestones, then repeat all checks |
| The ending confuses instead of intrigues | Medium | High | Test it rough at M1 |
| No version history | Certain today | High | Start a Git repository before Phase 04. An archive of the Phase 02 prototype is in [archive/](../../archive/) |
| Frost hides the command | Medium | Medium | Frost stays on the window, never on the terminal |
| Signed builds run out (50 a month, free plan) | Low | Medium | Phase 03 used 2. Preview locally and sign only for review |
| One scene file for several people | Medium | Medium | One owner for the scene file. Text and timing live in separate content files |
| Sound stays temporary | Medium | Medium | Name a sound owner before M2 |

## Decisions

| Decision | Reason |
|---|---|
| **Stay with Rive.** No Three.js | [V] Rive now meets the frame-rate, delay and detail targets on the test computer. Nothing found in this phase suggests it cannot meet an essential need |
| Chrome only, desktop only | Studio direction in the Phase 03 brief. The support message in the game now names only Chrome |
| Keep the Phase 02 prototype and improve it in place | Studio direction |
| Match the canvas to the 3D size | Largest cause of delay, no visible loss in the comparison |
| Record play sessions on the player's computer only | Real timings without collecting personal data. Nothing is sent anywhere |
| Leave out the one-key rescue and three-systems ideas | Untested, and they add rules to a short chapter |
| No new library | Nothing needed one |

## Rive plan

Removing the splash needs a paid plan. A search on 30 December 2026 suggested the lowest paid plan, Cadet, costs about $9 a seat each month billed yearly and removes the splash. **The sources disagreed on price and I did not confirm it on the official page.** Check [Rive's pricing](https://rive.app/pricing) before deciding. It is not needed until M4.

## Not tested

- Any computer other than this Mac
- New players
- The two-line command in the running game
- The game's score against HOT KEYS side by side in this phase
