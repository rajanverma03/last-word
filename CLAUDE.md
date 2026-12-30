# LAST WORD

First-person narrative typing survival game for desktop browsers, by Vayu Studio.

**Current state:** Phase 03 (player validation and Chapter 01 plan) is ready for review. The playable prototype is in `prototype/`. Do not start Chapter 01 production until the studio approves the [Phase 03 summary](docs/phase-03/09-phase-03-summary.md). There is no Git repository yet.

## Locked direction

Do not change these without the studio's approval.

- Visual fidelity very close to HOT KEYS, with original content
- First-person camera, desktop first, WebGL 2
- Google Chrome only. Do not test or add work for other browsers
- Rive-first: Rive Editor, Rive CLI, RML, AnimaScript where supported
- First chapter: THE AWAKENING, on an abandoned spacecraft

## Architecture

- Recommended: Rive-first, subject to the 3D proof in [09](docs/research/09-architecture-comparison.md). Fallback: Three.js scene with Rive interface.
- Flow is one way: input adapter, game core, events, presenters.
- The game core has no rendering, DOM or Rive imports, and is tested on its own.
- Only the Rive bridge may import the Rive runtime.
- Gameplay state decides visuals. An animation never decides gameplay.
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
- `rive push` overwrites Editor changes and `rive pull` overwrites local files. Check which side is newer first.
- Do not claim a test, frame rate or browser result that was not measured. Record the machine, browser and date.
- Do not sacrifice the visual benchmark for convenience, or reliability for effects.

## Working style

- Work in the order and checkpoints of the Phase 02 plan in [12](docs/research/12-phase-01-summary.md).
- Record decisions in `docs/`, with the reason.
- In research documents, keep verified facts, inferences and proposals labelled as in [01](docs/research/01-project-overview.md).
