// Plays the built prototype in real Chrome and checks the rules a unit test
// cannot reach. Run `npm run build && npm run preview`, then `npm run test:browser`.
import assert from 'node:assert/strict';
import { launch, sleep, STATE } from './chrome.mjs';

const BASE = process.env.URL ?? 'http://localhost:4173/';
const b = await launch({ width: 1440, height: 900 });
const state = () => b.evaluate(STATE);
const phase = (p) => b.until(`lastWord.game.snapshot.phase==='${p}'`);
const vm = (name, type = 'number') => b.evaluate(`lastWord.bridge.vm.${type}('${name}').value`);
const begin = async (extra = '') => { await b.open(`${BASE}?debug${extra}`); await b.press('x'); await phase('active'); };
let failed = 0;
const check = async (name, fn) => { try { await fn(); console.log(`ok    ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); } };

await check('mixed case, space and a full round to success', async () => { await begin(); await b.type('ReStOrE oXyGeN', 60); assert.equal((await state()).phase, 'success'); await sleep(100); assert.equal(await vm('phase'), 3); });
await check('Enter restarts cleanly', async () => { await sleep(500); await b.press('Enter'); await phase('active'); const s = await state(); assert.deepEqual([s.index, s.rejected, s.stage], [0, 0, 'calm']); assert.equal(await vm('done', 'string'), ''); });
await check('punctuation', async () => { await begin("&phrase=DON'T%20OPEN%2004.%20/%20A-B"); await b.type("don't open 04. / a-b", 50); assert.equal((await state()).phase, 'success'); });
await check('held key counts once', async () => { await begin(); await b.down('r'); for (let i = 0; i < 20; i++) await b.down('r', { repeat: true }); await b.up('r'); const s = await state(); assert.deepEqual([s.index, s.rejected], [1, 0]); });
await check('repeated wrong input keeps progress', async () => { await b.type('zzzzzzzzzz', 40); const s = await state(); assert.deepEqual([s.index, s.rejected], [1, 10]); });
await check('Backspace and Shift do nothing', async () => { await b.press('Backspace'); await b.press('Shift'); const s = await state(); assert.deepEqual([s.index, s.rejected], [1, 10]); assert.ok((await b.evaluate('location.href')).includes('debug')); });
await check('browser shortcuts are not counted', async () => { await b.down('e', { modifiers: 2 }); await b.up('e', { modifiers: 2 }); await b.down('l', { modifiers: 4 }); await b.up('l', { modifiers: 4 }); const s = await state(); assert.deepEqual([s.index, s.rejected], [1, 10]); });
await check('the right 3D key goes down and up', async () => { await b.down('e'); await sleep(30); const down = (await vm('keysA')) + (await vm('keysB')); await b.up('e'); await sleep(120); assert.ok(down > 0); assert.equal((await vm('keysA')) + (await vm('keysB')), 0); });
await check('focus loss pauses, a key resumes after the countdown', async () => {
  await b.evaluate("window.dispatchEvent(new Event('blur'))"); const at = (await state()).remainingMs; await sleep(1500);
  let s = await state(); assert.equal(s.paused, true); assert.equal(s.remainingMs, at); await b.press('q'); await sleep(200); assert.equal((await state()).countdown, 3);
  await b.until('!lastWord.game.snapshot.paused'); s = await state(); assert.deepEqual([s.index, s.rejected], [2, 10]);
});
await check('resize during play keeps state and sharpness', async () => {
  for (const [w, h, d] of [[1920, 1080, 1], [1366, 768, 1], [1000, 900, 2], [1440, 900, 1]]) { await b.size(w, h, d); await sleep(350); const c = await b.evaluate("(()=>{const c=document.querySelector('canvas');return [c.width,c.height]})()"); assert.deepEqual(c, [w * d, h * d]); }
  assert.equal((await state()).index, 2);
});
await check('no deadline setting', async () => { await begin('&deadline=off'); await sleep(1500); assert.equal((await state()).timeLeft, 1); assert.equal(await vm('timeText', 'string'), 'NO LIMIT'); });
await check('deadline runs out, then retry', async () => { await begin('&duration=2'); await phase('failure'); await sleep(450); await b.press('Enter'); await phase('active'); });
await check('lost graphics context: clock stops, scene rebuilds, play resumes', async () => {
  await begin(); await b.type('res', 60);
  await b.evaluate("(()=>{const c=document.querySelector('canvas');const x=c.getContext('webgl2').getExtension('WEBGL_lose_context');x.loseContext()})()");
  await b.until("!document.querySelector('#notice').hidden", 4000); assert.equal((await state()).paused, true);
  await b.until("document.querySelector('#notice').hidden", 15000); await b.press('q'); await b.until('!lastWord.game.snapshot.paused'); assert.equal((await state()).index, 3);
  await b.type('tore oxygen', 60); assert.equal((await state()).phase, 'success'); await sleep(200); assert.equal(await vm('phase'), 3);
});
console.log(`\nBrowser: ${await b.evaluate('navigator.userAgent')}`);
console.log('Console messages:', b.log.length ? b.log : 'none');
await b.close();
process.exit(failed ? 1 : 0);
