# Phase 03.01. Visual quality review

**Proposed score: 15 of the 18 points that can be judged today.** Criterion 6 needs real players, so there is no final score out of 20 yet. It will be 15, 16 or 17. The build passes at 16 with no zeros, so it passes if criterion 6 earns at least 1 point and fails if it earns none.

| Setup | Value |
|---|---|
| Date | 30 December 2026 |
| Browser | Chrome 159, new empty profile |
| Computer | MacBook Pro, Apple M4 |
| Page | 1920 x 1080 at pixel ratio 1 and 2 |
| Evidence | [screenshots/](screenshots/) and [one-round.mp4](one-round.mp4), a failure, a retry and a success |

The criteria are the ten in the [Phase 01 rubric](../research/04-visual-analysis.md#visual-acceptance-rubric), unchanged. That rubric gives 0 to 2 points but does not define each step. I read them as 0 absent, 1 partly met, 2 met.

**This is a proposed score.** The rubric says the studio scores, not the person or tool that built the scene. Please confirm or change it. The side-by-side view with HOT KEYS was not repeated here.

## Scores

| # | Criterion | Score | Evidence | What holds it back |
|---|---|---|---|---|
| 1 | Near objects show bevels and surface detail | 2 | Dished keycaps, worn edges, screws, mug and dials in [03](screenshots/03-first-letter.jpg) and [the key close-up](screenshots/detail-keys-after.png) | |
| 2 | Materials are distinguishable: metal, plastic, glass, fabric | **1** | Copper, painted metal, ceramic, rubber and lit glass read apart in [03](screenshots/03-first-letter.jpg) | There is no fabric. Plastic and painted metal look alike |
| 3 | Contact shadows ground every object | 2 | Mug, clipboard, keyboard and gauge in [03](screenshots/03-first-letter.jpg) | |
| 4 | Two light sources with clear roles, changing with game state | 2 | Calm [03](screenshots/03-first-letter.jpg), critical [08](screenshots/08-critical.jpg), failure [09](screenshots/09-failure.jpg), success [11](screenshots/11-success-end.jpg) | |
| 5 | Three depth layers read clearly | 2 | Keyboard, terminal, corridor and door in [03](screenshots/03-first-letter.jpg) | |
| 6 | A new viewer finds the active character in under a second | **Not yet evaluated** | Needs new viewers. See the [test plan](02-player-test-plan.md) | |
| 7 | A pressed key moves with visible travel | 2 | The O key in [05](screenshots/05-key-down.jpg), and the video | |
| 8 | Text is sharp at pixel ratio 1 and 2 | **1** | Terminal text is clear at [1x](screenshots/03-first-letter.jpg) and [2x](screenshots/04-space-next-retina.jpg) | On Retina it is slightly soft, because 3D resolution is capped. The clipboard note is hard to read at 1x |
| 9 | Idle movement does not distract from the text | 2 | Fan, stars, lamps and dust in the video | Dust crossed the command until it was fixed in this phase |
| 10 | Nothing looks like a placeholder | **1** | No bare gradients, default materials or stock images | [The frost](screenshots/detail-frost.png) looks like cloud, not ice. [The doorway seal](screenshots/detail-door-seal.png) looks torn at its lower corner |
| | **Total** | **15 of 18** | | |

## The areas named in the brief

These map onto the rubric and carry no extra points.

| Area | Finding |
|---|---|
| First-person composition | Strong. Seated height, near keyboard, and the door in view from the first frame. The oxygen gauge hides the lower half of the door |
| Environment | Strong. The corridor is the plainest part |
| Lighting and atmosphere | The best part. The room turns from amber to red and darkens from the far door towards the player |
| Materials and detail | Good, except fabric and frost |
| Keyboard | Good, after the letter on the lit key was fixed |
| Terminal | Good. It sits in the world and lights it |
| Hierarchy | The command is the largest text, and amber marks the next letter. The planet is bright and may compete with it |
| Motion | Clear at each stage. The view turns to the door only after success |
| Typography | Clear up to 14 characters. See [the longer-command design](08-technical-risks-and-decisions.md#longer-commands) |
| Polish | Let down by the seal, the frost and stepped curves in the corridor frames |

## Fixed during this review

Each fault affected reading or story. Nothing else was polished.

| Fault | Change |
|---|---|
| The letter on the lit key faded as the key pulsed | It stays dark. [Before](screenshots/detail-keys-before.png), [after](screenshots/detail-keys-after.png) |
| ENTER was cut off and smeared on its key | Smaller lettering for long key names |
| Lines on the clipboard note ran into each other | Fewer lines with more space. "DON'T OPEN 04" is kept |
| Dust drifted across the command | Dust is hidden in front of the screen |

## Recommended improvements

| Order | Improvement | Criterion |
|---|---|---|
| 1 | Make frost look like ice on the glass: crystal edges growing in from the frame. Chapter 01 uses it as a story signal | 10 |
| 2 | Repair the doorway seal and smooth the nearest corridor frame | 10 |
| 3 | Add one fabric object with a story reason, such as a crew jacket over the side console | 2 |
| 4 | Enlarge the note, or bring it closer | 8 |
| 5 | Lower the planet's brightness while a command is active, if players look away from the terminal | |

Items 1 and 2 together could lift criterion 10 to 2 points. Item 3 could do the same for criterion 2.
