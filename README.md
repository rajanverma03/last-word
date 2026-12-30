# LAST WORD

A first-person typing survival game for desktop browsers, by Vayu Studio.

You wake at a terminal on a ship with no crew and a few minutes of power. Typing is the only thing that works. *(Proposed story direction.)*

## Status

**Phase 03: player validation and Chapter 01 plan, ready for review.** The prototype is one playable emergency in a spacecraft, drawn by Rive. The Chapter 01 plan is written. Player sessions are prepared but not held, and Chapter 01 production has not started.

See the [Phase 03 summary](docs/phase-03/09-phase-03-summary.md).

## Play the prototype

Needs Node 22.18 or newer and **Google Chrome on a desktop computer**. No other browser is supported.

```bash
cd prototype && npm install && npm run dev
```

Open http://localhost:5173, press any key and type RESTORE OXYGEN. Settings and commands are in [run and review](docs/phase-02/08-run-and-review-instructions.md).

To run a player session, open http://localhost:5173/playtest.html and follow the [test plan](docs/phase-03/02-player-test-plan.md).

## Read this

| If you want | Open |
|---|---|
| The Chapter 01 story | [Story proposal](docs/phase-03/05-the-awakening-story-proposal.md) |
| The six challenges | [Gameplay structure](docs/phase-03/06-chapter-01-gameplay-structure.md) |
| The production plan | [Roadmap](docs/phase-03/07-chapter-01-production-roadmap.md) and [risks](docs/phase-03/08-technical-risks-and-decisions.md) |
| What Phase 02 proved | [Phase 02 summary](docs/phase-02/09-phase-02-summary.md) |
| What Phase 01 concluded | [Phase 01 summary](docs/research/12-phase-01-summary.md) |
| The technical choice | [Architecture comparison](docs/research/09-architecture-comparison.md) |
| What Rive can do | [Rive feasibility](docs/research/08-rive-technical-feasibility.md) |
| How the reference works | [HOT KEYS analysis](docs/research/02-hot-keys-reference-analysis.md) and [Deadline breakdown](docs/research/03-deadline-mode-breakdown.md) |
| The visual bar | [Visual analysis](docs/research/04-visual-analysis.md) |
| Typing rules and system design | [UX and interaction](docs/research/05-ux-interaction-analysis.md) |
| Motion and sound | [Motion and audio](docs/research/06-motion-and-audio-analysis.md) |
| Story and retention ideas | [Gamee Studio research](docs/research/07-gamee-studio-research.md) |
| Performance targets | [Performance requirements](docs/research/10-performance-requirements.md) |
| Risks and unknowns | [Open questions and risks](docs/research/11-open-questions-and-risks.md) |

[Project overview](docs/research/01-project-overview.md) explains the goals and evidence labels. Contributors and coding agents should read [CLAUDE.md](CLAUDE.md).

HOT KEYS is the work of Guido Rosso. It is studied here as a quality benchmark, and none of its assets are included.
