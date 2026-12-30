// Films the running game: the real canvas and the real sound output, recorded
// together by Chrome in real time. Used by record.mjs and trailer.mjs.
import { createServer } from 'node:http';
import { createWriteStream } from 'node:fs';
import { launch, sleep } from './chrome.mjs';

export async function studio({ width = 1920, height = 1080, scale = 1, query = '', mbps = 30 } = {}) {
  let file = null, bytes = 0;
  const server = createServer((req, res) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); if (req.method !== 'POST') return res.end(); req.on('data', (d) => { bytes += d.length; file.write(d); }); req.on('end', () => res.end('ok')); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await launch({ width, height, scale });
  await b.open(`${process.env.URL ?? 'http://localhost:4173/'}?debug${query}`); await b.until("lastWord.audio.state==='ready'");
  const click = async () => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: 8, y: 8, button: 'left', clickCount: 1 }); };
  /** Starts filming. Sound has to be allowed first, so this clicks the page once. */
  const roll = async (path) => {
    file = createWriteStream(path); bytes = 0; await click(); await b.until("lastWord.audio.ctx.state==='running'");
    await b.evaluate(`(() => { const a = lastWord.audio, out = a.ctx.createMediaStreamDestination(); a.output.connect(out);
      const v = document.querySelector('canvas').captureStream(60), s = new MediaStream([...v.getVideoTracks(), ...out.stream.getAudioTracks()]);
      const m = new MediaRecorder(s, { mimeType: 'video/mp4;codecs=avc1.${scale > 1 ? '640034' : '64002A'},mp4a.40.2', videoBitsPerSecond: ${mbps}e6, audioBitsPerSecond: 256000 });
      window.__f = { m, chain: Promise.resolve(), t0: 0, marks: [] }; m.onstart = () => { __f.t0 = performance.now(); };
      m.ondataavailable = (e) => { __f.chain = __f.chain.then(() => fetch('http://127.0.0.1:${server.address().port}', { method: 'POST', body: e.data })); };
      const id = () => { const s = lastWord.chapter.snapshot; if (__f.marks.at(-1)?.[1] !== s.id) __f.marks.push([+((performance.now() - __f.t0) / 1000).toFixed(2), s.id]); requestAnimationFrame(id); }; id();
      __f.log = []; const update = a.update.bind(a); a.update = (e, s, room, menu) => { for (const x of e) __f.log.push([+((performance.now() - __f.t0) / 1000).toFixed(3), typeof x === 'string' ? x : x.do + ' ' + (x.name ?? x.text ?? x.char ?? ''), s.id]); return update(e, s, room, menu); };
      m.start(1000); })()`);
    await b.until('__f.t0 > 0');
  };
  const cut = async () => { await b.evaluate("new Promise((r) => { __f.m.onstop = () => setTimeout(() => __f.chain.then(r), 50); __f.m.stop(); })"); await new Promise((r) => file.end(r)); return { bytes, marks: await b.evaluate('__f.marks'), log: await b.evaluate('__f.log') }; };
  const mark = () => b.evaluate('(performance.now() - __f.t0) / 1000');
  return { ...b, roll, cut, mark, sleep, close: async () => { await b.close(); server.close(); } };
}
/** Types with an uneven rhythm, so that it does not sound like a machine. Still a script. */
export async function perform(b, text, wpm = 45) {
  let last = ''; for (const c of text) { const base = 12_000 / wpm, t = performance.now(); await b.press(c, 55 + Math.random() * 35); const gap = base * (0.72 + Math.random() * 0.5) * (c === ' ' ? 0.9 : last === ' ' ? 1.35 : 1); last = c; await sleep(Math.max(10, gap - (performance.now() - t))); }
}
