// Drives the installed Google Chrome over its DevTools protocol, using only
// Node built-ins. Starts its own Chrome with a throwaway profile and closes it.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PUNCT = { ' ': ['Space', 32], "'": ['Quote', 222], '-': ['Minus', 189], '.': ['Period', 190], ',': ['Comma', 188], '/': ['Slash', 191] };
const NAMED = { ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39], Enter: ['Enter', 13], Escape: ['Escape', 27], Backspace: ['Backspace', 8], Shift: ['ShiftLeft', 16] };

export async function launch({ width = 1920, height = 1080, scale = 1, sound = false, args = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'lastword-chrome-'));
  const proc = spawn(CHROME, [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    ...(sound ? [] : ['--mute-audio']), '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion,MacWebContentsOcclusion', '--window-position=0,0', `--window-size=${width},${height + 90}`, ...args, 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const waiting = new Map(), listeners = []; const log = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled') log.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    if (m.method === 'Runtime.exceptionThrown') log.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    if (m.method === 'Log.entryAdded') log.push(`${m.params.entry.level}: ${m.params.entry.text}`);
    for (const l of listeners) l(m);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // using the Mac meanwhile must not pause the game
  const size = (w, h, s = scale) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile: false });
  await size(width, height);

  const evaluate = async (code) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const keyInfo = (k) => {
    if (NAMED[k]) return { key: k, code: NAMED[k][0], vk: NAMED[k][1] };
    if (PUNCT[k]) return { key: k, code: PUNCT[k][0], vk: PUNCT[k][1], text: k };
    const u = k.toUpperCase(); return { key: k, code: /[0-9]/.test(k) ? `Digit${k}` : `Key${u}`, vk: u.charCodeAt(0), text: k };
  };
  const down = (k, { modifiers = 0, repeat = false } = {}) => { const i = keyInfo(k); return send('Input.dispatchKeyEvent', { type: 'keyDown', key: i.key, code: i.code, windowsVirtualKeyCode: i.vk, text: modifiers & 6 ? undefined : i.text, modifiers, autoRepeat: repeat }); };
  const up = (k, { modifiers = 0 } = {}) => { const i = keyInfo(k); return send('Input.dispatchKeyEvent', { type: 'keyUp', key: i.key, code: i.code, windowsVirtualKeyCode: i.vk, modifiers }); };
  const press = async (k, hold = 35) => { await down(k); await sleep(hold); await up(k); };
  const type = async (text, gap = 110) => { for (const c of text) { const t = performance.now(); await press(c, Math.min(35, gap / 3)); await sleep(Math.max(0, gap - (performance.now() - t))); } };
  const until = async (code, ms = 20_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await evaluate(code)) return true; await sleep(40); } throw new Error(`Timed out waiting for: ${code}`); };
  const shot = async (path) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); const { writeFileSync } = await import('node:fs'); writeFileSync(path, Buffer.from(data, 'base64')); };
  const open = async (url) => { await send('Page.navigate', { url }); await until(`window.lastWord && document.querySelector('#notice').hidden`); };
  const close = async () => { await Promise.race([send('Browser.close').catch(() => {}), sleep(1500)]); proc.kill(); await sleep(500); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  // The chapter, as a player goes through it.
  const step = (id, ms = 40_000) => until(`lastWord.chapter.snapshot.id==='${id}'`, ms);
  const phase = (p, ms = 40_000) => until(`lastWord.game.phase==='${p}'`, ms);
  /** Types every command of the current challenge. */
  const solve = async (gap = 90) => { const all = await evaluate("(() => { const c = lastWord.chapter.steps[lastWord.chapter.at].beat; return [c.phrase, ...(c.then ?? [])].map((x, i) => i ? x : x.slice(lastWord.game.index)).join('') })()"); await type(all.toLowerCase(), gap); };
  /** Goes straight to a step, for measuring the same thing many times. */
  const jump = (id) => evaluate(`(() => { const c = lastWord.chapter; c.enter(c.steps.findIndex((s) => s.id === '${id}'), performance.now(), []); })()`);
  return { step, phase, solve, jump, send, evaluate, press, down, up, type, until, shot, open, size, close, log, listeners };
}
export const STATE = `({ ...lastWord.game })`;
export const CHAPTER = `(() => { const { game, ...s } = lastWord.chapter.snapshot; return s; })()`;
export const CHALLENGES = ['wake', 'lights', 'oxygen', 'pump', 'scan', 'count', 'heat', 'contact', 'log', 'share', 'line', 'hold'];
export const TIMED = ['oxygen', 'pump', 'scan', 'heat', 'contact', 'line', 'hold'];
