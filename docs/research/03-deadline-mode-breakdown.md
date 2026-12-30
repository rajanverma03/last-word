# 03. Deadline mode breakdown

Based on five live runs described in [02](02-hot-keys-reference-analysis.md#how-it-was-studied).

## The loop

1. The player types the level name to start [V].
2. A banner states the threat: "THEY WANT YOUR KEYS / PORCH" [V].
3. A word card appears over one zombie in the crowd [V].
4. The player types it letter by letter while that zombie walks closer [V].
5. Finishing the word throws the zombie away and brings the next word [V].
6. If time runs out, the zombie grabs the keyboard and a single rescue key is shown [V].
7. If the rescue is missed, a key dies [V].
8. The level ends when all words have passed or five keys are dead [V].

## Rules observed

| Rule | Observation | Label |
|---|---|---|
| Level length | PORCH has 24 words, MALL has 28 | [V] |
| Word choice | Random per run, 3 to 6 letters on PORCH, themed to the place (porch, patio, garden, kettle) | [V] |
| Lives | Five slots; each dead key fills one with its letter | [V] |
| Progress | Counts words that have passed, including missed ones | [V] |
| Wrong key | Combo disappears, word progress is kept, Backspace is not needed | [V] |
| Case | Upper and lower case both accepted | [V] |
| Score | Small points per letter, larger bonus per word, rising with combo | [V] |
| Combo | Counts consecutive correct characters across words; reached 118 | [V] |
| Overlap | The next word can start while the last threat is still at the keyboard | [V] |
| Side threat | Quick garden gnomes demand one key press, separate from the word | [V] |
| Look-ahead | Upcoming words are queued at the top of the screen | [V] |
| Adaptation | Results text says enemies "go for your weak keys" and names them | [V] |
| Exact scoring formula | Not derivable from the runs | [N] |
| Effect of a dead key on later words | Contradictory: one word finished with a dead letter, others stalled | [N] |
| Difficulty curve within a level | Not measured | [N] |

## How time is shown

There is **no number**. Time is expressed three ways [V]:

1. **Distance.** The zombie grows from a figure in a crowd to something leaning over the keys.
2. **A thin bar** under the word, appearing once the approach is under way. It is white, then turns red-orange when nearly empty.
3. **A last-chance prompt.** On expiry one pulsing key can still save the situation.

The third step matters most for feel. The deadline is not a cliff; there is a moment of panic in which one key press rescues the player.

## Endings

| | Failure | Success |
|---|---|---|
| Trigger | Fifth dead key | All words passed |
| Banner | "FIVE DEAD KEYS / KEYBOARD EATEN" | "NOT ONE KEY LOST / PORCH SAFE" |
| Scene | Three zombies lean over and eat the keyboard; the scene darkens | Confetti, then the scene dims |
| Results | Stars, words a minute, accuracy, score, best combo, a personal tip | The same, with three stars and an end bonus |
| Next step | Space to play again, Backspace for levels | Space for the next level |

The spacebar in the 3D scene is relabelled AGAIN or NEXT and pulses, so the interface and the world are the same object [V]. The success ending was seen only in Kid Mode; a normal win may differ [N].

## What LAST WORD keeps and changes [P]

| Reference idea | LAST WORD version |
|---|---|
| Approaching enemy as clock | The ship shuts down compartment by compartment, dark and cold moving up the corridor towards the player |
| Bar under the word | A reserve-power line on the terminal, plus a readable seconds value |
| Rescue key | A manual override: one highlighted key held open for a short window, once per phrase |
| Dead keys as lives | Ship systems (light, heat, air) that fail and stay failed for the run, changing the room |
| Random themed words | Authored phrases that are commands or messages, so typing advances the story |
| Tips about weak letters | Used in results from the start; adaptive phrase choice comes later |
| Kid Mode | A "No deadline" setting from the first prototype |

Dead keys as lives and enemies climbing the keyboard are signature ideas of the reference. They are deliberately not reused.
