// Measures key press to visible change in real Chrome, for several screens and
// 3D resolutions. Usage: node tools/browser/latency.mjs [seconds] [output.json] [filter]
// Needs `npm run build && npm run preview`.
//  event   Chrome Event Timing for keydown: key event to the frame being presented (8 ms steps)
//  frames  animation frames until the terminal pixels change, read back from the canvas in a separate pass
import { writeFileSync } from 'node:fs';
import { launch, sleep } from './chrome.mjs';

const SECONDS = Number(process.argv[2] ?? 20), OUT = process.argv[3] ?? 'latency.json', FILTER = process.argv[4] ?? '', BASE = process.env.URL ?? 'http://localhost:4173/';
const PHRASE = process.env.PHRASE ?? 'restore oxygen';
const stats = (list) => { const s = [...list].sort((a, b) => a - b), q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); return s.length ? { n: s.length, median: q(0.5), p95: q(0.95), p99: q(0.99), max: +s.at(-1).toFixed(1) } : { n: 0 }; };

const PROBE = `
  window.__l = { on: false, events: [], frames: [], pixel: null };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (__l.on && e.name === 'keydown') __l.events.push(e.duration); }).observe({ type: 'event', durationThreshold: 16 });
  { let last = 0; const f = (t) => { if (__l.on && last) __l.frames.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }`;
// Counts frames from a key event until the command line on the terminal looks different.
const PIXELS = `(() => {
  const c = document.querySelector('canvas'), o = new OffscreenCanvas(220, 24), x = o.getContext('2d', { willReadFrequently: true });
  const read = () => { x.drawImage(c, c.width * 0.355, c.height * 0.51, c.width * 0.29, c.height * 0.07, 0, 0, 220, 24); return x.getImageData(0, 0, 220, 24).data; };
  __l.pixel = []; let base = null, at = 0, n = 0;
  const loop = () => { if (at) { n++; const now = read(); let d = 0; for (let i = 0; i < now.length; i += 4) d = Math.max(d, Math.abs(now[i] - base[i]) + Math.abs(now[i + 1] - base[i + 1])); if (d > 120) { __l.pixel.push(n); at = 0; } else if (n > 30) { __l.pixel.push(99); at = 0; } } base = at ? base : read(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener('keydown', (e) => { if (lastWord.game.snapshot.phase === 'active' && base) { at = e.timeStamp; n = 0; } }, true);
})()`;

async function rounds(b, seconds, wpm = 80) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await b.evaluate("['ready','success','failure'].includes(lastWord.game.snapshot.phase)")) { await b.press('Enter'); await sleep(60); }
    await b.press('Enter'); await b.until("lastWord.game.snapshot.phase==='active'"); await sleep(120);
    await b.type(PHRASE, 12_000 / wpm); await sleep(500);
  }
}

const CASES = [
  ['1080p 1x', 1920, 1080, 1, ''],
  ['MacBook 2x default', 1512, 860, 2, ''],
  ['1080p 2x default', 1920, 1080, 2, ''],
  ['1080p 2x 3.0M', 1920, 1080, 2, '&pixels=3000000'],
  ['1080p 2x 2.6M', 1920, 1080, 2, '&pixels=2600000'],
  ['1080p 2x 2.07M', 1920, 1080, 2, '&pixels=2073600'],
  ['MacBook 2x 2.6M', 1512, 860, 2, '&pixels=2600000'],
].filter(([name]) => name.includes(FILTER));
const report = { date: new Date().toISOString(), secondsPerCase: SECONDS, cases: [] };
for (const [name, w, h, scale, query] of CASES) {
  const b = await launch({ width: w, height: h, scale });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  await b.open(`${BASE}?debug${query}`); await sleep(1500);
  await b.evaluate('__l.on = true'); await rounds(b, SECONDS);
  const d = await b.evaluate('(__l.on = false, { events: __l.events, frames: __l.frames })');
  await b.evaluate(PIXELS); await rounds(b, 6);
  const px = await b.evaluate('__l.pixel');
  const r = { name, page: `${w}x${h}`, scale, query, event: stats(d.events), frame: stats(d.frames), fps: Math.round(1000 * d.frames.length / d.frames.reduce((p, c) => p + c, 0)), framesToChange: stats(px) };
  report.browser ??= await b.evaluate('navigator.userAgent');
  report.cases.push(r); writeFileSync(OUT, JSON.stringify(report, null, 1)); console.log(JSON.stringify(r)); await b.close();
}
