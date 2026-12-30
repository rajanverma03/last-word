# Phase 05.04. Video production and editing

**Both videos exist, play, and have sound.** They stay on this Mac in `artifacts/phase-05/video/`, outside git, because together they are about 600 MB.

| | Trailer | Full gameplay |
|---|---|---|
| File | `last-word-awakening-trailer.mp4` | `last-word-chapter-01-full-gameplay.mp4` |
| Length | 84.2 s | 225.4 s (3:45). First key to end card: 209 s |
| Picture | 1920 x 1080, 60 FPS, H.264, 18 Mbps | 1920 x 1080, 60 FPS, H.264, 14 Mbps |
| Sound | AAC stereo, game sound and original music | AAC stereo, game sound only |
| Size | 195 MB | 398 MB |

**A script pressed the keys in both.** The game is real, the player is not. Please do not present either as a person playing.

## Full gameplay

One unbroken run from the title to the end card, with no failure. The script types at about 45 words a minute with an uneven rhythm. It makes four wrong keys on purpose, in the oxygen, knocks, heat and signal challenges, so that the feedback can be seen. No music or effect was added.

The Rive splash happens before the film starts, so it is not in the video. A visitor to the game does see it.

## Trailer

| Time | Part | What is seen |
|---|---|---|
| 0:00 | Awakening | Dark room, DO NOT, the word WAKE |
| 0:08 | Title | LAST WORD |
| 0:12 | The idea | YOU CAN'T MOVE. YOU CAN TYPE. Typing LIGHTS ON lights the corridor to Deck 04 |
| 0:20 | Threat | CABIN OXYGEN FALLING, RESTORE OXYGEN, a wrong key, red alarm, LIFE SUPPORT LOST |
| 0:34 | Survival | The second try, then the hand pump lifting the air |
| 0:41 | Mystery | UNKNOWN LIFE SIGN, SEALED DECK 04, AIR IN USE BY: 2, YOU ARE NOT ALONE. The knocks |
| 0:54 | Pressure | Six quick shots: scan, heat, -11 C, ice, signal, STAY WITH ME |
| 1:02 | Reveal | SHIFT 214 types itself, then the note |
| 1:07 | Hook | DO NOT LEAVE ME, and the bolt on Deck 04 |
| 1:18 | End | LAST WORD, CHAPTER 01 THE AWAKENING, SOMEONE IS STILL TYPING. VAYU STUDIO |

Every picture is the running game. Added in the edit: crops and slow pushes, darker pictures behind titles, fades, the four captions, the titles, and the music. Under the last line you hear the game's own keys that nobody pressed.

The music is original and made from arithmetic in `tools/trailer/trailer.mjs`: D minor strings, a low pulse, impacts and rises. It steps back whenever the game makes a sound. No outside picture, font, sound or music was used beyond the game's own licensed fonts.

## How they were made

1. `film.mjs` plays the game in real Chrome and records the canvas and the game's sound output together, drawn at 2560 x 1440.
2. `retime.swift` puts picture and sound on one clock. Chrome's MP4 writer makes each picture 0.16 ms too long, which adds up to two seconds over the chapter. One white marker picture near each end, cut away later, gives the exact correction.
3. `master.swift` writes the gameplay video. `trailer.mjs` and `cut.swift` write the trailer from a [cut list](data/trailer-cut-list.json).

To make them again, with the preview running and Xcode's command line tools installed:

```bash
cd "/Users/vayustudio/Desktop/LAST WORD/prototype" && node tools/browser/record.mjs ../artifacts/phase-05/video/last-word-chapter-01-full-gameplay.mp4
```

```bash
cd "/Users/vayustudio/Desktop/LAST WORD/prototype" && node tools/trailer/take.mjs /tmp/takes && node tools/trailer/trailer.mjs /tmp/takes ../artifacts/phase-05/video/last-word-awakening-trailer.mp4
```

## Checked

| Check | Trailer | Full gameplay |
|---|---|---|
| Every frame and all sound decode without error | Yes, 5,052 frames | Yes, 13,515 frames |
| Longest gap between frames | 16.7 ms | 16.7 ms |
| Peak level, clipped samples | -1.1 dB, 0 | -2.1 dB, 0 |
| Longest silence | 0.36 s, before the end title | None |
| Longest black | 1 s, before the end title | None |
| Plays in Chrome with sound | Yes, to the end, 0 dropped frames, sound in 168 of 168 half seconds | Yes, to the end, 0 dropped frames, sound in 450 of 450 half seconds |
| Frames looked at | About 90, over three cuts | 37, evenly spread |

In the footage, the lamps go dark 20 to 50 ms after the sound event for the failure and the bolt, so picture and sound match within three frames. Full numbers: [trailer](data/trailer-check.json), [gameplay](data/full-gameplay-check.json), [playback](data/playback-check.json), [event log](data/full-gameplay-log.json).

**I looked at still frames, not at the films in motion, and I cannot hear them.** Please watch both once with sound before publishing.

Chrome's recorder missed under 1% of the 60 pictures a second. The previous picture is shown for that sixtieth of a second.
