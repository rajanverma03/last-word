import { STARTS, STORY } from '../src/content/story.ts';
import { Chapter, type ChapterEvent, type Step } from '../src/core/chapter.ts';

/** Drives a chapter with a hand-held clock, 20 ms a frame. */
export function player(options: { from?: string; deadline?: boolean } = {}, steps: readonly Step[] = STORY) {
  const chapter = new Chapter(steps, steps === STORY ? { ...options, starts: STARTS } : options), log: ChapterEvent[] = [];
  let now = 1000;
  let onStep: (events: ChapterEvent[]) => void = () => {};
  const emit = (out: ChapterEvent[]) => { log.push(...out); onStep(out); };
  const run = (f: (out: ChapterEvent[]) => void) => { const out: ChapterEvent[] = []; f(out); emit(out); };
  const p = {
    chapter, log, get s() { return chapter.snapshot; }, get now() { return now; },
    watch(f: typeof onStep) { onStep = f; },
    begin() { run((o) => chapter.begin(now, o)); return p; },
    wait(ms: number) { for (let t = 0; t < ms; t += 20) { now += 20; run((o) => chapter.tick(now, o)); } return p; },
    char(char: string) { now += 40; run((o) => chapter.handle({ type: 'char', char, code: 'KeyA', at: now }, o)); return p; },
    type(text: string) { for (const c of text) p.char(c); return p; },
    goTo(id: string) { now += 1; run((o) => chapter.goTo(id, now, o)); return p; },
    enter() { now += 1; run((o) => chapter.handle({ type: 'control', action: 'confirm', at: now }, o)); return p; },
    escape() { now += 1; run((o) => chapter.handle({ type: 'control', action: 'pause', at: now }, o)); return p; },
    blur() { now += 1; run((o) => chapter.handle({ type: 'focusLost', at: now }, o)); return p; },
    resume() { now += 1; run((o) => chapter.resume(now, o)); return p; },
    until(id: string, limit = 60_000) { for (let t = 0; t < limit && chapter.snapshot.id !== id; t += 20) p.wait(20); if (chapter.snapshot.id !== id) throw new Error(`never reached ${id}, still at ${chapter.snapshot.id}`); return p; },
    fail() { while (chapter.snapshot.game.phase !== 'failure') p.wait(100); return p.wait(500); },
    /** Types whatever the current challenge asks for. */
    solve(pick = 0) {
      const id = chapter.snapshot.id, g = chapter.snapshot.game;
      while (chapter.snapshot.id === id) { if (g.helped) p.wait(20); else p.char((g.or && pick ? g.or : g.phrase)[g.index]!); }
      return p;
    },
  };
  return p;
}
export const CHALLENGE_IDS = ['wake', 'lights', 'oxygen', 'pump', 'scan', 'count', 'heat', 'contact', 'log', 'share', 'line', 'hold'];
/** The ones with a clock, which can be failed. */
export const TIMED_IDS = ['oxygen', 'pump', 'scan', 'heat', 'contact', 'line', 'hold'];
/** Chapter 02 up to the choice, and what follows each of the two answers. */
export const SECOND_IDS = ['power', 'vents', 'ask', 'repair', 'memory', 'call', 'choice'], OPEN_IDS = ['lever', 'grip', 'hello'], SHUT_IDS = ['thanks', 'goodbye'];
export const SECOND_TIMED = ['vents', 'ask', 'call', 'lever', 'grip'];
export const ALL_IDS = [...CHALLENGE_IDS, ...SECOND_IDS, ...OPEN_IDS, ...SHUT_IDS];
