# Phase 05.05. Final visual and technical polish

The renderer, the Rive-first structure and the look of Phase 04 were kept. 34 screens of one full run in Chrome were reviewed again. [All screens](screenshots/00-overview.jpg).

## Changed

| What | Before | Now |
|---|---|---|
| Ending shot | A red lamp was cut in half by the right edge | The view turns slightly less, so it is out of the picture |
| Start-up report | Small text | Larger, and it now also shows the corridor and the oxygen |
| New steps | None | Each has its own light, camera and machines: the corridor lights walk to Deck 04, the pump lifts the air column, the room goes quiet for the knocks, ice returns when heat is given away, a dim warm corridor for the voice |
| Hidden numbers | None | Shown as ? on the amber block, so the active command stays the clearest thing on the screen |
| Settings | Seven rows | Eight, with master volume |
| Sound permission | First key only | A click counts too |
| Picture size on Retina | Up to 3.7 million pixels | Up to 3.0 million. The key response had gone over its target. See [performance](06-chrome-qa-and-performance.md) |
| Hidden tab | Sound went on | Silent |

The command, the amber block, wrong-key feedback, the lit key on the keyboard and the camera rules are unchanged, because they already worked.

## Looked at and left

| What | Why |
|---|---|
| The pipe crosses the edge of the Deck 04 door in the ending | Moving it needs a new room model and a new look at every shot. The name and the bolts are clear |
| Small labels on the terminal are soft on Retina | A larger 3D picture makes keys slower to show. Commands are not affected |

## The Rive splash

The splash is part of every file exported on Rive's free plan. It was not hidden, covered or cut out of the game, and must not be.

Rive's [pricing page](https://rive.app/pricing), read on 30 December 2026, says any paid plan exports without it. The cheapest is Cadet, listed at $9 for each seat a month, with at most three seats.

| Option | Result |
|---|---|
| Keep the free plan | Nothing to do. The splash covers part of the title for a few seconds |
| **Buy Cadet, then run `npm run build:rive` once** (recommended) | The splash is gone, by Rive's own rules |

Nothing was bought. The page does not say whether a file exported on a paid plan stays free of the splash after the plan ends. Ask Rive before relying on that. The [terms](https://rive.app/docs/legal/terms-of-service) say fees are not refunded.

One of this month's 50 signed builds was used in this phase.
