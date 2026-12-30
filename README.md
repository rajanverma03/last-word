# LAST WORD

A first-person typing survival game for desktop browsers, by Vayu Studio.

You wake at a terminal on a station with no crew and little air. Typing is the only thing that works. Then the terminal says someone else is using the air.

## Status

**Phase 04: Chapter 01, THE AWAKENING, is complete and ready for review.** It plays from the title to the end card, with six typed challenges. Chapter 02 has not been started, and no player session has been recorded yet.

See the [completion report](docs/phase-04/08-phase-04-completion-report.md).

## Play

Needs Node 22.18 or newer and **Google Chrome on a desktop computer**. No other browser is supported.

```bash
cd prototype && npm install && npm run build && npm run preview
```

Open http://localhost:4173 and press any key. Escape opens the settings. `npm run dev` starts the version for editing at http://localhost:5173.

To run a player session, open http://localhost:4173/playtest.html and follow the [test plan](docs/phase-03/02-player-test-plan.md).

## Read this

| If you want | Open |
|---|---|
| What the chapter contains | [Story and gameplay](docs/phase-04/02-chapter-01-story-and-gameplay.md) |
| How it is built | [Implementation](docs/phase-04/01-implementation-summary.md), [Rive and renderer](docs/phase-04/03-rive-and-renderer-integration.md), [sound and interface](docs/phase-04/04-audio-and-ui-implementation.md) |
| How it was tested | [Test results](docs/phase-04/06-test-results.md) and [performance](docs/phase-04/05-performance-and-optimization.md) |
| What is still open | [Known issues](docs/phase-04/07-known-issues-and-limitations.md) |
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
