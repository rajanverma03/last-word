// The only module that knows Rive. It copies values into the "Room" view model
// and moves the 3D keys; the Rive file decides how that looks.
import { Alignment, Fit, Layout, Rive, RuntimeLoader, type ViewModelInstance } from '@rive-app/webgl2';
import riveWasm from '@rive-app/webgl2/rive.wasm?url';
import { KEY_PART } from '../generated/keys.ts';
import type { View } from './terminal.ts';

/** Shortest time a key stays down on screen, so a very quick tap still shows. */
const MIN_HOLD_MS = 50;
/** How long a key that nobody touched stays down. */
const GHOST_HOLD_MS = 150;
/** Most pixels the canvas has. The scene draws at the canvas size, and room.as only
 * has a higher limit of its own. 3.7 million missed the key response target on Retina. */
const PIXEL_BUDGET = 3_000_000;

RuntimeLoader.setWasmUrl(riveWasm); // served with the page, not from a CDN

export interface BridgeOptions {
  src: string;
  pixelBudget?: number;
}

export class RiveBridge {
  private rive: Rive | null = null;
  private vm: ViewModelInstance | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private readonly host: HTMLElement;
  private readonly opts: BridgeOptions;
  private readonly numbers = new Map<string, { value: number }>();
  private readonly strings = new Map<string, { value: string }>();
  private readonly booleans = new Map<string, { value: boolean }>();
  private readonly colors = new Map<string, { value: number }>();
  private readonly last = new Map<string, number | string | boolean>();
  private readonly isDown = new Uint8Array(64);
  private readonly heldUntil = new Float64Array(64);

  constructor(host: HTMLElement, opts: BridgeOptions) {
    this.host = host;
    this.opts = opts;
  }

  /** Loads the file into a fresh canvas. Also used to rebuild after a lost context. */
  load(onContextLost: () => void): Promise<void> {
    this.dispose();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    this.host.replaceChildren(canvas);
    this.canvas = canvas;
    return new Promise((resolve, reject) => {
      const rive = new Rive({
        src: this.opts.src, canvas, artboard: 'Room', stateMachine: 'Main', autoplay: true, autoBind: true,
        enableGPUCanvas: true, layout: new Layout({ fit: Fit.Layout, alignment: Alignment.Center }),
        onLoad: () => {
          const vm = rive.viewModelInstance;
          if (!vm) return reject(new Error('The Rive file has no Room view model instance.'));
          this.vm = vm;
          this.resize();
          if (this.opts.pixelBudget) this.num('pixelBudget', this.opts.pixelBudget);
          canvas.addEventListener('webglcontextlost', () => onContextLost(), { once: true });
          resolve();
        },
        onLoadError: (e) => reject(new Error(String(e.data ?? 'The Rive file could not be loaded.'))),
      });
      this.rive = rive;
    });
  }

  /** Sizes the canvas to the resolution the 3D scene is drawn at. A larger one
   *  adds no detail, but on Retina screens it filled the graphics queue and held
   *  every key press back by two or three frames. */
  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host, dpr = window.devicePixelRatio || 1;
    const budget = this.opts.pixelBudget ?? PIXEL_BUDGET;
    this.rive?.resizeDrawingSurfaceToCanvas(Math.min(dpr, Math.sqrt(budget / Math.max(1, w * h))));
  }

  /** True once the script has built its GPU resources and drawn. */
  get drawn(): boolean {
    return this.vm?.boolean('ready')?.value ?? false;
  }

  get element(): HTMLCanvasElement | null {
    return this.canvas;
  }

  dispose(): void {
    this.rive?.cleanup();
    this.rive = null;
    this.vm = null;
    for (const m of [this.numbers, this.strings, this.booleans, this.colors, this.last]) m.clear();
  }

  key(code: string, down: boolean): void {
    const part = KEY_PART[code];
    if (!part) return;
    const now = performance.now();
    if (down) this.heldUntil[part] = now + MIN_HOLD_MS;
    this.isDown[part] = down ? 1 : 0;
    this.writeKeys(now);
  }

  releaseAll(): void {
    this.isDown.fill(0);
    this.writeKeys(performance.now());
  }

  /** A key goes down by itself. */
  ghost(part: number, now: number): void {
    this.heldUntil[part] = now + GHOST_HOLD_MS;
  }

  /** Copies the current view. Called after every input event and every frame.
   *  Only values that changed cross into Rive. */
  present(view: View, now: number): void {
    for (const name in view) {
      const value = view[name]!;
      if (typeof value === 'string') this.write(this.strings, name, value, () => this.vm?.string(name));
      else if (typeof value === 'boolean') this.write(this.booleans, name, value, () => this.vm?.boolean(name));
      else if (name === 'otherColor') this.write(this.colors, name, value, () => this.vm?.color(name));
      else this.num(name, value);
    }
    this.writeKeys(now);
  }

  /** Pressed keys travel as three 20-bit masks. */
  private writeKeys(now: number): void {
    let a = 0, b = 0, c = 0;
    for (let part = 1; part < 64; part++) {
      if (!this.isDown[part] && now >= this.heldUntil[part]!) continue;
      const k = part - 1, bit = 1 << (k % 20);
      if (k < 20) a |= bit; else if (k < 40) b |= bit; else c |= bit;
    }
    this.num('keysA', a);
    this.num('keysB', b);
    this.num('keysC', c);
  }

  private num(name: string, value: number): void { this.write(this.numbers, name, value, () => this.vm?.number(name)); }

  private write<T extends number | string | boolean>(cache: Map<string, { value: T }>, name: string, value: T, find: () => { value: T } | null | undefined): void {
    if (!this.vm || this.last.get(name) === value) return;
    let prop = cache.get(name);
    if (!prop) {
      const found = find();
      if (!found) throw new Error(`The Rive view model has no property "${name}".`);
      cache.set(name, (prop = found));
    }
    prop.value = value;
    this.last.set(name, value);
  }
}
