// Plays the built game in real Chrome and checks what a unit test cannot reach.
// Run `npm run build && npm run preview`, then `npm run test:browser`.
import assert from 'node:assert/strict';
import { launch, sleep, STATE, CHAPTER, CHALLENGES, TIMED, SECOND, OPENED, SHUT, SECOND_TIMED } from './chrome.mjs';

const BASE = process.env.URL ?? 'http://localhost:4173/', FILTER = process.argv[2] ?? '';
const b = await launch({ width: 1440, height: 900 });
const state = () => b.evaluate(STATE), chapter = () => b.evaluate(CHAPTER);
const vm = (name, type = 'number') => b.evaluate(`lastWord.bridge.vm.${type}('${name}').value`);
const open = async (extra = '') => { await b.evaluate('try { localStorage.clear() } catch {}'); await b.open(`${BASE}?debug${extra}`); };
const at = async (id, extra = '') => { await open(`&from=${id}${extra}`); await b.step(id); };
const spoken = () => b.evaluate("document.querySelector('#spoken').textContent");
const blur = () => b.evaluate("window.dispatchEvent(new Event('blur'))");
let failed = 0, passed = 0;
const check = async (name, fn) => { if (!name.includes(FILTER)) return; try { await fn(); passed++; console.log(`ok    ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 6).join(' | ')}`); } };

await check('the whole game, both chapters and both endings, without a mistake', async () => {
  await open(); assert.equal((await chapter()).id, 'title'); const t = Date.now(); await b.press('x');
  for (const id of CHALLENGES) { await b.step(id); await sleep(300); await b.solve(130); }
  await b.step('end'); const s = await chapter(); assert.equal(s.finished, 1);
  assert.match(await vm('cardTop', 'string'), /CHAPTER 01 COMPLETE/); assert.match(await spoken(), /complete/i);
  console.log(`      Chapter 01 took ${((Date.now() - t) / 1000).toFixed(0)} s`);
  await sleep(2700); const t2 = Date.now(); await b.press('Enter');
  for (const id of [...SECOND, ...OPENED]) { await b.step(id); await sleep(300); await b.solve(130); }
  await b.step('endHello'); console.log(`      Chapter 02 took ${((Date.now() - t2) / 1000).toFixed(0)} s`);
  assert.match(await vm('cardA', 'string'), /HELLO/); assert.match(await vm('cardB', 'string'), /ANOTHER/);
  await sleep(2700); await b.press('Enter'); await b.step('choice'); await sleep(300); await b.solve(130, 1);
  for (const id of SHUT) { await b.step(id); await sleep(300); await b.solve(130); }
  await b.step('endGoodbye'); assert.match(await vm('cardA', 'string'), /GOODBYE/); assert.match(await vm('cardB', 'string'), /BOTH/);
});
await check('every timed challenge can fail, retry and succeed', async () => {
  for (const id of [...TIMED, ...SECOND_TIMED]) {
    await at(id, `&duration=${id === 'call' ? 4 : 2.5}`); await b.press('z'); await b.phase('failure'); await sleep(450);
    assert.equal(await vm('screen'), 4, id); await b.press('Enter'); await b.phase('active');
    const s = await state(); assert.deepEqual([s.index, s.rejected, s.stage], [0, 0, 'calm'], id);
    await b.solve(40); assert.notEqual((await chapter()).id, id);
  }
});
await check('more time is offered after two failures', async () => {
  await at('scan', '&duration=2'); for (let i = 0; i < 2; i++) { await b.phase('failure'); await sleep(450); if (!i) { await b.press('Enter'); await b.phase('active'); } }
  assert.match(await vm('again', 'string'), /MORE TIME/); assert.match(await spoken(), /more time/); await b.press('Enter'); await b.phase('active'); assert.ok((await state()).remainingMs > 2500);
});
await check('a long command moves to its second line', async () => {
  await at('heat'); assert.equal(await vm('two'), 1); assert.equal(await vm('lineOf', 'string'), 'LINE 1 OF 2');
  await b.type('send heat to ', 50); await sleep(60); assert.equal(await vm('lineOf', 'string'), 'LINE 2 OF 2'); assert.equal(await vm('next', 'string'), 'S'); assert.equal(await vm('rest', 'string'), 'TATION 03');
});
await check('hidden numbers: shown as question marks, given away after two misses', async () => {
  await at('count'); assert.deepEqual([await vm('next', 'string'), await vm('rest', 'string'), await vm('nextKey')], ['?', '??', 0]);
  await b.press('7'); assert.equal(await vm('hint', 'string'), 'COUNT AGAIN'); await b.press('7'); await sleep(60); assert.equal(await vm('next', 'string'), '2'); assert.ok(await vm('nextKey') > 0);
  await b.type('214', 60); assert.equal((await chapter()).id, 'counted');
});
await check('the choice: two commands, the first letter decides, two misses give it back', async () => {
  await at('choice'); assert.deepEqual([await vm('pick'), await vm('pick1a', 'string'), await vm('pick2b', 'string'), await vm('nextKey')], [1, 'O', 'EAVE IT SHUT', 0]);
  await b.press('l'); assert.deepEqual([await vm('pick'), await vm('done', 'string')], [0, 'L']); await b.press('z'); await b.press('z'); await sleep(60); assert.equal(await vm('pick'), 1); assert.equal((await chapter()).id, 'choice');
  await b.solve(50); assert.equal((await chapter()).id, 'jammed');
});
await check('the other person types their words of the call', async () => {
  await at('call'); await b.type('can ', 60); const g = await vm('ghosts'); assert.equal((await state()).helped, true); await b.press('z'); await b.until('!lastWord.game.helped', 4000);
  const s = await state(); assert.deepEqual([s.index, s.accepted, s.rejected], [10, 4, 0]); assert.equal(await vm('ghosts') - g, 6);
});
await check('the Deck 04 door opens after the choice, and not before', async () => { await at('slide'); await sleep(2000); assert.equal(await vm('open'), 0); await sleep(1500); assert.equal(await vm('open'), 1); });
await check('the game goes on where it was left, and a chapter can be chosen', async () => {
  await open(); await b.press('x'); await b.step('wake'); await b.solve(60); await b.step('lights'); await b.open(`${BASE}?debug`);
  assert.match(await vm('cardA', 'string'), /CONTINUE/); await b.press('x'); await sleep(100); assert.equal((await chapter()).id, 'lights');
  await b.open(`${BASE}?debug`); await b.press('1'); await sleep(100); assert.equal((await chapter()).id, 'opening');
  await b.evaluate("localStorage.setItem('last-word-progress', '{\"at\":\"\",\"chapters\":2,\"endings\":[]}')"); await b.open(`${BASE}?debug`); await b.press('2'); await sleep(100); assert.equal((await chapter()).id, 'cell');
  await b.open(`${BASE}?debug&from=heat`); await sleep(200); assert.match(await b.evaluate("localStorage.getItem('last-word-progress')"), /cell/);
});
await check('letters put time back on the line', async () => { await at('hold'); await sleep(4000); const before = (await state()).remainingMs; await b.type('i am', 60); const after = (await state()).remainingMs; assert.ok(after > before + 2000 && after <= 10_000); });
await check('mixed case and punctuation', async () => { await open("&phrase=DON'T%20OPEN%2004.%20/%20A-B"); await b.press('x'); await b.phase('active'); await b.type("dOn't open 04. / a-B", 50); assert.equal((await chapter()).id, 'end'); });
await check('a held key counts once, wrong keys keep progress, Backspace and Shift do nothing', async () => {
  await at('oxygen'); await b.down('r'); for (let i = 0; i < 20; i++) await b.down('r', { repeat: true }); await b.up('r'); await b.type('zzzzzzzzzz', 40); await b.press('Backspace'); await b.press('Shift');
  const s = await state(); assert.deepEqual([s.index, s.rejected], [1, 10]);
});
await check('fast typing loses nothing', async () => { await at('oxygen'); await Promise.all('restore oxygen'.split('').flatMap((c) => [b.down(c), b.up(c)])); await sleep(100); assert.equal((await chapter()).id, 'valve'); });
await check('browser shortcuts are not counted', async () => { await at('oxygen'); await b.down('e', { modifiers: 2 }); await b.up('e', { modifiers: 2 }); await b.down('l', { modifiers: 4 }); await b.up('l', { modifiers: 4 }); const s = await state(); assert.deepEqual([s.index, s.rejected], [0, 0]); });
await check('the right 3D key goes down and up', async () => { await at('oxygen'); await b.down('r'); await sleep(30); const down = (await vm('keysA')) + (await vm('keysB')); await b.up('r'); await sleep(120); assert.ok(down > 0); assert.equal((await vm('keysA')) + (await vm('keysB')), 0); });
await check('the keyboard types by itself', async () => { await at('warming'); await b.until("lastWord.chapter.snapshot.message==='COLD'", 15000); assert.equal(await vm('ghosts'), 4); assert.equal(await vm('message', 'string'), 'COLD'); assert.equal((await chapter()).id, 'warming'); });
await check('losing focus pauses a challenge, and it counts down before going on', async () => {
  await at('oxygen'); await b.type('re', 60); await blur(); const left = (await state()).remainingMs; await sleep(1200);
  let s = await state(); assert.deepEqual([s.paused, s.remainingMs], [true, left]); assert.equal(await vm('menu', 'boolean'), true);
  await b.press('Enter'); await sleep(150); assert.equal((await state()).countdown, 3); await b.until('!lastWord.game.paused'); s = await state(); assert.deepEqual([s.index, s.rejected], [2, 0]);
});
await check('losing focus pauses a story', async () => { await at('reveal'); await sleep(500); await blur(); await sleep(50); const ms = (await chapter()).ms; await sleep(800); assert.equal((await chapter()).ms, ms); await b.press('Escape'); await sleep(200); assert.ok((await chapter()).ms > ms); });
await check('settings: volume, sound, deadline and motion change, and are kept', async () => {
  await at('oxygen'); await b.press('Escape'); await sleep(100); assert.match(await spoken(), /PAUSED/);
  for (const k of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'Enter']) await b.press(k);
  const want = { sound: false, master: 7, effects: 7, ambience: 7, deadline: false, calm: true }; assert.deepEqual(await b.evaluate('({...lastWord.settings})'), want);
  await b.press('Escape'); await b.until('!lastWord.game.paused'); await sleep(1000); assert.equal((await state()).timeLeft > 0.9, true); assert.equal(await vm('barShown'), 0); assert.equal(await vm('calm', 'boolean'), true);
  await b.open(`${BASE}?debug`); assert.deepEqual(await b.evaluate('({...lastWord.settings})'), want);
});
await check('restart needs a second press, then starts the chapter again', async () => { await at('scan'); await b.press('Escape'); await b.press('ArrowUp'); await b.press('Enter'); assert.equal((await chapter()).id, 'scan'); await b.press('Enter'); await b.step('opening', 1000); });
await check('settings open from the title without starting the game', async () => { await open(); await b.press('Escape'); await sleep(100); assert.equal(await vm('menu', 'boolean'), true); await b.press('Escape'); await sleep(100); assert.equal((await chapter()).id, 'title'); });
await check('resize keeps state and sharpness', async () => {
  await at('oxygen'); await b.type('re', 60);
  for (const [w, h, d] of [[1920, 1080, 1], [1366, 768, 1], [900, 800, 2], [1440, 900, 1]]) { await b.size(w, h, d); await sleep(350); assert.deepEqual(await b.evaluate("(()=>{const c=document.querySelector('canvas');return [c.width,c.height]})()"), [w * d, h * d]); }
  // Above 3 million pixels the picture is drawn a little smaller, in the same shape.
  await b.size(1920, 1080, 2); await sleep(350); const [cw, ch] = await b.evaluate("(()=>{const c=document.querySelector('canvas');return [c.width,c.height]})()"); assert.ok(cw * ch > 2.9e6 && cw * ch < 3.02e6 && Math.abs(cw / ch - 16 / 9) < 0.01, `${cw} x ${ch}`);
  assert.equal((await state()).index, 2);
});
await check('lost graphics: the clock stops, the scene is rebuilt, play goes on', async () => {
  await at('heat'); await b.type('send', 60);
  await b.evaluate("document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()");
  await b.until("!document.querySelector('#notice').hidden", 4000); assert.equal((await state()).paused, true);
  await b.until("document.querySelector('#notice').hidden", 15000); assert.equal(await vm('screen'), 2); assert.equal(await vm('done', 'string'), 'SEND'); await b.press('Enter'); await b.until('!lastWord.game.paused'); assert.equal((await state()).index, 4);
  await b.solve(60); assert.equal((await chapter()).id, 'warming');
});
await check('sound is ready before the first key and starts on it', async () => { await open(); await b.until("lastWord.audio.state==='ready'", 8000); await b.press('x'); await b.until("lastWord.audio.ctx.state==='running'", 3000); });
const quietLog = b.log.length;
await check('no sound files: the game is complete without them', async () => { await b.send('Network.setBlockedURLs', { urls: ['*audio/*'] }); await at('scan'); await b.until("lastWord.audio.state==='failed'", 8000); await b.solve(50); assert.equal((await chapter()).id, 'scanned'); });
await check('no scene file: a clear message, and Try again works', async () => {
  await b.send('Network.setCacheDisabled', { cacheDisabled: true }); await b.send('Network.setBlockedURLs', { urls: ['*last_word.riv*'] }); await b.send('Page.navigate', { url: `${BASE}?debug` });
  await b.until("document.querySelector('#notice button')?.hidden===false", 20000); assert.match(await b.evaluate("document.querySelector('#notice p').textContent"), /could not be loaded/);
  await b.send('Network.setBlockedURLs', { urls: [] }); await b.evaluate("document.querySelector('#notice button').click()"); await b.until("document.querySelector('#notice').hidden", 20000); assert.equal((await chapter()).id, 'title');
});
console.log(`\n${passed} passed, ${failed} failed\nBrowser: ${await b.evaluate('navigator.userAgent')}`);
console.log('Console messages before the failure tests:', quietLog ? b.log.slice(0, quietLog) : 'none');
await b.close();
process.exit(failed ? 1 : 0);
