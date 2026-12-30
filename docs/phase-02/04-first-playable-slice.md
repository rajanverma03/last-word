# Phase 02.04. First playable slice

## The round

| Step | What happens |
|---|---|
| Standby | The room idles on emergency power. Any key wakes the terminal |
| Start-up, 2 s | The terminal reports its state. Enter skips it |
| Typing, 18 s | LIFE SUPPORT FAILURE, MANUAL OVERRIDE REQUIRED, TYPE COMMAND: RESTORE OXYGEN |
| Success | OXYGEN RESTORED, UNKNOWN LIFE SIGN DETECTED, LOCATION: SEALED DECK 04 |
| Failure | LIFE SUPPORT LOST, COMMAND NOT COMPLETED |
| Again | Enter |

All text is in `prototype/src/content/awakening.ts`.

## What the player sees while typing

| Event | Terminal | Keyboard and room |
|---|---|---|
| Next character | Dark letter in an amber block. A required space shows a dot | The matching 3D key is lit amber |
| Correct | The letter turns teal, the block moves on | The key travels down and glows |
| Wrong | "WRONG KEY, PRESS O" | The pressed key turns red. Progress stays |
| Half the time left | | Lamps begin to turn from amber to red |
| One fifth left | Red frame, red title | Corridor dark, frost on the window, fan slowing, oxygen column nearly empty |
| Success | Message builds up line by line | White light returns, fan speeds up, the view turns towards the corridor and the DECK 04 door |
| Failure | Short message and one amber button | Light falls away, the fan stops, the window frosts over |

Colour never carries the meaning alone: the next character also has a block, errors also have words, and time also has a number and a bar.

## Motion

Our own starting values, not taken from HOT KEYS. "Speed" is the rate of an exponential ease; 95% of a change takes about 3 divided by the speed.

| Motion | Value |
|---|---|
| Pressed key stays down | At least 50 ms |
| Error message | 1.2 s, ends early on the next correct key |
| Critical frame pulse | 1.2 times a second, under the limit of three |
| Terminal start-up | 2 s |
| Result screens change over | 0.12 to 0.16 s |
| Success message sequence | 4.5 s, does not block Enter |
| Emergency light change | Speed 3, about 1 s |
| Main lights returning | Speed 2.2, about 1.4 s |
| Camera turn on success | Speed 0.9, about 3.3 s |

The camera does not move during typing apart from slight breathing, which reduced motion turns off. These values still need judging by eye, and by players.

## Structure

One direction of flow. Nothing visual can change the game.

| Part | File | Job |
|---|---|---|
| Input | `src/input/keyboard.ts` | Browser keys to game input |
| Typing | `src/core/typing.ts` | Compare characters |
| Deadline | `src/core/clock.ts` | Elapsed time, stall limit |
| Game state | `src/core/game.ts` | Phases, stages, pause |
| Story text | `src/content/awakening.ts` | Words and times |
| Rive bridge | `src/presenters/rive-bridge.ts` | The only file that imports Rive |
| Audio | `src/audio/synth.ts` | Placeholder sound |
| Scene | `rive/last_word/` | Everything visible |

## Tests

`npm test` runs 34 rule tests with no browser. `npm run test:browser` runs 13 checks in installed Chrome using real key events from Chrome's debugging protocol. All pass.

| Case from Phase 01 | Rule test | In Chrome |
|---|---|---|
| Upper, lower and mixed case | Yes | Yes |
| Spaces and punctuation | Yes | Yes |
| Backspace | Yes | Yes |
| Held keys and key repeat | Yes | Yes |
| Repeated wrong input | Yes | Yes |
| Several keys in one frame | Yes | |
| Other keyboard layouts, AltGr, composition | Yes | Not tested |
| Browser shortcuts | Yes | Yes |
| Focus loss, pause and countdown | Yes | Yes, using a simulated blur event |
| Key at the exact deadline | Yes | |
| Restart | Yes, 25 in a row | Yes |
| Resize during play | | Yes, four sizes |
| Lost graphics context | | Yes |

## Problems found and fixed

- **A game opened in a background tab reported an error.** Browsers stop drawing hidden tabs. Only visible time now counts.
- **The first key press stalled for about 100 ms.** Creating the audio system caused it. It is now created while loading.
- **"Wrong key" stayed on screen after a correction.** The next correct key clears it.
