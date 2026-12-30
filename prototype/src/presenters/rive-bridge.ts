// The only module that knows Rive. It copies the game's state into the "Room"
// view model; the Rive file decides how that looks.
import { Alignment, Fit, Layout, Rive, RuntimeLoader, type ViewModelInstance } from '@rive-app/webgl2';
import riveWasm from '@rive-app/webgl2/rive.wasm?url';
import type { BeatText } from '../content/awakening.ts';
import type { GameEvent, Snapshot } from '../core/types.ts';
import { CHAR_PART, KEY_PART } from '../generated/keys.ts';

const PHASE = { ready: 0, boot: 1, active: 2, success: 3, failure: 4 } as const;
const STAGE = { calm: 0, tense: 1, critical: 2 } as const;
const BAR_WIDTH = 1160;
/** Shortest time a key stays down on screen, so a very quick tap still shows. */
const MIN_HOLD_MS = 50;
/** Most pixels the 3D scene is drawn at. Same value as the default in room.as. */
const PIXEL_BUDGET = 3_700_000;

RuntimeLoader.setWasmUrl(riveWasm); // served with the page, not from a CDN

export interface BridgeOptions {
  src: string;
  phrase: string;
  text: BeatText;
  calm: boolean;
  pixelBudget?: number;
}

export class RiveBridge {
  private rive: Rive | null = null;
  private vm: ViewModelInstance | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private readonly host: HTMLElement;
  private readonly opts: BridgeOptions;
  private readonly chars: string[];
  private readonly numbers = new Map<string, { value: number }>();
  private readonly strings = new Map<string, { value: string }>();
  private readonly booleans = new Map<string, { value: boolean }>();
  private readonly last = new Map<string, number | string | boolean>();
  private readonly downAt = new Float64Array(64);
  private readonly isDown = new Uint8Array(64);
  private correct = 0;
  private errors = 0;

  constructor(host: HTMLElement, opts: BridgeOptions) {
    this.host = host;
    this.opts = opts;
    this.chars = Array.from(opts.phrase);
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
          this.writeText();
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
    for (const m of [this.numbers, this.strings, this.booleans, this.last]) m.clear();
  }

  key(code: string, down: boolean): void {
    const part = KEY_PART[code];
    if (!part) return;
    if (down) this.downAt[part] = performance.now();
    this.isDown[part] = down ? 1 : 0;
    this.writeKeys(performance.now());
  }

  releaseAll(): void {
    this.isDown.fill(0);
    this.writeKeys(performance.now());
  }

  /** Copies the current state. Called after every input event and every frame. */
  present(s: Snapshot, events: readonly GameEvent[], now: number): void {
    for (const e of events) {
      if (e === 'charAccepted') {
        this.num('lastKey', KEY_PART[s.lastCode] ?? 0);
        this.num('correct', ++this.correct);
        this.str('hint', '');
      } else if (e === 'charRejected') {
        this.num('lastKey', KEY_PART[s.lastCode] ?? 0);
        this.num('errors', ++this.errors);
        this.bool('errorFlip', this.errors % 2 === 1);
        const want = this.chars[s.index] ?? '';
        this.str('hint', `WRONG KEY   PRESS ${want === ' ' ? 'SPACE' : want}`);
      }
    }
    const active = s.phase === 'active';
    this.num('phase', PHASE[s.phase]);
    this.num('stage', active ? STAGE[s.stage] : 0);
    this.bool('paused', s.paused);
    this.num('timeLeft', s.phase === 'failure' ? 0 : s.timeLeft);
    this.num('danger', active ? 1 - s.timeLeft : 0);
    this.num('barWidth', Math.max(1, Math.round(BAR_WIDTH * s.timeLeft)));
    this.str('timeText', this.timed(s) ? (Math.ceil(s.remainingMs / 100) / 10).toFixed(1) : 'NO LIMIT');
    const next = this.chars[s.index] ?? '';
    this.str('done', this.chars.slice(0, s.index).join(''));
    this.str('next', next === ' ' ? '\u00b7' : next); // a required space needs a visible mark
    this.str('rest', this.chars.slice(s.index + 1).join(''));
    this.num('nextKey', active ? (CHAR_PART[next.toUpperCase()] ?? 0) : 0);
    this.str('again', s.phase === 'success' ? 'PRESS ENTER TO PLAY AGAIN' : 'PRESS ENTER TO TRY AGAIN');
    this.str('pauseText', s.countdown > 0 ? `RESUMING IN ${s.countdown}` : 'PRESS ANY KEY TO CONTINUE');
    this.writeKeys(now);
  }

  private timed(s: Snapshot): boolean {
    return s.remainingMs > 0 || s.phase === 'failure';
  }

  private writeText(): void {
    const t = this.opts.text;
    this.str('title', t.title);
    this.str('subtitle', t.subtitle);
    this.str('instruction', t.instruction);
    this.str('success1', t.success[0]);
    this.str('success2', t.success[1]);
    this.str('success3', t.success[2]);
    this.str('fail1', t.failure[0]);
    this.str('fail2', t.failure[1]);
    this.bool('calm', this.opts.calm);
    if (this.opts.pixelBudget) this.num('pixelBudget', this.opts.pixelBudget);
  }

  /** Pressed keys travel as three 20-bit masks. */
  private writeKeys(now: number): void {
    let a = 0, b = 0, c = 0;
    for (let part = 1; part < 64; part++) {
      if (!this.isDown[part] && now - this.downAt[part]! > MIN_HOLD_MS) continue;
      if (this.downAt[part] === 0) continue;
      const k = part - 1, bit = 1 << (k % 20);
      if (k < 20) a |= bit; else if (k < 40) b |= bit; else c |= bit;
    }
    this.num('keysA', a);
    this.num('keysB', b);
    this.num('keysC', c);
  }

  private num(name: string, value: number): void { this.write(this.numbers, name, value, () => this.vm?.number(name)); }
  private str(name: string, value: string): void { this.write(this.strings, name, value, () => this.vm?.string(name)); }
  private bool(name: string, value: boolean): void { this.write(this.booleans, name, value, () => this.vm?.boolean(name)); }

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
