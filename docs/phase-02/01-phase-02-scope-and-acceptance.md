# Phase 02.01. Scope and acceptance

Phase 02 answers one question: can Rive draw a first-person 3D room in a real browser, well enough and fast enough, while the player types? It builds one room and one typed command. It is not Chapter 01.

Labels follow [Phase 01](../research/01-project-overview.md): **[V]** verified, **[I]** inferred, **[N]** not observed, **[P]** proposal. "Tested" means we ran it here and saw the result.

## In scope

- One seated view of an emergency station on an abandoned ship
- One command, RESTORE OXYGEN, with a deadline, a success, a failure and an instant retry
- A signed build running in an installed browser, with measured performance
- A decision: Rive-first, or move the 3D scene to Three.js

## Out of scope

The full chapter, other chapters or worlds, accounts, scores, mobile, final audio and a production asset pipeline.

## Decisions made along the way

| Decision | Reason |
|---|---|
| The room is modelled by a script in this repository, not in Blender | Blender was not installed. The script writes a standard GLB, so a Blender model can replace it through the same loader |
| Default time is 18 s for 14 characters | Long enough for a new player to see the room change. The Phase 01 formula gives 8.2 s at 25 WPM. Set it with `?duration=` |
| Any key wakes the terminal, Enter skips the start-up and retries | One key back into play |
| Only start-up and typing can be paused | Nothing is lost by waiting on the other screens |
| Sound is generated placeholder sound | It lets timing be judged with sound on. It is not a mix proposal |
| Vite and TypeScript are development tools. The only runtime package is `@rive-app/webgl2` | As proposed in Phase 01. No interface framework |

## Acceptance checklist

| Criterion | Status | Evidence |
|---|---|---|
| Phase 01 research inspected, unchanged | Met | [02](02-environment-and-tool-audit.md) |
| Rive CLI and runtime setup documented | Met | [02](02-environment-and-tool-audit.md) |
| Spacecraft corner renders through the browser pipeline | Met in Chrome | [03](03-rive-3d-proof-report.md) |
| First-person viewpoint is coherent | Met, studio to judge | [Screenshots](screenshots/) |
| Terminal and keyboard are part of the 3D scene | Met | [03](03-rive-3d-proof-report.md) |
| A complete command can be typed | Met | [04](04-first-playable-slice.md) |
| Correct and incorrect input have clear feedback | Met | [04](04-first-playable-slice.md) |
| The deadline changes the environment | Met | [04](04-first-playable-slice.md) |
| Success and failure both work | Met | [04](04-first-playable-slice.md) |
| Restart and replay work | Met | [04](04-first-playable-slice.md) |
| Automated typing tests | Met: 34 rule tests, 13 browser checks | [04](04-first-playable-slice.md) |
| Browser performance measured | Met on one machine only | [05](05-performance-results.md) |
| Architecture decision backed by evidence | Met | [06](06-architecture-decision.md) |
| Can be launched from written instructions | Met | [08](08-run-and-review-instructions.md) |
| Limitations stated | Met | [09](09-phase-02-summary.md) |
