# 11. Open questions and risks

## Risks

| # | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| 1 | Rive's 3D API changes during production | High | High | Pin versions, isolate Rive in one module, upgrade only on purpose |
| 2 | Our own renderer cannot reach the visual benchmark | Medium | High | 3D proof with fixed pass conditions and Three.js as fallback |
| 3 | The proof grows into building an engine | Medium | High | One round of fixes, then switch |
| 4 | Too close to HOT KEYS in look or ideas | Medium | High | Exclusion list in [01](01-project-overview.md) and a review of each milestone |
| 5 | 3D art takes longer than code | High | High | One small room, baked light, few hero objects |
| 6 | Good frame rate only on fast machines | Medium | High | Name a slower test machine early |
| 7 | Publishing depends on Rive's signing service and plan limits | Medium | Medium | Keep signed builds, batch publishes, choose a plan before launch |
| 8 | Editor and CLI overwrite each other's work | Medium | Medium | One owner per file, version control, pull before Editor work |
| 9 | Pressure makes the story unreadable | Medium | High | Story inside short phrases and between them, never in a second text block |
| 10 | Typing feels unfair on non-US keyboards | Medium | Medium | Match the produced character and test at least three layouts |
| 11 | Graphics context loss ends a run | Low | Medium | Pause, rebuild, keep progress |
| 12 | Browser audio starts late or silent | Medium | Low | Typed activation step unlocks audio |

## Decisions for the studio

None of these block the 3D proof. The default applies unless changed.

| Question | Default |
|---|---|
| Is the THE AWAKENING direction in [07](07-gamee-studio-research.md) right? | Use it for the prototype |
| Who creates the 3D assets? | Built in Blender for this project |
| Which slower machine represents players? | Must be named in Phase 02 |
| Which Rive plan? | Free for the proof, reviewed before a public release |
| Is publishing on Rive's Realm a goal? | No, standalone web game |
| Languages? | English only, with text kept in data files |
| Is there a launch date? | None assumed. A fixed date would favour the hybrid option |

## Technical questions for the proof

- Do several triggers in one frame all reach a state machine?
- Does compressed texture support hold across the four desktop browsers?
- Does the runtime recover fully after `context.gpuLost()`?
- What is the real delay from key to pixel through data binding?
- How are Rive Audio Events timed during fast typing?

## Observation checklist

These points about HOT KEYS could not be confirmed. A person with sound on and a visible window can complete the list in one sitting. Record the screen at 60 FPS and step through the frames for timing.

**Audio**

- [ ] Key press: same sound or variations? Different for correct and wrong?
- [ ] Does pitch or intensity rise with the combo?
- [ ] Is there a sound for time running out? When does it start?
- [ ] Ambient sound and music: do they change with danger?
- [ ] Rescue prompt, lost key, success and failure sounds
- [ ] Are light and animation in step with the music?

**Motion and timing**

- [ ] Key press travel distance and duration
- [ ] Wrong-key feedback: shake, flash or colour?
- [ ] Time from word appearing to rescue prompt, on the first and last word
- [ ] Length of the rescue window
- [ ] Time from failure to being able to restart

**Rules**

- [ ] What happens to a word that contains a dead key?
- [ ] Does the game speed up within a level?
- [ ] Does holding a key count more than once?
- [ ] What happens on clicking away, switching tabs or minimising?
- [ ] Is a normal win different from a Kid Mode win?
- [ ] What does BLAST do in MALL, and what recharges it? One press at the start showed no visible effect
- [ ] The new rule in SCHOOL, LIBRARY and TYPO

**Technical**

- [ ] Frame rate in Chrome and Safari during the busiest moment
- [ ] Behaviour at small window sizes and on a non-US layout
