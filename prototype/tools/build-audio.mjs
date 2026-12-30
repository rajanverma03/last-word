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

// ---- struck things ---------------------------------------------------------------------
// A real object is quiet until something hits it. The blow is a short push with
// some grit in it, and the object answers at its own pitches. Softer blows push
// for longer and wake fewer high pitches, as with a real finger, boot or fist.
const blow = (ms, grit = 0.5) => { const n = Math.max(2, Math.round(ms / 1000 * SR)); return make((n + 2) / SR, (t, i) => i >= n ? 0 : Math.sin(Math.PI * i / n) * (1 - grit + grit * white())); };
/** `modes` are [pitch in Hz, strength, ring in seconds]. */
function strike(seconds, hit, modes) {
  const out = new Float32Array(Math.round(seconds * SR));
  for (const [f, amp, ring] of modes) {
    const r = Math.exp(-1 / (ring * SR)), w = TAU * f / SR, a = 2 * r * Math.cos(w), b = r * r, g = amp * Math.sin(w); let y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) { const y = (hit[i] ?? 0) * g + a * y1 - b * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}
/** The same blow lands on things of different size, so each layer is set by its peak. */
const layers = (seconds, ...list) => { const out = new Float32Array(Math.round(seconds * SR)); for (const [a, gain, at = 0] of list) mixInto(out, level(a.slice(), gain), at); return out; };
/** The nearest surfaces answer within a few milliseconds. This is what makes a sound sit on a desk. */
const desk = (a, amount = 0.35) => { const out = a.slice(), dull = filter(a, 'low', 2600); for (const [ms, g] of [[2.3, 0.55], [4.1, -0.42], [6.7, 0.34], [10.9, -0.25], [16.3, 0.17], [23.9, 0.10]]) mixInto(out, dull, ms / 1000, g * amount); return out; };
/** Pushes a sound the way a small loudspeaker does: rounder, louder, never sharp. */
const push = (a, drive = 1.6) => { level(a, 1); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * drive); return a; };
const thump = (seconds, from, to, ring) => { let p = 0; return make(seconds, (t) => { p += TAU * (to + (from - to) * Math.exp(-t / 0.012)) / SR; return Math.sin(p) * env(t, 0.0012, ring); }); };
const vary = (f, by) => f * (1 + (rnd() - 0.5) * by);
// What things are made of. Pitches are for the size used most, scaled by `k`.
const PLASTIC = (k = 1) => [[265, 0.8, 0.014], [430, 0.9, 0.012], [815, 1.1, 0.010], [1390, 1.2, 0.008], [2240, 1.1, 0.0065], [3650, 0.8, 0.0045]].map(([f, a, r]) => [vary(f * k, 0.07), a, r]);
const LEAF = (k = 1) => [[3350, 0.7, 0.004], [4900, 1, 0.0032], [7300, 0.7, 0.0022], [10100, 0.35, 0.0016]].map(([f, a, r]) => [vary(f * k, 0.06), a, r]);
const SPRING = (k = 1) => [[1870, 0.7, 0.05], [2930, 1, 0.042], [4410, 0.5, 0.03]].map(([f, a, r]) => [vary(f * k, 0.05), a, r]);
const STEEL = (k = 1, r = 1) => [[196, 1, 0.30], [327, 0.8, 0.24], [541, 0.75, 0.20], [893, 0.6, 0.15], [1310, 0.5, 0.11], [2060, 0.4, 0.07], [3170, 0.28, 0.045]].map(([f, a, d]) => [vary(f * k, 0.03), a, d * r]);
const RUBBER = (k = 1) => [[118, 1, 0.030], [203, 0.8, 0.022], [340, 0.5, 0.013], [560, 0.25, 0.008]].map(([f, a, r]) => [vary(f * k, 0.05), a, r]);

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
  // mains power in the lamps: thin, a little uneven, gone when the light goes
  hum: () => { const n = filter(noise(L), 'band', 3000, 1.2, true); return loud(make(L, (t, i) => [100, 200, 300, 500, 700].reduce((s, f, k) => s + Math.sin(TAU * f * t + k) / (1 + k * 0.9), 0) * (0.85 + 0.15 * Math.sin(TAU * 5 * t / L)) + n[i] * 0.8 * (0.5 + 0.5 * Math.sin(TAU * 100 * t))), 0.05); },
  // music, very low: an open fifth that breathes, for safety and other people
  pad: () => loud(make(L, (t) => [73.4, 110, 146.8, 174.6, 220, 329.6].reduce((s, f, k) => s + (Math.sin(TAU * cyc(f) * t + 0.5 * Math.sin(TAU * t / L + k)) + 0.5 * Math.sin(TAU * cyc(f * 1.003 + 0.09) * t)) * (0.55 + 0.45 * Math.sin(TAU * ((k % 3) + 1) * t / L + k * 1.7)) / (1 + k * 0.45), 0)), 0.10),
  // music for what is behind the door: the same root with a note that does not belong
  dread: () => { const n = filter(noise(L), 'band', 240, 2, true); return loud(make(L, (t, i) => [36.7, 73.4, 77.8, 110, 155.6].reduce((s, f, k) => s + Math.sin(TAU * cyc(f) * t + 1.2 * Math.sin(TAU * 2 * t / L + k)) * (0.6 + 0.4 * Math.sin(TAU * ((k % 2) + 1) * t / L + k * 2.1)) / (1 + k * 0.35), 0) + n[i] * 1.5), 0.11); },
};

// ---- single sounds ----------------------------------------------------------------------
const hits = {};
// A big old keyboard. Going down: the click leaf snaps, then the cap lands on the
// plate and the whole case answers. Ten takes, so a fast run never repeats.
const keyDown = (size, weight) => { const land = 0.0065 + rnd() * 0.003; return layers(0.17, [strike(0.03, blow(0.12, 0.9), LEAF(size)), 0.85], [strike(0.10, blow(0.35, 0.6), PLASTIC(size)), 1, land], [strike(0.05, blow(0.12, 0.9), LEAF(size * 0.8)), 0.62, land], [thump(0.12, 170 * size, 92 * size, 0.022 * weight), 0.50 * weight, land], [strike(0.16, blow(0.4, 0.3), SPRING(size)), 0.05, land + 0.001]); };
for (let k = 0; k < 10; k++) hits[`key${k}`] = level(ends(push(desk(keyDown(vary(1, 0.16), 1)), 1.7), 0.2, 30), 0.80);
// The space bar is long and hollow, and its wire rattles
for (let k = 0; k < 3; k++) hits[`space${k}`] = level(ends(push(desk(layers(0.26, [keyDown(vary(0.66, 0.06), 1.35), 1], [strike(0.05, blow(0.3, 0.8), STEEL(6.2, 0.05)), 0.24, 0.019], [strike(0.05, blow(0.3, 0.8), STEEL(6.9, 0.05)), 0.15, 0.030]), 0.5), 1.8), 0.2, 50), 0.88);
// Enter: a double-size cap on a stiffer switch
hits.enter = level(ends(push(desk(layers(0.30, [keyDown(0.74, 1.6), 1], [strike(0.2, blow(1.6, 0.4), STEEL(1.6, 0.22)), 0.34, 0.010], [keyDown(1.1, 0.5), 0.28, 0.052]), 0.5), 1.9), 0.2, 60), 0.92);
// Coming back up: the cap meets its stop, lighter and higher
for (let k = 0; k < 6; k++) { const f = vary(1.34, 0.18); hits[`up${k}`] = level(ends(desk(layers(0.09, [strike(0.03, blow(0.22, 0.9), LEAF(f * 0.8)), 0.5], [strike(0.07, blow(0.5, 0.6), PLASTIC(f)), 0.8, 0.0025], [strike(0.08, blow(0.4, 0.3), SPRING(f)), 0.07, 0.003]), 0.3), 0.2, 20), 0.34); }
// The same key, pressed by nobody: slower, heavier, and the desk under it is steel
for (let k = 0; k < 3; k++) { const f = 1 + (k - 1) * 0.06; hits[`ghost${k}`] = level(ends(push(desk(layers(0.55, [strike(0.03, blow(0.3, 0.9), LEAF(0.72 * f)), 0.4], [strike(0.12, blow(1.5, 0.5), PLASTIC(0.62 * f)), 0.9, 0.034], [strike(0.55, blow(2.2, 0.3), STEEL(1.05 * f, 0.55)), 0.42, 0.034], [thump(0.3, 130, 62, 0.055), 0.8, 0.034]), 0.6), 1.7), 0.3, 80), 0.8); }
// A right letter: a small wooden block. It climbs a scale with an unbroken run.
{ let p = 0; const knock = make(0.05, (t) => { p += TAU * (440 + 330 * Math.exp(-t / 0.006)) / SR; return Math.sin(p) * env(t, 0.0006, 0.013); }); hits.good = level(ends(desk(layers(0.26, [strike(0.24, blow(0.7, 0.25), [[440, 1, 0.050], [1738, 0.42, 0.016], [3890, 0.2, 0.007]]), 1], [knock, 0.5]), 0.3), 0.3, 40), 0.34); }
// A wrong letter: the cap jams on rubber, then the relay drops out with a buzz
{ const buzz = filter(make(0.20, (t) => Math.sign(Math.sin(TAU * 92 * t)) * (0.7 + 0.3 * Math.sin(TAU * 23 * t)) * env(t, 0.004, 0.06)), 'band', 520, 0.8); hits.bad = level(ends(push(desk(layers(0.42, [strike(0.2, blow(2.4, 0.35), RUBBER(1)), 1], [thump(0.25, 210, 74, 0.05), 0.95], [strike(0.06, blow(0.3, 0.9), LEAF(0.6)), 0.3, 0.002], [buzz, 0.55, 0.045], [strike(0.2, blow(1.0, 0.6), STEEL(0.9, 0.3)), 0.3, 0.12]), 0.5), 1.8), 0.4, 60), 0.80); }
// A finished command: a big lever goes over, the latch drops, and a steel bell answers
{ const bell = (f) => strike(1.3, blow(0.35, 0.3), [[f, 1, 0.34], [f * 2.76, 0.5, 0.17], [f * 5.4, 0.28, 0.07], [f * 8.9, 0.15, 0.03]]); hits.done = level(ends(push(desk(layers(1.4, [strike(0.12, blow(0.8, 0.7), STEEL(2.3, 0.12)), 0.5], [strike(0.5, blow(2.4, 0.5), STEEL(0.8, 0.45)), 0.9, 0.055], [thump(0.4, 150, 52, 0.09), 1, 0.055], [strike(0.1, blow(0.8, 0.6), PLASTIC(0.6)), 0.6, 0.055], [bell(880), 0.36, 0.075], [bell(1318.5), 0.30, 0.165]), 0.45), 1.5), 0.3, 200), 0.80); }
// A clockwork tick, the terminal's print hammer, and the menu's switch and dial
hits.tick = level(ends(desk(layers(0.07, [strike(0.05, blow(0.25, 0.7), [[2100, 1, 0.006], [3400, 0.8, 0.005], [6100, 0.4, 0.002]]), 1], [strike(0.06, blow(0.6, 0.4), PLASTIC(1.5)), 0.5]), 0.3), 0.3, 15), 0.26);
{ const tap = (k) => layers(0.1, [strike(0.05, blow(0.35, 0.8), LEAF(0.55 * k)), 0.7], [strike(0.08, blow(0.8, 0.5), PLASTIC(1.25 * k)), 0.8]); const l = new Float32Array(0.42 * SR); [0, 0.045, 0.082, 0.135, 0.170].forEach((at, k) => mixInto(l, tap(vary(1, 0.2)), at, 1 - k * 0.09)); hits.line = level(ends(desk(l, 0.4), 0.3, 60), 0.34); }
hits.move = level(ends(push(desk(layers(0.10, [strike(0.03, blow(0.25, 0.8), LEAF(0.7)), 0.7], [strike(0.06, blow(0.6, 0.5), PLASTIC(1.5)), 0.8, 0.002]), 0.3), 1.4), 0.3, 20), 0.42);
hits.change = level(ends(push(desk(layers(0.22, [strike(0.04, blow(0.3, 0.9), LEAF(0.8)), 0.8], [strike(0.09, blow(1.1, 0.5), PLASTIC(0.8)), 1, 0.013], [strike(0.12, blow(0.6, 0.4), STEEL(3.1, 0.14)), 0.35, 0.013], [thump(0.12, 180, 95, 0.028), 0.7, 0.013]), 0.4), 1.6), 0.3, 40), 0.62);
// Tube screen waking: relay, a thump, the coil whining up
{ const w = noise(1.6), h = filter(w, 'high', 5000), relay = strike(0.2, blow(0.7, 0.7), STEEL(2.6, 0.14)), glass = strike(0.5, blow(0.5, 0.4), [[1240, 1, 0.10], [2890, 0.6, 0.06], [4730, 0.4, 0.03]]); let ph = 0; const coil = make(1.6, (t, i) => { ph += TAU * (180 + 2600 * (1 - Math.exp(-t / 0.35))) / SR; return 0.06 * Math.sin(ph) * swell(t, 1.5) + h[i] * 0.10 * env(t - 0.05, 0.02, 0.25); }); hits.boot = level(ends(push(desk(layers(1.6, [relay, 0.7], [strike(0.1, blow(0.8, 0.6), PLASTIC(0.8)), 0.6, 0.001], [thump(0.5, 140, 58, 0.13), 1, 0.030], [glass, 0.14, 0.032], [coil, 0.10]), 0.4), 1.5), 0.4, 200), 0.68); }
// A tube lamp: the starter snaps, the glass pings, the ballast settles
{ const ping = strike(0.5, blow(0.3, 0.5), [[1570, 1, 0.09], [2710, 0.7, 0.06], [4320, 0.5, 0.035], [6900, 0.2, 0.015]]), snap = strike(0.3, blow(0.8, 0.7), STEEL(1.7, 0.2)); hits.lampOn = level(ends(desk(layers(0.6, [snap, 0.9], [ping, 0.4, 0.004], [ping, 0.25, 0.062], [ping, 0.3, 0.095], [make(0.5, (t) => Math.sin(TAU * 100 * t) * env(t, 0.04, 0.14)), 0.16, 0.05]), 0.5), 0.3, 80), 0.6); hits.lampOff = level(ends(push(desk(layers(0.6, [strike(0.4, blow(2, 0.6), STEEL(0.75, 0.5)), 0.9], [thump(0.3, 150, 60, 0.06), 0.9], [ping, 0.2, 0.01]), 0.6), 1.5), 0.3, 80), 0.66); }
// Air coming back: a valve, then the pipes filling
{ const n = noise(3.6), a = filter(n, 'band', (t) => 500 + 1900 * Math.exp(-t / 0.7), 0.8), b = filter(n, 'low', 240), m = metal(3.6, 96, [1, 2.2, 3.1], 0.5); hits.valve = level(ends(make(3.6, (t, i) => a[i] * 1.3 * env(t - 0.06, 0.05, 0.85) + b[i] * 1.7 * swell(t, 3.4) + m[i] * 0.8), 0.4, 500), 0.62); }
hits.success = level(ends(make(4.2, (t) => [110, 164.8, 220, 277.2, 329.6].reduce((s, f, k) => s + (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 1.004 * t)) * Math.min(1, Math.max(0, t - k * 0.12) / 0.5) * Math.exp(-Math.max(0, t - 0.9) / 1.0) / (1 + k * 0.35), 0)), 2, 600), 0.42);
hits.fail = (() => { let p = 0, q = 0; const n = filter(noise(3.4), 'low', 300); return level(ends(make(3.4, (t, i) => { const f = 34 + 118 * Math.exp(-t / 0.75); p += TAU * f / SR; q += TAU * f * 1.51 / SR; return (Math.sin(p) + 0.4 * Math.sin(q) + 0.35 * Math.sin(2 * p)) * env(t, 0.02, 1.0) + n[i] * 1.6 * env(t - 0.1, 0.1, 0.7); }), 1, 500), 0.72); })();
hits.tense = level(ends(make(1.4, (t) => (Math.sin(TAU * 311.1 * t) + 0.6 * Math.sin(TAU * 329.6 * t)) * env(t, 0.01, 0.32)), 1, 200), 0.32);
hits.critical = level(ends(make(1.5, (t) => (Math.sin(TAU * 392 * t) * env(t, 0.008, 0.16) + Math.sin(TAU * 370 * t) * env(t - 0.28, 0.008, 0.28)) * (1 + 0.25 * Math.sin(TAU * 784 * t))), 1, 200), 0.42);
{ let p = 0; hits.scan = level(ends(make(2.8, (t) => { p += TAU * (430 + 1000 * Math.min(1, t / 0.5)) / SR; return Math.sin(p) * 0.35 * swell(t, 0.55) + [1480, 1484].reduce((s, f) => s + Math.sin(TAU * f * t) * env(t - 0.5, 0.004, 0.42), 0); }), 1, 400), 0.36); }
// A finished word: the carriage steps on, a pawl over three teeth
{ const tooth = (k) => layers(0.09, [strike(0.03, blow(0.25, 0.9), LEAF(0.75 * k)), 0.7], [strike(0.08, blow(0.6, 0.5), STEEL(3.4 * k, 0.12)), 0.7]); const w = new Float32Array(0.4 * SR); [0, 0.034, 0.064].forEach((at, k) => mixInto(w, tooth(1 + k * 0.09), at, 0.7 + k * 0.15)); mixInto(w, level(strike(0.3, blow(1.4, 0.5), PLASTIC(0.7)), 0.8), 0.066); hits.word = level(ends(push(desk(w, 0.5), 1.4), 0.3, 60), 0.50); }
// A fist on a thick door, heard down a corridor
for (let k = 0; k < 3; k++) { const f = 1 + (k - 1) * 0.05; hits[`knock${k}`] = level(ends(push(layers(1.2, [strike(1.1, blow(5, 0.3), STEEL(0.36 * f, 1.1)), 0.9], [thump(0.6, 120, 46 * f, 0.13), 1], [strike(0.1, blow(3, 0.5), RUBBER(1.6 * f)), 0.6], [strike(0.4, blow(0.8, 0.8), STEEL(1.9 * f, 0.2)), 0.14, 0.022]), 1.9), 0.4, 200), 0.95); }
{ const n = filter(noise(2.6), 'low', 170), c = new Float32Array(2.6 * SR); for (let k = 0; k < 9; k++) mixInto(c, metal(0.2, 900 + rnd() * 1400, [1, 2.3], 0.02), 0.3 + rnd() * 2.0, 0.05 + rnd() * 0.08); hits.heater = level(ends(make(2.6, (t, i) => n[i] * 5 * swell(t, 2.5) + 0.3 * Math.sin(TAU * 58 * t) * swell(t, 2.3) + c[i]), 2, 400), 0.55); }
{ let p = 0, q = 0; hits.powerDown = level(ends(make(2.6, (t) => { const f = 30 + 190 * Math.exp(-t / 0.55); p += TAU * f / SR; q += TAU * f * 3.02 / SR; return (Math.sin(p) + 0.25 * Math.sin(q)) * env(t, 0.01, 0.8); }), 1, 400), 0.62); }
{ const c = new Float32Array(2.4 * SR); for (let k = 0; k < 46; k++) { const f = 2400 + rnd() * 4200; mixInto(c, make(0.03, (t) => Math.sin(TAU * f * t) * Math.exp(-t / 0.0035) + white() * 0.5 * Math.exp(-t / 0.0012)), rnd() ** 1.4 * 2.3, 0.15 + rnd() * 0.85); } hits.frost = level(ends(c, 1, 100), 0.34); }
// The hull settling: friction that catches and lets go
for (let k = 0; k < 3; k++) { let p = 0; const len = 1.7 + k * 0.4, base = 74 + k * 23; const n = noise(len); hits[`creak${k}`] = level(ends(filter(make(len, (t, i) => { const f = base * (1 + 0.35 * Math.sin(TAU * (0.5 + k * 0.17) * t + k)) * (1 + 0.02 * n[i]); p += f / SR; if (p > 1) p -= 1; return (Math.exp(-p * 14) - 0.07) * swell(t, len) * (0.6 + 0.4 * Math.sin(TAU * 3.1 * t)); }), 'band', 640 + k * 150, 1.1), 3, 200), 0.36); }
{ const s = filter(noise(2.8), 'band', 760, 1.6), sub = filter(noise(2.8), 'low', 150), m = metal(1.6, 58, [1, 1.62, 2.7, 4.1, 5.3], 0.55, 0.001), b = new Float32Array(2.8 * SR); mixInto(b, make(1.0, (t, i) => s[i] * 1.3 * swell(t, 1.0) * (0.6 + 0.4 * Math.sin(TAU * 13 * t)) + sub[i] * 3 * swell(t, 1.0))); mixInto(b, m, 0.98, 1.1); mixInto(b, make(0.2, (t, i) => sub[i] * 9 * env(t, 0.001, 0.05)), 0.98); mixInto(b, level(strike(1.8, blow(6, 0.35), STEEL(0.30, 2.2)), 1.1), 0.98); mixInto(b, level(strike(0.5, blow(0.8, 0.8), STEEL(1.5, 0.35)), 0.35), 1.0); mixInto(b, thump(0.7, 110, 38, 0.18), 0.98, 1.2); hits.bolt = level(ends(push(b, 1.8), 3, 400), 0.95); }
{ const s = filter(noise(1.4), 'band', 620, 2.2), m = metal(1.4, 66, [1, 1.8, 3.1], 0.12, 0.001); hits.boltStuck = level(ends(make(1.4, (t, i) => s[i] * 2 * swell(t, 0.45) * (0.5 + 0.5 * Math.sin(TAU * 21 * t))), 3, 200), 0.7); mixInto(hits.boltStuck, m, 0.42, 0.45); mixInto(hits.boltStuck, level(strike(0.9, blow(4, 0.5), STEEL(0.42, 0.9)), 0.7), 0.42); level(ends(hits.boltStuck, 1, 300), 0.85); }
// One breath, not yours
{ const n = noise(2.0), a = filter(n, 'band', (t) => (t < 0.9 ? 1100 + 500 * t : 800 - 180 * (t - 0.9)), 1.5); hits.breath = level(ends(make(2.0, (t, i) => a[i] * (0.65 * swell(t, 0.8) + swell(t - 0.95, 1.0))), 5, 100), 0.26); }
hits.ending = level(ends(make(7, (t) => [73.4, 110, 146.8, 155.6, 220].reduce((s, f, k) => s + Math.sin(TAU * f * t + Math.sin(TAU * 0.31 * t + k) * 0.6) / (1 + k * 0.4), 0) * (t / 5.2) ** 2 * Math.exp(-Math.max(0, t - 5.2) / 0.35)), 5, 400), 0.55);

// ---- added in Phase 05: the ship around the player, and the story's moments --------------
// Coming to: two heartbeats, then one breath in. It is the player's own.
{ const n = noise(4), a = filter(n, 'band', (t) => 700 + 1500 * Math.min(1, Math.max(0, t - 1.9) / 0.8), 1.2), beat = (t) => Math.sin(TAU * (58 - 14 * Math.min(1, t / 0.12)) * t) * env(t, 0.006, 0.075); hits.wakeUp = level(ends(make(4, (t, i) => 1.1 * (beat(t - 0.1) + 0.7 * beat(t - 0.38) + beat(t - 1.15) + 0.7 * beat(t - 1.43)) + a[i] * 1.0 * swell(t - 1.9, 0.95) + a[i] * 0.4 * swell(t - 3.0, 0.9)), 5, 100), 0.6); }
// Somewhere else on the ship. Low, dull, and only now and then.
for (let k = 0; k < 3; k++) { const f = 88 + k * 31, c = filter(metal(3.2, f, [1, 1.52, 2.27, 3.4, 4.9], 0.75, 0.004), 'low', 900); if (k) mixInto(c, metal(1.5, f * 1.21, [1, 1.9, 2.8], 0.3, 0.004), 0.35 + k * 0.2, 0.4); hits[`clank${k}`] = level(ends(c, 2, 500), 0.5); }
{ let p = 0, q = 0; hits.groan = level(ends(filter(make(4.6, (t) => { const f = 46 + 16 * Math.sin(TAU * 0.23 * t) + 5 * Math.sin(TAU * 0.9 * t); p += f / SR; q += f * 1.47 / SR; return ((p % 1) - 0.5 + 0.6 * ((q % 1) - 0.5)) * swell(t, 4.6); }), 'band', (t) => 240 + 120 * Math.sin(TAU * 0.31 * t), 2.4), 10, 500), 0.42); }
// A warning horn at the far end of the corridor. Two notes, soft edges.
hits.alert = level(ends(filter(make(1.3, (t) => { const f = t < 0.45 ? 466.2 : 349.2, u = t < 0.45 ? t : t - 0.45; return (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * 2 * f * t) + 0.25 * Math.sin(TAU * 3 * f * t)) * Math.min(1, u / 0.03) * (t < 0.45 ? Math.min(1, (0.45 - t) / 0.04) : Math.exp(-u / 0.28)); }), 'low', 1300), 2, 200), 0.34);
// Air leaving, and the machines noticing
{ const n = noise(3.4), a = filter(n, 'band', (t) => 2600 * Math.exp(-t / 1.6) + 300, 0.9); let p = 0; hits.airLoss = level(ends(make(3.4, (t, i) => { p += TAU * (240 * Math.exp(-t / 1.4) + 50) / SR; return a[i] * 1.5 * env(t, 0.08, 1.1) + 0.5 * Math.sin(p) * env(t, 0.03, 0.9); }), 2, 500), 0.52); }
// The view turns to the door: air through a long corridor, and one far bell-like ring
{ const a = filter(noise(4.6), 'band', (t) => 160 + 420 * swell(t, 4), 1.4), m = metal(3.4, 146.8, [1, 2.76, 5.4], 0.9, 0.02); const b = make(4.6, (t, i) => a[i] * 2.4 * swell(t, 3.4) + 0.5 * Math.sin(TAU * 55 * t) * swell(t, 3.6)); mixInto(b, m, 1.15, 0.30); hits.reveal = level(ends(b, 5, 700), 0.55); }
// A life sign: the monitor finds a pulse that is not the player's
hits.lifeSign = level(ends(make(2.6, (t) => [0, 0.26, 1.2, 1.46].reduce((s, at, k) => s + (Math.sin(TAU * (k % 2 ? 622.3 : 740) * t) + 0.3 * Math.sin(TAU * (k % 2 ? 1244.5 : 1480) * t)) * env(t - at, 0.005, 0.12) * (k > 1 ? 0.75 : 1), 0) + 0.8 * Math.sin(TAU * 52 * t) * (env(t - 0, 0.008, 0.09) + env(t - 1.2, 0.008, 0.09))), 1, 400), 0.36);
// Air taken from the column by somebody else
{ const c = new Float32Array(0.9 * SR); for (let k = 0; k < 7; k++) { let p = 0; const f0 = 210 + rnd() * 260; mixInto(c, make(0.12, (t) => { p += TAU * (f0 + 1500 * t) / SR; return Math.sin(p) * env(t, 0.004, 0.028); }), 0.02 + k * 0.075 + rnd() * 0.04, 0.5 + rnd() * 0.5); } hits.column = level(ends(c, 1, 150), 0.30); }
// The line: connecting, dropping out, and each letter that holds it
{ const n = filter(noise(1.8), 'band', 2300, 0.8); hits.lineOpen = level(ends(make(1.8, (t, i) => n[i] * 1.2 * env(t, 0.002, 0.25) * (Math.sin(TAU * 31 * t) > -0.3 ? 1 : 0.15) + 0.5 * Math.sin(TAU * (740 + 8 * Math.sin(TAU * 6 * t)) * t) * swell(t - 0.35, 1.3)), 1, 300), 0.34); hits.static = level(ends(make(1.8, (t, i) => n[i] * (Math.sin(TAU * 17 * t) * Math.sin(TAU * 6.3 * t) > -0.2 ? 1 : 0.1) * Math.exp(-t / 0.7)), 1, 300), 0.42); }
// One stroke of a hand pump: the handle, the leather, and air pulled past water
{ const a = filter(noise(0.6), 'band', (t) => 420 + 1900 * swell(t, 0.30), 2.2); let p = 0; const gulp = make(0.3, (t) => { p += TAU * (150 + 620 * t) / SR; return Math.sin(p) * env(t, 0.012, 0.05); }); hits.stroke = level(ends(push(desk(layers(0.6, [strike(0.2, blow(1.8, 0.5), STEEL(1.3, 0.2)), 0.5], [make(0.5, (t, i) => a[i] * swell(t, 0.32)), 0.7], [gulp, 0.6, 0.16], [thump(0.25, 120, 58, 0.05), 0.9, 0.17]), 0.4), 1.5), 0.6, 80), 0.6); }
hits.hold = level(ends(make(0.7, (t) => (Math.sin(TAU * 440 * t) + 0.35 * Math.sin(TAU * 660 * t)) * env(t, 0.012, 0.16)), 1, 100), 0.20);
// An old recorder starting: reels, then a click
{ const n = filter(noise(2.0), 'band', (t) => 300 + 900 * Math.min(1, t / 1.1), 2); hits.logOpen = level(ends(make(2.0, (t, i) => n[i] * 1.3 * swell(t, 1.9) * (0.7 + 0.3 * Math.sin(TAU * (6 + 10 * Math.min(1, t)) * t)) + 1.4 * n[i] * env(t - 0.02, 0.0006, 0.006) + 0.12 * Math.sin(TAU * 196 * t) * swell(t, 1.9)), 1, 300), 0.42); }
// Start, retry, an unbroken run, and the last card
hits.start = level(ends(make(3.2, (t) => Math.sin(TAU * (38 + 34 * Math.exp(-t / 0.18)) * t) * env(t, 0.008, 0.7) + 0.10 * (Math.sin(TAU * 293.7 * t) + Math.sin(TAU * 440 * t)) * env(t - 0.02, 0.02, 0.8)), 1, 500), 0.62);
{ const n = filter(noise(0.8), 'band', (t) => 400 + 2200 * t, 1.0); hits.retry = level(ends(make(0.8, (t, i) => (n[i] * 1.2 + 0.4 * Math.sin(TAU * (180 + 260 * t) * t)) * (t / 0.62) ** 2 * (t < 0.62 ? 1 : Math.exp(-(t - 0.62) / 0.03))), 2, 60), 0.36); }
{ const bar = (f) => strike(1.4, blow(0.3, 0.2), [[f, 1, 0.30], [f * 2.76, 0.4, 0.12], [f * 5.4, 0.2, 0.05]]); hits.streak = level(ends(desk(layers(1.4, [bar(880), 0.8], [bar(1046.5), 0.8, 0.055], [bar(1318.5), 0.9, 0.11], [strike(0.2, blow(0.8, 0.6), STEEL(2.4, 0.12)), 0.5]), 0.3), 0.4, 250), 0.40); }
hits.endCard = level(ends(make(8, (t) => [73.4, 110, 146.8, 220, 293.7, 349.2].reduce((s, f, k) => s + (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.004 * t)) * Math.min(1, Math.max(0, t - k * 0.28) / 1.2) * Math.exp(-Math.max(0, t - 2.6) / 1.9) / (1 + k * 0.4), 0)), 5, 1500), 0.40);

// Chapter 02: the leaves of the Deck 04 door. A motor takes the load, steel drags on steel, and both stop hard.
const stop = (at, gain) => [layers(1.8, [strike(1.8, blow(6, 0.4), STEEL(0.27, 2.0)), 1], [thump(0.8, 105, 34, 0.2), 1.1]), gain, at];
{ const s = filter(noise(4.6), 'band', (t) => 520 + 160 * Math.sin(TAU * 0.7 * t), 1.8), low = filter(noise(4.6), 'low', 170); let p = 0; const run = make(4.6, (t, i) => { const on = Math.min(1, t / 0.5) * (t < 3 ? 1 : Math.exp(-(t - 3) / 0.10)); p += TAU * (46 + 14 * Math.min(1, t / 0.8)) / SR; return on * (s[i] * (0.8 + 0.4 * Math.sin(TAU * 9 * t)) + low[i] * 2.2 + 0.35 * Math.sin(p) + 0.16 * Math.sin(3 * p)); }); hits.doorSlide = level(ends(push(layers(4.6, stop(0, 0.5), [run, 0.7], stop(2.95, 0.8)), 1.5), 2, 500), 0.85); }
{ const s = filter(noise(2.6), 'band', 700, 1.6); const run = make(0.6, (t, i) => s[i] * 1.6 * (t / 0.55) ** 2 * (t < 0.55 ? 1 : 0)); hits.doorShut = level(ends(push(layers(2.6, [run, 0.8], stop(0.55, 1.3), stop(0.72, 0.4)), 1.7), 2, 400), 0.95); }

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
