# Phase 05.01. Audio design and implementation

**Chapter 01 now has sound from the title to the end card, and 11 of 11 automatic checks of Chrome's real sound output pass.** Nobody has judged it by ear. I cannot hear, so everything below is measured, not listened to. Please listen once on a laptop and once on headphones before release.

## Sources and licences

Every sound is made from arithmetic by `prototype/tools/build-audio.mjs`. Nothing is recorded, sampled or downloaded, so no licence or credit is needed. The trailer's music is made the same way, in `prototype/tools/trailer/trailer.mjs`.

The game has **8 loops** (1.1 MB) and **64 single sounds** (2.5 MB). Phase 04 had 5 and 45.

## Ambience

| Loop | Follows |
|---|---|
| Hull | The whole ship. It steps back when a voice is on the line |
| Fan | The speed of the fan in the scene. It stops when life support is lost |
| Cold air | The frost on the window |
| Lamp hum, new | How many corridor lamps are lit |
| Open line | Every moment in contact with Deck 04 |
| Warm chord, new | Hope: air back, heat, contact |
| Wrong chord, new | Threat: oxygen falling, the unfinished log |
| Alarm pulse | The last part of a time limit. It grows and gets faster |

Creaks, clanks and groans come from down the corridor every 13 to 30 seconds. They stop when the player has to count knocks, and in the ending.

## Gameplay

| Needed | How it sounds |
|---|---|
| Typing | 8 press and 4 release takes in rotation |
| Correct | A short tone that climbs with an unbroken run |
| Ten in a row, new | A small answer, once for each run |
| Wrong | A low double buzz |
| Command done | A closing tone, then the machine that was asked for: valve, heater, line |
| Deadline | One note at half, two at a fifth, the pulse, and a distant horn on the oxygen and power challenges |
| Oxygen | Air leaking, the stalled pump, one stroke for each letter, the column moving with each breath |
| Failure, retry | Power dropping, then the terminal starting again |
| Holding the line, new | One soft note for each letter. Its pitch follows the line strength |

## Story

Waking up, the life sign, breathing, three knocks, the 2-1-4 knocks, keys pressed by nobody, the crew log, the voice line opening, and an ending that starts in near silence and closes on two bolts.

## Controls

On Escape: sound on or off, master volume, sound effects, ship ambience. They are kept in this browser. Master starts at 80%. Sound starts at the first key or click, as Chrome requires. It goes silent when the tab is hidden.

## Measured in Chrome

`node tools/browser/listen.mjs` records what the game sends to the speakers during one full run of 297 s in which every timed challenge fails once. 30 December 2026, Chrome 159, MacBook Pro M4. Numbers: [audio-check.json](data/audio-check.json).

| Check | Result |
|---|---|
| The wrong-key sound is in the output after wrong keys only | Match 0.96 and 0.97 after wrong keys, 0.12 or less after right ones |
| A key can be heard after | 6 to 9 ms |
| Sound off | Silence. On brings it back |
| Master volume | 80% -18.2 dB, 30% -31.7 dB, 0% silence |
| Effects and ambience are separate | Yes |
| Loops playing | 8, one of each. No doubles |
| Clipping | None. Highest peak -2.1 dB |
| Unintended silence of half a second | None |
| Sounds at once | 12 at most, limit 28 |
| Sound clock against game clock after 297 s | 0.6 ms apart |
| Loudness of the whole run | -17.9 LUFS |

61 of the 64 single sounds were heard in that run. The other three are takes chosen at random or moments that did not come up.

## Not verified

- How it sounds to a person: balance, comfort, whether the story sounds are understood
- Laptop speakers, headphones and Bluetooth, which adds its own delay
- Delay between Chrome's output and the air
