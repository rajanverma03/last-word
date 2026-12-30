# Phase 04.06. Test results

30 December 2026, MacBook Pro M4, macOS 27.3.1, Google Chrome 159. All final results are from the delivered build unless a line says otherwise.

**No person has tested this chapter.** Every playthrough below was driven by a script that sends key events to a real Chrome window. I looked at the resulting pictures. I did not sit at the keyboard and I cannot hear the sound.

## Automated rule tests: `npm test`

**93 passed, 0 failed.** 35 come from Phase 03. One of those changed one line, because a log argument was removed. TypeScript reports no errors, and the Rive file verifies with no errors or warnings.

They cover the typing rules, clock, pause, retry and extra time, skipping, line breaks, every step of the chapter, the words on screen, the light and camera targets, and which sounds are asked for.

## Scripted checks in Chrome: `npm run test:browser`

**20 passed, 0 failed, no console messages before the deliberate failures.**

| Check | Result |
|---|---|
| Whole chapter, title to end card, no mistakes (82 s) | Pass |
| All five timed challenges fail, retry and succeed | Pass |
| More time offered after two failures | Pass |
| Long command moves to its second line | Pass |
| Mixed case and punctuation | Pass |
| Held keys, wrong keys, Backspace, Shift | Pass |
| Fast typing loses nothing | Pass |
| Browser shortcuts not counted | Pass |
| 3D keys follow the real keys, and type by themselves in the story | Pass, 2 checks |
| Losing focus pauses a challenge and a story | Pass, 2 checks |
| Settings change and are kept, restart asks twice, settings open from the title | Pass, 3 checks |
| Resize keeps state and sharpness | Pass |
| Lost graphics: rebuilt, and play goes on at the same letter | Pass |
| Sound starts on the first key | Pass |
| No sound files: the game still completes | Pass |
| No scene file: message, and Try again works | Pass |

## Looked at

| What | Result |
|---|---|
| 23 screens of one continuous run at 1920 x 1080, with one failure and retry | All correct. [Overview](screenshots/00-overview.jpg) |
| Reduced motion at 1366 x 768 and 1440 x 900, long command and ending | Readable. Wrong-key words stay. [Picture](screenshots/24-reduced-motion-1366x768.jpg) |
| [Recording](chapter-01.mp4) of a full run with one failure, no sound | Complete |

## Sound, measured

One full run with every timed challenge failed once. Measured one build before the last, which only changed when sound starts.

| | Result |
|---|---|
| Highest peak | -2.6 dB, so no clipping |
| Average level in play | -20 to -22 dB |
| Average level on failure | -15 to -17 dB |
| End card | -36 dB |

Numbers are in [audio-levels.json](data/audio-levels.json). They show the sound is present and does not distort. They do not show that it sounds good.

## Contrast on the terminal

Calculated from the colours before the scene's own lighting: white text 16.4 to 1, typed letters 11.0, next letter 9.5, red 5.7, the faintest text 5.3. The usual minimum is 4.5.

## Found and fixed during testing

| Problem | Fix |
|---|---|
| Pressing Escape on the title filled the console with sound warnings | Sound now waits for a key Chrome accepts as permission |
| Reduced motion still shook the screen on a wrong key | The shake has its own layer and can be left out |
| Frost looked like webs, then like mould on the desk | New crystal shapes, softer rime |
| The oxygen column turned red in challenges that are not about oxygen | Red is limited to the oxygen challenge |
| The ending shot cut off the text and the door was small | New camera turn and zoom |

## Not verified

- Any player's experience, including difficulty, clarity and length
- The sound, by ear
- Screen readers
- Other computers, Windows, external displays, real slow networks
- What happens without WebGL 2, or if the scene never becomes ready
- Playing for a long time in one sitting. Five replays were measured
