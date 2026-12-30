// Cuts the trailer: picks the shots from take.mjs footage, writes original
// music around the game's own sound, and draws the result with cut.swift.
// Every picture is the running game. Only the titles, the crops and the music are added.
// Usage: node tools/trailer/trailer.mjs takes-folder out.mp4 [cut binary]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { lufs } from '../browser/listen.mjs';
const DIR = resolve(process.argv[2] ?? 'takes'), OUT = resolve(process.argv[3] ?? 'trailer.mp4'), CUT = process.argv[4];
const SR = 48_000, TAU = Math.PI * 2, { marks, log } = JSON.parse(readFileSync(join(DIR, 'take.json')));
const M = {}; for (const [t, id] of marks) M[id] ??= t; const when = (step, what) => log.find(([, x, s]) => s === step && x.startsWith(what))?.[0];
const FAIL = when('oxygen', 'fail'), AGAIN = log.find(([t, x, s]) => s === 'oxygen' && t > FAIL + 1 && x === 'phraseStarted')?.[0] ?? FAIL + 2.6;

/* ---------- the cut ---------- */
const WIDE = [0, 0, 1920], NEAR = [150, 60, 1620], SCREEN = [560, 330, 800], CLOSE = [600, 372, 700], KEYS = [480, 480, 1000], KEYS2 = [530, 512, 900];
let at = 0; const shots = [], words = [];
const shot = (from, dur, c0, c1 = c0, o = {}) => { shots.push({ file: join(DIR, 'take.mp4'), from, at, dur, crop: [c0, c1], ...o }); at += dur; return at - dur; };
const say = (t, dur, text, o = {}) => words.push({ at: t, dur, text, font: 'title', size: 64, y: 930, color: 'E9EFEA', track: 14, ...o });
const T = {};
shot(M.opening + 0.7, 5.5, WIDE, NEAR, { fadeIn: 1.4 }); say(0.9, 2.3, 'VAYU STUDIO', { size: 34, y: 540, track: 12, color: 'A9B7B4' });
shot(M.wake + 0.35, 2.9, SCREEN, CLOSE);
T.title = at; shot(M.startup + 0.1, 3.4, [0, 60, 590], [20, 80, 540], { dim: 0.62, fadeIn: 0.5, fadeOut: 0.5 }); say(T.title + 0.05, 3.3, 'LAST WORD', { size: 250, y: 540, track: 34, fadeIn: 0.12, fadeOut: 0.6, grow: 0.05 });
T.move = shot(M.startup + 2.6, 2.3, [1090, 40, 800], [1130, 60, 720], { dim: 0.5 }); say(T.move + 0.15, 2.1, 'YOU CAN\u2019T MOVE.', { size: 120, y: 540 });
T.type = shot(M.lights + 0.02, 0.95, KEYS, [488, 484, 988], { dim: 0.68 }); say(T.type, 0.95, 'YOU CAN TYPE.', { size: 120, y: 540, fadeOut: 0.05 }); shot(M.lights + 0.97, 2.1, [488, 484, 988], KEYS2);
T.lamps = shot(M.falling + 1.3, 3.0, [1020, 0, 900], [1160, 30, 720]);
T.air = shot(M.falling + 5.85, 2.1, SCREEN, CLOSE);
shot(M.falling + 7.6, 1.4, [1120, 280, 800], [1200, 320, 660]);
T.oxygen = shot(M.oxygen + 0.75, 4.9, KEYS, KEYS2);
T.red = shot(FAIL - 3.3, 3.3, NEAR, [330, 130, 1260]);
T.fail = shot(FAIL, 2.2, WIDE, NEAR, { fadeOut: 0.3 });
T.again = shot(AGAIN + 0.45, 2.7, CLOSE, [640, 420, 600]);
T.pump = shot(M.pump + 0.7, 3.8, [560, 290, 1330], [640, 340, 1160]);
T.reveal = shot(M.reveal + 1.5, 4.9, WIDE, [220, 40, 1560]);
T.two = shot(M.reveal + 8.6, 3.1, SCREEN, CLOSE); say(T.two + 1.0, 2.0, 'YOU ARE NOT ALONE.', { y: 900 });
T.knocks = shot(M.knocks + 1.75, 5.1, [390, 330, 800], [430, 370, 690]);
T.montage = at;
shot(M.scan + 1.4, 1.2, KEYS2, [600, 590, 800]); shot(M.heat + 6.7, 1.4, WIDE, NEAR); shot(M.warming + 5.0, 1.3, CLOSE, [660, 420, 560]); shot(M.shared + 4.6, 1.2, [0, 60, 700], [20, 90, 640]); shot(M.line + 1.5, 1.3, KEYS, KEYS2); shot(M.hold + 4.5, 1.9, SCREEN, [640, 390, 640]);
T.shift = shot(M.answer + 1.75, 3.35, CLOSE, [640, 400, 620], { fadeIn: 0.25 }); T.note = shot(M.answer + 7.0, 1.6, [1060, 575, 620], [1110, 600, 500]);
T.leave = shot(M.ending + 3.7, 6.2, NEAR, SCREEN, { fadeIn: 0.3 });
T.door = shot(M.ending + 13.0, 4.0, WIDE, [240, 60, 1500]);
T.cell = shot(M.cell + 0.7, 2.7, WIDE, NEAR, { fadeIn: 0.8 });
T.power = shot(M.power + 0.6, 1.5, KEYS, KEYS2); shot(M.breach + 3.0, 2.4, NEAR, [330, 130, 1260]);
shot(M.vents + 1.0, 1.7, KEYS2, [600, 590, 800]); shot(M.vents + 3.6, 1.5, SCREEN, CLOSE);
T.hear = shot(M.held + 5.5, 3.6, CLOSE, [640, 400, 620], { fadeIn: 0.25 });
shot(M.readit + 6.7, 1.7, NEAR, [330, 130, 1260]); T.call = shot(M.call + 0.8, 3.0, KEYS, KEYS2);
T.choice = shot(M.choice + 0.5, 5.6, NEAR, CLOSE, { fadeIn: 0.3 });
T.part = shot(M.slide + 2.7, 1.25, [560, 200, 1000], [640, 230, 880]); // the door begins to open, and the trailer stops there
T.end = at + 0.9; say(T.end, 5.9, 'LAST WORD', { size: 230, y: 470, track: 32, fadeIn: 0.12, fadeOut: 1.1, grow: 0.03 });
say(T.end + 1.4, 4.5, 'OPEN THE DOOR.  OR LEAVE IT SHUT.', { size: 52, y: 690, track: 9, color: 'E8A33D', fadeOut: 1.1 }); say(T.end + 2.4, 3.5, 'VAYU STUDIO', { size: 28, y: 985, track: 10, color: 'A9B7B4', fadeOut: 1.1 });
const seconds = Math.ceil((T.end + 6.2) * 60) / 60;

/* ---------- the sound ---------- */
const N = Math.round(seconds * SR), bus = () => [new Float32Array(N), new Float32Array(N)];
execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@48000', '-c', '2', join(DIR, 'take.mp4'), join(DIR, 'take.wav')]);
const raw = readFileSync(join(DIR, 'take.wav')), dataAt = raw.indexOf('data') + 8, src = new Int16Array(raw.buffer.slice(raw.byteOffset + dataAt, raw.byteOffset + raw.length - ((raw.length - dataAt) % 4)));
const game = bus(), music = bus(); const X = 0.09; // every cut in the game's sound overlaps a little
for (const [k, s] of shots.entries()) { const last = k === shots.length - 1, a = Math.round((s.at - (k ? X : 0)) * SR), len = Math.round((s.dur + (k ? X : 0) + (last ? 1.6 : X)) * SR), f = Math.round((s.from - (k ? X : 0)) * SR);
  const g = s.at === T.title ? 0.35 : 1; for (let i = 0; i < len && a + i < N; i++) { const e = Math.sin(Math.PI / 2 * Math.min(1, i / (2 * X * SR), (len - i) / ((last ? 1.2 : 2 * X) * SR))) * g; for (const c of [0, 1]) game[c][a + i] += (src[(f + i) * 2 + c] ?? 0) / 32768 * e; } }
// Under the last line, the keys that nobody pressed: three seconds from the ending.
{ const a = Math.round((T.end + 2.3) * SR), f = Math.round((M.ending + 5.8) * SR), len = 3.2 * SR; for (let i = 0; i < len && a + i < N; i++) for (const c of [0, 1]) game[c][a + i] += src[(f + i) * 2 + c] / 32768 * Math.min(1, i / 4800, (len - i) / 9600); }
let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
const put = (t, dur, gain, f, pan = 0) => { const o = Math.round(t * SR), n = Math.round(dur * SR), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < n && o + i < N; i++) if (o + i >= 0) { const v = f(i / SR, i / n) * gain; music[0][o + i] += v * l * 1.414; music[1][o + i] += v * r * 1.414; } };
const hz = (m) => 440 * 2 ** ((m - 69) / 12), arc = (u, a = 0.3, b = 0.3) => Math.min(1, u / a, (1 - u) / b) ** 1.5;
// Slow strings made of slightly detuned waves. Notes are MIDI numbers in D minor.
const pad = (t, dur, notes, gain, a, b) => notes.forEach((m, k) => { for (const d of [-0.06, 0.05]) { const f = hz(m + d), p = rnd() * 3; put(t, dur, gain / notes.length, (s, u) => { let v = 0; for (let h = 1; h < 7; h++) v += Math.sin(TAU * f * h * s + p * h) / h ** (2.1 - 0.7 * Math.sin(Math.PI * u)); return v * Math.max(0, arc(u, a, b)) * (0.85 + 0.15 * Math.sin(TAU * 0.23 * s + k)); }, (k % 2 ? 0.45 : -0.45) + d); } });
const boom = (t, gain = 1, dur = 3) => { put(t, dur, 0.62 * gain, (s) => Math.sin(TAU * (34 * s + 9 * (1 - Math.exp(-s * 9)))) * Math.exp(-s * 1.7) * Math.min(1, s * 400)); let lp = 0; for (const p of [-0.5, 0.5]) put(t, dur, 0.5 * gain, (s) => { lp += (rnd() - lp) * (0.02 + 0.25 * Math.exp(-s * 14)); return lp * Math.exp(-s * 2.6); }, p); };
const beat = (t, gain = 1) => { for (const [d, g] of [[0, 1], [0.27, 0.62]]) put(t + d, 0.5, 0.42 * gain * g, (s) => Math.sin(TAU * (43 * s + 1.5 * (1 - Math.exp(-s * 30)))) * Math.exp(-s * 11) * Math.min(1, s * 250)); };
const rise = (t, dur, gain) => { for (const p of [-0.7, 0.7]) { let a = 0, b = 0; put(t, dur, gain, (s, u) => { const c = 0.01 + 0.22 * u * u; a += (rnd() - a) * c; b += (a - b) * c; return (a - b) * 3 * u ** 2.6 * Math.min(1, (1 - u) * 60); }, p); } };
const tick = (t, gain, m = 74) => put(t, 0.35, gain, (s) => (Math.sin(TAU * hz(m) * s) + 0.4 * Math.sin(TAU * hz(m) * 2.76 * s)) * Math.exp(-s * 26) * Math.min(1, s * 900), (seed % 7) / 7 - 0.5);
const bass = (t, dur, m, gain) => put(t, dur, gain, (s, u) => Math.tanh(1.6 * (Math.sin(TAU * hz(m) * s) + 0.5 * Math.sin(TAU * hz(m) * 2 * s) * (1 - u))) * Math.exp(-s * 5) * Math.min(1, s * 300) * Math.min(1, (1 - u) * 12));
pad(0, T.title + 1, [26, 38, 45], 0.20, 0.5, 0.15); for (let t = 0.7; t < T.title - 1; t += 1.45) beat(t, 0.9);
rise(T.title - 2.2, 2.2, 0.55); boom(T.title, 1); pad(T.title, 6.2, [38, 45, 50, 53], 0.24, 0.02, 0.6);
boom(T.type, 0.45); pad(T.type, 6.2, [34, 41, 50, 53], 0.22, 0.25, 0.3); pad(T.lamps + 1.6, T.oxygen - T.lamps + 0.6, [33, 45, 52, 57], 0.22, 0.4, 0.2);
for (let t = T.air; t < T.oxygen - 0.1; t += 0.95) beat(t, 0.8);
{ let t = T.oxygen, k = 0; while (t < T.fail - 0.15) { const near = t >= T.red, gap = near ? 0.3 : 0.45; bass(t, gap, k % 8 < 6 ? 26 : 27, near ? 0.3 : 0.22); if (k % 2) tick(t, near ? 0.07 : 0.045); t += gap; k++; } }
pad(T.red - 0.4, 3.8, [38, 44, 50, 51], 0.24, 0.8, 0.04); rise(T.red + 0.6, T.fail - T.red - 0.6, 0.6); boom(T.fail, 1.05, 2.6);
{ let t = T.again, k = 0; while (t < T.reveal - 0.2) { bass(t, 0.4, [26, 26, 29, 26, 31, 26, 29, 33][k % 8], 0.24); if (k % 2) tick(t, 0.045, 77); t += 0.4; k++; } }
pad(T.again, T.reveal - T.again + 0.6, [38, 45, 53, 57], 0.2, 0.7, 0.1); boom(T.reveal, 0.5); pad(T.reveal, 6.5, [34, 46, 53, 58, 62], 0.26, 0.12, 0.4); pad(T.two - 0.6, 3.8, [33, 45, 51, 58], 0.2, 0.4, 0.3);
rise(T.montage - 1.1, 1.1, 0.5); boom(T.montage, 0.8, 2.2);
{ let t = T.montage, k = 0; while (t < T.shift - 0.1) { bass(t, 0.2, [26, 26, 38, 26, 29, 26, 38, 27][k % 8], 0.27); if (k % 2) tick(t, 0.05, k % 4 === 1 ? 74 : 81); if (k % 8 === 0) beat(t, 0.7); t += 0.2; k++; } }
pad(T.montage, T.shift - T.montage + 0.2, [38, 45, 50, 53, 56], 0.27, 0.6, 0.03); rise(T.shift - 2.4, 2.4, 0.6); boom(T.shift, 0.9, 3);
pad(T.note - 0.2, 3.6, [38, 39, 50], 0.13, 0.5, 0.4); pad(T.leave + 1.2, 6.8, [26, 38, 50, 53], 0.13, 0.6, 0.2); // then only the room
pad(T.cell, T.hear - T.cell + 0.4, [26, 38, 41, 50], 0.2, 0.4, 0.15); { let t = T.power, k = 0; while (t < T.hear - 0.2) { bass(t, 0.4, [26, 26, 29, 26, 31, 26, 29, 33][k % 8], 0.24); if (k % 2) tick(t, 0.045, 77); t += 0.4; k++; } }
boom(T.hear, 0.7); pad(T.hear, T.choice - T.hear + 0.4, [34, 46, 53, 58], 0.2, 0.2, 0.2); for (let t = T.choice + 0.5; t < T.part - 0.5; t += 1.2) beat(t, 0.9); pad(T.choice, T.part - T.choice + 0.1, [33, 45, 50, 51], 0.2, 0.7, 0.02); rise(T.part - 2.6, 3.8, 0.6);
boom(T.end, 1, 5); pad(T.end, 5.9, [26, 38, 45, 53, 57], 0.24, 0.02, 0.6); beat(T.end + 3.4, 0.7);
// A small room around the music, from four echoes that feed themselves.
for (const c of [0, 1]) { const x = music[c], wet = new Float32Array(N); for (const [d, g] of [[1687, 0.76], [2239, 0.73], [2903, 0.7], [3571, 0.67]]) { const D = d + c * 53, y = new Float32Array(N); let lp = 0; for (let i = 0; i < N; i++) { lp += ((i >= D ? y[i - D] : 0) - lp) * 0.45; y[i] = x[i] + lp * g; wet[i] += y[i] * 0.25; } } for (let i = 0; i < N; i++) x[i] = x[i] * 0.85 + wet[i] * 0.28; }
// The music steps back whenever the game makes a sound.
{ let e = 0; for (let i = 0; i < N; i++) { const v = Math.max(Math.abs(game[0][i]), Math.abs(game[1][i])); e += (v - e) * (v > e ? 0.004 : 0.00006); const g = 1 / (1 + 3.2 * Math.max(0, e - 0.05)); music[0][i] *= g; music[1][i] *= g; } }
const mixed = bus(); for (const c of [0, 1]) for (let i = 0; i < N; i++) mixed[c][i] = game[c][i] * 0.95 + music[c][i] * 0.9;
const measure = (b) => lufs(b[0], b[1], SR), before = measure(mixed), gain = 10 ** ((-15 - before) / 20), TOP = 10 ** (-1.5 / 20), ahead = 240; let g = 1; const need = new Float32Array(N + ahead).fill(1);
for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(mixed[0][i]), Math.abs(mixed[1][i])) * gain; need[i] = p > TOP ? TOP / p : 1; }
const low = new Float32Array(N); { const q = []; for (let i = 0; i < N + ahead; i++) { while (q.length && need[q.at(-1)] >= need[i]) q.pop(); q.push(i); if (q[0] < i - 2 * ahead) q.shift(); if (i >= ahead) low[i - ahead] = need[q[0]]; } }
const pcm = Buffer.alloc(44 + N * 4); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { g += (low[i] - g) * (low[i] < g ? 0.03 : 0.0004); const tail = Math.min(1, (N - i) / (0.5 * SR)); for (const c of [0, 1]) pcm.writeInt16LE(Math.round(Math.max(-TOP, Math.min(TOP, mixed[c][i] * gain * g)) * tail * 32767), 44 + i * 4 + c * 2); }
writeFileSync(join(DIR, 'mix.wav'), pcm);
const font = (f) => fileURLToPath(new URL(`../../rive/last_word/fonts/${f}`, import.meta.url));
writeFileSync(join(DIR, 'cut.json'), JSON.stringify({ seconds, fonts: { title: font('SairaCondensed-SemiBold.ttf') }, shots, words }, null, 1));
console.log(JSON.stringify({ seconds, lufsBefore: +before.toFixed(1), T }));
if (process.env.SOUND_ONLY) process.exit();
const args = [join(DIR, 'cut.json'), join(DIR, 'mix.wav'), OUT];
if (CUT) execFileSync(CUT, args, { stdio: 'inherit' }); else execFileSync('swift', ['-suppress-warnings', fileURLToPath(new URL('./cut.swift', import.meta.url)), ...args], { stdio: 'inherit' });
