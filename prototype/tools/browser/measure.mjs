// Measures the production build in real Chrome and writes one JSON file.
// Each frame-pacing run is the whole game, played once, up to the open door.
// Usage: node tools/browser/measure.mjs [output.json]     RETINA=1 plays only the 2x run.
import { writeFileSync } from 'node:fs';
import { launch, sleep, CHALLENGES, SECOND, OPENED, SHUT } from './chrome.mjs';

const OUT = process.argv[2] ?? 'performance.json', BASE = process.env.URL ?? 'http://localhost:4173/';
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const stats = (list) => { const s = [...list].sort((a, b) => a - b); const r = (x) => Math.round(x * 100) / 100; return s.length ? { n: s.length, mean: r(s.reduce((a, b) => a + b, 0) / s.length), median: r(q(s, 0.5)), p95: r(q(s, 0.95)), p99: r(q(s, 0.99)), max: r(s.at(-1)) } : { n: 0 }; };

const PROBE = `
  window.__m = { frames: [], keys: [], core: [], events: [], long: [], on: false, mem: null };
  for (const k of ['instantiate', 'instantiateStreaming']) { const f = WebAssembly[k]; WebAssembly[k] = async (...a) => { const r = await f.apply(WebAssembly, a); const e = (r.instance ?? r).exports; for (const v of Object.values(e)) if (v instanceof WebAssembly.Memory) __m.mem = v; const im = a[1]; for (const g of Object.values(im ?? {})) for (const v of Object.values(g ?? {})) if (v instanceof WebAssembly.Memory) __m.mem = v; return r; }; }
  { let last = 0; const f = (t) => { if (__m.on && last) __m.frames.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  addEventListener('keydown', (e) => { if (__m.on) requestAnimationFrame(() => __m.keys.push(performance.now() - e.timeStamp)); }, true);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (__m.on && e.name === 'keydown') __m.events.push(e.duration); }).observe({ type: 'event', durationThreshold: 16 });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (__m.on) __m.long.push(e.duration); }).observe({ type: 'longtask' });`;
const HOOK = `(() => { const g = lastWord.chapter, h = g.handle.bind(g); g.handle = (e, o) => { const t = performance.now(); h(e, o); if (__m.on) __m.core.push(performance.now() - t); }; })()`;

async function start(b, query = '') { await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE }); await b.open(`${BASE}?debug${query}`); await b.evaluate(HOOK); await sleep(1500); }
const metrics = async (b) => Object.fromEntries((await b.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

/** Plays the game once at one typing speed. One word is five characters. */
async function play(b, wpm) {
  const gap = 60_000 / (wpm * 5);
  await b.press('x');
  await b.whole(async (id) => { await b.evaluate(`__m.marks.push(['${id}', __m.frames.length])`); await sleep(400); await b.solve(gap); }); await sleep(1000);
}
async function run(b, wpm) {
  await b.send('Performance.enable'); await b.evaluate('Object.assign(__m, { frames: [], keys: [], core: [], events: [], long: [], marks: [], on: true })');
  const m0 = await metrics(b), _ = await play(b, wpm), m1 = await metrics(b);
  const d = await b.evaluate('(__m.on = false, { frames: __m.frames, keys: __m.keys, core: __m.core, events: __m.events, long: __m.long, marks: __m.marks })');
  const per = (k) => Math.round((m1[k] - m0[k]) * 1e6 / d.frames.length) / 1000;
  return { wpm, slowestSecond: Math.max(...Array.from({ length: Math.floor(d.frames.length / 120) }, (_, i) => +(d.frames.slice(i * 120, i * 120 + 120).reduce((x, y) => x + y, 0) / 120).toFixed(2))), frame: stats(d.frames), fps: Math.round(10_000 * d.frames.length / d.frames.reduce((x, y) => x + y, 0)) / 10, over16_7: d.frames.filter((f) => f > 17.2).length, over25: d.frames.filter((f) => f > 25).length,
    scriptPerFrame: per('ScriptDuration'), mainThreadPerFrame: per('TaskDuration'), keyToFrame: stats(d.keys), keyToCore: stats(d.core), keydownEventTiming: stats(d.events), longTasks: d.long };
}

const report = { date: new Date().toISOString(), runs: [] };
const save = () => writeFileSync(OUT, JSON.stringify(report, null, 1));

// 1. Load time, empty cache, at 50 Mbps and on localhost.
report.load = [];
for (const mbps of process.env.RETINA ? [0] : [50, 50, 50, 0]) {
  const b = await launch(); await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (mbps) await b.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: mbps * 125000, uploadThroughput: 1e6 });
  await b.send('Page.navigate', { url: `${BASE}?debug` }); await b.until("performance.getEntriesByName('playable').length", 60000);
  report.load.push({ mbps: mbps || 'localhost', playableMs: Math.round(await b.evaluate("performance.getEntriesByName('playable')[0].startTime")), bytes: await b.evaluate("performance.getEntriesByType('resource').reduce((n, r) => n + r.encodedBodySize, 0)"), console: b.log.length });
  report.browser ??= await b.evaluate('navigator.userAgent');
  report.gpu ??= await b.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()");
  await b.close();
}
save(); console.log(JSON.stringify(report.load));

// 2. Frame pacing while typing.
for (const [width, height, scale, wpm] of [[1920, 1080, 1, 40], [1366, 768, 1, 120], [1920, 1080, 2, 80]].filter(([, , s]) => !process.env.RETINA || s === 2)) {
  const b = await launch({ width, height, scale }); await start(b);
  const r = { size: `${width}x${height}`, scale, ...(await run(b, wpm)), console: b.log.length };
  report.runs.push(r); save(); console.log(JSON.stringify(r)); await b.close();
}

// 3. Memory over five replays of the whole typing part, after a forced clean-up each time.
if (!process.env.RETINA) { const b = await launch(); await start(b); await b.press('x'); await b.send('Performance.enable'); await b.send('HeapProfiler.enable'); report.memory = [];
  for (let i = 0; i <= 5; i++) { if (i) for (const id of ['reveal', ...CHALLENGES.slice(1), 'ending', ...SECOND, 'slide', ...OPENED, 'dawn', ...SHUT, 'alone']) { await b.jump(id); await sleep(700); if ([...CHALLENGES, ...SECOND, ...OPENED, ...SHUT].includes(id)) await b.solve(60); else await sleep(1500); } await b.send('HeapProfiler.collectGarbage'); report.memory.push({ replay: i, jsHeapMB: +((await metrics(b)).JSHeapUsedSize / 1e6).toFixed(2), wasmMB: +(await b.evaluate('(__m.mem?.buffer.byteLength ?? 0) / 1e6')).toFixed(2) }); }
  save(); console.log(JSON.stringify(report.memory)); await b.close(); }
