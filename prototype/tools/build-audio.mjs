// Synthesises every sound in the game from arithmetic. Nothing is recorded,
// sampled or downloaded, so there is no licence to track.
// Writes public/audio/loops.m4a, hits.flac and index.json. Needs macOS afconvert.
// Run: npm run build:audio
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 48_000, TAU = Math.PI * 2;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const white = () => rnd() * 2 - 1;
const clip = (v) => Math.tanh(v);
const make = (seconds, f) => { const n = Math.round(seconds * SR), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f(i / SR, i); return a; };
const mixInto = (to, from, at = 0, gain = 1) => { const o = Math.round(at * SR); for (let i = 0; i < from.length && i + o < to.length; i++) to[i + o] += from[i] * gain; return to; };
const env = (t, attack, decay) => (t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay));
const swell = (t, total) => Math.sin(Math.PI * Math.min(1, Math.max(0, t / total))) ** 2;

/** A two-pole filter (RBJ cookbook). `freq` may be a function of time. */
function filter(a, type, freq, q = 0.707, loop = false) {
  const out = new Float32Array(a.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  const set = (f) => { const w = TAU * Math.min(f, SR * 0.45) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; a1 = -2 * c / a0; a2 = (1 - al) / a0; if (type === 'low') { b0 = b2 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; } else if (type === 'high') { b0 = b2 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; } else { b0 = al / a0; b1 = 0; b2 = -al / a0; } };
  if (typeof freq === 'number') set(freq);
  // A loop is filtered twice, so its end leads into its start without a click.
  for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < a.length; i++) {
    if (typeof freq === 'function' && i % 32 === 0) set(freq(i / SR));
    const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y;
  }
  return out;
}
const noise = (seconds) => make(seconds, white);
const level = (a, peak) => { let m = 1e-9; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < a.length; i++) a[i] *= peak / m; return a; };
const loud = (a, rms) => { let s = 0; for (const v of a) s += v * v; const k = rms / Math.sqrt(s / a.length); for (let i = 0; i < a.length; i++) a[i] = clip(a[i] * k * 1.02) / 1.02; return a; };
const ends = (a, inMs = 1, outMs = 12) => { const p = SR * inMs / 1000, q = SR * outMs / 1000; for (let i = 0; i < a.length; i++) a[i] *= Math.min(1, i / p, (a.length - 1 - i) / q); return a; };
/** Struck metal: partials that do not line up, each with its own decay. */
const metal = (seconds, base, ratios, decay, soft = 0.002) => make(seconds, (t) => ratios.reduce((s, r, k) => s + Math.sin(TAU * base * r * t + k) * Math.exp(-t / (decay / (1 + k * 0.55))) / (1 + k * 0.5), 0) * Math.min(1, t / soft));

// ---- loops, all a whole number of cycles long ------------------------------------------
const L = 12, cyc = (f) => Math.round(f * L) / L;
const loops = {
  // the ship's body: a low chord that beats slowly, with enough middle for laptop speakers
  drone: () => { const n = filter(noise(L), 'low', 130, 0.7, true); return loud(make(L, (t, i) => 0.9 * Math.sin(TAU * cyc(41.2) * t) + 0.7 * Math.sin(TAU * cyc(55) * t + Math.sin(TAU * t / L) * 1.2) + 0.42 * Math.sin(TAU * cyc(82.6) * t) * (0.7 + 0.3 * Math.sin(TAU * 2 * t / L)) + 0.20 * Math.sin(TAU * cyc(110.4) * t) + 0.10 * Math.sin(TAU * cyc(165.3) * t) * (0.6 + 0.4 * Math.sin(TAU * 3 * t / L)) + n[i] * 5), 0.16); },
  // the fan: air with seven blades passing
  vent: () => { const a = filter(noise(L), 'band', 420, 0.5, true), b = filter(noise(L), 'band', 1500, 0.6, true); return loud(make(L, (t, i) => (a[i] * 2.2 + b[i] * 0.35) * (0.84 + 0.16 * Math.sin(TAU * 7 * t)) + 0.05 * Math.sin(TAU * cyc(118) * t)), 0.13); },
  // cold air: two narrow bands that wander
  wind: () => { const n = noise(L), a = filter(n, 'band', (t) => 520 + 170 * Math.sin(TAU * t / L) + 80 * Math.sin(TAU * 3 * t / L + 1), 5, true), b = filter(n, 'band', (t) => 910 + 210 * Math.sin(TAU * 2 * t / L + 2), 8, true); return loud(make(L, (t, i) => a[i] * (0.65 + 0.35 * Math.sin(TAU * 2 * t / L)) + b[i] * 0.45 * (0.5 + 0.5 * Math.sin(TAU * t / L + 1))), 0.12); },
  // an open line: thin hiss, a weak carrier, dust in the contacts
  line: () => { const h = filter(noise(L), 'band', 2600, 0.9, true), c = new Float32Array(L * SR); for (let k = 0; k < 90; k++) mixInto(c, make(0.004, (t) => white() * Math.exp(-t / 0.0008)), rnd() * (L - 0.01), 0.3 + rnd()); return loud(make(L, (t, i) => h[i] * 0.55 * (0.8 + 0.2 * Math.sin(TAU * 5 * t / L)) + 0.035 * Math.sin(TAU * 740 * t + 2.5 * Math.sin(TAU * 4 * t / L)) + c[i] * 0.6), 0.07); },
  // pressure: a soft double beat under a close, sour pair of notes
  tension: () => { const beat = (t) => { const p = t % 1; return (env(p, 0.012, 0.10) + 0.7 * env(p - 0.24, 0.012, 0.09)); }; return loud(make(L, (t) => beat(t) * (Math.sin(TAU * 56 * t) + 0.35 * Math.sin(TAU * 112 * t)) + 0.13 * (Math.sin(TAU * cyc(220) * t) + Math.sin(TAU * cyc(233.1) * t)) * (0.6 + 0.4 * Math.sin(TAU * t / 2)) + 0.05 * Math.sin(TAU * cyc(466.2) * t)), 0.15); },
};

// ---- single sounds ----------------------------------------------------------------------
const hits = {};
// Keys: contact, bottoming out, and the case ringing. Eight takes, so a fast run never repeats.
for (let k = 0; k < 8; k++) {
  const f = 1 + (rnd() - 0.5) * 0.22, late = 0.007 + rnd() * 0.004;
  const tick = filter(noise(0.10), 'band', 3300 * f, 1.3), thud = filter(noise(0.10), 'band', 620 * f, 1.6);
  hits[`key${k}`] = level(ends(make(0.10, (t, i) => tick[i] * 1.6 * env(t, 0.0004, 0.0028) + thud[i] * 3.2 * env(t - late, 0.0006, 0.009) + tick[i] * 0.9 * env(t - late, 0.0004, 0.004) + 0.55 * Math.sin(TAU * 176 * f * t) * env(t - late, 0.001, 0.020)), 0.3, 20), 0.62);
}
for (let k = 0; k < 4; k++) { const f = 1 + (rnd() - 0.5) * 0.3, n = filter(noise(0.05), 'band', 4300 * f, 1.4); hits[`up${k}`] = level(ends(make(0.05, (t, i) => n[i] * env(t, 0.0005, 0.005)), 0.3, 10), 0.20); }
// The same key, pressed by nobody: heavier, slower, with metal in it.
for (let k = 0; k < 3; k++) { const f = 1 + (k - 1) * 0.06, n = filter(noise(0.5), 'band', 900 * f, 1.2), m = metal(0.5, 208 * f, [1, 2.41, 3.9], 0.12); hits[`ghost${k}`] = level(ends(make(0.5, (t, i) => n[i] * 3 * env(t, 0.001, 0.012) + n[i] * 2 * env(t - 0.045, 0.001, 0.02) + m[i] * 0.33), 0.3, 60), 0.7); }
hits.good = level(ends(make(0.22, (t) => (Math.sin(TAU * 587.3 * t) + 0.25 * Math.sin(TAU * 1174.7 * t)) * env(t, 0.003, 0.045)), 0.5, 30), 0.20);
hits.bad = level(ends(filter(make(0.30, (t) => Math.sign(Math.sin(TAU * 98 * t)) * env(t, 0.002, 0.07) + Math.sign(Math.sin(TAU * 103.8 * t)) * env(t - 0.075, 0.002, 0.07)), 'low', 900), 0.5, 40), 0.55);
hits.done = level(ends(make(0.9, (t) => [587.3, 880, 1174.7].reduce((s, f, k) => s + Math.sin(TAU * f * t) * env(t - k * 0.055, 0.004, 0.20) * (1 - k * 0.25), 0)), 0.5, 100), 0.34);
hits.tick = level(ends(make(0.05, (t) => Math.sin(TAU * 1480 * t) * env(t, 0.001, 0.006)), 0.3, 10), 0.13);
hits.line = level(ends(make(0.35, (t) => (Math.sin(TAU * 740 * t) * env(t, 0.002, 0.03) + 0.7 * Math.sin(TAU * 988 * t) * env(t - 0.07, 0.002, 0.06))), 0.4, 60), 0.22);
hits.move = level(ends(make(0.06, (t) => Math.sin(TAU * 990 * t) * env(t, 0.001, 0.010)), 0.3, 10), 0.22);
hits.change = level(ends(make(0.10, (t) => Math.sin(TAU * 1320 * t) * env(t, 0.001, 0.018)), 0.3, 20), 0.24);
// Tube screen waking: relay, a thump, the coil whining up
{ const n = filter(noise(1.6), 'band', 1800, 1), w = noise(1.6), h = filter(w, 'high', 5000); let ph = 0; hits.boot = level(ends(make(1.6, (t, i) => { ph += TAU * (180 + 2600 * (1 - Math.exp(-t / 0.35))) / SR; return n[i] * 3 * env(t, 0.001, 0.006) + 0.9 * Math.sin(TAU * 62 * t) * env(t - 0.03, 0.006, 0.16) + 0.06 * Math.sin(ph) * swell(t, 1.5) + h[i] * 0.10 * env(t - 0.05, 0.02, 0.25); }), 0.4, 200), 0.6); }
{ const n = filter(noise(0.5), 'band', 1400, 1.1), m = metal(0.5, 142, [1, 2.7, 4.6], 0.10); hits.lampOn = level(ends(make(0.5, (t, i) => n[i] * 3 * env(t, 0.0006, 0.005) + m[i] * 0.6 + 0.10 * Math.sin(TAU * 100 * t) * env(t - 0.03, 0.04, 0.14)), 0.3, 60), 0.5); hits.lampOff = level(ends(make(0.5, (t, i) => n[i] * 1.8 * env(t, 0.0006, 0.007) + m[i] * 0.9 * (1 - 0.3 * t)), 0.3, 60), 0.5); }
// Air coming back: a valve, then the pipes filling
{ const n = noise(3.6), a = filter(n, 'band', (t) => 500 + 1900 * Math.exp(-t / 0.7), 0.8), b = filter(n, 'low', 240), m = metal(3.6, 96, [1, 2.2, 3.1], 0.5); hits.valve = level(ends(make(3.6, (t, i) => a[i] * 1.3 * env(t - 0.06, 0.05, 0.85) + b[i] * 1.7 * swell(t, 3.4) + m[i] * 0.8), 0.4, 500), 0.62); }
hits.success = level(ends(make(4.2, (t) => [110, 164.8, 220, 277.2, 329.6].reduce((s, f, k) => s + (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 1.004 * t)) * Math.min(1, Math.max(0, t - k * 0.12) / 0.5) * Math.exp(-Math.max(0, t - 0.9) / 1.0) / (1 + k * 0.35), 0)), 2, 600), 0.42);
hits.fail = (() => { let p = 0, q = 0; const n = filter(noise(3.4), 'low', 300); return level(ends(make(3.4, (t, i) => { const f = 34 + 118 * Math.exp(-t / 0.75); p += TAU * f / SR; q += TAU * f * 1.51 / SR; return (Math.sin(p) + 0.4 * Math.sin(q) + 0.35 * Math.sin(2 * p)) * env(t, 0.02, 1.0) + n[i] * 1.6 * env(t - 0.1, 0.1, 0.7); }), 1, 500), 0.72); })();
hits.tense = level(ends(make(1.4, (t) => (Math.sin(TAU * 311.1 * t) + 0.6 * Math.sin(TAU * 329.6 * t)) * env(t, 0.01, 0.32)), 1, 200), 0.32);
hits.critical = level(ends(make(1.5, (t) => (Math.sin(TAU * 392 * t) * env(t, 0.008, 0.16) + Math.sin(TAU * 370 * t) * env(t - 0.28, 0.008, 0.28)) * (1 + 0.25 * Math.sin(TAU * 784 * t))), 1, 200), 0.42);
{ let p = 0; hits.scan = level(ends(make(2.8, (t) => { p += TAU * (430 + 1000 * Math.min(1, t / 0.5)) / SR; return Math.sin(p) * 0.35 * swell(t, 0.55) + [1480, 1484].reduce((s, f) => s + Math.sin(TAU * f * t) * env(t - 0.5, 0.004, 0.42), 0); }), 1, 400), 0.36); }
hits.word = level(ends(make(1.2, (t) => (Math.sin(TAU * 988 * t) + 0.3 * Math.sin(TAU * 1976 * t)) * env(t, 0.003, 0.22)), 0.5, 200), 0.26);
// A fist on a thick door, heard down a corridor
for (let k = 0; k < 3; k++) { const f = 1 + (k - 1) * 0.05, n = filter(noise(1.1), 'low', 420 * f), m = metal(1.1, 63 * f, [1, 1.73, 2.9, 4.2], 0.26, 0.001); hits[`knock${k}`] = level(ends(make(1.1, (t, i) => m[i] + n[i] * 4 * env(t, 0.001, 0.018)), 0.4, 200), 0.9); }
{ const n = filter(noise(2.6), 'low', 170), c = new Float32Array(2.6 * SR); for (let k = 0; k < 9; k++) mixInto(c, metal(0.2, 900 + rnd() * 1400, [1, 2.3], 0.02), 0.3 + rnd() * 2.0, 0.05 + rnd() * 0.08); hits.heater = level(ends(make(2.6, (t, i) => n[i] * 5 * swell(t, 2.5) + 0.3 * Math.sin(TAU * 58 * t) * swell(t, 2.3) + c[i]), 2, 400), 0.55); }
{ let p = 0, q = 0; hits.powerDown = level(ends(make(2.6, (t) => { const f = 30 + 190 * Math.exp(-t / 0.55); p += TAU * f / SR; q += TAU * f * 3.02 / SR; return (Math.sin(p) + 0.25 * Math.sin(q)) * env(t, 0.01, 0.8); }), 1, 400), 0.62); }
{ const c = new Float32Array(2.4 * SR); for (let k = 0; k < 46; k++) { const f = 2400 + rnd() * 4200; mixInto(c, make(0.03, (t) => Math.sin(TAU * f * t) * Math.exp(-t / 0.0035) + white() * 0.5 * Math.exp(-t / 0.0012)), rnd() ** 1.4 * 2.3, 0.15 + rnd() * 0.85); } hits.frost = level(ends(c, 1, 100), 0.34); }
// The hull settling: friction that catches and lets go
for (let k = 0; k < 3; k++) { let p = 0; const len = 1.7 + k * 0.4, base = 74 + k * 23; const n = noise(len); hits[`creak${k}`] = level(ends(filter(make(len, (t, i) => { const f = base * (1 + 0.35 * Math.sin(TAU * (0.5 + k * 0.17) * t + k)) * (1 + 0.02 * n[i]); p += f / SR; if (p > 1) p -= 1; return (Math.exp(-p * 14) - 0.07) * swell(t, len) * (0.6 + 0.4 * Math.sin(TAU * 3.1 * t)); }), 'band', 640 + k * 150, 1.1), 3, 200), 0.36); }
{ const s = filter(noise(2.8), 'band', 760, 1.6), sub = filter(noise(2.8), 'low', 150), m = metal(1.6, 58, [1, 1.62, 2.7, 4.1, 5.3], 0.55, 0.001), b = new Float32Array(2.8 * SR); mixInto(b, make(1.0, (t, i) => s[i] * 1.3 * swell(t, 1.0) * (0.6 + 0.4 * Math.sin(TAU * 13 * t)) + sub[i] * 3 * swell(t, 1.0))); mixInto(b, m, 0.98, 1.1); mixInto(b, make(0.2, (t, i) => sub[i] * 9 * env(t, 0.001, 0.05)), 0.98); hits.bolt = level(ends(b, 3, 400), 0.95); }
{ const s = filter(noise(1.4), 'band', 620, 2.2), m = metal(1.4, 66, [1, 1.8, 3.1], 0.12, 0.001); hits.boltStuck = level(ends(make(1.4, (t, i) => s[i] * 2 * swell(t, 0.45) * (0.5 + 0.5 * Math.sin(TAU * 21 * t))), 3, 200), 0.7); mixInto(hits.boltStuck, m, 0.42, 0.45); level(ends(hits.boltStuck, 1, 300), 0.8); }
// One breath, not yours
{ const n = noise(2.0), a = filter(n, 'band', (t) => (t < 0.9 ? 1100 + 500 * t : 800 - 180 * (t - 0.9)), 1.5); hits.breath = level(ends(make(2.0, (t, i) => a[i] * (0.65 * swell(t, 0.8) + swell(t - 0.95, 1.0))), 5, 100), 0.26); }
hits.ending = level(ends(make(7, (t) => [73.4, 110, 146.8, 155.6, 220].reduce((s, f, k) => s + Math.sin(TAU * f * t + Math.sin(TAU * 0.31 * t + k) * 0.6) / (1 + k * 0.4), 0) * (t / 5.2) ** 2 * Math.exp(-Math.max(0, t - 5.2) / 0.35)), 5, 400), 0.55);

// ---- files ---------------------------------------------------------------------------------
const OUT = fileURLToPath(new URL('../public/audio/', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'lastword-audio-'));
function wav(file, a) { const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40); a.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync(file, b); }
const index = { loops: {}, hits: {} }, r4 = (v) => Math.round(v * 1e5) / 1e5;
// Each loop is stored with its own end before it and its own start after it, so
// the join stays clean even if a decoder shifts the file by a few milliseconds.
const GUARD = 0.1;
{ const list = Object.entries(loops), all = new Float32Array(Math.round((L + 2 * GUARD) * list.length * SR)); let at = 0; for (const [name, build] of list) { const a = build(), g = Math.round(GUARD * SR), o = Math.round(at * SR); for (let i = -g; i < a.length + g; i++) all[o + g + i] = a[(i + a.length) % a.length]; index.loops[name] = [r4(at + GUARD), L]; at += L + 2 * GUARD; } wav(join(tmp, 'loops.wav'), all); }
{ let at = 0; const gap = 0.02; const total = Object.values(hits).reduce((s, a) => s + a.length / SR + gap, 0), all = new Float32Array(Math.ceil(total * SR)); for (const [name, a] of Object.entries(hits)) { const o = Math.round(at * SR); all.set(a, o); index.hits[name] = [r4(o / SR), r4(a.length / SR)]; at = (o + a.length) / SR + gap; } wav(join(tmp, 'hits.wav'), all); }
execFileSync('afconvert', [join(tmp, 'loops.wav'), join(OUT, 'loops.m4a'), '-f', 'm4af', '-d', 'aac', '-b', '96000', '-q', '127']);
execFileSync('afconvert', [join(tmp, 'hits.wav'), join(OUT, 'hits.flac'), '-f', 'flac', '-d', 'flac']);
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index));
rmSync(tmp, { recursive: true });
console.log(`${Object.keys(loops).length} loops ${(statSync(join(OUT, 'loops.m4a')).size / 1e3).toFixed(0)} KB, ${Object.keys(hits).length} sounds ${(statSync(join(OUT, 'hits.flac')).size / 1e3).toFixed(0)} KB`);
