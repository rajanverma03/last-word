import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Game, RESULT_GUARD_MS, RESUME_MS } from '../src/core/game.ts';
import { MAX_FRAME_MS } from '../src/core/clock.ts';
import type { Beat, GameEvent } from '../src/core/types.ts';

const BEAT: Beat = { phrase: 'RESTORE OXYGEN', timeMs: 10_000, bootMs: 2000 };

/** Drives a game at 60 frames a second, as the page does. */
class Rig {
  now = 1000;
  events: GameEvent[] = [];
  game: Game;
  constructor(beat: Partial<Beat> = {}) { this.game = new Game({ ...BEAT, ...beat }); }
  get s() { return this.game.snapshot; }
  wait(ms: number) { const end = this.now + ms; while (this.now < end) { this.now = Math.min(end, this.now + 1000 / 60); this.game.tick(this.now, this.events); } return this; }
  char(char: string, at = this.now) { this.game.handle({ type: 'char', char, code: char === ' ' ? 'Space' : `Key${char.toUpperCase()}`, at }, this.events); return this; }
  type(text: string, gap = 50) { for (const c of text) this.char(c).wait(gap); return this; }
  control(action: 'pause' | 'confirm') { this.game.handle({ type: 'control', action, at: this.now }, this.events); return this; }
  blur() { this.game.handle({ type: 'focusLost', at: this.now }, this.events); return this; }
  begin() { return this.char('x').wait(2000); }
  count(e: GameEvent) { return this.events.filter((x) => x === e).length; }
}

describe('flow', () => {
  test('any key wakes the terminal, and that key is not typed', () => {
    const r = new Rig().char('r');
    assert.equal(r.s.phase, 'boot');
    r.wait(2000);
    assert.equal(r.s.phase, 'active');
    assert.equal(r.s.index, 0);
    assert.equal(r.s.rejected, 0);
  });
  test('typing during start-up is ignored, Enter skips it', () => {
    const r = new Rig().char('x').char('r').char('e');
    assert.equal(r.s.index, 0);
    r.control('confirm');
    assert.equal(r.s.phase, 'active');
  });
  test('the clock starts when the phrase can be typed, not before', () => {
    const r = new Rig().char('x').wait(1990);
    assert.equal(r.s.remainingMs, 10_000);
  });
  test('typing the whole command in time succeeds', () => {
    const r = new Rig().begin().type('restore oxygen');
    assert.equal(r.s.phase, 'success');
    assert.equal(r.count('charAccepted'), 14);
    assert.equal(r.count('succeeded'), 1);
  });
  test('running out of time fails, once', () => {
    const r = new Rig().begin().type('rest').wait(12_000);
    assert.equal(r.s.phase, 'failure');
    assert.equal(r.count('failed'), 1);
    assert.equal(r.s.timeLeft, 0);
  });
  test('time stops after success', () => {
    const r = new Rig().begin().type('restore oxygen');
    const left = r.s.remainingMs;
    r.wait(20_000);
    assert.equal(r.s.phase, 'success');
    assert.equal(r.s.remainingMs, left);
  });
  test('restart gives a clean state, 25 times over', () => {
    const r = new Rig().begin();
    for (let i = 0; i < 25; i++) {
      if (i % 2) r.type('restore oxygen'); else r.type('rex').wait(11_000);
      assert.equal(r.s.phase, i % 2 ? 'success' : 'failure');
      r.wait(RESULT_GUARD_MS).control('confirm');
      const { phase, index, accepted, rejected, streak, timeLeft, stage, remainingMs, paused } = r.s;
      assert.deepEqual({ phase, index, accepted, rejected, streak, timeLeft, stage, remainingMs, paused },
        { phase: 'boot', index: 0, accepted: 0, rejected: 0, streak: 0, timeLeft: 1, stage: 'calm', remainingMs: 10_000, paused: false });
      r.wait(2000);
    }
    assert.equal(r.s.attempts, 26);
  });
  test('Enter right after the result is ignored, and letters never restart', () => {
    const r = new Rig().begin().type('restore oxygen', 0).control('confirm');
    assert.equal(r.s.phase, 'success');
    r.wait(1000).char('a');
    assert.equal(r.s.phase, 'success');
  });
});

describe('typing', () => {
  test('upper, lower and mixed case all match', () => {
    for (const text of ['RESTORE OXYGEN', 'restore oxygen', 'rEsToRe OxYgEn']) assert.equal(new Rig().begin().type(text).s.phase, 'success', text);
  });
  test('a phrase can ask for exact case', () => {
    const r = new Rig({ phrase: 'Go', exactCase: true }).begin().type('g');
    assert.equal(r.s.rejected, 1);
    assert.equal(r.type('Go').s.phase, 'success');
  });
  test('a space is required where it appears', () => {
    const r = new Rig().begin().type('restoreo');
    assert.equal(r.s.index, 7);
    assert.equal(r.s.rejected, 1);
    assert.equal(r.type(' oxygen').s.phase, 'success');
  });
  test('punctuation is required exactly, and typographic marks count as plain ones', () => {
    assert.equal(new Rig({ phrase: "DON\u2019T OPEN: DECK-04/B?" }).begin().type("don't open: deck-04/b?").s.phase, 'success');
    const r = new Rig({ phrase: 'A-B' }).begin().type('ab');
    assert.equal(r.s.index, 1);
  });
  test('accents compare after normalisation', () => {
    assert.equal(new Rig({ phrase: 'e\u0301' }).begin().type('\u00e9').s.phase, 'success');
  });
  test('wrong characters never advance, never remove progress, and break the streak', () => {
    const r = new Rig().begin().type('rest');
    assert.equal(r.s.streak, 4);
    r.type('zzzzzzzzzz', 5);
    assert.equal(r.s.index, 4);
    assert.equal(r.s.rejected, 10);
    assert.equal(r.s.streak, 0);
    assert.equal(r.type('ore oxygen').s.phase, 'success');
  });
  test('several keys inside one frame are all counted, in order', () => {
    const r = new Rig().begin();
    for (const c of 'restore oxygen') r.char(c);
    assert.equal(r.s.phase, 'success');
  });
});

describe('deadline', () => {
  test('a key before or exactly at the deadline wins, a later one loses', () => {
    for (const [offset, phase] of [[-1, 'success'], [0, 'success'], [1, 'failure']] as const) {
      const r = new Rig({ phrase: 'AB', timeMs: 200 }).char('x');
      r.control('confirm').char('a');
      r.char('b', r.now + 200 + offset);
      assert.equal(r.s.phase, phase, `offset ${offset}`);
    }
  });
  test('stages change at half and at a fifth of the time', () => {
    const r = new Rig().begin();
    r.wait(4900); assert.equal(r.s.stage, 'calm');
    r.wait(200); assert.equal(r.s.stage, 'tense');
    r.wait(3000); assert.equal(r.s.stage, 'critical');
    assert.equal(r.count('stageChanged'), 2);
  });
  test('a long stall costs at most 250 ms', () => {
    const r = new Rig().begin();
    const before = r.s.remainingMs;
    r.now += 5000;
    r.char('r').char('e');
    r.game.tick(r.now, r.events);
    assert.ok(before - r.s.remainingMs <= MAX_FRAME_MS + 0.001);
  });
  test('without a deadline nothing expires', () => {
    const r = new Rig({ timeMs: 0 }).begin().wait(120_000);
    assert.equal(r.s.phase, 'active');
    assert.equal(r.s.timeLeft, 1);
    assert.equal(r.type('restore oxygen').s.phase, 'success');
  });
});

describe('pause', () => {
  test('losing focus stops the clock until a key and a three second countdown', () => {
    const r = new Rig().begin().type('res').blur();
    const left = r.s.remainingMs;
    r.wait(60_000);
    assert.equal(r.s.paused, true);
    assert.equal(r.s.remainingMs, left);
    r.char('t');
    assert.equal(r.s.countdown, 3);
    r.wait(RESUME_MS - 50);
    assert.equal(r.s.paused, true);
    assert.equal(r.s.index, 3, 'the resuming key is not typed');
    r.wait(100);
    assert.equal(r.s.paused, false);
    assert.equal(r.count('resumed'), 1);
    assert.equal(r.s.rejected, 0);
    assert.equal(r.type('tore oxygen').s.phase, 'success');
  });
  test('Escape pauses, and losing focus in the countdown cancels it', () => {
    const r = new Rig().begin().control('pause').char('a').wait(1000).blur().wait(5000);
    assert.equal(r.s.paused, true);
    assert.equal(r.s.countdown, 0);
    assert.equal(r.count('paused'), 1);
  });
  test('results and standby do not pause', () => {
    assert.equal(new Rig().blur().s.paused, false);
    assert.equal(new Rig().begin().type('restore oxygen').blur().s.paused, false);
  });
});
