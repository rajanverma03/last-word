// Records what the game really sends to the speakers in Chrome, together with
// the time of every event, and checks one against the other. It cannot say
// whether the mix is pleasant. That needs ears.
// Usage: node tools/browser/listen.mjs [report.json]     Needs the preview running.
import { readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep, ALL_TIMED } from './chrome.mjs';

const OUT = process.argv[2] ?? 'audio-check.json', BASE = process.env.URL ?? 'http://localhost:4173/', SR = 48_000;
/** Taps the output after the limiter, and notes every sound with its audio time. */
export const TAP = `(async () => {
  const a = lastWord.audio, ctx = a.ctx;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([\`registerProcessor('tap', class extends AudioWorkletProcessor { process([i]) { const l = i[0], r = i[1] ?? l; if (l) this.port.postMessage([currentFrame, l.slice(), r.slice()]); return true; } })\`], { type: 'text/javascript' })));
  const tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
  window.__t = { first: null, l: [], r: [], shots: [], events: [], rate: ctx.sampleRate, loops: 0 };
  tap.port.onmessage = ({ data: [f, l, r] }) => { __t.first ??= f; __t.l.push(l); __t.r.push(r); };
  a.output.connect(tap);
  const play = a.play.bind(a); a.play = (s) => { __t.shots.push([ctx.currentTime + (s.delay ?? 0), s.name, a.voices]); return play(s); };
  const update = a.update.bind(a); a.update = (e, s, room, menu) => { for (const x of e) __t.events.push([ctx.currentTime, performance.now(), typeof x === 'string' ? x : x.do + ' ' + (x.name ?? x.text ?? x.char ?? ''), s.id]); return update(e, s, room, menu); };
})()`;
/** Fetches the recording as Float32 stereo. */
export async function recording(b) {
  const meta = await b.evaluate(`(() => { const n = __t.l.length; window.__pcm = ['l','r'].map((k) => { const o = new Int16Array(n * 128); __t[k].forEach((c, i) => { for (let j = 0; j < 128; j++) o[i * 128 + j] = Math.max(-1, Math.min(1, c[j])) * 32767; }); return new Uint8Array(o.buffer); }); let peak = 0; for (const c of [...__t.l, ...__t.r]) for (const v of c) peak = Math.max(peak, Math.abs(v)); return { bytes: n * 256, first: __t.first, rate: __t.rate, peak, shots: __t.shots, events: __t.events }; })()`);
  const ch = [];
  for (const k of [0, 1]) { const parts = []; for (let o = 0; o < meta.bytes; o += 3e6) parts.push(Buffer.from(await b.evaluate(`(() => { const s = __pcm[${k}].subarray(${o}, ${o + 3e6}); let t = ''; for (let i = 0; i < s.length; i += 32768) t += String.fromCharCode(...s.subarray(i, i + 32768)); return btoa(t); })()`), 'base64')); const all = Buffer.concat(parts); ch.push(Float32Array.from(new Int16Array(all.buffer, all.byteOffset, all.length / 2), (v) => v / 32768)); }
  return { ...meta, l: ch[0], r: ch[1] };
}
const db = (v) => +(20 * Math.log10(Math.max(1e-6, v))).toFixed(1);
const rms = (x, a = 0, n = x.length) => { let s = 0; for (let i = a; i < a + n; i++) s += x[i] ** 2; return Math.sqrt(s / n); };
/** Integrated loudness, ITU-R BS.1770-4, at 48 kHz. */
export function lufs(l, r) {
  const k = (x) => { const f = (x, b, a) => { const o = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] = y; } return o; }; return f(f(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621]); };
  const a = k(l), b = k(r), n = 19_200, hop = 4800, z = []; for (let i = 0; i + n <= a.length; i += hop) z.push(rms(a, i, n) ** 2 + rms(b, i, n) ** 2);
  const L = (v) => -0.691 + 10 * Math.log10(v), mean = (v) => v.reduce((p, c) => p + c, 0) / v.length; const g1 = z.filter((v) => v > 0 && L(v) > -70); if (!g1.length) return -Infinity; const gate = L(mean(g1)) - 10; return +L(mean(g1.filter((v) => L(v) > gate))).toFixed(1);
}
/** Where a known sound sits in the recording, and how surely (1 is a perfect match). */
function locate(rec, clip, at, spread = 0.12) {
  const o = Math.round(at * SR) - rec.first, n = Math.min(clip.length, 4800), from = Math.max(0, o - 480); let best = 0, where = 0, e = 0; for (let j = 0; j < n; j++) e += clip[j] ** 2;
  for (let i = from; i < o + spread * SR; i++) { let s = 0, p = 0; for (let j = 0; j < n; j += 2) { const v = rec.l[i + j] + rec.r[i + j]; s += v * clip[j]; p += v * v; } const c = Math.abs(s) / Math.sqrt(p * e / 2 + 1e-12); if (c > best) { best = c; where = i; } }
  return { ms: +(1000 * (where - o) / SR).toFixed(1), match: +best.toFixed(2) };
}

if (process.argv[1]?.endsWith('listen.mjs')) {
  const report = { date: new Date().toISOString(), checks: {} }; let failed = 0;
  const check = (name, ok, detail) => { report.checks[name] = { ok, detail }; if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}   ${JSON.stringify(detail)}`); };
  const open = async (extra) => { const b = await launch({ width: 1440, height: 900 }); await b.open(`${BASE}?debug${extra}`); await b.until("lastWord.audio.state==='ready'"); await b.evaluate(TAP); return b; };

  // 1. Right and wrong keys, with the ambience off so that each sound stands alone
  { const b = await open('&from=oxygen&duration=60'); await b.evaluate("lastWord.settings.ambience = 0; lastWord.audio.apply()"); await b.press('Shift'); await b.press('r'); await sleep(2500);
    for (const c of ['e', 'x', 's', 'x', 't']) { await b.press(c); await sleep(900); }
    const rec = await recording(b), index = JSON.parse(readFileSync(new URL('../../public/audio/index.json', import.meta.url)));
    const clips = await b.evaluate(`(() => { const d = lastWord.audio.hits.getChannelData(0), o = {}; for (const n of ['good', 'bad']) { const [s, l] = lastWord.audio.index.hits[n]; o[n] = Array.from(d.subarray(s * 48000, (s + l) * 48000)); } return o; })()`);
    const ev = rec.events.filter((e) => e[2] === 'charAccepted' || e[2] === 'charRejected').slice(1);
    const rows = ev.map((e) => { const names = rec.shots.filter((s) => Math.abs(s[0] - e[0]) < 0.02).map((s) => s[1]), bad = locate(rec, clips.bad, e[0]), o = Math.round(e[0] * SR) - rec.first; let on = o; while (on < o + 9600 && Math.abs(rec.l[on]) < 0.01) on++; return { event: e[2], asked: names, badMatch: bad.match, soundAfterMs: +((on - o) / 48).toFixed(1) }; });
    check('the wrong-key sound is in the output after wrong keys, and only then', rows.every((r) => (r.event === 'charRejected') === (r.badMatch > 0.6)), rows.map((r) => `${r.event} ${r.badMatch}`));
    check('right keys ask for the right sound', rows.every((r) => r.asked.includes(r.event === 'charAccepted' ? 'good' : 'bad') && !r.asked.includes(r.event === 'charAccepted' ? 'bad' : 'good')), rows.map((r) => r.asked.join('+')));
    check('a key is audible in the output within 25 ms', rows.every((r) => r.soundAfterMs < 25), rows.map((r) => r.soundAfterMs));
    void index; await b.close(); }

  // 2. The controls
  { const b = await open('&from=oxygen&deadline=off'); await b.press('r'); await sleep(2500);
    const part = async (code) => { await b.evaluate(`${code}; lastWord.audio.apply()`); await sleep(900); await b.evaluate('__t.l = []; __t.r = []; __t.first = null'); await b.press('x'); await sleep(900); const r = await recording(b); return db(rms(r.l)); };
    const S = 'lastWord.settings', on = await part(''), mute = await part(`${S}.sound=false`), back = await part(`${S}.sound=true`), low = await part(`${S}.master=3`), zero = await part(`${S}.master=0`), noFx = await part(`${S}.master=8;${S}.effects=0`), noAmb = await part(`${S}.effects=8;${S}.ambience=0`);
    check('sound off is silence, and on brings it back', mute <= -90 && Math.abs(back - on) < 6, { on, mute, back });
    check('master volume lowers everything, down to silence', low < on - 8 && zero <= -90, { at80: on, at30: low, at0: zero });
    check('effects and ambience are separate', noFx > -60 && noAmb > -60, { withoutEffects: noFx, withoutAmbience: noAmb });
    await b.close(); }

  // 3. The whole game with both endings, each timed challenge failed once
  { const b = await open(''); await b.press('x');
    const failed = new Set(); await b.whole(async (id, pick) => { await sleep(500); if (ALL_TIMED.includes(id) && !failed.has(id)) { failed.add(id); await b.press('z'); await b.phase('failure', 60_000); await sleep(2600); await b.press('Enter'); await b.phase('active'); await sleep(300); } await b.solve(150, pick); }, { both: true, cards: 5000 }); await sleep(4000);
    const loops = await b.evaluate('lastWord.audio.loops.size'), rec = await recording(b), quiet = []; let clipped = 0; for (const c of [rec.l, rec.r]) for (const v of c) if (Math.abs(v) >= 0.999) clipped++;
    const from = Math.round((rec.events.find((e) => e[3] === 'wake')[0] + 1) * SR) - rec.first; for (let i = from, run = 0; i + 4800 < rec.l.length; i += 4800) { run = rms(rec.l, i, 4800) < 0.0004 ? run + 1 : 0; if (run === 5) quiet.push(+((i + rec.first) / SR).toFixed(1)); }
    const drift = rec.events.map((e) => e[1] / 1000 - e[0]), first = drift.slice(20, 60), last = drift.slice(-40), mean = (v) => v.reduce((p, c) => p + c, 0) / v.length;
    const lost = rec.length;
    check('eight loops, one of each', loops === 8, loops);
    check('no clipping', rec.peak < 0.98 && clipped === 0, { peakDb: db(rec.peak), clipped });
    check('no hole of half a second or more', quiet.length === 0, quiet);
    check('never near the limit of 28 voices', Math.max(...rec.shots.map((s) => s[2])) < 26, Math.max(...rec.shots.map((s) => s[2])));
    check('the audio clock and the game clock stay together', Math.abs(mean(last) - mean(first)) < 0.03, { driftMs: +(1000 * (mean(last) - mean(first))).toFixed(1), overS: Math.round(rec.l.length / SR) });
    const levels = {}; const starts = rec.events.filter((e) => e[2] === 'stepStarted'); starts.forEach((e, i) => { const a = Math.max(0, Math.round(e[0] * SR) - rec.first), z = Math.min(rec.l.length, i + 1 < starts.length ? Math.round(starts[i + 1][0] * SR) - rec.first : rec.l.length); if (z - a > 24_000) { const l = rec.l.subarray(a, z), r = rec.r.subarray(a, z); let p = 0; for (const v of l) p = Math.max(p, Math.abs(v)); for (const v of r) p = Math.max(p, Math.abs(v)); levels[e[3]] = { lufs: lufs(l, r), rmsDb: db(rms(l)), peakDb: db(p) }; } });
    report.levels = levels; report.integratedLufs = lufs(rec.l, rec.r); report.soundsHeard = Object.fromEntries([...new Set(rec.shots.map((s) => s[1]))].sort().map((n) => [n, rec.shots.filter((s) => s[1] === n).length])); report.browser = await b.evaluate('navigator.userAgent');
    console.table(levels); console.log('integrated', report.integratedLufs, 'LUFS;', Object.keys(report.soundsHeard).length, 'different sounds'); void lost; if (process.env.WAV) { const n = rec.l.length, w = Buffer.alloc(44 + n * 4); w.write('RIFF', 0); w.writeUInt32LE(36 + n * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { w.writeInt16LE(rec.l[i] * 32767, 44 + i * 4); w.writeInt16LE(rec.r[i] * 32767, 46 + i * 4); } writeFileSync(process.env.WAV, w); }
    await b.close(); }
  writeFileSync(OUT, JSON.stringify(report, null, 1)); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
}
