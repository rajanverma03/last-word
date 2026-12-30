# Phase 02.06. Architecture decision

**Recommendation: A, keep Rive-first.** Rive draws the 3D room and the interface. The typing rules stay in plain TypeScript.

It holds if the open checks below pass. The studio makes the final call.

| Area | Evidence | Verdict |
|---|---|---|
| Visual quality | A lit, detailed room with glow, fog, wear and changing light, captured in Chrome | Promising. Studio to score |
| 3D capability | Model, camera, baked light, materials and moving keys all work. No real-time shadows | Enough for a fixed seated view |
| Interaction | Every typed key reaches the scene. 13 of 13 browser checks pass | Pass |
| Motion | One set of values drives terminal, keys, lights, fan and frost together | Strong point of Rive |
| Performance | 120 FPS at 1920 x 1080, 4.9 ms average without the display limit | Pass on the M4 only |
| Maintainability | About 1,000 lines of our own renderer on an experimental API | Main cost |
| Browser reliability | Chrome and Brave pass, including graphics recovery | Incomplete |

## Why not move the 3D to Three.js

The proof did not fail, so its trigger was not reached. Moving now would discard a working scene and add a second renderer that must stay in step with Rive. Three.js would still make new materials, real-time shadows and imported models easier.

## What would change the decision

Move the 3D scene to Three.js if any of these happen:

1. The studio scores the room below 16 of 20 and one round of changes does not fix it.
2. Safari, Firefox or Edge cannot run the signed build, and that browser is required.
3. The named slower computer misses 60 FPS after lowering resolution and triangles.
4. Later chapters need free movement, many moving lights or animated characters.
5. A Rive update breaks GPU Canvas with no reasonable fix.

A switch keeps the rules, input, tests, story text, room model and baked light. It replaces the scene script and shaders. The terminal would become a separate Rive canvas used as a texture. That combination is untested.

## Open checks before Chapter 01

| Check | Who |
|---|---|
| Score the visual rubric | Studio |
| Play a round in Safari, Firefox and Edge | Studio, or us once they are available |
| Name and test a slower computer | Studio |
| Decide on a paid Rive plan, which removes the splash | Studio |
