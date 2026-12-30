import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/core/game.ts';
import type { GameEvent, InputEvent } from '../src/core/types.ts';
import { SessionLog, type Round } from '../src/session-log.ts';

test('playtest notes record first key, mistakes and result for each round', () => {
  const game = new Game({ phrase: 'A B', timeMs: 5000, bootMs: 1000 }), saved = new Map<number, Round>();
  const log = new SessionLog('P1', 'A B', 0, (r) => saved.set(r.attempt, structuredClone(r)));
  const send = (e: InputEvent) => { const out: GameEvent[] = []; game.handle(e, out); log.observe(out, game.snapshot, e.at); };
  const tick = (at: number) => { const out: GameEvent[] = []; for (let t = at - 1000; t <= at; t += 100) game.tick(t, out); log.observe(out, game.snapshot, at); };
  const key = (char: string, code: string, at: number) => send({ type: 'char', char, code, at });
  log.ready(1000);
  key('x', 'KeyX', 4000); // wakes the terminal
  tick(5000);
  key('z', 'KeyZ', 5200);
  key('a', 'KeyA', 5400);
  key('b', 'KeyB', 5500); // forgot the space
  key(' ', 'Space', 5600);
  key('b', 'KeyB', 5700);
  const first = saved.get(1)!;
  assert.deepEqual([first.waitedS, first.firstKeyRight, first.result, first.typed, first.wrong], [3, false, 'success', 3, 2]);
  assert.deepEqual(first.mistakes, ['1:A<KeyZ', '2:SPACE<KeyB']);
  tick(8600);
  send({ type: 'control', action: 'confirm', at: 8700 });
  assert.equal(saved.get(2)!.waitedS, 3);
  assert.equal(saved.get(2)!.result, 'unfinished');
});
