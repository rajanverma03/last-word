# Phase 04.03. Rive and renderer

## How it fits together

One signed file, `public/last_word.riv`, holds the page artboard, the ship's terminal, the script that draws the 3D room, the shaders, the model and the fonts. The web page writes values into the "Room" view model and reads one back: `ready`.

```text
chapter -> terminal.ts + atmosphere.ts -> rive-bridge.ts -> view model -> terminal artboard + room.as
```

`atmosphere.ts` says where light, machines and camera should be. `room.as` eases toward it, each at its own speed. The state machine in the scene handles the screens, the shake on a wrong key and the deadline colours.

## New in the scene

| Addition | Use |
|---|---|
| Two bolts on the door, with lamps | The ending |
| Crew jacket on the rail, with SHIFT 214 on its patch | First fabric in the room, and a quiet clue |
| Larger, sharper note | Readable when the view goes to it |
| Ice that grows as crystals from the window frame, rime on cold surfaces, breath on the screen corners | Replaces the frost that looked like cloud ([Phase 03 finding](../phase-03/01-visual-quality-review.md)) |
| Rubber no longer chips to bare metal | Fixes the seal that looked torn |
| Camera turn and zoom, from one fixed seat | Door, note and ending |
| Keys that press themselves, with their own pale light | COLD, SHIFT 214, LEAVE ME |
| Title and end cards drawn over the scene | One visual identity, no web page look |

## Long commands

Up to 14 characters stay on one line. A longer command breaks between words into lines of at most 13, plus the space that ends the line, which is typed. Both lines are on screen. The one being typed is large, the other is smaller beside it and LINE 1 OF 2 is written above. Letter size is the same for every command, and no letter moves while it is typed.

## Detail budget

The limit is 150,000 triangles. Phase 02 was 25% over it with 186,782, and Phase 03 brought that down to 112,666. With the additions above the model now has 122,223, and 768 more for decals. That is 18% under the limit, so nothing had to be cut. See [performance](05-performance-and-optimization.md).

## When something goes wrong

| Case | What happens | Checked |
|---|---|---|
| Graphics are reset | Clock stops, scene is rebuilt, the player continues at the same letter | In Chrome |
| Scene file does not load | Tried twice, then a message and Try again | In Chrome |
| Sound files do not load | The game runs silently | In Chrome |
| No WebGL 2 | A message asks for a current Chrome | Not tested |
| Scene never becomes ready | A message after 15 visible seconds | Not tested |

## Building

| Command | Does |
|---|---|
| `npm run stills -- <folder>` | Draws 33 moments of the chapter with the Rive CLI in about 17 s. No signing, no browser |
| `npm run build:scene` / `build:room` / `build:audio` | Regenerate the terminal, the model, the sounds |
| `npm run build:rive` | Signs the file. Needs `rive login` and uses one of 50 monthly builds |

The stills use smoother noise than Chrome does, so frost and wear must be judged in Chrome.

## The Rive logo

The free plan adds a Rive splash when the file starts. It has been left alone. **The proper way to remove it is a paid Rive plan**, then `npm run build:rive` again. Phase 03 noted a plan at about $9 a seat each month, but that price has not been confirmed on Rive's own page. Nothing was bought.
