# 04. Visual analysis and benchmark

## What the reference looks like [V]

| Aspect | Observation |
|---|---|
| Style | Stylised, toy-like 3D. Rounded forms, clean colours, no photorealism |
| Composition | The keyboard fills roughly the lower 40% and stays fixed. The world fills the rest in one-point perspective |
| Depth | Three layers: keyboard in front, one active enemy in the middle, crowd and buildings behind |
| Environment | PORCH is a sunny street with houses, fences and palms drifting past. MALL is a two-storey arcade with a glass roof and escalators |
| Materials | Soft, slightly satin surfaces. Keycaps have bevels, visible thickness and legends that sit on the surface |
| Lighting | Warm key light, bright ambient fill, light atmospheric haze |
| Shadows | Soft contact shadows under characters and between keys |
| Emphasis | The next key turns a strong yellow and appears lit from within |
| Typography | Very heavy white sans-serif on near-black cards |
| Interface | Small panels in the top corners; the word card is the largest element |
| Palette | Warm pastels in the world, near-black interface, one accent colour reserved for "type this" |
| Mood shift | Failure darkens the whole scene |

Whether shadows and occlusion are real-time or baked, and which post effects are used, cannot be told from images [N].

## Why it reads as high quality [I]

1. Every object has rounded edges that catch light. Nothing has the hard-edged look of default primitives.
2. The keyboard is a believable physical object at close range, and the player looks at it constantly.
3. One accent colour means one thing.
4. There is a lot of background life, but contrast and haze keep it behind the word.
5. Interface and world share labels and lighting changes, so the interface does not float on top of a separate scene.

## The bar for LAST WORD

Equal craft, different world. The benchmark is close in fidelity and finish, not in subject, palette or composition.

### First environment [P]

A small command alcove on an abandoned spacecraft. The player is seated at a terminal, facing a corridor that runs away from them into the ship.

| Layer | Content |
|---|---|
| Near | A worn, physical ship keyboard and the lower edge of the terminal |
| Middle | The terminal display, cables, a frosted panel, a hanging tool, personal items left by the crew |
| Far | A corridor with bulkhead frames, section lights, drifting dust, a sealed door at the end |

- **Form language:** heavy, rounded, serviceable hardware. Chamfers on everything within arm's reach.
- **Palette:** cold blue-green shadows, muted off-white panels, amber for power and life. Amber is reserved for "type this" and "this is working". Red appears only at critical time.
- **Light story:** each correctly typed phrase brings back a real light source; each missed deadline removes one. Light level is the player's status.
- **Typography:** a heavy, highly legible face for the active phrase, and a narrower one for ship text. Fonts must be licensed for embedding in a web game.

### Differences from the reference that must stay visible

A seated interior instead of a street, a corridor going dark instead of a crowd, cold and quiet instead of bright and comic, and text on an in-world terminal instead of speech bubbles over characters.

## Visual acceptance rubric

Score each item from 0 to 2 in a side-by-side review at 1920 x 1080. Pass is 16 of 20 with no zeros. The studio does the scoring, not the person or tool that built the scene.

1. Near objects show bevels and surface detail at close range.
2. Materials are distinguishable: metal, plastic, glass, fabric.
3. Contact shadows or occlusion ground every object.
4. At least two light sources with clear roles, and light changes with game state.
5. Three depth layers read clearly.
6. The active character is found in under a second by a new viewer.
7. Pressing a key moves a modelled key with visible travel.
8. Text stays sharp at device pixel ratio 1 and 2.
9. The environment moves while idle without distracting from the text.
10. Nothing looks like a placeholder: no bare gradients, default materials or stock images.

## Asset sources

All final art is original and modelled for this project, or is licensed with the licence recorded. Reference screenshots were used for analysis only. None are stored in this project.
