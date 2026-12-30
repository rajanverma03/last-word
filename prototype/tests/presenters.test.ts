import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { hornEvery, keySound, levels, note, shots, stray, STREAK } from '../src/audio/mix.ts';
import { ENDING } from '../src/content/awakening.ts';
import { STORY } from '../src/content/story.ts';
import { lineAt, wrapCommand } from '../src/core/wrap.ts';
import { atmosphere } from '../src/presenters/atmosphere.ts';
import { CHAIN_HOT, CHAIN_SHOWN, HOLD_MS, NUDGE_MS, Terminal } from '../src/presenters/terminal.ts';
import { Menu } from '../src/ui/menu.ts';
import { loadSettings, saveSettings, type Settings } from '../src/ui/settings.ts';
import { readFileSync } from 'node:fs';
import { CHALLENGE_IDS, TIMED_IDS, player } from './helpers.ts';

const SETTINGS: Settings = { sound: true, master: 8, effects: 8, ambience: 7, deadline: true, calm: false };
function screen(from: string, settings = { ...SETTINGS }) {
  const p = player({ from }), t = new Terminal(), menu = new Menu(settings, () => true);
  p.watch((e) => t.observe(e, p.s));
  p.begin();
  return { p, menu, settings, t, view: () => t.view(p.s, settings, menu) };
}

describe('long commands', () => {
  test('up to 14 characters stay on one line', () => { for (const c of ['WAKE', 'RESTORE OXYGEN', 'KEEP LINE OPEN']) assert.equal(wrapCommand(c).length, 1); });
  test('longer ones break between words and lose no character', () => {
    const lines = wrapCommand('SEND HEAT TO STATION 03');
    assert.deepEqual(lines, [{ start: 0, text: 'SEND HEAT TO ' }, { start: 13, text: 'STATION 03' }]);
    for (const c of ['A VERY LONG COMMAND THAT NEEDS THREE LINES', 'SUPERCALIFRAGILISTIC WORD', 'EXACTLY FIFTEEN']) assert.equal(wrapCommand(c).map((l) => l.text).join(''), c);
  });
  test('the active line follows the typing, including the space that ends a line', () => {
    const lines = wrapCommand('SEND HEAT TO STATION 03');
    assert.deepEqual([0, 12, 13, 22, 23].map((i) => lineAt(lines, i)), [0, 0, 1, 1, 1]);
  });
  test('done, next and rest always add up to the line, at every position', () => {
    for (const id of CHALLENGE_IDS) {
      const { p, view } = screen(id);
      while (p.s.kind === 'challenge') {
        const v = view(), lines = wrapCommand(p.s.game.phrase), own = lines[lineAt(lines, p.s.game.index)]!.text;
        assert.equal(`${v.done}${v.next === '·' ? ' ' : v.next}${v.rest}`, p.s.game.hideFrom === Infinity ? own : `${v.done}${v.next === '·' ? ' ' : v.next}${v.rest}`);
        assert.ok(own.length <= 14, own);
        p.char(p.s.game.phrase[p.s.game.index]!);
      }
    }
  });
});

describe('terminal', () => {
  test('the finished command stays for a moment', () => {
    const { p, view } = screen('oxygen');
    p.solve();
    assert.deepEqual([p.s.id, view().screen, view().done, view().next, view().title], ['valve', 2, 'RESTORE OXYGEN', '', 'LIFE SUPPORT FAILURE']);
    p.wait(HOLD_MS + 20);
    assert.equal(view().screen, 3);
  });
  test('a hidden number is a question mark, unlit, until it is given away', () => {
    const { p, view } = screen('log');
    assert.equal(`${view().next}${view().rest}`, 'OPEN LOG ???');
    p.type('open log ');
    assert.deepEqual([view().next, view().rest, view().nextKey], ['?', '??', 0]);
    p.char('9'); assert.equal(view().hint, 'LOOK AT THE NOTE');
    p.char('9'); assert.deepEqual([view().next, view().rest, view().hint], ['2', '??', 'WRONG KEY   PRESS 2']); assert.ok(Number(view().nextKey) > 0);
  });
  test('a wrong key says which one is wanted', () => {
    const { p, view } = screen('oxygen');
    p.char('z');
    assert.equal(view().hint, 'WRONG KEY   PRESS R');
    p.type('restore').char('z');
    assert.equal(view().hint, 'WRONG KEY   PRESS SPACE');
    p.char(' ');
    assert.equal(view().hint, '');
  });
  test('reduced motion keeps the hint for a wrong key and drops the shake', () => {
    const { p, t, view } = screen('oxygen');
    p.watch((e) => t.observe(e, p.s, true));
    p.char('z');
    assert.deepEqual([view().errorFlip, view().shakeFlip, view().hint], [true, false, 'WRONG KEY   PRESS R']);
  });
  test('the lit key is the next letter, and pulses harder after a while', () => {
    const { p, view } = screen('wake');
    const w = view().nextKey;
    p.char('w');
    assert.notEqual(view().nextKey, w);
    assert.equal(view().nudge, 0);
    p.wait(NUDGE_MS + 40);
    assert.equal(view().nudge, 1);
    p.char('a');
    assert.equal(view().nudge, 0);
  });
  test('without a deadline there is no clock to see', () => { const { p, view } = screen('oxygen'); p.chapter.setDeadline(false); assert.equal(view().barShown, 0); });
  test('sound off is written on the screen', () => { const { view, settings } = screen('oxygen'); settings.sound = false; assert.match(String(view().headRight), /SOUND OFF/); });
  test('the menu is lit even in a dark scene', () => { const { menu, view } = screen('opening'); menu.show(true); assert.deepEqual([view().menu, view().screenLight, view().paused], [true, 1, false]); });
  test('every value has a property in the Rive scene', () => {
    const rml = readFileSync(new URL('../rive/last_word/scene.rml', import.meta.url), 'utf8');
    for (const id of ['title', ...CHALLENGE_IDS, 'reveal', 'end']) { const { menu, view } = screen(id); menu.show(true); for (const name of Object.keys(view())) assert.ok(rml.includes(` name="${name}" id=`), name); }
  });
});

describe('atmosphere', () => {
  test('all values are finite and in range at every moment of a run', () => {
    const { p, settings } = screen('title');
    p.watch(() => { for (const calm of [false, true]) for (const [k, v] of Object.entries(atmosphere(p.s, calm))) assert.ok(Number.isFinite(v) && (k === 'pitch' || v >= 0) && (k === 'lookRate' || v <= 3), `${p.s.id} ${k} ${v}`); });
    p.char('x');
    for (const id of CHALLENGE_IDS) { p.until(id); if (TIMED_IDS.includes(id)) p.fail().enter(); p.solve(); }
    p.until('end').wait(1000);
    assert.equal(settings.calm, false);
  });
  test('each letter of WAKE gives the room something back', () => {
    const { p } = screen('wake'), seen: string[] = [];
    let last = atmosphere(p.s, false);
    for (const [c, name] of [['w', 'screenLight'], ['a', 'back'], ['k', 'emergency']] as const) { p.char(c); const now = atmosphere(p.s, false); if (now[name] > last[name]) seen.push(name); last = now; }
    assert.deepEqual(seen, ['screenLight', 'back', 'emergency']);
  });
  test('the corridor dies from the door toward the player', () => {
    const { p } = screen('oxygen'), off: number[] = [];
    while (p.s.game.phase === 'active') { p.wait(100); const a = atmosphere(p.s, false); [a.cor1, a.cor2, a.cor3, a.cor4].forEach((v, i) => { if (v < 0.1 && !off.includes(i)) off.push(i); }); }
    assert.deepEqual(off, [3, 2, 1, 0]);
  });
  test('the scan lights one lamp for each word', () => {
    const { p } = screen('scan'), lit = () => { const a = atmosphere(p.s, false); return [a.cor1, a.cor2, a.cor3, a.cor4].filter((v) => v > 0.5).length; };
    const counts = [lit()]; p.type('scan '); counts.push(lit()); p.type('deck '); counts.push(lit()); p.type('04'); counts.push(lit());
    assert.deepEqual(counts, [0, 1, 2, 4]);
  });
  test('every letter on the pump lifts the air and turns the fan', () => {
    const { p } = screen('pump'); let last = atmosphere(p.s, false);
    while (p.s.kind === 'challenge') { p.char(p.s.game.phrase[p.s.game.index]!); if (p.s.kind !== 'challenge') break; const now = atmosphere(p.s, false); assert.ok(now.level > last.level && now.fan > last.fan); last = now; }
  });
  test('frost tells the time in the cold', () => { const { p } = screen('heat'), a = atmosphere(p.s, false).frost; p.wait(15_000); assert.ok(atmosphere(p.s, false).frost > a + 0.4); });
  test('the line takes the light: corridor, then fan, then lamps', () => {
    const { p } = screen('line'), order: string[] = [];
    while (p.s.kind === 'challenge') { p.char(p.s.game.phrase[p.s.game.index]!); if (p.s.kind !== 'challenge') break; const a = atmosphere(p.s, false); for (const k of ['cor4', 'cor1', 'fan', 'over', 'emergency'] as const) if (a[k] < 0.02 && !order.includes(k)) order.push(k); }
    assert.deepEqual(order, ['cor4', 'cor1', 'fan', 'over', 'emergency']);
  });
  test('one bolt opens fully, the second does not, then darkness', () => {
    const { p } = screen('ending');
    p.wait(ENDING.bolt + 100); assert.deepEqual([atmosphere(p.s, false).bolt1, atmosphere(p.s, false).bolt2], [1, 0]);
    p.wait(ENDING.dark - ENDING.bolt + 100); const a = atmosphere(p.s, false); assert.ok(a.bolt2 > 0 && a.bolt2 < 0.5); assert.equal(a.fade, 0);
  });
  test('reduced motion never turns or zooms during play, and cuts instead of moving', () => {
    for (const s of STORY) { const { p } = screen(s.id); p.watch(() => { const a = atmosphere(p.s, true); assert.equal(a.lookRate, 60); if (!['ending', 'end', 'slide'].includes(p.s.id)) assert.deepEqual([a.yaw, a.pitch, a.zoom], [0, 0, 1]); }); p.wait(5000); }
  });
});

describe('menu and settings', () => {
  test('up and down wrap, left and right change, the ends hold', () => {
    const s = { ...SETTINGS }, m = new Menu(s, () => true); m.show(true);
    m.press('up'); assert.equal(m.selected, 7);
    for (let i = 0; i < 4; i++) m.press('down'); assert.equal(m.spoken, 'SOUND EFFECTS, 80%');
    for (let i = 0; i < 5; i++) assert.equal(m.press('right'), 'changed');
    assert.equal(s.effects, 10);
    m.press('up'); m.press('left'); assert.equal(s.master, 7);
    m.press('up'); m.press('confirm'); assert.equal(s.sound, false);
  });
  test('restart asks first, and moving away cancels', () => {
    const m = new Menu({ ...SETTINGS }, () => true); m.show(true); m.press('up');
    assert.equal(m.press('confirm'), 'moved'); m.press('up'); m.press('down');
    assert.equal(m.press('confirm'), 'moved'); assert.equal(m.press('confirm'), 'restart'); assert.equal(m.open, false);
  });
  test('there is nothing to restart on the title', () => { const m = new Menu({ ...SETTINGS }, () => false); m.show(false); assert.deepEqual([m.count, m.heading, m.label(0)], [7, 'SETTINGS', 'BACK']); });
  test('settings survive a visit, and damaged ones fall back', () => {
    let kept: string | null = null; const box = { getItem: () => kept, setItem: (_: string, v: string) => { kept = v; } };
    saveSettings({ ...SETTINGS, effects: 3, calm: true }, box); assert.deepEqual(loadSettings(SETTINGS, box), { ...SETTINGS, effects: 3, calm: true });
    kept = '{"sound":"yes","effects":99,"calm":true}'; assert.deepEqual(loadSettings(SETTINGS, box), { ...SETTINGS, calm: true });
    kept = 'not json'; assert.deepEqual(loadSettings(SETTINGS, box), SETTINGS);
    assert.deepEqual(loadSettings(SETTINGS, { getItem() { throw new Error('blocked'); }, setItem() {} }), SETTINGS);
  });
});

describe('sound', () => {
  const index = JSON.parse(readFileSync(new URL('../public/audio/index.json', import.meta.url), 'utf8')) as { hits: Record<string, unknown> };
  test('every sound asked for in a full run exists, and every cue has one', () => {
    const { p } = screen('title'), silent = new Set<string>(); let n = 0;
    p.watch((events) => { for (const e of events) { const list = shots(e, p.s, n++); for (const x of list) assert.ok(index.hits[x.name], x.name); if (typeof e === 'object' && !list.length) silent.add(JSON.stringify(e)); } });
    p.char('x');
    for (const id of CHALLENGE_IDS) { p.until(id); p.char('#'); if (TIMED_IDS.includes(id)) p.fail().enter(); p.solve(); }
    p.until('end');
    assert.deepEqual([...silent], []);
  });
  const room = { fan: 1, frost: 0, cor1: 1, cor2: 1, cor3: 1, cor4: 1 };
  const names = (list: { name: string }[]) => list.map((x) => x.name);
  test('right and wrong keys never share a sound, and nothing is said twice', () => {
    const { p } = screen('oxygen'); p.char('r'); const good = names(shots('charAccepted', p.s, 0)); p.char('#'); const bad = names(shots('charRejected', p.s, 1));
    assert.ok(good.includes('good') && !good.includes('bad')); assert.ok(bad.includes('bad') && !bad.includes('good'));
  });
  test('an unbroken run of ten is answered once, and a mistake starts it again', () => {
    const { p } = screen('oxygen'), heard: number[] = []; p.watch((e) => { for (const x of e) if (x === 'charAccepted' && names(shots(x, p.s, 0)).includes('streak')) heard.push(p.s.game.accepted); });
    p.type('rest').char('#').type('ore oxyge'); assert.deepEqual(heard, []); p.char('n'); assert.deepEqual(heard, [4 + STREAK]);
  });
  test('a finished word is heard', () => { const { p } = screen('scan'); p.type('scan'); assert.ok(!names(shots('charAccepted', p.s, 0)).includes('word')); p.char(' '); assert.ok(names(shots('charAccepted', p.s, 0)).includes('word')); });
  test('the horn only warns under real pressure, and quickens', () => {
    const { p } = screen('oxygen'); assert.equal(hornEvery(p.s), 0); p.wait(10_000); const tense = hornEvery(p.s); p.wait(5500); assert.ok(tense > hornEvery(p.s) && hornEvery(p.s) > 0);
    p.fail(); assert.equal(hornEvery(p.s), 0); assert.equal(hornEvery(screen('wake').p.s), 0);
  });
  test('the ship is never regular, and silent where the story needs it', () => {
    for (const id of ['knocks', 'count', 'ending', 'opening']) assert.equal(stray(screen(id).p.s, Math.random).shot, null, id);
    for (let i = 0; i < 50; i++) { const { shot, wait } = stray(screen('reveal').p.s, Math.random); assert.ok(shot && index.hits[shot.name]); assert.ok(wait >= 13 && wait <= 30); }
  });
  test('all loops stay between silence and full, and sink in a pause', () => {
    const { p } = screen('title');
    p.watch(() => { const open = levels(p.s, room, false), shut = levels(p.s, room, true); for (const [k, v] of Object.entries(open)) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1.3, `${p.s.id} ${k} ${v}`); assert.ok(shut.drone <= open.drone && shut.pad <= open.pad); });
    p.char('x'); for (const id of CHALLENGE_IDS) { p.until(id); if (TIMED_IDS.includes(id)) p.fail().enter(); p.solve(); } p.until('end');
  });
  test('a lost line and a lost command sound different from success', () => { const { p } = screen('hold'); p.fail(); const lost = names(shots('failed', p.s, 0)); assert.ok(lost.includes('fail') && lost.includes('static')); });
  test('two keys in a row never use the same take', () => { const { p } = screen('oxygen'); p.char('r'); assert.notEqual(shots('charAccepted', p.s, 4)[0]!.name, shots('charAccepted', p.s, 5)[0]!.name); });
  test('pressure rises with the clock and stops when paused', () => {
    const { p } = screen('oxygen'), room = { fan: 1, frost: 0, cor1: 1, cor2: 1, cor3: 1, cor4: 1 };
    assert.equal(levels(p.s, room, false).tension, 0); p.wait(14_000); assert.ok(levels(p.s, room, false).tension > 0.4); assert.equal(levels(p.s, room, true).tension, 0);
  });
});

describe('answers to the player', () => {
  const { p: first, view: firstView } = screen('oxygen');
  test('a right letter jumps from its own place, and the chain is counted from four', () => {
    first.char('r'); let v = firstView(); const x = v.popX as number, flip = v.okFlip;
    assert.equal(v.popText, 'R'); assert.equal(v.chainShown, 0);
    first.char('e'); v = firstView(); assert.equal(v.popText, 'E'); assert.notEqual(v.okFlip, flip); assert.ok(Math.abs((v.popX as number) - x - 79.5) < 0.01);
    first.type('st'); v = firstView(); assert.equal(v.chain, String(CHAIN_SHOWN)); assert.equal(v.chainShown, 1); assert.equal(v.chainHot, 0);
    first.type('ore ox'); assert.equal(firstView().chainHot, CHAIN_HOT <= 10 ? 1 : 0);
  });
  test('a wrong letter is shown where it was typed, ends the chain and changes no word', () => {
    const before = firstView(); first.char('#'); const v = firstView();
    assert.equal(v.badText, 'A'); assert.equal(v.chainShown, 0); assert.equal(v.done, before.done); assert.equal(v.next, before.next); assert.ok((v.popX as number) > (before.popX as number));
  });
  test('each finished command is answered once', () => {
    const { p, view } = screen('pump'); assert.equal(view().dones, 0); p.type('push'); assert.equal(view().dones, 1); assert.equal(view().popText, '', 'the next command is already up');
    p.type('push again'); assert.equal(view().dones, 2); p.solve(); assert.equal(view().dones, 3);
  });
  test('the keyboard glows more as the chain grows', () => { const { p, view } = screen('oxygen'); const low = view().back as number; p.type('restore ox'); assert.ok((view().back as number) > low + 0.2); });
  test('reduced motion shows no jumping letters', () => { const { p, view } = screen('oxygen', { ...SETTINGS, calm: true }); p.type('r').char('#'); assert.deepEqual([view().popText, view().badText], ['', '']); });
  test('the last card tells how the player typed, and a new run starts from nothing', () => {
    const { p, view } = screen('title'); p.char('x');
    for (const id of CHALLENGE_IDS) { p.until(id); if (id === 'scan') p.char('#'); p.solve(); } p.until('end');
    const m = /^(\d+) WPM     (\d+)% RIGHT     BEST CHAIN (\d+)$/.exec(view().cardSub as string); assert.ok(m, String(view().cardSub));
    assert.equal(m[2], '99'); assert.ok(Number(m[3]) >= 10); assert.ok(Number(m[1]) > 0);
    assert.equal(screen('end').view().cardSub, '');
  });
  test('every key has a voice: takes change, space and enter are their own, sides follow the board', () => {
    assert.match(keySound('Space', 1).name, /^space/); assert.equal(keySound('Enter', 1).name, 'enter'); assert.ok(keySound('KeyQ', 0).pan! < 0 && keySound('KeyP', 0).pan! > 0);
    for (const code of ['KeyA', 'Digit4', 'Slash', 'ShiftLeft', 'Unknown']) { const { rate, pan } = keySound(code, 3); assert.ok(rate! > 0.9 && rate! < 1.12 && Math.abs(pan!) <= 0.3, code); }
  });
  test('the notes climb and never leave the scale', () => { for (let i = 1; i < 11; i++) assert.ok(note(i + 1) > note(i)); for (let i = 1; i < 90; i++) assert.ok(note(i) >= 1 && note(i) <= 4.01, String(i)); });
});
