# Phase 03.07. Chapter 01 production roadmap

**[P] A plan for review. None of this has started.** It builds the [story](05-the-awakening-story-proposal.md) and the [six challenges](06-chapter-01-gameplay-structure.md) by extending the current prototype. It uses Rive throughout and targets Google Chrome on desktop. No new library is needed for any item.

Dates are left out until the studio decides who works on it and how much time they have.

## Order of work

Each milestone ends in a build that can be played and reviewed. Work stops at each gate for the studio.

| Milestone | What can be played | Gate |
|---|---|---|
| **M0. Player findings** | The current prototype, with faults fixed from five sessions | The Phase 03 goals are met, or the studio accepts the gaps |
| **M1. Whole chapter, rough** | All six challenges in order, with today's room, simple state changes and temporary sound | The story makes sense and the pace works. Two or three new players finish it |
| **M2. Finished opening** | WAKE and RESTORE OXYGEN at final quality | Visual score of 16 or more, with no zeros |
| **M3. Finished chapter** | Challenges 3 to 6 and the ending at final quality | Five new players. Most can say what the ending asks |
| **M4. Release candidate** | The signed build, without the Rive splash if approved | Every acceptance check passes |

M1 comes before finished art on purpose. It is the cheapest point to find out that a challenge does not work.

## Work areas

Priority: **P1** the chapter cannot work without it, **P2** needed for quality, **P3** can be cut.

### 1. Environment and 3D assets

| | |
|---|---|
| Priority | P2 (door bolts are P1) |
| Depends on | Story approval. M1 for final placement |
| Deliverables | Two moving door bolts, repaired doorway seal, smoother corridor frames, larger note, crew jacket marked 214 (P3) |
| Risks | Fabric is hard to build in code. The triangle budget has about 37,000 left |
| Accepted when | Rubric criteria 2 and 10 both score 2, the total stays under 150,000 triangles, and the bolt can be seen from the seat |

### 2. Rive scenes and visual systems

| | |
|---|---|
| Priority | P1 |
| Depends on | Story text. Longer-command approval |
| Deliverables | Two-line terminal, room states for heat, scan and signal, keys that press themselves, contact and ending screens |
| Risks | GPU Canvas is experimental and changes between releases. One Rive file holds the whole room, so two people cannot easily edit it at once |
| Accepted when | Every state can be shown on demand for review, the signed file has no errors, and the Rive version is pinned |

### 3. Gameplay mechanics

| | |
|---|---|
| Priority | P1. **Start here** |
| Depends on | Approved gameplay structure |
| Deliverables | A chapter sequence in place of the single beat, a content list for all six challenges, retry from the current challenge, two commands on one clock, extra time after two failures |
| Risks | Growing `Game` by adding special cases. The sequence should be data, not code for each challenge |
| Accepted when | The rules run without graphics, each challenge has tests for success, failure and retry, and the current 35 tests still pass |

### 4. Typing and keyboard input

| | |
|---|---|
| Priority | P1 |
| Depends on | 3 |
| Deliverables | Number keys checked and lit, line changes, input ignored while keys press themselves, a stronger prompt after 8 seconds of waiting |
| Risks | Fast typists may press the first letter of the next command early. Number keys differ on some layouts, such as French |
| Accepted when | Keys typed during a self-typed line never count as errors, line changes lose no letters at 100 words a minute, and digits work on the layouts tested |

### 5. Narrative and terminal content

| | |
|---|---|
| Priority | P1 |
| Depends on | Story approval |
| Deliverables | Final terminal text, failure lines, knock and reply timing, a one-page list of story facts for later chapters |
| Risks | Players may skip text. The ending depends on them remembering DO NOT from the opening |
| Accepted when | At M1, players can retell the story, and at least half connect the ending with the opening |

### 6. Animation and environmental effects

| | |
|---|---|
| Priority | P2 |
| Depends on | 2, and M1 timing |
| Deliverables | Ice-like frost, lamp sequence towards the door, screen-only blackout, double step in the oxygen column, bolt release |
| Risks | Effects that hide the command. Frost and dust are drawn per pixel and cost the most on slow computers |
| Accepted when | Each effect has one meaning, none crosses the active letters, and reduced motion still tells the same story |

### 7. Audio

| | |
|---|---|
| Priority | P2 (knocks are P1) |
| Depends on | M1 timing. A decision on who makes it |
| Deliverables | Original key sounds, room tone, fan, frost, knocks, alarm, success and failure, and a silence before the ending |
| Risks | Today's sound is generated and temporary. Good audio needs a sound designer or time to learn it |
| Accepted when | All sound is original or licensed with a record, every cue has a visual equal, and sound adds no delay to a key press |

### 8. UI and accessibility

| | |
|---|---|
| Priority | P1 |
| Depends on | 2 and 3 |
| Deliverables | Pause and settings screen, no-deadline mode, reduced motion, sound level, chapter end screen |
| Risks | Settings exist only as address options today, so players cannot find them |
| Accepted when | Every setting can be reached by keyboard, amber and red are never the only signal, and the page announces each command to a screen reader |

### 9. Performance

| | |
|---|---|
| Priority | P1 |
| Depends on | Access to a slower computer |
| Deliverables | A baseline on a slower Mac or Windows computer in Chrome, a lower detail setting if needed, a measurement at every milestone |
| Risks | **All results so far come from one fast Mac** |
| Accepted when | 60 FPS and a 50 ms key response on the agreed slower computer, and playable within 5 seconds at 50 Mbps |

### 10. Quality checks and release preparation

| | |
|---|---|
| Priority | P1 |
| Depends on | All areas |
| Deliverables | Chrome run-through of every challenge and failure, five-player test at M3, version control, signed release build, hosting choice, credits and licences |
| Risks | The project has no version history today. The free Rive plan allows 50 signed builds a month and adds a splash |
| Accepted when | A clean run and a run failing every challenge both finish without errors, and a new person can run the project from the README |

## If time is short

Cut in this order: crew jacket, challenge 5's door-lamp glow, smoother corridor frames. Then cut challenge 3 and move its reveal into challenge 2. Do not cut WAKE, the contact scene or the ending, because the story depends on them.

## Not in this plan

Chapter 02, a menu for several chapters, scores, accounts, mobile, other browsers and online features.
