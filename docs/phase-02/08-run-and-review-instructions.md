# Phase 02.08. Run and review

## Play it

You need Node 22.18 or newer and a current desktop browser. The signed Rive file is included, so you do not need a Rive account to play.

```bash
cd "/Users/vayustudio/Desktop/LAST WORD/prototype"
```

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints, normally http://localhost:5173. A short Rive logo plays first, because the free plan adds it.

1. Press any key to wake the terminal.
2. Type RESTORE OXYGEN. Upper or lower case both work.
3. Press Enter to play again. Escape pauses.

To see the failure, wait for the timer.

## Review settings

Add these to the address, for example `http://localhost:5173/?duration=8&sound=off`.

| Setting | Effect |
|---|---|
| `duration=8` | Seconds allowed. The default is 18 |
| `deadline=off` | No time limit |
| `motion=reduced` | Reduced motion. Also follows the system setting |
| `sound=off` | No placeholder sound |
| `phrase=OPEN DECK 04` | Another phrase, up to about 14 characters |
| `pixels=2000000` | Lower the 3D resolution for slower machines |

## What to judge

1. Score the [visual rubric](../research/04-visual-analysis.md#visual-acceptance-rubric) at 1920 x 1080. A pass is 16 of 20 with no zeros. The studio scores it, not the builder.
2. Make five typing mistakes on purpose. Is it clear without being annoying?
3. Let the time run out twice. Does the room feel worse before you look at the number?
4. Win once. Did you look at the door?

## Checks and builds

| Command | What it does | Needs |
|---|---|---|
| `npm test` | Rule tests | |
| `npm run build` then `npm run preview` | Production build on port 4173 | |
| `npm run test:browser` | Browser checks, with the preview running | Chrome |
| `node tools/browser/measure.mjs 60 result.json` | Performance run, about ten minutes, with the preview running | Chrome |
| `npm run build:room` | Rebuild the room model and baked light | |
| `npm run build:rive` | Sign the Rive project and copy it to `public/` | `rive login`. Uses one of 50 monthly publishes |

After changing anything in `rive/last_word`, run `npm run build:rive`, or the browser keeps the old scene. To look at the scene without signing, run `~/.rive/bin/rive rive/last_word`.
