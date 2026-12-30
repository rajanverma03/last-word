# 12. Phase 01 summary

## Conclusion

LAST WORD is feasible as a first-person 3D typing game in desktop browsers. Build it **Rive-first, starting with a small 3D proof**. If the proof misses its pass conditions, move the 3D scene to Three.js and keep Rive for interface and animation.

## Main findings

1. **HOT KEYS works because one thing matters at a time.** One word, one marked letter, one lit key, one approaching threat.
2. **Its deadline is a character, not a number,** and it ends in a one-key rescue instead of a sudden loss.
3. **Typos cost the streak, not the word.** That keeps typing fluent.
4. **Gamee's listings lean on immediate jeopardy, basic needs and visible restoration.** These fit a dying ship that the player brings back by typing.
5. **Rive's 2D side is ready. Its 3D side is experimental and low-level.** We would write model loading, lighting and materials.
6. **Keys should be read by the web page, not by Rive,** because the browser provides both the typed character and the physical key.

## What we could not establish

All audio in the reference, exact motion timing, the effect of a dead key, focus-loss behaviour and levels 3 to 5. The Gamee games were studied through listings, not played. The checklist is in [11](11-open-questions-and-risks.md#observation-checklist).

## First prototype: THE AWAKENING

One room, one chapter, three to five minutes.

| Step | What happens | Requirement |
|---|---|---|
| 1. Introduction | Dark alcove, failing ship, terminal light only | The player understands the place without text |
| 2. Activation | The player types WAKE. No time limit | Teaches the mechanic and unlocks audio |
| 3. Countdown | Reserve power begins to drain | Shown in the room and as a readable value |
| 4. Challenge | Six to eight phrases, from one word to a short sentence with punctuation | Each phrase is an action or a message |
| 5. Character feedback | Letter, 3D key and sound respond | Within the latency target |
| 6. World reaction | Light, air and heat return, or fail and stay failed | At least three objects change because of typing |
| 7. Outcome | The corridor lights to the sealed door, or the ship goes dark | Both endings add a piece of story |
| 8. Next | Replay, or see the unfinished sentence gain a word | Replay takes one key press |

**Included:** pause on focus loss, the "No deadline" setting, reduced motion, results with WPM, accuracy and streak, loading and error states.

**Not included:** other chapters, accounts, online scores, mobile, recorded voice, monetisation.

**Interactive, not a backdrop:** the keyboard, terminal, lights, frosted panel, fan and door are separate modelled objects with states set by the game.

**Failure rule to test [P]:** a missed phrase offers one override key. If that is missed, one ship system is lost. Losing three ends the run.

## Phase 02 plan

Each step ends in a checkpoint that can be reviewed. Do not start a step until the one before it passes.

| Step | Work | Done when |
|---|---|---|
| 1. Setup | Create the repository, add the dependencies listed in [09](09-architecture-comparison.md), install the Rive CLI, pin versions | An empty Rive file loads in the page |
| 2. Game core | Input adapter, validator, clock, scoring, chapter states, with tests for every rule in [05](05-ux-interaction-analysis.md) | All tests pass with no renderer |
| 3. 3D proof | One corner of the alcove, as defined in [09](09-architecture-comparison.md#the-3d-proof) | Six conditions recorded as pass or fail |
| 4. **Decision** | Confirm Rive-first or switch to hybrid | Written decision with measurements |
| 5. Playable grey version | Whole chapter flow with simple shapes, for timing only. Never shown as final art | Start to replay works by keyboard alone |
| 6. Final environment | Models, baked light, state changes | Rubric score of at least 16 of 20 |
| 7. Motion, HUD, audio | State machines, typography, sound | Feedback matches [06](06-motion-and-audio-analysis.md) |
| 8. Hardening | Browser matrix, context loss, focus, layouts, performance | Results recorded against [10](10-performance-requirements.md) |
| 9. Playtest | At least five people who have not seen the game | Findings recorded and prioritised |

Steps 2 and 3 can run side by side after setup.

**Needed from the studio:** a Rive account signed in on the build machine for step 3, because 3D builds must be signed, and a slower test computer by step 8.

## Acceptance criteria

| Criterion | Status | Where |
|---|---|---|
| Reference analysed, or gaps documented | Met, with audio and timing listed as gaps | 02, 11 |
| Deadline interaction breakdown | Met, two rules unresolved | 03 |
| Visual benchmark defined | Met | 04 |
| First-person direction documented | Met | 01, 04, 12 |
| Gamee Studio research | Met from public listings; games not played | 07 |
| Rive capabilities verified in official docs | Met by documentation, not by our own tests | 08 |
| Experimental capabilities identified | Met | 08 |
| Architecture options compared | Met | 09 |
| Technical risks documented | Met | 11 |
| Recommendation justified | Met, conditional on the 3D proof | 09 |
| Prototype requirements defined | Met | 12, 05 |
| Clear implementation plan | Met | 12 |
