import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AWAKENING, ENDING, practice, TALLY, withTime } from '../src/content/awakening.ts';
import { STORY, TEXTS as CHALLENGES } from '../src/content/story.ts';
import { REVEAL_MS } from '../src/core/game.ts';
import type { Entry } from '../src/core/chapter.ts';
import { CHAR_PART } from '../src/generated/keys.ts';
import { announce } from '../src/ui/speech.ts';
import { CHALLENGE_IDS, SECOND_TIMED, TIMED_IDS, player } from './helpers.ts';

describe('chapter flow', () => {
  test('plays from the title to the end in the planned order', () => {
    const p = player().begin(), order = ['title'];
    p.watch(() => { if (order.at(-1) !== p.s.id) order.push(p.s.id); });
    p.char('x');
    for (const id of CHALLENGE_IDS) p.until(id).solve();
    p.until('end');
    assert.deepEqual(order, ['title', 'opening', 'wake', 'startup', 'lights', 'falling', 'oxygen', 'valve', 'pump', 'reveal', 'scan', 'scanned', 'knocks', 'count', 'counted', 'heat', 'warming', 'contact', 'answer', 'log', 'logread', 'share', 'shared', 'line', 'open', 'hold', 'ending', 'end']);
    assert.equal(p.s.finished, 1);
  });
  test('the key that starts the game is not typed into it', () => {
    const p = player().begin().char('w');
    assert.equal(p.s.id, 'opening');
    p.until('wake');
    assert.equal(p.s.game.index, 0);
  });
  test('typing during a story step does nothing', () => {
    const p = player({ from: 'reveal' }).begin().wait(1000), ms = p.s.ms;
    p.type('scan deck 04');
    assert.equal(p.s.id, 'reveal');
    assert.ok(p.s.ms - ms < 700);
    p.until('scan');
    assert.deepEqual([p.s.game.index, p.s.game.rejected], [0, 0]);
  });
  test('waking the terminal has no deadline', () => {
    const p = player({ from: 'wake' }).begin().wait(120_000);
    assert.deepEqual([p.s.id, p.s.game.phase], ['wake', 'active']);
  });
  test('two commands share one clock', () => {
    const p = player({ from: 'line' }).begin().type('boost signal');
    assert.deepEqual([p.s.game.phrase, p.s.game.command, p.s.game.index], ['KEEP LINE OPEN', 1, 0]);
    assert.ok(p.s.game.remainingMs < 18_000);
    assert.ok(p.log.includes('commandDone'));
    p.type('keep line open');
    assert.equal(p.s.id, 'open');
  });
  test('failing the second command goes back to the first', () => {
    const p = player({ from: 'line' }).begin().type('boost signal').type('keep').fail().enter();
    assert.deepEqual([p.s.game.phrase, p.s.game.index, p.s.game.remainingMs], ['BOOST SIGNAL', 0, 18_000]);
  });
});

describe('new ways to type', () => {
  test('hidden numbers are not lit, and appear after two misses', () => {
    const p = player({ from: 'count' }).begin();
    assert.equal(p.s.game.masked, true);
    p.char('9'); assert.equal(p.s.game.masked, true);
    p.char('8'); assert.equal(p.s.game.masked, false);
    p.char('2'); assert.deepEqual([p.s.game.index, p.s.game.masked], [1, true], 'the next one is hidden again');
  });
  test('a hidden number also appears after a long wait, so nobody is stuck', () => {
    const p = player({ from: 'count' }).begin().wait(REVEAL_MS + 40);
    assert.equal(p.s.game.masked, false);
  });
  test('only the number of the log command is hidden', () => {
    const p = player({ from: 'log' }).begin(); assert.equal(p.s.game.masked, false);
    p.type('open log'); assert.equal(p.s.game.masked, false);
    p.char(' '); assert.equal(p.s.game.masked, true);
  });
  test('the knocks repeat while the player counts, and stop with the pause', () => {
    const p = player({ from: 'count' }).begin(), knocks = () => p.log.filter((e) => typeof e === 'object' && e.do === 'cue' && e.name === 'knock').length;
    p.wait(8000); assert.equal(knocks(), 7);
    p.blur().wait(20_000); assert.equal(knocks(), 7);
    p.resume().wait(3000 + 9500); assert.equal(knocks(), 14);
  });
  test('each letter puts time back on the line, never more than it had', () => {
    const p = player({ from: 'hold' }).begin().char('i');
    assert.equal(p.s.game.remainingMs, 10_000);
    p.wait(4000); const left = p.s.game.remainingMs; p.char(' ');
    assert.ok(p.s.game.remainingMs > left + 700);
    p.wait(2000).char('#'); const after = p.s.game.remainingMs; p.char('#');
    assert.ok(p.s.game.remainingMs <= after, 'a wrong key gives nothing');
  });
  test('ten words a minute is enough to hold the line', () => {
    const p = player({ from: 'hold' }).begin().wait(1500);
    while (p.s.id === 'hold') { p.char(p.s.game.phrase[p.s.game.index]!); if (p.s.id === 'hold') p.wait(1140); assert.notEqual(p.s.game.phase, 'failure'); }
    assert.equal(p.s.id, 'ending');
  });
  test('the number is the same everywhere: knocks, reply, log', () => {
    assert.equal(TALLY.split(' ').map((g) => g.length).join(''), '214');
    assert.equal(player({ from: 'answer' }).begin().wait(5200).s.message, 'SHIFT 214');
    assert.equal(player({ from: 'log' }).begin().s.game.phrase, 'OPEN LOG 214');
  });
});

describe('failure and retry', () => {
  for (const id of [...TIMED_IDS, ...SECOND_TIMED]) test(`${id}: time runs out, then Enter starts the same challenge clean`, () => {
    const p = player({ from: id }).begin().char(p0(id)).char('#').fail();
    assert.equal(p.s.failures, 1);
    p.enter();
    const g = p.s.game;
    assert.deepEqual([p.s.id, g.phase, g.index, g.rejected, g.streak, g.stage], [id, 'active', 0, 0, 0, 'calm']);
    p.solve();
    assert.notEqual(p.s.id, id);
  });
  const p0 = (id: string) => { const s = STORY.find((x) => x.id === id)!; return s.kind === 'challenge' ? s.beat.phrase[0]! : ''; };

  test('more time is offered after two failures, and Enter accepts it', () => {
    const p = player({ from: 'scan' }).begin().fail();
    assert.equal(p.s.offer, false);
    p.enter().fail();
    assert.equal(p.s.offer, true);
    p.enter();
    assert.equal(p.s.game.remainingMs, 21_000);
    p.fail().enter();
    assert.equal(p.s.game.remainingMs, 28_000);
    p.fail();
    assert.equal(p.s.offer, false, 'there is a most generous setting');
  });
  test('Space refuses more time, but not by accident', () => {
    const p = player({ from: 'scan' }).begin().fail().enter().fail().char(' ');
    assert.equal(p.s.game.phase, 'failure', 'a stray space as time ran out');
    p.wait(800).char(' ');
    assert.deepEqual([p.s.game.phase, p.s.game.remainingMs], ['active', 14_000]);
  });
  test('more time ends with the challenge it was given for', () => {
    const p = player({ from: 'scan' }).begin().fail().enter().fail().enter().solve().until('count').solve().until('heat');
    assert.equal(p.s.game.remainingMs > 19_900, true);
    assert.equal(p.s.failures, 0);
  });
  test('letters typed on the failure screen do nothing', () => {
    const p = player({ from: 'oxygen' }).begin().fail().type('restore');
    assert.equal(p.s.game.phase, 'failure');
  });
});

describe('pause', () => {
  test('a story stops and goes straight on', () => {
    const p = player({ from: 'reveal' }).begin().wait(1000).blur(), ms = p.s.ms;
    p.wait(30_000);
    assert.deepEqual([p.s.paused, p.s.ms], [true, ms]);
    p.resume().wait(200);
    assert.equal(p.s.paused, false);
    assert.ok(p.s.ms > ms);
  });
  test('a challenge counts down before it goes on, with nothing lost', () => {
    const p = player({ from: 'oxygen' }).begin().type('rest').escape(), left = p.s.game.remainingMs;
    p.wait(10_000).resume();
    assert.equal(p.s.game.countdown, 3);
    p.char('o');
    assert.equal(p.s.game.index, 4, 'keys during the countdown are not typed');
    p.wait(3100);
    assert.equal(p.s.paused, false);
    assert.equal(p.s.game.index, 4);
    assert.ok(left - p.s.game.remainingMs < 250);
  });
  test('losing focus during the countdown stops it again', () => {
    const p = player({ from: 'oxygen' }).begin().escape().resume().wait(1000).blur().wait(5000);
    assert.deepEqual([p.s.paused, p.s.game.countdown], [true, 0]);
  });
  test('the deadline setting works in the middle of a challenge', () => {
    const p = player({ from: 'oxygen' }).begin().wait(2000);
    p.chapter.setDeadline(false);
    p.wait(60_000);
    assert.equal(p.s.game.phase, 'active');
    p.solve().until('pump');
    assert.equal(p.s.game.timed, false, 'and in the next one');
  });
});

describe('story steps', () => {
  test('one Enter asks, a second one skips', () => {
    const p = player({ from: 'reveal' }).begin().wait(500).enter();
    assert.deepEqual([p.s.id, p.s.skipArmed], ['reveal', true]);
    p.enter();
    assert.equal(p.s.id, 'scan');
  });
  test('the question goes away by itself', () => {
    const p = player({ from: 'reveal' }).begin().enter().wait(3000);
    assert.equal(p.s.skipArmed, false);
    p.enter();
    assert.equal(p.s.id, 'reveal');
  });
  test('the ending cannot be skipped the first time', () => {
    const p = player({ from: 'ending' }).begin().wait(500).enter().enter();
    assert.equal(p.s.id, 'ending');
    p.until('end'); p.goTo('opening').until('wake').solve();
    for (const id of CHALLENGE_IDS.slice(1)) { while (p.s.id !== id) p.enter().enter(); p.solve(); }
    p.enter().enter();
    assert.equal(p.s.id, 'end');
  });
  test('the keyboard writes COLD, SHIFT 214 and the last sentence', () => {
    assert.equal(player({ from: 'warming' }).begin().until('contact').s.message, 'COLD');
    assert.equal(player({ from: 'answer' }).begin().wait(5200).s.message, 'SHIFT 214');
    const p = player({ from: 'ending' }).begin().wait(3000);
    assert.equal(p.s.message, 'DO NOT');
    assert.equal(p.wait(7000).s.message, 'DO NOT LEAVE ME');
  });
  test('the end screen leads into Chapter 02', () => {
    const p = player({ from: 'end' }).begin().enter();
    assert.equal(p.s.id, 'end', 'not at once');
    p.wait(2600).enter();
    assert.deepEqual([p.s.id, p.s.message], ['cell', '']);
  });
});

describe('content', () => {
  const entries = STORY.flatMap((s) => (s.kind === 'story' ? s.entries.map((e) => [s, e] as const) : []));
  test('every letter to be typed, by either side, has a key in the model', () => {
    const typed = STORY.flatMap((s) => (s.kind === 'challenge' ? [s.beat.phrase, ...(s.beat.then ?? [])] : [])).join('') + entries.map(([, e]) => (e.do === 'key' ? e.char : '')).join('');
    for (const c of typed) assert.ok(CHAR_PART[c], `no key for "${c}"`);
  });
  test('entries are in time order and inside their step', () => {
    for (const s of STORY) if (s.kind === 'story') s.entries.reduce((last: number, e: Entry) => { assert.ok(e.at >= last && e.at < s.ms, `${s.id} at ${e.at}`); return e.at; }, 0);
  });
  test('every challenge has its words, and time for 25 words a minute', () => {
    for (const s of STORY) if (s.kind === 'challenge') {
      assert.ok(CHALLENGES[s.id], s.id);
      const letters = [s.beat.phrase, ...(s.beat.then ?? [])].join('').length;
      if (s.beat.timeMs) assert.ok(s.beat.timeMs + letters * (s.beat.gainMs ?? 0) >= 1500 + letters * 480, s.id);
    }
  });
  test('the first bolt opens and the light goes before the second', () => assert.ok(ENDING.door < ENDING.bolt && ENDING.bolt < ENDING.second && ENDING.second < ENDING.dark));
  test('review helpers', () => {
    assert.equal(player({}, practice('HELLO', 5000)).begin().char('x').s.game.phrase, 'HELLO');
    const s = withTime(AWAKENING, 2000).filter((x) => x.kind === 'challenge').map((x) => (x.kind === 'challenge' ? x.beat.timeMs : 0));
    assert.deepEqual(s, [0, 0, 2000, 2000, 2000, 0, 2000, 2000, 0, 0, 2000, 2000]);
  });
});

test('a screen reader hears every command, failure and message', () => {
  const p = player().begin(), said: string[] = [];
  p.watch((events) => { const t = announce(events, p.s, CHALLENGES); if (t) said.push(t); });
  p.char('x');
  for (const id of CHALLENGE_IDS) { p.until(id); if (id === 'heat') p.fail().enter(); p.solve(); }
  p.until('end');
  const all = said.join('\n');
  for (const words of ['Type: WAKE', 'Type: RESTORE OXYGEN. 18 seconds', 'CABIN OXYGEN: FALLING', 'UNKNOWN LIFE SIGN DETECTED', '1 PERSON', 'STATION 03 FROZEN', 'COLD', 'SHIFT 214', 'Type: KEEP LINE OPEN', 'Type the three numbers. 2 knocks, 1 knock, 4 knocks', 'then the shift number on the note', 'STILL THERE', 'Type: STAY WITH ME', 'DO NOT LEAVE ME', 'Chapter 01 complete', 'Enter for chapter 02']) assert.ok(all.includes(words), words);
});
