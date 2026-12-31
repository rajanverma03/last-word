# The Rive Realm version

Rive Realm plays one Rive file and nothing else: no page, no JavaScript, no server. This version is the whole game inside that one file. It was started on 31 December 2026 for the Rive Realm Challenge. The web game is unchanged.

## Decisions

| Decision | Reason |
|---|---|
| A second Rive project, `prototype/rive/last_word_realm/` | The web game stays exactly as released |
| The story, the moods of the room and the lists of sounds are generated from the TypeScript by `npm run build:realm` | One story, told by both versions |
| The rules, the terminal, the menu and the sound mixer are written again in AnimaScript | Realm accepts no other script language |
| `scene.rml` is no longer generated here | It has the keyboard focus and the game script, and it can be opened in the Rive Editor |
| Both chapters are open from the title | A Rive file cannot save the place between visits |
| Reduced motion starts off | A Rive file cannot read that setting. It is in the menu |
| The echo is made with delay lines instead of Web Audio's convolver | That does not exist inside a Rive file |
| The picture gets softer on a slow computer | Realm draws at the full density of every screen. The limit is 3 million pixels, and it goes down by 30 percent whenever a third of 120 frames take longer than 22 ms |

## What runs where

| File | Job |
|---|---|
| `core.as` | Typing, clock, failure and the story steps |
| `terminal.as`, `menu.as` | Every word on the screen |
| `game.as` | Takes the keys from Rive and connects the rest |
| `mix.as`, `sound.as` | What should be heard, and sending it on |
| `mixer.as` | Mixes 28 sounds, 8 loops, two echoes and a limiter on the audio thread |
| `room.as`, `room_data.as`, `shaders/` | The room, copied from the web version |
| `content.as`, `moods.as`, `shots.as` | Generated. Do not edit |

## Checked

31 December 2026, on the studio's Mac. Every key was pressed by a script. Nobody has played it as a test.

| Check | Result |
|---|---|
| `npm run test:realm`: the same keys through both versions, both endings, with mistakes, failures, pauses and the menu | 806 seconds of play, 0 differences in about 460,000 compared values and sounds |
| Google Chrome, 1440 x 810 at double density, both chapters and both endings in one run | No step got stuck. 44,155 frames: median 8.3 ms, 99 percent under 9.4 ms, longest 15.8 ms |
| Sound output in the same run | No silent second in 359 |
| `rive --publish=realm --check` | Realm would take the title. The file is 12.5 MB |

The comparison leaves out sounds that are random by design, and the color of the second command line. After the long run the limiter was made softer, to bring the loudness near the web version, and the step to a softer picture was added. Only the start of Chapter 01 was played in Chrome after that. The Chrome tests used Rive's threaded web runtime 2.61.0 on a local page, because the game is not on Realm yet. Nobody has listened to the mix. It needs ears.

## Limits

- Where a page cannot run audio threads, only the single sounds play, without background sound or echo. Rive's documentation says that Realm runs games with threads where the browser can.
- It needs a real keyboard. Phones are not supported.
- On the free Rive plan the file shows Rive's splash screen, and visitors may remix it.

## Published

On 31 December 2026 the title went live at <https://rive.app/realm/posts/last-word-4im08b>. The first version ignored typed letters: the Realm page sends key presses but no text input, which our own test page does send. `game.as` now types the letter printed on a key when no text has arrived by the next frame. `realm-compare` plays without text input for the same reason, and both endings again show 0 differences.

Checked on the live page the same day in headless Chrome on this Mac, 1440x900, by a script: title, settings, WAKE, LIGHTS ON, and RESTORE OXYGEN with one wrong key, with sound at the output. The rest of the game was not played on the live page. Without text input, a keyboard layout other than QWERTY may type by key code, and this was not tested.

## The animated title

`rive/last_word_title/` is a separate Rive file, so that it can be edited in the Rive Editor. A cursor types LAST WORD, a line draws under it, and the D flickers now and then. The starter was written with the Rive CLI on 31 December 2026. After an edit in the Editor, run `rive pull` in that folder, then `npm run build:realm`, which copies the artboard into `title.rml` and makes `room.as` draw it on the title card and the end card. With reduced motion the title is finished and still.
