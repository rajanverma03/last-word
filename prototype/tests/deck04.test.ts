// Chapter 02: the new ways to type, the choice, both endings, and the saved game.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DOOR } from '../src/content/deck04.ts';
import { CHAPTERS, ENDINGS, GHOST_LINES, STORY, TEXTS } from '../src/content/story.ts';
import { levels, shots } from '../src/audio/mix.ts';
import { atmosphere } from '../src/presenters/atmosphere.ts';
import { Terminal } from '../src/presenters/terminal.ts';
import { Menu } from '../src/ui/menu.ts';
import { loadProgress, reach, saveProgress, type Progress } from '../src/ui/progress.ts';
import { announce } from '../src/ui/speech.ts';
import { ALL_IDS, CHALLENGE_IDS, OPEN_IDS, SECOND_IDS, SECOND_TIMED, SHUT_IDS, player } from './helpers.ts';

const SETTINGS = { sound: true, master: 8, effects: 8, ambience: 7, deadline: true, calm: false };
const fresh = (): Progress => ({ at: '', chapters: 1, endings: [] });
function screen(from: string, progress = fresh()) {
  const p = player({ from }), t = new Terminal(progress), menu = new Menu({ ...SETTINGS }, () => true);
  p.watch((e) => t.observe(e, p.s)); p.begin();
  return { p, view: () => t.view(p.s, SETTINGS, menu) };
}

describe('the story', () => {
  for (const [pick, after, last] of [[0, OPEN_IDS, 'endHello'], [1, SHUT_IDS, 'endGoodbye']] as const) test(`from the title to ${last}`, () => {
    const p = player().begin().char('x');
    for (const id of CHALLENGE_IDS) p.until(id).solve();
    p.until('end').wait(2600).enter();
    for (const id of SECOND_IDS) p.until(id).solve(pick);
    for (const id of after) p.until(id).solve();
    p.until(last);
    assert.equal(p.s.kind, 'end');
    p.wait(2600).enter();
    assert.equal(p.s.id, 'choice', 'Enter goes back to the choice, not through the whole game again');
  });
  test('every challenge of the game is in the test lists', () => assert.deepEqual(STORY.filter((s) => s.kind === 'challenge').map((s) => s.id), ALL_IDS));
  test('restart goes to the start of the chapter being played', () => {
    const p = player({ from: 'call' }).begin(); p.chapter.restart(p.now, []); assert.equal(p.s.id, 'cell');
    const q = player({ from: 'heat' }).begin(); q.chapter.restart(q.now, []); assert.equal(q.s.id, 'opening');
  });
  test('both choices lead to steps that exist, and differ in their first letter', () => {
    for (const s of STORY) if (s.kind === 'challenge' && (s.to || s.beat.or)) { assert.ok(s.to && s.beat.or); assert.notEqual(s.beat.phrase[0], s.beat.or[0]); for (const id of s.to) assert.ok(STORY.some((x) => x.id === id), id); }
    for (const s of STORY) if (s.kind === 'end' && s.next) assert.ok(STORY.some((x) => x.id === s.next));
  });
  test('the restored log is the sentence on the note', () => { const s = STORY.find((x) => x.id === 'repair')!; assert.ok(s.kind === 'challenge' && s.beat.phrase === 'DO NOT OPEN 04'); });
});

test('story lines never cover a written message', () => {
  for (const pick of [0, 1]) {
    const p = player().begin();
    p.watch(() => assert.ok(!(p.s.kind === 'story' && p.s.id !== 'opening' && p.s.message && (p.s.lines[0] || p.s.lines[1])), `${p.s.id}: ${p.s.message} over ${p.s.lines.join(', ')}`));
    p.char('x'); for (const id of CHALLENGE_IDS) p.until(id).solve(); p.until('end').wait(2600).enter();
    for (const id of [...SECOND_IDS, ...(pick ? SHUT_IDS : OPEN_IDS)]) p.until(id).solve(pick);
    p.until(pick ? 'endGoodbye' : 'endHello');
  }
});

describe('two commands, one choice', () => {
  test('the first letter decides, in either case', () => {
    const p = player({ from: 'choice' }).begin().char('l');
    assert.deepEqual([p.s.game.phrase, p.s.game.index, p.s.game.picked, p.s.game.or], ['LEAVE IT SHUT', 1, 1, '']);
    p.solve(); assert.equal(p.s.id, 'shut');
    const q = player({ from: 'choice' }).begin().char('O'); assert.equal(q.s.game.picked, 0); q.solve(); assert.equal(q.s.id, 'jammed');
  });
  test('a letter that starts neither is only a wrong key', () => {
    const p = player({ from: 'choice' }).begin().char('x');
    assert.deepEqual([p.s.game.or, p.s.game.index, p.s.game.rejected], ['LEAVE IT SHUT', 0, 1]);
  });
  test('two wrong keys in a row give the choice back', () => {
    const p = player({ from: 'choice' }).begin().type('ope').char('x'); assert.equal(p.s.game.index, 3);
    p.char('x'); assert.deepEqual([p.s.game.or, p.s.game.index, p.s.game.phrase], ['LEAVE IT SHUT', 0, 'OPEN THE DOOR']);
    p.char('l').solve(); assert.equal(p.s.id, 'shut');
  });
  test('nothing hurries it', () => { const p = player({ from: 'choice' }).begin().wait(300_000); assert.deepEqual([p.s.id, p.s.game.phase, p.s.game.timed], ['choice', 'active', false]); });
  test('both are shown, the same way, until one is begun', () => {
    const { p, view } = screen('choice');
    assert.deepEqual([view().pick, view().pick1a, view().pick1b, view().pick2a, view().pick2b, view().next, view().rest, view().nextKey], [1, 'O', 'PEN THE DOOR', 'L', 'EAVE IT SHUT', '', '', 0]);
    p.char('x'); assert.equal(view().hint, 'TYPE ONE OF THE TWO');
    p.char('l'); assert.deepEqual([view().pick, view().done, view().next, view().rest], [0, 'L', 'E', 'AVE IT SHUT']);
  });
});

describe('typing one sentence together', () => {
  test('the other person types their words, and the player keeps their own', () => {
    const p = player({ from: 'call' }).begin().type('can ');
    assert.equal(p.s.game.helped, true); p.wait(2000);
    assert.deepEqual([p.s.game.index, p.s.game.helped, p.s.game.accepted], [10, false, 4]);
    p.type(' hear ').wait(1200); assert.deepEqual([p.s.game.phrase, p.s.game.index], ['WE ARE TWO', 0]);
    p.solve(); assert.equal(p.s.id, 'answered');
  });
  test('keys pressed during their words are neither right nor wrong', () => { const p = player({ from: 'call' }).begin().type('can ').type('xyz'); assert.deepEqual([p.s.game.rejected, p.s.game.accepted], [0, 4]); });
  test('their keys go down on the keyboard, and no key is lit for the player', () => {
    const { p, view } = screen('call'); p.type('can '); assert.equal(view().nextKey, 0); const before = Number(view().ghosts); p.wait(2000); assert.equal(Number(view().ghosts) - before, 6);
  });
  test('they stop while the game is paused', () => { const p = player({ from: 'call' }).begin().type('can ').blur().wait(5000); assert.equal(p.s.game.index, 4); });
});

describe('missing letters', () => {
  test('only the gaps are hidden, and two misses give one away', () => {
    const { p, view } = screen('repair'); assert.equal(`${view().next}${view().rest}`, 'D? N?T ?P?N 0?');
    p.char('d'); assert.deepEqual([view().next, view().nextKey], ['?', 0]);
    p.char('x'); assert.equal(view().hint, 'LOOK AT THE NOTE'); p.char('x'); assert.equal(view().next, 'O');
    p.solve(); assert.equal(p.s.id, 'truth');
  });
});

describe('the room', () => {
  test('all values stay finite and in range through both endings', () => {
    for (const pick of [0, 1]) {
      const p = player({ from: 'cell' }).begin();
      p.watch(() => { for (const calm of [false, true]) for (const [k, v] of Object.entries(atmosphere(p.s, calm))) assert.ok(Number.isFinite(v) && (k === 'pitch' || v >= 0) && (k === 'lookRate' ? v <= 60 : v <= 3), `${p.s.id} ${k} ${v}`); });
      for (const id of [...SECOND_IDS, ...(pick ? SHUT_IDS : OPEN_IDS)]) { p.until(id); if (SECOND_TIMED.includes(id)) p.fail().enter(); p.solve(pick); }
      p.until(pick ? 'endGoodbye' : 'endHello');
    }
  });
  test('the door opens only after both bolts, and only if the player chose it', () => {
    const { p } = screen('slide'); p.wait(DOOR.bolt + 100); let a = atmosphere(p.s, false); assert.deepEqual([a.bolt1, a.bolt2, a.open], [1, 1, 0]);
    p.wait(DOOR.open - DOOR.bolt); a = atmosphere(p.s, false); assert.equal(a.open, 1);
    const q = player({ from: 'choice' }).begin(); q.watch(() => assert.equal(atmosphere(q.s, false).open, 0)); q.solve(1); for (const id of SHUT_IDS) q.until(id).solve(); q.until('endGoodbye');
  });
  test('each word of the pull frees the bolt a little', () => { const { p } = screen('lever'); const at = () => atmosphere(p.s, false).bolt2; const a = at(); p.type('pull'); const b = at(); p.type('pull harder'); assert.ok(a < b && b < at() && at() < 1); });
  test('reduced motion still shows the open door', () => { const { p } = screen('slide'); p.wait(5000); const a = atmosphere(p.s, true); assert.ok(a.zoom > 2 && a.lookRate === 60); });
  test('the open door is the loudest wind in the game', () => {
    const wind = (id: string, ms: number) => { const { p } = screen(id); p.wait(ms); return levels(p.s, atmosphere(p.s, false), false).wind; };
    assert.ok(wind('slide', 6000) > 2 * wind('inside', 6000) && wind('slide', 6000) > wind('vents', 6000));
  });
  test('every cue and every finished command has a sound', () => {
    for (const s of STORY) if (s.kind === 'story') for (const e of s.entries) if (e.do === 'cue' && !['lightsOut', 'note', 'powerDip'].includes(e.name)) { const { p } = screen(s.id); assert.ok(shots(e, p.s, 0).length, `${s.id} ${e.name}`); }
  });
});

describe('the saved game', () => {
  const box = (text: string | null = null) => { const b = { text, getItem: () => b.text, setItem: (_: string, v: string) => { b.text = v; } }; return b; };
  test('goes on from the last command, never from the middle of a scene', () => {
    const p = fresh(); reach(p, 'opening'); assert.equal(p.at, 'opening'); reach(p, 'oxygen'); assert.equal(reach(p, 'valve'), false); assert.equal(p.at, 'oxygen');
  });
  test('the second chapter can be chosen once the first is done, and endings are kept', () => {
    const p = fresh(), b = box(); reach(p, 'end'); assert.deepEqual([p.chapters, p.at], [2, 'end']); reach(p, 'cell'); assert.equal(p.at, 'cell'); reach(p, 'choice'); reach(p, 'endHello'); reach(p, 'endHello'); saveProgress(p, b);
    assert.deepEqual(loadProgress(b), { at: '', chapters: 2, endings: ['endHello'] });
  });
  test('damaged or unknown data is a new game', () => { for (const t of [null, '{', 'null', '[]', '{"at":"nowhere","chapters":9,"endings":["x"]}']) assert.deepEqual(loadProgress(box(t)), fresh(), String(t)); });
  test('the title says what a key will do', () => {
    const card = (p: Progress) => { const v = screen('title', p).view(); return [v.cardSub, v.cardA, v.cardB]; };
    assert.deepEqual(card(fresh()), ['CHAPTER 01   THE AWAKENING', 'PRESS ANY KEY TO BEGIN', '']);
    assert.deepEqual(card({ at: 'heat', chapters: 1, endings: [] }), ['CHAPTER 01   THE AWAKENING', 'PRESS ANY KEY TO CONTINUE', '1   START AGAIN']);
    assert.deepEqual(card({ at: 'call', chapters: 2, endings: [] }), ['CHAPTER 02   DECK 04', 'PRESS ANY KEY TO CONTINUE', '1   THE AWAKENING          2   DECK 04']);
  });
  test('the last card names the last word', () => {
    const one = screen('endHello', { at: '', chapters: 2, endings: ['endHello'] }).view(), two = screen('endGoodbye', { at: '', chapters: 2, endings: ['endHello', 'endGoodbye'] }).view();
    assert.deepEqual([one.cardA, one.cardB, two.cardA, two.cardB], ['THE LAST WORD WAS HELLO.', 'THERE IS ANOTHER ONE.', 'THE LAST WORD WAS GOODBYE.', 'YOU HAVE HEARD BOTH.']);
  });
});

test('a screen reader hears all of Chapter 02', () => {
  const p = player({ from: 'cell' }).begin(), said: string[] = [];
  p.watch((events) => { const t = announce(events, p.s, TEXTS); if (t) said.push(t); });
  for (const id of [...SECOND_IDS, ...OPEN_IDS]) p.until(id).solve();
  p.until('endHello'); const all = said.join('\n');
  for (const words of ['DECK 04 IS LOSING AIR', 'I HEAR YOU', 'READ THE REST', 'Fill in the missing letters', 'I WROTE THE NOTE', 'LOCK ME IN', 'SHIFT 215', 'NOT YOUR FAULT', 'DO NOT OPEN IT', 'Type one of two: OPEN THE DOOR, or LEAVE IT SHUT', 'DO NOT LET GO', 'HELLO', 'The last word was HELLO']) assert.ok(all.includes(words), words);
  assert.ok(GHOST_LINES.has('DO NOT LEAVE ME') && GHOST_LINES.has('GOODBYE') && CHAPTERS.length === 2 && Object.keys(ENDINGS).length === 2);
});
