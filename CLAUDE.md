# LAST WORD

First-person narrative typing survival game for desktop browsers, by Vayu Studio.

**Current state:** the game is complete. Phase 07, [Chapter 02 and the finished game](docs/phase-07/01-the-end-of-the-story.md), was the last planned phase and is ready for the studio's review. The game is in `prototype/`. The studio withdrew the player sessions on 30 December 2026: none was held, so never write that players tested it.

Git: `origin` is the public repository `rajanverma03/last-word`. `main` is the newest finished phase, phases 04 to 07 have a branch, and every phase has a tag from `v0.3.0` to `v1.0.0`. Everything pushed is public, so keep personal data and reference videos out, and commit with the GitHub noreply address. Finished videos are in `artifacts/`, which git ignores.

## Locked direction

Do not change these without the studio's approval.

- Visual fidelity very close to HOT KEYS, with original content
- First-person camera, desktop first, WebGL 2
- Google Chrome only. Do not test or add work for other browsers
- Rive-first: Rive Editor, Rive CLI, RML, AnimaScript where supported
- Two chapters, THE AWAKENING and DECK 04, on an abandoned spacecraft

## Architecture

- Rive-first, proven in [Phase 02](docs/phase-02/06-architecture-decision.md). Fallback: Three.js scene with Rive interface.
- Flow is one way: input adapter, game core, events, presenters.
- The game core has no rendering, DOM or Rive imports, and is tested on its own.
- Only the Rive bridge may import the Rive runtime.
- Gameplay state decides visuals. An animation never decides gameplay.
- Story, commands and times are data in `prototype/src/content/`: `awakening.ts`, `deck04.ts`, and `story.ts`, which joins them. `src/core/chapter.ts` plays them. A challenge can lead to two different steps (`to`).
- `src/ui/progress.ts` saves the place. Pages opened with `?from=` never touch it.
- Words on screen: `src/presenters/terminal.ts`. Light, machines and camera: `atmosphere.ts`. Sound: `src/audio/mix.ts`. All three are pure and tested in Node.
- `rive/last_word_realm/` is the whole game inside one Rive file, for Rive Realm: [02](docs/phase-07/02-the-rive-realm-version.md). After changing the story, moods or sounds, run `npm run build:realm` and `npm run test:realm`. Its `scene.rml` is edited by hand.
- `scene.rml`, `room_data.as`, `room.glb`, `src/generated/` and `public/audio/` are generated. Edit the tools, not the files.
- `tools/browser/listen.mjs` checks the real sound output, `duration.mjs` the length, `record.mjs` and `tools/trailer/` make the videos.
- Match typed characters with `event.key`. Move 3D keys with `event.code`.
- Input, timer and pause rules are in [05](docs/research/05-ux-interaction-analysis.md). Change the document when a rule changes.

## Licence

[LICENSE.md](LICENSE.md): MIT for the listed program code, all rights reserved for the rest. Update its lists when files move.

## Rules

- Do not build a generic typing website.
- Do not copy HOT KEYS assets, layouts, characters or code. The exclusion list is in [01](docs/research/01-project-overview.md).
- Do not use placeholder gradients or unrelated stock images as final environments.
- Do not add a framework or dependency without explaining why first.
- Do not make destructive changes to existing work.
- Check the current official Rive docs before using an API. GPU Canvas is experimental and changes between minor releases.
- Pin exact Rive versions.
- `npm run build:rive` uses one of 50 monthly signed builds. Tune with `npm run stills` first, then judge frost and wear in Chrome, where the noise looks rougher.
- `rive push` overwrites Editor changes and `rive pull` overwrites local files. Check which side is newer first.
- Do not claim a test, frame rate or browser result that was not measured. Record the machine, browser and date.
- Scripted runs are not player tests, in documents or in videos.
- Do not sacrifice the visual benchmark for convenience, or reliability for effects.

## Working style

- Work in small checkpoints. Run `npm test` after each change and `npm run test:browser` before a hand-over.
- Record decisions in `docs/`, with the reason.
- In research documents, keep verified facts, inferences and proposals labelled as in [01](docs/research/01-project-overview.md).
