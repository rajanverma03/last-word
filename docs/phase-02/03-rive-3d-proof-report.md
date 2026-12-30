# Phase 02.03. Rive 3D proof report

**Result: Rive can do it, in Chrome.** A signed Rive file draws the first-person spacecraft corner in a normal web page, reacts to every key and runs at the display's full 120 FPS on the test Mac. Safari, Firefox and Edge are still unproven.

![Typing in Chrome, with a wrong key pressed](screenshots/03-wrong-key-1920x1080.png)

All pictures in `screenshots/` are captures of the production build in Chrome. [one-round.mp4](one-round.mp4) shows a failure, a retry and a success, 26 seconds.

## Pass conditions from Phase 01

| # | Condition | Result |
|---|---|---|
| 1 | A GLB loads with textures and baked light | **Pass, with a change.** The GLB comes from our own script, not Blender. Baked light is stored per vertex. Surface detail is generated, so no image texture was tested |
| 2 | Visual rubric, 16 of 20 | **For the studio to score** |
| 3 | Frame time | **Pass** on the M4 |
| 4 | Key press to visible response | **Pass** at normal resolution, slightly over at double. See [05](05-performance-results.md) |
| 5 | Signed build in Chrome, Edge, Firefox, Safari | **Partly.** Chrome 159 passes, and so does Brave, which shares its engine. Edge and Firefox are not installed. Safari did not open our test page, so it is untested |
| 6 | Recovery from a lost graphics context | **Pass.** The clock stops, the scene reloads and the player continues at the same letter |

## How the 3D works

| Need | What Rive provides | What we wrote |
|---|---|---|
| Models | Reads a binary file into a script | A small GLB reader and a script that models the room |
| Camera | Matrix helpers | Seated camera, breathing, turn on success |
| Light | Nothing built in | 11 baked light channels that the game can fade separately |
| Materials | WGSL shaders | One shader for metal, paint, rubber, glass and lit parts |
| Shadows | Nothing built in | Baked occlusion and shadows. No real-time shadows |
| Terminal screen | Draws a normal Rive artboard into a texture | The terminal, made with Rive text, data binding and state machines |
| Glow, fog, dust, grade | Render passes | Four small shaders |

The terminal is the strongest argument for Rive: ordinary Rive interface work appears on a 3D screen, lights the room and reads the same values as the world.

**Scene size:** 186,782 triangles in two mesh draws, plus one draw for dust and several full-screen passes. The Phase 01 starting limit was 150,000 triangles, so this is 25% over. It did not limit speed here, but it should come down before a slower computer is judged.

**Cost:** 657 lines of script and 356 lines of shaders. Everything else in the scene is standard Rive.

## Limitations found

| Limitation | Effect |
|---|---|
| Browser builds must be signed online | Each visual change needs a publish. The free plan has 50 a month |
| Free plan splash | The Rive logo plays before the scene and adds to load time |
| No ready-made lights, materials or shadows | Each new look is shader work |
| Shader and script errors need care | Shared bindings need an explicit layout, and script text needs a paint. Both failed quietly at first |
| GPU Canvas is experimental | A runtime update could break the scene. Versions are pinned |
| We did not use the Rive Editor | It is not installed. How well a designer can work on this scene is unknown |

Three.js was not installed or built. The brief asked for it only if this proof failed.
