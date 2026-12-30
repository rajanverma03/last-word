# Phase 04.04. Audio and interface

## Sound

Every sound is synthesised by `tools/build-audio.mjs` from arithmetic. Nothing is recorded, sampled or downloaded, so there is no licence to track. The tool writes 5 loops (0.7 MB) and 45 single sounds (1.2 MB).

| Needed | How it sounds |
|---|---|
| Ambience | Hull, fan and cold air. The fan's sound follows the fan in the scene, the cold follows the frost |
| Keys | 8 press and 4 release takes in rotation, so two keys in a row never sound the same |
| Correct, wrong | A short tone that climbs with an unbroken run. A low double buzz |
| Deadline | One note at half, two at a fifth, and a double beat that grows and quickens |
| Lamps | A relay for each corridor lamp, from its place in the room, when it goes on or off |
| Oxygen, heat, scan | A valve and filling pipes, a heater, a ping down the corridor |
| Story | Knocks, breath, keys pressed by nobody, power failing |
| Contact and line | An open line with hiss and a weak carrier |
| Ending | Near silence for the eight key presses, a swell, one heavy bolt, a second that catches, dark |

`mix.ts` decides what is heard and is tested in Node. `soundscape.ts` plays it. Sound starts with the first key press, as browsers require. A limiter guards the output.

**Nobody has judged this mix by ear.** I cannot listen. It was checked by measurement, see [test results](06-test-results.md). Please listen on speakers and headphones before release.

## Interface

| Part | Notes |
|---|---|
| Loading | Name of the task and the amber cursor from the terminal |
| Title, end card | Drawn in the scene with the ship's typeface |
| Terminal | The ship speaks in Saira Condensed, people in Martian Mono |
| Command | Typed letters teal, the next one dark on an amber block, the rest white. The matching key is lit |
| Survival | One bar and one number, named for what is running out. The room says the same |
| Wrong key | Shake, sound, red key, and the words WRONG KEY, PRESS R |
| Failure | What was lost, Enter, and after two failures the offer of more time |

### Settings, on Escape

Sound on or off, volume of keys and effects, volume of ship ambience, time limits on or off, reduced motion, restart (asks twice). Arrows choose and change, Enter selects, Escape goes back. Kept in this browser only.

## Accessibility

- Everything works from the keyboard. No mouse is needed except for Try again after a failed load, which also takes Enter.
- No meaning depends on sound: every sound has something to see. SOUND OFF is written on the screen.
- No meaning depends on colour alone: position, block, words and number say the same.
- Reduced motion removes camera travel, breathing, shaking lamps and the blinking cursor. The view in the ending cuts instead of moving.
- Light pulses stay under one a second and never go to black.
- Commands, story lines, failures and settings are also written for screen readers. **Not tested with a real screen reader.**
