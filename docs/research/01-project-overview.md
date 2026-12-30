# 01. Project overview

Phase 01 research, 30 December 2026. Nothing in this phase is game code.

## What LAST WORD is

LAST WORD is a first-person typing survival game for desktop browsers. The player sits at a keyboard inside a story, and typing is the only thing that keeps them alive. It is not a typing-speed site with a theme on top.

| Item | Decision | Status |
|---|---|---|
| Studio | Vayu Studio | Given |
| Genre | Narrative-driven 3D typing survival | Locked |
| Camera | First-person | Locked |
| Platform | Desktop browser first | Locked |
| Graphics | WebGL 2 | Locked |
| Tooling | Rive-first: Rive Editor, Rive CLI, RML, AnimaScript where supported | Locked |
| Visual fidelity | Very close to HOT KEYS | Locked |
| First chapter | THE AWAKENING, on an abandoned spacecraft | Working title |

## The benchmark and what it is for

HOT KEYS by Guido Rosso, specifically its Deadline mode, sets the quality bar for keyboard interaction, character feedback, deadline pressure, motion and presentation: <https://rive.app/realm/?post=hot-keys-aoxnto>.

We match its level of craft. We do not reuse its assets, characters, scene composition, layout, code or branding. In practice LAST WORD must not have: a street or mall of approaching cartoon zombies, a cream keyboard on a coral case, keys that get eaten as lives, speech-bubble word cards over enemies, or a three-monitor world menu.

## Design pillars

1. **The keyboard is the controller and the lifeline.** Every correct key visibly does something in the world.
2. **The deadline is a thing in the room.** The player should feel time running out without reading a clock, and still be able to read one.
3. **The world answers within a frame or two.** Feedback is immediate; decoration never delays it.
4. **Every session ends on a question.** The player returns to learn what happened, not only to raise a score.
5. **Readable first.** The word being typed is always the clearest thing on screen.

## How evidence is labelled

These labels are used in every document.

| Label | Meaning |
|---|---|
| **[V]** Verified | Seen in the live reference, or stated in official documentation |
| **[I]** Inferred | A reasonable conclusion from evidence, not directly confirmed |
| **[N]** Not observed | We could not see, hear or measure it |
| **[P]** Proposal | Our design or engineering choice for LAST WORD |

## Phase 01 boundaries

- Research, comparison and recommendation only.
- No dependencies were installed and no repository was created.
- No performance result is claimed for LAST WORD, because nothing has been built.

## Document map

| File | Covers |
|---|---|
| [02](02-hot-keys-reference-analysis.md) | How HOT KEYS was studied and what it contains |
| [03](03-deadline-mode-breakdown.md) | Deadline mode rules and flow |
| [04](04-visual-analysis.md) | Visual benchmark and our quality bar |
| [05](05-ux-interaction-analysis.md) | UX, plus the keyboard and typing system design |
| [06](06-motion-and-audio-analysis.md) | Motion and audio |
| [07](07-gamee-studio-research.md) | Narrative and retention patterns |
| [08](08-rive-technical-feasibility.md) | What Rive can do today |
| [09](09-architecture-comparison.md) | Rive-first against hybrid, and the recommendation |
| [10](10-performance-requirements.md) | Performance targets and how to measure them |
| [11](11-open-questions-and-risks.md) | Risks, open questions, observation checklist |
| [12](12-phase-01-summary.md) | Summary, first prototype and Phase 02 plan |
