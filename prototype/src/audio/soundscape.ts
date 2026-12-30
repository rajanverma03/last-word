// Plays the game's sound with Web Audio. The sounds are synthesised by
// tools/build-audio.mjs. If they cannot be loaded or played, the game goes on
// in silence: nothing here can stop it.
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';
import type { MenuResult } from '../ui/menu.ts';
import type { Settings } from '../ui/settings.ts';
import { hornEvery, keySound, levels, LOOP_NAMES, shots, stray, type LoopName, type Place, type RoomState, type Shot } from './mix.ts';

type Index = { loops: Record<string, [number, number]>; hits: Record<string, [number, number]> };
const LOOP_PAN: Record<LoopName, number> = { drone: 0, vent: 0.05, wind: -0.45, line: 0.1, tension: 0, hum: 0.3, pad: 0, dread: 0 };
/** Never more than this many sounds at once. */
const VOICES = 28;

export class Soundscape {
  /** 'off' until loaded, then 'ready', or 'failed' for a silent game. */
  state: 'off' | 'loading' | 'ready' | 'failed' = 'off';
  private ctx: AudioContext | null = null;
  /** Everything the player hears, after the limiter. The recorder listens here. */
  output!: AudioNode;
  private master!: GainNode;
  private ambience!: GainNode;
  private places!: Record<Place, AudioNode>;
  private hits: AudioBuffer | null = null;
  private index: Index | null = null;
  private readonly loops = new Map<LoopName, { gain: GainNode; source: AudioBufferSourceNode; from: number }>();
  private rolling = false;
  private readonly target = new Map<AudioParam, number>();
  private readonly base: string;
  private readonly settings: Settings;
  private count = 0;
  private voices = 0;
  private away = false;
  private lit: boolean[] | null = null;
  private lampAt = 0;
  private strayAt = 9;
  private hornAt = 0;
  private crackleAt = 0;

  constructor(base: string, settings: Settings) {
    this.base = base;
    this.settings = settings;
  }

  /** Builds everything while the page loads, so that the first key press costs
   *  nothing. Safe to call again. */
  async load(): Promise<void> {
    if (this.state !== 'off' && this.state !== 'failed') return;
    this.state = 'loading';
    try {
      const get = async (name: string) => { const r = await fetch(this.base + name); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r; };
      const [index, loops, hits] = await Promise.all([get('index.json').then((r) => r.json() as Promise<Index>), get('loops.m4a').then((r) => r.arrayBuffer()), get('hits.flac').then((r) => r.arrayBuffer())]);
      const ctx = this.ctx ?? new AudioContext({ latencyHint: 'interactive' });
      if (!this.ctx) this.build(ctx);
      const [bed, sounds] = await Promise.all([ctx.decodeAudioData(loops), ctx.decodeAudioData(hits)]);
      this.index = index;
      this.hits = sounds;
      for (const name of LOOP_NAMES) {
        const [start, length] = index.loops[name]!, source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
        Object.assign(source, { buffer: bed, loop: true, loopStart: start, loopEnd: start + length });
        gain.gain.value = 0;
        pan.pan.value = LOOP_PAN[name];
        source.connect(gain).connect(pan).connect(this.ambience);
        this.loops.set(name, { gain, source, from: start + Math.random() * length });
      }
      this.state = 'ready';
      if (ctx.state === 'running') this.roll(); // the player was faster than the download
    } catch (error) {
      this.state = 'failed';
      console.warn('Playing without sound.', error);
    }
  }

  /** Browsers only allow sound after a key press or click, so call this from one. */
  unlock(): void {
    if (!navigator.userActivation.hasBeenActive) return; // Escape does not count as permission in Chrome
    if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {});
    if (this.state === 'ready') this.roll();
  }

  /** Starts the loops. Doing it before a key press only fills the console with warnings. */
  private roll(): void {
    if (this.rolling) return;
    this.rolling = true;
    for (const { source, from } of this.loops.values()) source.start(0, from);
  }

  /** A hidden page goes silent. */
  hide(away: boolean): void {
    this.away = away;
    this.apply();
  }

  /** Applies changed volume settings. */
  apply(): void {
    if (!this.ctx) return;
    this.glide(this.master.gain, this.settings.sound && !this.away ? (this.settings.master / 8) ** 1.6 : 0, 0.03);
    this.glide(this.ambience.gain, (this.settings.ambience / 10) ** 1.6 * 0.75, 0.05);
  }

  /** Call after every input event and every frame. */
  update(events: readonly ChapterEvent[], s: ChapterSnapshot, room: RoomState, menuOpen: boolean): void {
    if (this.state !== 'ready') return;
    for (const e of events) for (const shot of shots(e, s, this.count++)) this.play(shot);
    const now = this.ctx!.currentTime, l = levels(s, room, menuOpen);
    for (const name of LOOP_NAMES) this.glide(this.loops.get(name)!.gain.gain, l[name], name === 'tension' ? 0.5 : 0.6);
    this.glide(this.loops.get('vent')!.source.playbackRate, l.ventRate, 0.9);
    this.glide(this.loops.get('tension')!.source.playbackRate, l.tensionRate, 0.9);
    this.lamps([room.cor1, room.cor2, room.cor3, room.cor4], now);
    if (menuOpen || s.paused || this.ctx!.state !== 'running') return;
    if (now > this.strayAt && (s.kind === 'story' || s.kind === 'challenge')) {
      const { shot, wait } = stray(s, Math.random);
      if (shot) this.play(shot);
      this.strayAt = now + wait;
    }
    const horn = hornEvery(s);
    if (horn && now > this.hornAt) {
      this.play({ name: 'alert', place: 'corridor', pan: 0.3, gain: s.game.stage === 'critical' ? 0.7 : 0.45 });
      this.hornAt = now + horn;
    }
    if (s.id === 'heat' && room.frost > 0.4 && now > this.crackleAt) {
      this.play({ name: 'frost', gain: 0.3 + room.frost * 0.7, pan: -0.5, rate: 0.9 + Math.random() * 0.3 });
      this.crackleAt = now + 2.2 + Math.random() * 2.5 * (1.2 - room.frost);
    }
  }

  /** A key that types nothing right now still clicks. */
  tap(code: string): void {
    this.play({ ...keySound(code, this.count++), gain: 0.7 });
  }

  /** A key came back up. */
  release(code: string): void {
    const { pan = 0, rate = 1 } = keySound(code, 0);
    this.play({ name: `up${this.count++ % 6}`, pan, rate: (code === 'Space' || code === 'Enter' ? 0.72 : rate) * (0.96 + Math.random() * 0.08) });
  }

  menu(result: MenuResult): void {
    if (result !== 'none') this.play({ name: result === 'moved' ? 'move' : 'change' });
  }

  /** Corridor lamps are heard when they go on or off, from where they hang. */
  private lamps(levels: number[], now: number): void {
    const lit = levels.map((v) => v > 0.28), before = this.lit;
    this.lit = lit;
    if (!before) return;
    lit.forEach((on, i) => {
      if (on === before[i]) return;
      this.lampAt = Math.max(this.lampAt + 0.07, now);
      this.play({ name: on ? 'lampOn' : 'lampOff', gain: 0.75 - i * 0.12, pan: 0.45 - i * 0.05, rate: 1 - i * 0.05, place: i === 0 ? 'room' : 'corridor', delay: this.lampAt - now });
    });
  }

  private play({ name, gain = 1, rate = 1, pan = 0, place = 'near', delay = 0 }: Shot): void {
    const ctx = this.ctx, clip = this.index?.hits[name];
    // Nothing is queued while sound is not allowed yet, or it would all burst out later.
    if (!ctx || !this.hits || !clip || ctx.state !== 'running' || this.voices >= VOICES) return;
    const source = ctx.createBufferSource(), level = ctx.createGain(), panner = ctx.createStereoPanner();
    source.buffer = this.hits;
    source.playbackRate.value = rate;
    level.gain.value = gain * (this.settings.effects / 10) ** 1.6 * 1.3;
    panner.pan.value = pan;
    source.connect(level).connect(panner).connect(this.places[place]);
    source.onended = () => { this.voices--; panner.disconnect(); };
    this.voices++;
    source.start(ctx.currentTime + delay, clip[0], clip[1]);
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.ambience = ctx.createGain();
    const limit = ctx.createDynamicsCompressor();
    Object.assign(limit.threshold, { value: -9 }); limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.16; limit.knee.value = 4;
    this.ambience.connect(this.master);
    this.master.connect(limit).connect(ctx.destination);
    this.output = limit;
    const reverb = (seconds: number, dark: number) => {
      const n = Math.round(seconds * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate), c = ctx.createConvolver();
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * dark; d[i] = low * (1 - i / n) ** 3; } }
      c.buffer = b;
      return c;
    };
    const place = (dry: number, wet: number, room: ConvolverNode, tone = 20_000): AudioNode => {
      const input = ctx.createBiquadFilter(), d = ctx.createGain(), w = ctx.createGain();
      input.type = 'lowpass'; input.frequency.value = tone; d.gain.value = dry; w.gain.value = wet;
      input.connect(d).connect(this.master); input.connect(w).connect(room);
      return input;
    };
    const small = reverb(0.7, 0.5), long = reverb(2.6, 0.16);
    small.connect(this.master); long.connect(this.master);
    this.places = { near: this.master, room: place(0.9, 0.30, small), corridor: place(0.55, 0.9, long, 2600) };
    this.apply();
  }

  /** Moves a value smoothly, and only when the target changes. */
  private glide(param: AudioParam, value: number, time: number): void {
    const last = this.target.get(param);
    if (last !== undefined && Math.abs(last - value) < 0.004) return;
    this.target.set(param, value);
    param.setTargetAtTime(value, this.ctx!.currentTime, time);
  }
}
