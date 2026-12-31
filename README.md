# LAST WORD

A first-person typing survival game for desktop browsers, by Vayu Studio.

You wake at a terminal on a station with no crew and little air. Typing is the only thing that works. Then the terminal says someone else is using the air.

![The last call: the player and someone else type one sentence together](docs/phase-07/images/call.jpg)

## Status

**The game is complete.** It has two chapters, THE AWAKENING and DECK 04, with 24 typed challenges, a choice and two endings. Progress is saved in the browser. It has been tested by scripts in Chrome. No player sessions were held, by the studio's decision.

| Phase | Result | Release tag |
|---|---|---|
| 01 to 03 | Research, prototype and chapter plan | `v0.3.0` |
| 04 | Chapter 01 complete | `v0.4.0` |
| 05 | [Release version](docs/phase-05/08-phase-05-completion-report.md), sound, tests and videos | `v0.5.0` |
| 06 | [Sound of real materials, stronger feedback](docs/phase-06/01-sound-and-feedback.md) | `v0.6.0` |
| 07 | [Chapter 02 and the finished game](docs/phase-07/01-the-end-of-the-story.md) | `v1.0.0` |

## Play

**Online: [itch.io](https://rajanverma03.itch.io/last-word) or [Vercel](https://last-word-two.vercel.app)**, in Google Chrome on a desktop computer.

### On your own computer

Needs Node 22.18 or newer and **Google Chrome on a desktop computer**. No other browser is supported.

```bash
cd prototype && npm install && npm run build && npm run preview
```

Open http://localhost:4173, turn the sound on and press any key. Escape opens the settings, including the volumes. The title goes on from the last command, or 1 and 2 pick a chapter. `npm run dev` starts the version for editing at http://localhost:5173.

## Videos

The trailer and a full gameplay video are in `artifacts/phase-07/video/` on the studio's Mac. They are too large for git. [How they were made](docs/phase-05/04-video-production-and-editing.md).

## Read this

| If you want | Open |
|---|---|
| The version for Rive Realm | [Phase 07](docs/phase-07/02-the-rive-realm-version.md) |
| How the story ends, with spoilers | [Phase 07](docs/phase-07/01-the-end-of-the-story.md) |
| What Chapter 01 contains | [Story and gameplay](docs/phase-04/02-chapter-01-story-and-gameplay.md) |
| How it is built | [Implementation](docs/phase-04/01-implementation-summary.md), [Rive and renderer](docs/phase-04/03-rive-and-renderer-integration.md), [sound and interface](docs/phase-04/04-audio-and-ui-implementation.md) |
| What changed in the sound and feedback | [Phase 06](docs/phase-06/01-sound-and-feedback.md) |
| How it sounds | [Audio design](docs/phase-05/01-audio-design-and-implementation.md) |
| How long it is, and why | [Length and pacing](docs/phase-05/02-gameplay-duration-and-pacing.md) |
| How it was tested | [Chrome QA and performance](docs/phase-05/06-chrome-qa-and-performance.md) |
| What is still open | [Known issues](docs/phase-05/07-known-issues-and-release-limitations.md) |
| The Chapter 01 story | [Story proposal](docs/phase-03/05-the-awakening-story-proposal.md) |
| The six original challenges | [Gameplay structure](docs/phase-03/06-chapter-01-gameplay-structure.md) |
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

## Licence

The program code is under the MIT License. The story, room, art, sound and names are not: all rights are reserved for Vayu Studio. The fonts keep their own Open Font License. [LICENSE.md](LICENSE.md) says which file belongs to which part.
