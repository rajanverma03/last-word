# 09. Architecture comparison and recommendation

## Recommendation

**Option A, Rive-first, confirmed by a small 3D proof before any production work.** The typing and game rules live outside Rive in plain TypeScript, so if the proof fails we move only the 3D scene to Three.js and keep everything else.

The proof is not a formality. Rive's 3D layer is experimental and we would write our own renderer on top of it. If it cannot reach the visual benchmark, visual quality wins and we switch.

## The options

**A. Rive-first.** One Rive file draws everything: the 3D scene through GPU Canvas with custom WGSL shaders, and the HUD, text and animation through normal Rive features. A thin web page handles keys, saving and loading.

**B. Hybrid.** Three.js draws the 3D scene. Rive draws the HUD and typography in a second layer. The same web page and rules sit underneath. Babylon.js is equally capable; Three.js is preferred here for its smaller scope, since we need a renderer and not an engine with its own physics, interface and tools.

## Comparison

These ratings are engineering judgement from the documentation in [08](08-rive-technical-feasibility.md), not test results.

| Criterion | A. Rive-first | B. Hybrid | Better |
|---|---|---|---|
| Visual quality, ceiling | High. The benchmark is a Rive Realm title | High. Mature materials, shadows and post effects | Even |
| Visual quality, effort to reach it | High. Model loading, lighting and materials are ours to write | Lower. These are built in | B |
| Development complexity | One render surface, one timeline; custom renderer | Standard 3D; two renderers to size, sync and layer | Depends on scene size |
| Performance | One graphics context, one frame loop | Usually two contexts, or per-frame texture copies | A, to be measured |
| Browser compatibility | Documented for web, experimental label | Long record on WebGL 2 | B |
| Input responsiveness | Same input path in the host page | Same | Even |
| Animation integration | HUD and world share data bindings and state machines | Events must be mirrored to both systems | A |
| Maintainability | Exposed to fast-changing APIs, plus our own shader code | Stable API, two technologies to know | B |
| Asset workflow | Blender to GLB to our own importer | Blender to GLB, standard | B |
| Match to locked direction | Full | Partial | A |

Option B wins on maturity. Option A wins on integration and on the locked direction.

## Why Rive-first is still justified

1. **The benchmark demonstrates the target.** The quality we want exists in a Rive Realm game, in the same genre.
2. **Our scene is small and controlled.** One seated viewpoint, a fixed room and few moving parts. Lighting can be baked in Blender. We need a small renderer for one kind of scene, not a general engine: textured meshes, baked light, a few switchable lights, one shadow or occlusion method, fog.
3. **The central effect crosses the interface and the world.** A typed letter changes text, a 3D key, a light and a sound together. One system makes that simpler to keep in step.
4. **The cost of being wrong is limited.** Rules, input, content, audio choices, HUD designs and Blender assets survive a switch. The custom shaders and importer do not.

**When we would choose B immediately:** if the studio wants free camera movement, many dynamic lights, skinned characters in the first chapter, or needs a fixed launch date with no experimental dependency.

## Proposed structure

```text
Host page (TypeScript)
  Input adapter -> Game core -> events and snapshot
                                   |
  Rive bridge: writes view model properties and triggers
                                   |
Rive file
  GPU Canvas: spacecraft, terminal, 3D keyboard
  Layouts and text: phrase, reserve power, results
  State machines: feedback, transitions
  Audio: short sounds
```

**Why the rules sit in the host page rather than in AnimaScript:** browsers supply the typed character and the physical key separately, focus and tab changes are browser events, saves need browser storage, and the rules can be tested without a renderer. The cost is that this build cannot be published to Rive's Realm unchanged. That is acceptable for a standalone game.

The Rive bridge is the only module allowed to import the Rive runtime. That one rule is what makes the fallback cheap.

**Open detail:** we have not verified how Rive treats several triggers fired within one frame. The bridge should send counters and values, not depend on one trigger per key.

### Dependencies proposed for Phase 02 (none installed)

| Item | Why |
|---|---|
| `@rive-app/webgl2`, pinned | The web runtime. Required |
| Rive CLI | Build, test and publish Rive files |
| Vite | Local server and production build for the TypeScript page |
| TypeScript | Type safety across the core and bridge |
| Node's built-in test runner | Tests for the core, avoiding another package |

No interface framework is needed, because Rive draws the interface.

## The 3D proof

Build one corner of the terminal alcove, not a chapter: one Blender model of the terminal and keyboard, baked light, one light that turns on, one pressed key and one line of Rive text.

| # | Pass condition | If it fails |
|---|---|---|
| 1 | A Blender GLB model loads with textures and baked light | Switch to B |
| 2 | The studio scores it at least 16 of 20 on the [visual rubric](04-visual-analysis.md#visual-acceptance-rubric), with no zeros | Switch to B |
| 3 | Frame time meets [10](10-performance-requirements.md) on the reference machine | Reduce the scene once, then switch |
| 4 | Key press to visible response meets the latency target | Investigate the bridge, then switch |
| 5 | A signed build runs in current Chrome, Edge, Firefox and Safari | Switch if a required browser cannot run it |
| 6 | The game recovers from a lost graphics context, or restarts cleanly with progress kept | Accept a reload if progress is kept |

One round of fixes is allowed for each failure. A second failure on conditions 1 to 5 means moving to Option B. This keeps the proof from turning into an open-ended engine project.

If B is chosen, its own first test is the cost of layering Rive over Three.js. We found no official guidance on that combination.
