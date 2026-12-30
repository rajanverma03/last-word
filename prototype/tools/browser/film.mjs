// Films the running game: the real canvas and the real sound output, recorded
// together by Chrome in real time. Used by record.mjs and trailer/take.mjs.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createWriteStream, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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
      const v = document.querySelector('canvas').captureStream(0), s = new MediaStream([...v.getVideoTracks(), ...out.stream.getAudioTracks()]);
      const m = new MediaRecorder(s, { mimeType: 'video/mp4;codecs=avc1.${scale > 1 ? '640034' : '64002A'},mp4a.40.2', videoBitsPerSecond: ${mbps}e6, audioBitsPerSecond: 256000 });
      window.__f = { m, chain: Promise.resolve(), t0: 0, marks: [], flashes: [] }; m.onstart = () => { __f.t0 = performance.now(); };
      m.ondataavailable = (e) => { __f.chain = __f.chain.then(() => fetch('http://127.0.0.1:${server.address().port}', { method: 'POST', body: e.data })); };
      const id = () => { const s = lastWord.chapter.snapshot; if (__f.marks.at(-1)?.[1] !== s.id) __f.marks.push([+((performance.now() - __f.t0) / 1000).toFixed(2), s.id]); requestAnimationFrame(id); }; id();
      __f.log = []; const update = a.update.bind(a); a.update = (e, s, room, menu) => { for (const x of e) __f.log.push([+((performance.now() - __f.t0) / 1000).toFixed(3), typeof x === 'string' ? x : x.do + ' ' + (x.name ?? x.text ?? x.char ?? ''), s.id]); return update(e, s, room, menu); };
      // One picture for every 60th of a second, taken by hand: Chrome's own sampling of a 120 Hz screen drops about one in a hundred.
      const track = v.getVideoTracks()[0]; let due = 0;
      const gl = document.querySelector('canvas').getContext('webgl2'), white = () => { const f = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), c = gl.getParameter(gl.COLOR_CLEAR_VALUE), s = gl.isEnabled(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(...c); if (s) gl.enable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); }; const grab = (t) => { if (__f.t0 && t >= due - 2) { if (__f.flash) { __f.flash = false; white(); __f.flashes.push(performance.now() - __f.t0); } track.requestFrame(); due = Math.max(due + 1000 / 60, t - 8); } requestAnimationFrame(grab); }; requestAnimationFrame(grab);
      m.start(1000); })()`);
    await b.until('__f.t0 > 0'); await sleep(400); await b.evaluate('__f.flash = true');
  };
  const cut = async () => { await b.evaluate('__f.flash = true'); await sleep(600); await b.evaluate("new Promise((r) => { __f.m.onstop = () => setTimeout(() => __f.chain.then(r), 50); __f.m.stop(); })"); await new Promise((r) => file.end(r)); return { bytes, flashes: await b.evaluate('__f.flashes'), marks: await b.evaluate('__f.marks'), log: await b.evaluate('__f.log') }; };
  const mark = () => b.evaluate('(performance.now() - __f.t0) / 1000');
  return { ...b, roll, cut, mark, sleep, close: async () => { await b.close(); server.close(); } };
}
/**
 * Puts picture and sound on one clock. One white picture near the start and one
 * near the end, both cut away later, have known times and give the pictures' clock. Where the sound starts is found from the key clicks: the game plays one
 * 6 ms after each right letter (listen.mjs), so the usual distance between the
 * log and the click in the recording is the offset. Returns it in ms.
 */
export function onOneClock(raw, out, { flashes, log }) {
  const wav = `${raw}.wav`; execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@48000', '-c', '1', raw, wav]);
  const f = readFileSync(wav), o = f.indexOf('data') + 8, x = (i) => f.readInt16LE(o + i * 2), n = (f.length - o >> 1) - 2;
  const energy = (ms) => { let e = 1; const a = Math.round(ms * 48); for (let i = a; i < a + 48 && i > 1 && i < n; i++) e += (x(i) - 2 * x(i - 1) + x(i - 2)) ** 2; return e; };
  // How suddenly the sound gets brighter, summed at the same distance from every key press. The clicks agree at one distance only.
  const keys = log.filter((l) => l[1] === 'charAccepted' || l[1] === 'charRejected').map((l) => l[0] * 1000), score = [];
  for (let lag = -60; lag <= 600; lag++) { let sum = 0; for (const t of keys) sum += Math.max(0, Math.log(energy(t + lag)) - Math.log((energy(t + lag - 3) + energy(t + lag - 5) + energy(t + lag - 7)) / 3 + 1)); score.push(sum / keys.length); }
  const best = score.indexOf(Math.max(...score)), offset = best - 60 - 6, clear = +(score[best] / Math.max(...score.filter((_, k) => Math.abs(k - best) > 12))).toFixed(2);
  const at = (g) => String(Math.max(0, (g + offset) / 1000)); console.log(execFileSync('swift', ['-suppress-warnings', fileURLToPath(new URL('./retime.swift', import.meta.url)), raw, at(flashes[0]), at(flashes[1]), out], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim());
  rmSync(wav); console.log(JSON.stringify({ offsetMs: offset, timesClearerThanNext: clear, keys: keys.length })); if (clear < 2) throw new Error('Picture and sound could not be lined up');
  return offset;
}
/** Performs every command of the current step, and waits for words the other person types. `slip` is [letters before it, wrong key]. */
export async function act(b, id, { wpm = 45, pick = 0, slip } = {}) {
  let typed = 0; for (let w; (w = await b.words(id, pick)) !== null;) {
    if (!w) { await sleep(30); continue; }
    if (typed) await sleep(320);
    if (slip && slip[0] >= typed && slip[0] < typed + w.length) { const n = slip[0] - typed; await perform(b, w.slice(0, n), wpm); await b.press(slip[1], 70); await sleep(650); typed += n; w = w.slice(n); slip = undefined; }
    await perform(b, w, wpm); typed += w.length; await sleep(60);
  }
}
/** Types with an uneven rhythm, so that it does not sound like a machine. Still a script. */
export async function perform(b, text, wpm = 45) {
  let last = ''; for (const c of text) { const base = 12_000 / wpm, t = performance.now(); await b.press(c, 55 + Math.random() * 35); const gap = base * (0.72 + Math.random() * 0.5) * (c === ' ' ? 0.9 : last === ' ' ? 1.35 : 1); last = c; await sleep(Math.max(10, gap - (performance.now() - t))); }
}
