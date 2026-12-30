// Measures the production build in real Chrome and writes one JSON file.
// Usage: node tools/browser/measure.mjs [seconds per run] [output.json]
import { writeFileSync } from 'node:fs';
import { launch, sleep } from './chrome.mjs';

const SECONDS = Number(process.argv[2] ?? 60), OUT = process.argv[3] ?? 'performance.json', BASE = process.env.URL ?? 'http://localhost:4173/';
const PHRASE = 'restore oxygen';
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const stats = (list) => { const s = [...list].sort((a, b) => a - b); const r = (x) => Math.round(x * 100) / 100; return s.length ? { n: s.length, mean: r(s.reduce((a, b) => a + b, 0) / s.length), median: r(q(s, 0.5)), p95: r(q(s, 0.95)), p99: r(q(s, 0.99)), max: r(s.at(-1)) } : { n: 0 }; };

const PROBE = `
  window.__m = { frames: [], keys: [], core: [], events: [], long: [], on: false, mem: null };
  for (const k of ['instantiate', 'instantiateStreaming']) { const f = WebAssembly[k]; WebAssembly[k] = async (...a) => { const r = await f.apply(WebAssembly, a); const e = (r.instance ?? r).exports; for (const v of Object.values(e)) if (v instanceof WebAssembly.Memory) __m.mem = v; const im = a[1]; for (const g of Object.values(im ?? {})) for (const v of Object.values(g ?? {})) if (v instanceof WebAssembly.Memory) __m.mem = v; return r; }; }
  { let last = 0; const f = (t) => { if (__m.on && last) __m.frames.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  addEventListener('keydown', (e) => { if (__m.on) requestAnimationFrame(() => __m.keys.push(performance.now() - e.timeStamp)); }, true);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (__m.on && e.name === 'keydown') __m.events.push(e.duration); }).observe({ type: 'event', durationThreshold: 16 });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (__m.on) __m.long.push(e.duration); }).observe({ type: 'longtask' });`;
const HOOK = `(() => { const g = lastWord.game, h = g.handle.bind(g); g.handle = (e, o) => { const t = performance.now(); h(e, o); if (__m.on) __m.core.push(performance.now() - t); }; })()`;

async function start(b, query = '') { await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE }); await b.open(`${BASE}?debug${query}`); await b.evaluate(HOOK); await sleep(1500); }
const metrics = async (b) => Object.fromEntries((await b.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

/** Plays round after round at one typing speed. One word is five characters. */
async function play(b, wpm, seconds) {
  const gap = 60_000 / (wpm * 5), end = Date.now() + seconds * 1000; let rounds = 0;
  while (Date.now() < end) {
    if (await b.evaluate("['ready','success','failure'].includes(lastWord.game.snapshot.phase)")) { await b.press('Enter'); await sleep(60); }
    await b.press('Enter'); await b.until("lastWord.game.snapshot.phase==='active'");
    await b.type(PHRASE, gap); rounds++; await sleep(500);
  }
  return rounds;
}
async function run(b, wpm, seconds) {
  await b.send('Performance.enable'); await b.evaluate('Object.assign(__m, { frames: [], keys: [], core: [], events: [], long: [], on: true })');
  const m0 = await metrics(b), rounds = await play(b, wpm, seconds), m1 = await metrics(b);
  const d = await b.evaluate('(__m.on = false, { frames: __m.frames, keys: __m.keys, core: __m.core, events: __m.events, long: __m.long })');
  const per = (k) => Math.round((m1[k] - m0[k]) * 1e6 / d.frames.length) / 1000;
  return { wpm, rounds, frame: stats(d.frames), fps: Math.round(10_000 * d.frames.length / d.frames.reduce((x, y) => x + y, 0)) / 10, over16_7: d.frames.filter((f) => f > 17.2).length, over25: d.frames.filter((f) => f > 25).length,
    scriptPerFrame: per('ScriptDuration'), mainThreadPerFrame: per('TaskDuration'), keyToFrame: stats(d.keys), keyToCore: stats(d.core), keydownEventTiming: stats(d.events), longTasks: d.long };
}

const report = { date: new Date().toISOString(), secondsPerRun: SECONDS, runs: [] };
const save = () => writeFileSync(OUT, JSON.stringify(report, null, 1));

// 1. Load time, empty cache, at 50 Mbps and on localhost.
report.load = [];
for (const mbps of [50, 50, 50, 0]) {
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
for (const [width, height, scale, wpm] of [[1920, 1080, 1, 40], [1920, 1080, 1, 80], [1920, 1080, 1, 120], [1440, 900, 1, 80], [1366, 768, 1, 80], [1920, 1080, 2, 80]]) {
  const b = await launch({ width, height, scale }); await start(b);
  const r = { size: `${width}x${height}`, scale, ...(await run(b, wpm, SECONDS)), console: b.log.length };
  report.runs.push(r); save(); console.log(JSON.stringify(r)); await b.close();
}

// 3. Headroom: the same play with the display limit removed.
report.uncapped = [];
for (const [width, height, scale] of [[1920, 1080, 1], [1366, 768, 1], [1920, 1080, 2]]) {
  const b = await launch({ width, height, scale, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] }); await start(b);
  const r = { size: `${width}x${height}`, scale, ...(await run(b, 80, Math.min(20, SECONDS))) };
  report.uncapped.push(r); save(); console.log('uncapped', JSON.stringify({ size: r.size, scale, frame: r.frame, fps: r.fps })); await b.close();
}

// 4. Memory over ten replays, after a forced clean-up each time.
{ const b = await launch(); await start(b); await b.send('Performance.enable'); await b.send('HeapProfiler.enable'); report.memory = [];
  for (let i = 0; i <= 10; i++) { if (i) await play(b, 120, 1); await b.send('HeapProfiler.collectGarbage'); report.memory.push({ replay: i, jsHeapMB: +((await metrics(b)).JSHeapUsedSize / 1e6).toFixed(2), wasmMB: +(await b.evaluate('(__m.mem?.buffer.byteLength ?? 0) / 1e6')).toFixed(2) }); }
  save(); console.log(JSON.stringify(report.memory)); await b.close(); }
