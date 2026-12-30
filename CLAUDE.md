# LAST WORD

First-person narrative typing survival game for desktop browsers, by Vayu Studio.

**Current state:** Phase 06, [sound and feedback](docs/phase-06/01-sound-and-feedback.md), is ready for review. It builds on the [Phase 05 release](docs/phase-05/08-phase-05-completion-report.md). The game is in `prototype/`. Do not start Chapter 02 until the studio approves it. No results from player sessions have been received yet.

Git: `origin` is the public repository `rajanverma03/last-word`. `main` is the newest finished phase, and phases 04 to 06 have a branch, and every phase has a tag from `v0.3.0` to `v0.6.0`. Everything pushed is public, so keep personal data, player results and reference videos out, and commit with the GitHub noreply address. Finished videos are in `artifacts/`, which git ignores.

## Locked direction

Do not change these without the studio's approval.

- Visual fidelity very close to HOT KEYS, with original content
- First-person camera, desktop first, WebGL 2
- Google Chrome only. Do not test or add work for other browsers
- Rive-first: Rive Editor, Rive CLI, RML, AnimaScript where supported
- First chapter: THE AWAKENING, on an abandoned spacecraft

## Architecture

- Rive-first, proven in [Phase 02](docs/phase-02/06-architecture-decision.md). Fallback: Three.js scene with Rive interface.
- Flow is one way: input adapter, game core, events, presenters.
- The game core has no rendering, DOM or Rive imports, and is tested on its own.
- Only the Rive bridge may import the Rive runtime.
- Gameplay state decides visuals. An animation never decides gameplay.
- Story, commands and times are data in `prototype/src/content/awakening.ts`. `src/core/chapter.ts` plays them.
- Words on screen: `src/presenters/terminal.ts`. Light, machines and camera: `atmosphere.ts`. Sound: `src/audio/mix.ts`. All three are pure and tested in Node.
- `scene.rml`, `room_data.as`, `room.glb`, `src/generated/` and `public/audio/` are generated. Edit the tools, not the files.
- `tools/browser/listen.mjs` checks the real sound output, `duration.mjs` the length, `record.mjs` and `tools/trailer/` make the videos.
- Match typed characters with `event.key`. Move 3D keys with `event.code`.
- Input, timer and pause rules are in [05](docs/research/05-ux-interaction-analysis.md). Change the document when a rule changes.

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
