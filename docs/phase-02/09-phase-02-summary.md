# Phase 02.09. Summary

**Rive can carry the 3D world.** One spacecraft corner and one typed emergency run in Chrome from a signed Rive file, at 120 FPS on the test Mac. We recommend staying Rive-first, with three checks left: the studio's visual score, more browsers and a slower computer.

![The reveal after success](screenshots/06-success-1920x1080.png)

## Built

- A first-person room: terminal, keyboard, window, fan, oxygen gauge, corridor and sealed door
- One full round: wake, type, succeed or fail, retry
- Light, frost, fan and gauge that follow the deadline
- Rules separated from visuals, 34 rule tests and 13 browser checks

## Known limitations

- Safari, Firefox and Edge are untested. The current proof covers Chrome and Brave
- Measured on one fast Mac
- 186,782 triangles, 25% over the starting limit
- At 2x density, a key takes up to about 64 ms to show, over the 50 ms target
- The Rive splash plays at the start on the free plan
- Commands longer than about 14 characters do not fit the screen
- Sound is a placeholder
- Small dark gaps show around the far door in some light
- Refusal of unsigned files is documented by Rive, not tested by us
- No playtest with new players yet

## Next phase, for approval

1. Close the three open checks in [06](06-architecture-decision.md).
2. Watch five new players play this one round.
3. Then plan Chapter 01 around the [story beat](07-story-beat-proposal.md).

Chapter 01 production has not started.

## Documents

[01 Scope](01-phase-02-scope-and-acceptance.md) · [02 Audit](02-environment-and-tool-audit.md) · [03 3D proof](03-rive-3d-proof-report.md) · [04 Playable slice](04-first-playable-slice.md) · [05 Performance](05-performance-results.md) · [06 Decision](06-architecture-decision.md) · [07 Story](07-story-beat-proposal.md) · [08 Run and review](08-run-and-review-instructions.md)
