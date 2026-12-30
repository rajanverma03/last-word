# 08. Rive technical feasibility

Checked against official Rive documentation on 30 December 2026. Nothing was installed or run, so this describes documented capability, not our own test results.

## Short answer

Rive can support LAST WORD on desktop web. Interface, typography, animation, data binding and layouts are mature. **3D is possible but experimental, and Rive gives you a low-level drawing API rather than a 3D engine.** Models, lights, materials and cameras are things we would write.

## Capability table

| # | Area | Finding | Class |
|---|---|---|---|
| 1 | CLI | Version 1.15.0 (18 Dec 2026) for Apple Silicon macOS, Linux x86_64 and Windows. Creates, previews, tests, screenshots, benchmarks, publishes | Usable, changing fast |
| 2 | Project structure | A folder with `rive.yaml`; files are found by extension (`.rml`, `.as`, `.luau`, `.wgsl`, images, fonts, other data) | Usable |
| 3 | RML | Text format for artboards, layouts, bindings and state machines. Can be pushed to and pulled from the Editor | Usable, plus Editor work |
| 4 | AnimaScript | TypeScript-like syntax compiled to WASM. Recommended by Rive for new scripts. Web support from runtime 2.44.1; Apple and Android runtimes not yet supported | Usable on web, new |
| 5 | State machines | Core Rive feature | Production-ready |
| 6 | Data binding | The host page can set strings and numbers, fire triggers and listen for changes | Production-ready |
| 7 | Audio events | Play-once sounds, no pause, volume or panning. Longer audio needs scripting | Production-ready for short sounds |
| 8 | Layouts | Responsive rows, columns, scaling | Production-ready |
| 9 | WebGL 2 | `@rive-app/webgl2` is the recommended web runtime; `@rive-app/webgl` is deprecated | Production-ready for 2D |
| 10 | 3D models | No built-in GLTF importer found. Rive's announcement suggests writing one in a script and lists model libraries as future work | Experimental, custom code |
| 11 | Cameras and lights | Matrix helpers exist (perspective, look-at). No camera or light objects | Experimental, custom code |
| 12 | Materials and shaders | WGSL vertex and fragment shaders. No built-in physically based material | Experimental, custom code |
| 13 | GPU Canvas | Web support from 2.42.0. Depth, MSAA, texture arrays, compressed texture detection. The docs warn that the API may change in a minor release | **Experimental** |
| 14 | Deployment | Export or publish a `.riv` and host it with the web runtime, or publish to a Rive page or Realm | Production-ready, with signing rules below |
| 15 | Performance | FPS counter, performance marks, `rive --bench`. No published numbers for a scene like ours | Must be measured |

## Constraints that affect the plan

**Signing.** Shaders and Luau scripts must be signed by Rive's publishing service to run on the web. Any 3D web build therefore needs a Rive account and `rive publish`. Continuous integration cannot publish by itself.

**Plans.** The free plan adds a Rive splash screen and allows 50 CLI publishes or pushes a month. The $9 tier removes the splash and allows 500. Check current prices before buying.

**Editor and CLI can overwrite each other.** `rive push` overwrites Editor changes and `rive pull` overwrites local files. Each file needs one owner at a time.

**Keyboard data is limited.** The script `KeyboardEvent` provides a key code, modifier flags and a phase (down, repeat, up). It has no layout-aware character and no separate physical code. Text input can deliver characters, but the docs describe it as newly released. The rules in [05](05-ux-interaction-analysis.md) need both values, which the browser provides natively. This is a strong reason to read keys in the host page.

**One context per instance.** Each GPU Canvas instance takes its own WebGL context, and browsers cap contexts per page. Use one instance for the whole game.

**Context loss.** `context.gpuLost()` is available on web from CLI 1.15. We found no web guide for full recovery, so it must be tested.

**Saving.** Scripts cannot write files. Saves go through the view model to the host page.

**Release pace.** The web runtime went from 2.50.0 to 2.61.0 between 9 November and 17 December 2026. Versions must be pinned exactly and upgraded on purpose.

**Platform parity.** 3D and AnimaScript support differ between web, Apple, Android and game-engine runtimes. Only desktop web is assumed here.

**Threads.** Script threads need cross-origin isolation headers. The first prototype should not depend on them.

## Evidence that 3D typing games are possible

- The benchmark runs on Rive's own platform [V], most likely on GPU Canvas [I].
- [tai9/hotkey](https://github.com/tai9/hotkey), an unrelated open-source project under the MIT licence, documents a typing game with 3D metal keys, a shadow map and MSAA on GPU Canvas, a Rive layout HUD and game rules separated from rendering [V, from its README]. We have not run it.

## Needs hands-on work in the Rive Editor

Visual state machines, timeline animation and easing, type styling, layout refinement and final visual review. RML can create the structure, but judging motion needs a person looking at it.

## Download size

`rive.wasm` 2.61.0 measured 2.87 MB raw and 1.19 MB gzipped, before our own content.

## Sources

- [Rive for games](https://rive.app/games)
- [CLI getting started](https://rive.app/docs/cli/getting-started)
- [Feature support](https://rive.app/docs/feature-support)
- [AnimaScript compiler docs](https://rive.app/rasc/docs/getting-started.html)
- [GPU Canvas on web](https://rive.app/docs/runtimes/web/gpu-canvas)
- [WGSL shaders](https://rive.app/docs/scripting/wgsl-shaders) and [script security](https://rive.app/docs/scripting/security)
- [Web data binding](https://rive.app/docs/runtimes/web/data-binding)
- [Text and key input](https://rive.app/docs/runtimes/web/text-and-key-input)
- [Playing audio](https://rive.app/docs/runtimes/web/playing-audio)
- [Canvas and WebGL](https://rive.app/docs/runtimes/web/canvas-vs-webgl)
- [GPU Canvas announcement](https://community.rive.app/c/announcements/gpu-canvas-is-now-live-for-everyone)
