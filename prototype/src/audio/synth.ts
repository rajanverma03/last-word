// PLACEHOLDER sound, generated in code. It exists so timing can be judged with
// sound on; it is not a proposal for the final mix.
import type { GameEvent, Snapshot } from '../core/types.ts';

export class SynthAudio {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private hum: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private air: AudioBufferSourceNode | null = null;

  /** Builds everything while the page loads. Doing it on the first key press
   *  stalled that press by about 100 ms. */
  prepare(): void {
    if (this.ctx) return;
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const out = ctx.createGain(); out.gain.value = 0.35; out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ventilation: low filtered noise that dies away with the air supply
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 170;
    const hum = ctx.createGain(); hum.gain.value = 0.12; src.connect(low).connect(hum).connect(out);
    Object.assign(this, { ctx, out, hum, noise, air: src });
  }

  /** Browsers only allow sound after a key press or click, so call this from one. */
  unlock(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    this.air?.start();
    this.air = null;
  }

  play(events: readonly GameEvent[], s: Snapshot): void {
    if (!this.ctx) return;
    for (const e of events) {
      if (e === 'charAccepted') { this.click(2600, 0.5); this.tone(520 + s.index * 22, 0.05, 0.10); }
      else if (e === 'charRejected') { this.click(500, 0.7); this.tone(120, 0.12, 0.35, 'square'); }
      else if (e === 'activated') { this.tone(220, 0.25, 0.2); this.tone(440, 0.3, 0.12, 'sine', 0.2); }
      else if (e === 'stageChanged') this.tone(s.stage === 'critical' ? 392 : 311, 0.35, 0.22, 'triangle');
      else if (e === 'succeeded') [262, 392, 523, 659].forEach((f, i) => this.tone(f, 0.7, 0.16, 'sine', i * 0.11));
      else if (e === 'failed') { this.tone(110, 1.4, 0.4, 'sawtooth'); this.tone(55, 1.8, 0.5); }
    }
    const air = s.paused ? 0.03 : s.phase === 'failure' ? 0 : s.phase === 'success' ? 0.2 : 0.04 + 0.12 * s.timeLeft;
    this.hum!.gain.setTargetAtTime(air, this.ctx.currentTime, 0.4);
  }

  private tone(freq: number, length: number, level: number, type: OscillatorType = 'sine', delay = 0): void {
    const ctx = this.ctx!, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + length + 0.02);
  }

  private click(freq: number, level: number): void {
    const ctx = this.ctx!, t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    n.connect(f).connect(g).connect(this.out!); n.start(t, Math.random() * 0.9, 0.04);
  }
}
