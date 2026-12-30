# 05. UX, keyboard and typing system

## Part 1. The reference

| Topic | Observation | Label |
|---|---|---|
| Teaching | No tutorial. Menus are operated by typing | [V] |
| Next action | Shown twice: underlined letter in the word and lit key on the keyboard | [V] |
| Typed letters | Turn yellow in place; the word never moves or re-flows | [V] |
| Results | Every action has a key label; no mouse is needed | [V] |
| Focus | The canvas holds browser focus during play | [V] |
| Input type | Reacts to key events. Text inserted without key events is ignored | [V] |
| Clicking outside | No pause screen appeared | [V] |
| What happens to the clock on focus loss or tab switch | Unclear | [N] |
| Wrong-key animation | None captured; it may be too brief for screenshots | [N] |
| Key repeat, non-QWERTY layouts, input latency | Not tested | [N] |

**Improve on it:** a player reported the upcoming word being hard to see, there was no visible pause on focus loss, and there is no written explanation of the rules.

## Part 2. Rules for LAST WORD [P]

| Case | Rule |
|---|---|
| Matching | Compare the character the layout produces (`event.key`), not the physical position |
| Key animation | Use the physical position (`event.code`), so the right 3D key moves on any layout |
| Case | Ignored by default. A phrase can opt in to exact case |
| Normalisation | Unicode NFC on both sides. Curly quotes and long dashes in content are authored as plain characters |
| Space | A normal required character, drawn with a visible marker when it is next |
| Punctuation | Required exactly where it appears. Not used in the first phrase |
| Wrong character | Does not advance. Breaks the streak, counts as an error, starts error feedback |
| Two commands at once (Phase 07) | The first letter decides which one is typed. Two wrong keys in a row give the choice back, so nobody is held to a stray letter. No deadline |
| Words typed by the other person (Phase 07) | Keys pressed meanwhile are neither right nor wrong. The clock keeps running |
| Missing letters (Phase 07) | Shown as question marks, not lit. Two misses or 14 seconds give one away |
| Backspace | Consumed and ignored during a phrase, because wrong characters are never inserted. No penalty |
| Key repeat | `event.repeat` is ignored for matching |
| Duplicate events | A second keydown for a held key without a keyup is ignored |
| Modifier keys | Alone they do nothing. Shift and AltGr are allowed when they produce a character |
| Browser shortcuts | Anything with Ctrl or Cmd is left to the browser and never counted. AltGr reports as Ctrl+Alt on some systems and must be excluded from this rule |
| Default actions | Prevented only for keys the game uses, such as Space, Backspace, `'` and `/` |
| Dead keys and IME | Ignore events while composing. First content uses unaccented letters only |
| Focus lost or tab hidden | Pause at once, clear held keys, show "Paused" |
| Resume | CONTINUE in the menu (Enter or Escape), then a three-second countdown. The key that resumes is not counted. *Changed in Phase 04: before, any key resumed* |
| Escape | Opens the settings menu anywhere, and pauses what can be paused. *Changed in Phase 04: before, it only paused* |
| Story moments | Typing is ignored. Enter asks, a second Enter within 2.5 s skips. The ending cannot be skipped the first time. *Added in Phase 04* |
| Failure | Enter restarts the same challenge. After two failures it gives 1.5 times the time, then twice; Space keeps the old time. *Added in Phase 04* |
| Long commands | Up to 14 characters on one line. Longer ones break between words and are typed line by line at the same letter size. The space that ends a line is typed. *Added in Phase 04* |
| Hidden characters | A command can ask for something the player has to know. Hidden characters show as ?, and appear after two wrong keys or 14 s without a key. *Added in Phase 05* |
| Keys when nothing can be typed | They click, and change nothing. *Added in Phase 06* |
| Sound permission | The first key or click starts the sound. A hidden tab is silent. *Changed in Phase 05: a click now counts too* |
| Fast typing | Each event is processed in order when it arrives, never once per frame |

### Timer rules

- The clock is a monotonic value the game core advances. It is never read from an animation.
- It starts when the phrase becomes typeable, not when its entrance animation begins.
- It stops in every pause state and during story moments. *Phase 04: a story moment that is paused goes straight on, with no countdown.*
- A challenge can give time back for each right letter, never above the full time. Only I AM HERE, STAY WITH ME does. *Added in Phase 05.*
- If a frame takes longer than 250 ms the excess is dropped, so a stall does not cost the player.
- If the last correct key and the expiry fall in the same step, the event with the earlier timestamp wins. A tie goes to the player.

**Starting formula:** `time = 1.5 s + characters x (12 / target WPM)`. At 25 WPM a 15-character phrase gets 8.7 s. All values need playtesting.

## Part 3. System design

One direction of flow. Gameplay state decides what is shown; nothing visual can change gameplay.

```text
Browser events
  -> Input adapter        filters, normalises, timestamps
  -> Game core            phrase, clock, score, chapter state (no rendering, no DOM)
  -> Events + snapshot
       -> Scene presenter   3D keys, lights, camera, environment
       -> HUD presenter     phrase, reserve power, score, pause
       -> Audio presenter   sounds and mix
       -> Session log       results and later saves
```

The interface below is a design sketch, not implemented code.

```ts
type InputEvent =
  | { type: "char"; char: string; code: string; at: number }
  | { type: "control"; action: "pause" | "confirm" | "back"; at: number }
  | { type: "focus"; focused: boolean; at: number };

type GameEvent =
  | { type: "phraseStarted"; id: string; text: string; timeMs: number }
  | { type: "charAccepted"; index: number; code: string; streak: number }
  | { type: "charRejected"; expected: string; code: string }
  | { type: "phraseCompleted"; id: string; remainingMs: number }
  | { type: "timeStage"; stage: "calm" | "tense" | "critical" }
  | { type: "overrideOffered"; key: string; windowMs: number }
  | { type: "systemLost"; system: "light" | "heat" | "air" }
  | { type: "paused" | "resumed" }
  | { type: "chapterEnded"; outcome: "success" | "failure"; results: Results };

interface GameCore {
  handle(event: InputEvent): readonly GameEvent[];
  advance(deltaMs: number): readonly GameEvent[];
  readonly snapshot: Readonly<GameSnapshot>;
}
```

| Module | Owns | Must not |
|---|---|---|
| Input adapter | Browser differences, focus, repeat filtering | Know the current phrase |
| Validator | Matching, progress, errors | Know about time or score |
| Clock | Remaining time, stages, pause | Trigger animation directly |
| Scoring | Points, streak, WPM, accuracy | Decide success or failure |
| Chapter state | Flow, systems lost, endings | Touch the renderer |
| Presenters | Turning events into animation, light and sound | Send anything back to the core |

During continuous typing, presenters should interrupt and restart their own animations, never queue them. The core can then run in tests with no browser at all.

### States

`Loading -> Ready -> Intro -> Activation -> Phrase -> (PhraseResolved -> Phrase)* -> Success | Failure -> Results -> Intro`

`Paused` can be entered from any state after Ready and returns to the same state. `Error` covers failed loading and an unrecoverable graphics context.

### Scoring

- WPM is correct characters divided by 5, divided by active minutes. Paused and story time are excluded.
- Accuracy is correct key presses divided by all counted presses, and shows "-" when nothing was typed.

## Accessibility from the first prototype

A "No deadline" setting, reduced motion, no meaning carried by colour alone, no flashing above three times a second, master and separate volume controls, and phrase text available to assistive technology.
