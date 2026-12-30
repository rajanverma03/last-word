# Phase 03.09. Summary

**The plan for Chapter 01 is ready for review. The player test is ready but has not been run.** No player feedback exists yet, and Chapter 01 production has not started.

## Results

| Question | Answer |
|---|---|
| Visual quality | **15 of the 18 points that can be judged.** The build passes at 16, so the last item, which needs new players, decides it |
| Main weaknesses | Frost looks like cloud, and the doorway seal looks torn. There is no fabric, and small text is soft on Retina |
| Key response | 32 ms on a large Retina page, from 64. The target is 50 |
| Detail | 112,666 triangles, from 186,782. The limit is 150,000. No visible loss found |
| Frame rate | 120 FPS on an Apple M4 MacBook Pro in Chrome 159. No slower computer tested |
| Player tests | 0 of 5 |
| Technology | Stay with Rive |

## The proposal

**Story.** The terminal shows an unfinished sentence: DO NOT. You restore your air and find someone alive behind a door sealed from your side. At the end the keyboard moves by itself and finishes it: DO NOT LEAVE ME. [Full story](05-the-awakening-story-proposal.md)

**Gameplay.** Six short challenges in three to five minutes, each adding one thing: WAKE, RESTORE OXYGEN, SCAN DECK 04, SEND HEAT TO STATION 03, WHO ARE YOU, then BOOST SIGNAL and KEEP LINE OPEN. [Full structure](06-chapter-01-gameplay-structure.md)

**Production.** Five milestones. The whole chapter is playable in rough form before any finished art. [Full roadmap](07-chapter-01-production-roadmap.md)

## Needs approval before Phase 04

| # | Decision | Recommendation |
|---|---|---|
| 1 | Visual score | Confirm or change 15 of 18 |
| 2 | Story and ending | Approve, including DO NOT LEAVE ME |
| 3 | Six-challenge structure | Approve as a starting point, with times open to change |
| 4 | Two-line display for longer commands | Approve |
| 5 | Start production before or after the player sessions | After |
| 6 | A slower computer to test on | Name one |
| 7 | Version control | Start a Git repository before production |
| 8 | Sound owner, and a paid Rive plan | Can wait until M2 and M4 |

## Acceptance checklist

| Requirement from the brief | Status |
|---|---|
| Existing prototype still works | Done. See the checks below |
| Visual quality reviewed honestly | Done, one criterion pending players |
| Five-player test materials ready | Done |
| Real player observations documented | **Pending.** Needs five people |
| Gameplay improvements prioritised | Done |
| Story proposal | Done, for approval |
| Challenge structure | Done, for approval |
| Production roadmap | Done, for approval |
| Rive-first kept, Chrome only | Done |
| Stop before full production | Stopped |

## Checks on the final build

30 December 2026, Apple M4 MacBook Pro, Chrome 159.

| Check | Result |
|---|---|
| Type check and production build | Pass |
| Rule tests | 35 of 35 |
| Play-through checks in Chrome | 13 of 13, no console messages |
| Player session page | Recorded a scripted test round correctly, no console messages |
| Phase 01 and Phase 02 documents | All 31 files unchanged |

The Phase 02 prototype is also kept as it was, in `archive/phase-02-prototype.tar.gz`.

## Next step for the studio

Invite five people who have not seen the game, and follow the [test plan](02-player-test-plan.md). Start the prototype with `npm run dev` and open `http://localhost:5173/playtest.html`.

## Documents

[01 Visual review](01-visual-quality-review.md) · [02 Test plan](02-player-test-plan.md) · [03 Observation sheet](03-player-observation-template.md) · [04 Results](04-player-test-results.md) · [05 Story](05-the-awakening-story-proposal.md) · [06 Gameplay](06-chapter-01-gameplay-structure.md) · [07 Roadmap](07-chapter-01-production-roadmap.md) · [08 Risks and decisions](08-technical-risks-and-decisions.md)
