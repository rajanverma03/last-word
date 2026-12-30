// Measures the sound of a whole run in real Chrome: loudness and peaks at each
// step, after the limiter. It cannot say whether the mix is good, only whether
// it is there, balanced and free of clipping.
// Usage: node tools/browser/audio.mjs [output.json]
import { writeFileSync } from 'node:fs';
import { launch, sleep, CHALLENGES, TIMED } from './chrome.mjs';

const OUT = process.argv[2] ?? 'audio.json', BASE = process.env.URL ?? 'http://localhost:4173/';
const b = await launch();
await b.open(`${BASE}?debug`);
await b.until("lastWord.audio.state==='ready'");
await b.evaluate(`(() => {
  const a = lastWord.audio, ctx = a.ctx, tap = ctx.createAnalyser(), pre = ctx.createAnalyser(); tap.fftSize = pre.fftSize = 8192;
  const limit = ctx.createDynamicsCompressor(); // the same settings as the game's own limiter
  Object.assign(limit.threshold, { value: -9 }); limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.16; limit.knee.value = 4;
  a.master.connect(pre); a.master.connect(limit).connect(tap);
  const x = new Float32Array(8192); window.__a = {};
  setInterval(() => { const s = lastWord.chapter.snapshot, id = s.id + (s.kind === 'challenge' && s.game.phase === 'failure' ? ' failed' : ''); const r = __a[id] ??= { n: 0, sum: 0, peak: 0, before: 0 };
    tap.getFloatTimeDomainData(x); let q = 0, p = 0; for (const v of x) { q += v * v; p = Math.max(p, Math.abs(v)); } r.n++; r.sum += q / x.length; r.peak = Math.max(r.peak, p);
    pre.getFloatTimeDomainData(x); for (const v of x) r.before = Math.max(r.before, Math.abs(v)); }, 100);
})()`);
await b.press('x');
for (const id of CHALLENGES) { await b.step(id); await sleep(300); if (TIMED.includes(id)) { await b.type('z', 100); await b.phase('failure'); await sleep(3500); await b.press('Enter'); await b.phase('active'); } await b.solve(140); }
await b.step('end'); await sleep(3000);
const db = (v) => +(20 * Math.log10(Math.max(1e-6, v))).toFixed(1);
const raw = await b.evaluate('__a'), report = { date: new Date().toISOString(), browser: await b.evaluate('navigator.userAgent'), steps: Object.fromEntries(Object.entries(raw).map(([k, r]) => [k, { rmsDb: db(Math.sqrt(r.sum / r.n)), peakDb: db(r.peak), beforeLimiterDb: db(r.before) }])) };
writeFileSync(OUT, JSON.stringify(report, null, 1)); console.table(report.steps); await b.close();
