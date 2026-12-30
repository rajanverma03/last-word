# 02. HOT KEYS reference analysis

Reference: <https://rive.app/realm/?post=hot-keys-aoxnto>. Labels are defined in [01](01-project-overview.md#how-evidence-is-labelled).

## How it was studied

The live game was played on 30 December 2026 in a Chromium-based browser on an Apple M4 Mac (16 GB), with keys sent by automation and screenshots taken between inputs.

| Run | Setup | Result |
|---|---|---|
| 1 | PORCH, no typing | Lost, 0 WPM |
| 2 | PORCH, mixed correct, wrong and missing input | Lost, 3 WPM, 83% accuracy, score 1,094 |
| 3 | PORCH, mostly correct | Lost at 14 of 24 words, 17 WPM, 78%, 4,679, best combo 43 |
| 4 | PORCH, Kid Mode, all correct | Cleared 24 of 24, 9 WPM, 100%, 11,579, best combo 118 |
| 5 | MALL, Kid Mode | Opening only |

### Limits of this method

- **No audio.** The tools cannot hear. Every audio statement about the reference is marked [N].
- **No reliable timing.** The browser pane was hidden and input was automated, so durations and WPM figures are not representative of a person playing.
- **No very short motion.** Anything under about 200 ms can fall between screenshots.
- **Partial coverage.** Levels 3 to 5 and the GRAVITY and KAIJU worlds were not played.

[11](11-open-questions-and-risks.md) has a checklist for a person to close these gaps.

## What the game contains

**Three worlds [V].** The page describes GRAVITY (words march at the keyboard and are blasted letter by letter), KAIJU (giant monsters hunt ships in a harbour) and DEADLINE (zombies want your keyboard). Each world is stated to have five levels.

**Navigation by typing [V].** The menu reads "CHOOSE A WORLD: TYPE ITS NAME". Three retro monitors on a dark reflective desk show live scenes. Typing D dims the other worlds, colours the typed letter and lights the next key. A level is started the same way. The player learns the core mechanic before the first challenge.

**Deadline levels [V].** PORCH, MALL, SCHOOL, LIBRARY and TYPO. Only PORCH is open at first; clearing it unlocked MALL.

**Kid Mode [V].** A toggle on K that removes losing. The creator says in the page comments that it was added after a player asked for a version without timing.

## Public reception

At the time of viewing the page showed 12K plays, 359 hours played, 42 likes and 33 comments [V]. That averages under two minutes per play [I]. Useful points from the visible comments:

- One player found the next word hard to see. Readability matters even at this level of polish.
- One reported heavy lag in Chrome on Android, which supports our desktop-first decision.
- One liked that the game says which letters it will bring back next time.
- One reported keys hidden behind other elements in KAIJU at small window sizes, since fixed. Window resizing needs explicit testing.

## How it appears to be built

- It is published on Rive's Realm platform by Guido Rosso [V].
- The page is cross-origin isolated, and asking the game canvas for a rendering context throws `InvalidStateError` [V]. That is consistent with rendering being handed to a worker through `OffscreenCanvas` [I].
- The 3D is most likely drawn with Rive's GPU Canvas, because that is Rive's documented route to 3D [I]. We found no public build notes from the author, so the asset pipeline, shaders and render settings are unknown [N].

## What makes it work

| Quality | How the reference achieves it | What we take from it |
|---|---|---|
| One focal point | Only one word is active, with one underlined letter and one lit key | One active target, marked in the text and on the keyboard |
| Threat is visible | The enemy gets closer; the timer bar is secondary | Embody the deadline in the environment |
| Loss is personal | Failing costs a key from the player's own keyboard | Failure must change something the player uses |
| Mistakes are cheap but felt | A wrong key breaks the combo, not the word | Never punish a typo with retyping |
| New idea per level | MALL introduces a BLAST action on the spacebar | One new rule per chapter |
| Fast retry | One key restarts from the results screen | Replay in one key press |

Details follow in [03](03-deadline-mode-breakdown.md), [04](04-visual-analysis.md), [05](05-ux-interaction-analysis.md) and [06](06-motion-and-audio-analysis.md).
