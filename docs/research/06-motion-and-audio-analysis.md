# 06. Motion and audio analysis

## Motion in the reference

Exact durations were not measurable. This table records what changes, not how long it takes.

| Moment | Observation | Label |
|---|---|---|
| Idle | Crowd sways and walks; houses and palms drift past while the keyboard stays still | [V] |
| Next key | One key turns yellow and sits at a different height from the others | [V] |
| Correct key | Letter changes colour, underline moves on, score rises, next key lights | [V] |
| Key press travel | Not captured between screenshots | [N] |
| Wrong key | Combo disappears. No shake or flash captured | [V] / [N] |
| Word complete | Zombie is thrown into the air with debris; a bonus number pops up | [V] |
| Time running out | Enemy closes in; bar shortens and changes colour | [V] |
| Rescue prompt | One key pulses above the enemy | [V] |
| Key lost | Key cracks and turns green; "H IS DEAD" style message | [V] |
| Failure | Enemies lean over the keyboard; the scene darkens; results appear | [V] |
| Success | Confetti, then the scene dims behind the results | [V] |
| Between worlds and levels | A brief flat pale-blue frame, then the new scene | [V] |
| Camera | No sudden camera movement seen while typing | [V] |

**The principle [I]:** large motion happens between words, small motion happens within them. While the player reads and types, only the current letter, the current key and the slow approach change.

## Motion rules for LAST WORD [P]

All durations are starting values to tune by feel.

| Event | Response | Start value |
|---|---|---|
| Correct key | 3D key travels, letter locks in, small terminal glow | Begins on the next frame, 80 to 120 ms |
| Wrong key | Letter jolts sideways, key flickers, terminal line distorts | 120 to 160 ms, never blocks input |
| Phrase complete | A ship system starts: light, fan or screen | 500 to 900 ms; next phrase is ready before it ends |
| Tense stage | One corridor section goes dark; breath fogs the glass | At 50% of the time left |
| Critical stage | Emergency light, dust falls, terminal voltage dips | At 20% of the time left |
| System lost | A light fails for good and leaves the room changed | 700 to 1,200 ms |
| Activation | Camera settles onto the terminal | 1.5 to 2.5 s, skippable |
| Success | Light runs down the corridor and reveals something | 3 to 5 s, skippable |
| Failure | Light withdraws until only the terminal cursor remains | 2 to 3 s, skippable |

- The camera does not move while a phrase is active, apart from breathing motion small enough not to shift text. Reduced motion turns it off.
- Environmental motion must never sit directly behind the active phrase.
- Progress is always correct even if an animation is interrupted.

## Audio in the reference

**None of the audio was heard [N].** The only verified facts are that the game has a sound control in the top corner [V], and that the brief describes the reference as having sound synchronisation. Typing, correct, error, countdown, ambient, success and failure sounds all need a person to listen, using the checklist in [11](11-open-questions-and-risks.md#observation-checklist).

## Audio plan for LAST WORD [P]

| Layer | Purpose | Notes |
|---|---|---|
| Key press | Physical confirmation | 6 to 8 variations so fast typing does not sound mechanical |
| Correct character | Progress | Quiet tonal layer that rises through a phrase |
| Error | Clear and not irritating | Short, low, no buzzer |
| Phrase complete | Reward | The sound of the actual system coming back |
| Countdown | Pressure without a clock | Hull stress and air pressure; ticking only at critical |
| Ambient | Place | Changes as systems return or fail |
| Voice or message | Story | Text first; recorded voice is a later decision |
| Success and failure | Resolution | Built from the ambient layers, not a separate jingle |

### Synchronisation

- A sound and its animation are triggered by the same game event. Neither triggers the other.
- Audio starts only after a key press or click, because browsers block it until then. The typed activation step provides that naturally.
- "Audio-reactive" light should follow the known game event or a pre-authored envelope. Live audio analysis is optional.
- Rive Audio Events play once and cannot be paused, mixed or panned, so they suit short sounds. Ambient beds and mixing need scripted audio or the browser's Web Audio API. See [08](08-rive-technical-feasibility.md).
