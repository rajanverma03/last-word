// Plays finished videos in real Chrome from start to end and checks that the
// picture moves and the sound track is not silent.
// Usage: node tools/browser/watch.mjs output.json video.mp4 [more.mp4]
import { createReadStream, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename } from 'node:path';
import { launch, sleep } from './chrome.mjs';
const [OUT, ...FILES] = process.argv.slice(2), report = {};
const server = createServer((req, res) => {
  const k = Number(req.url.slice(1)); if (req.url === '/' || !FILES[k]) { res.setHeader('Content-Type', 'text/html'); return res.end('<body style="margin:0;background:#000"><video style="width:100%"></video>'); }
  const size = statSync(FILES[k]).size, m = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? ''), a = m ? +m[1] : 0, z = m?.[2] ? +m[2] : size - 1;
  res.writeHead(m ? 206 : 200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': z - a + 1, ...(m && { 'Content-Range': `bytes ${a}-${z}/${size}` }) }); createReadStream(FILES[k], { start: a, end: z }).on('error', () => res.end()).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const b = await launch({ width: 1920, height: 1080, scale: 1 });
for (const [k, f] of FILES.entries()) {
  await b.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` }); await sleep(1200);
  for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: 8, y: 8, button: 'left', clickCount: 1 });
  await b.evaluate(`(async () => { const v = document.querySelector('video'), c = new AudioContext(), s = c.createMediaElementSource(v), n = c.createAnalyser(); n.fftSize = 32768; s.connect(n); n.connect(c.destination); window.w = { levels: [], done: false, error: null };
    v.onended = () => { w.done = true; }; v.onerror = () => { w.error = v.error.message; }; const d = new Float32Array(n.fftSize); setInterval(() => { if (v.paused) return; n.getFloatTimeDomainData(d); w.levels.push(Math.sqrt(d.reduce((p, x) => p + x * x, 0) / d.length)); }, 500); v.src = '/${k}'; await c.resume(); await v.play(); })()`);
  await b.until('w.done || w.error', 400_000);
  report[basename(f)] = await b.evaluate(`(() => { const v = document.querySelector('video'), q = v.getVideoPlaybackQuality(), l = w.levels; return { error: w.error, playedToTheEnd: w.done, seconds: v.duration, size: v.videoWidth + 'x' + v.videoHeight, frames: q.totalVideoFrames, dropped: q.droppedVideoFrames, halfSecondsWithSound: l.filter((x) => x > 0.001).length + ' of ' + l.length }; })()`);
  console.log(f, JSON.stringify(report[basename(f)]));
}
report.date = new Date().toISOString(); writeFileSync(OUT, JSON.stringify(report, null, 1)); await b.close(); server.close();
