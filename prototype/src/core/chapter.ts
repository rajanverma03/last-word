// Runs a chapter: a list of steps played in order. The steps are data (see
// src/content). Each typed challenge is one Game; this class only decides what
// comes next. Like the rest of src/core it knows no browser and no renderer.
import { Clock } from './clock.ts';
import { Game } from './game.ts';
import type { Beat, GameEvent, InputEvent, Snapshot } from './types.ts';

/** One thing that happens at a set time inside a story step. */
export type Entry = { at: number } & (
  | { do: 'line'; slot: 0 | 1 | 2; text: string } // the ship writes a line
  | { do: 'message'; text: string } // replaces the words left by a person
  | { do: 'key'; char: string } // a key presses itself and adds to the message
  | { do: 'clear' }
  | { do: 'cue'; name: string } // something happens in the room
);

export type Step =
  | { kind: 'title'; id: string }
  | { kind: 'story'; id: string; ms: number; entries: readonly Entry[]; canSkip?: boolean }
  // `loop` repeats for as long as the command is being typed
  | { kind: 'challenge'; id: string; beat: Beat; message?: string; loop?: { ms: number; entries: readonly Entry[] };
      /** For a choice: the step each of the two commands leads to. */ to?: readonly [string, string] }
  // `next` is where Enter leads. Without it the chapter starts again.
  | { kind: 'end'; id: string; next?: string };

export type ChapterEvent = GameEvent | Entry | 'stepStarted' | 'skipArmed';

export interface ChapterSnapshot {
  id: string;
  kind: Step['kind'];
  /** Time in this step. Stops while paused. */
  ms: number;
  paused: boolean;
  /** Text on the screen during a story step. */
  lines: [string, string, string];
  /** Words left on the screen by a person, not by the ship. */
  message: string;
  /** The current challenge, or the last one played. */
  game: Readonly<Snapshot>;
  /** Failures on the current challenge. */
  failures: number;
  /** More time is on offer. Confirm accepts it, space refuses it. */
  offer: boolean;
  /** Enter was pressed once in a story step. A second press skips the step. */
  skipArmed: boolean;
  /** How often the chapter has been finished on this page. */
  finished: number;
}

/** Failures on one challenge before more time is offered. */
export const OFFER_AFTER = 2;
export const TIME_SCALES = [1, 1.5, 2] as const;
export const SKIP_MS = 2500;
/** A stray space typed as time ran out must not count as refusing more time. */
export const REFUSE_GUARD_MS = 1000;

/** Presses that a hand on the keyboard makes, one entry for each character. */
export function keys(text: string, at: number, gap: number): Entry[] {
  return Array.from(text, (char, i) => ({ at: at + i * gap, do: 'key', char }));
}

export class Chapter {
  readonly snapshot: ChapterSnapshot;
  private readonly steps: readonly Step[];
  private readonly clock = new Clock();
  private readonly sink: GameEvent[] = [];
  private game: Game;
  private at = 0;
  private entry = 0;
  private loopMs = 0;
  private skipLeft = 0;
  private scale = 0;
  private failedFor = 0;
  private deadline: boolean;
  private readonly starts: readonly number[];
  /** Steps that have been played to their end on this page. */
  private readonly seen = new Set<string>();

  constructor(steps: readonly Step[], options: { deadline?: boolean; from?: string; starts?: readonly string[] } = {}) {
    this.steps = steps;
    this.starts = options.starts?.map((id) => steps.findIndex((s) => s.id === id)) ?? [steps.findIndex((s) => s.kind !== 'title')];
    this.deadline = options.deadline ?? true;
    this.at = Math.max(0, steps.findIndex((s) => s.id === options.from));
    const first = steps.find((s) => s.kind === 'challenge');
    this.game = new Game(first?.kind === 'challenge' ? first.beat : { phrase: '', timeMs: 0, bootMs: 0 });
    const step = steps[this.at]!;
    this.snapshot = { id: step.id, kind: step.kind, ms: 0, paused: false, lines: ['', '', ''], message: '', game: this.game.snapshot, failures: 0, offer: false, skipArmed: false, finished: 0 };
  }

  /** Call once, when the scene can be seen. */
  begin(at: number, out: ChapterEvent[]): void {
    this.clock.start(at);
    this.enter(this.at, at, out);
  }

  handle(event: InputEvent, out: ChapterEvent[]): void {
    const s = this.snapshot;
    this.run(event.at, out);
    if (event.type === 'focusLost' || (event.type === 'control' && event.action === 'pause')) return this.pause(event.at, out);
    if (s.paused && s.kind !== 'challenge') return; // resume() ends a pause here
    const confirm = event.type === 'control';
    switch (s.kind) {
      case 'title':
        return this.next(event.at, out);
      case 'end':
        if (confirm && s.ms >= SKIP_MS) this.leave(event.at, out);
        return;
      case 'story':
        if (confirm) this.skip(event.at, out);
        return;
      case 'challenge':
        if (s.game.phase === 'failure') return this.retry(event, confirm, out);
        this.play((sink) => this.game.handle(event, sink), event.at, out);
    }
  }

  /** Moves time on. Call once a frame. */
  tick(at: number, out: ChapterEvent[]): void {
    this.run(at, out);
    if (this.snapshot.kind === 'challenge') this.play((sink) => this.game.tick(at, sink), at, out);
    this.clock.endFrame();
  }

  /** Ends a pause. A challenge counts down first, a story goes straight on. */
  resume(at: number, out: ChapterEvent[]): void {
    const s = this.snapshot;
    this.run(at, out);
    if (!s.paused) return;
    if (s.kind === 'challenge') return this.play((sink) => this.game.handle({ type: 'control', action: 'confirm', at }, sink), at, out);
    s.paused = false;
    out.push('resumed');
  }

  /** Goes to a step by name: a chapter picked on the title, or a saved place. */
  goTo(id: string, at: number, out: ChapterEvent[]): void {
    const i = this.steps.findIndex((s) => s.id === id);
    if (i < 0) return;
    this.snapshot.message = '';
    this.enter(i, at, out);
  }

  private leave(at: number, out: ChapterEvent[]): void {
    const step = this.steps[this.at]!;
    if (step.kind === 'end' && step.next) this.goTo(step.next, at, out);
    else this.restart(at, out);
  }

  /** Back to the first step of this chapter. */
  restart(at: number, out: ChapterEvent[]): void {
    const first = this.starts.filter((i) => i <= this.at).at(-1) ?? this.starts[0]!;
    this.snapshot.message = '';
    this.enter(first, at, out);
  }

  setDeadline(on: boolean): void {
    this.deadline = on;
    this.game.setDeadline(on);
    if (!on) this.snapshot.offer = false;
  }

  private run(at: number, out: ChapterEvent[]): void {
    const s = this.snapshot, dt = this.clock.step(at);
    if (s.paused) return;
    s.ms += dt;
    if (this.skipLeft > 0 && (this.skipLeft -= dt) <= 0) s.skipArmed = false;
    if (s.game.phase === 'failure') this.failedFor += dt;
    const step = this.steps[this.at]!;
    if (step.kind === 'challenge' && step.loop && s.game.phase === 'active') {
      this.loopMs += dt;
      if (this.loopMs >= step.loop.ms) { this.loopMs -= step.loop.ms; this.entry = 0; }
      this.due(step.loop.entries, this.loopMs, out);
    }
    if (step.kind !== 'story') return;
    this.due(step.entries, s.ms, out);
    if (s.ms >= step.ms) { this.seen.add(step.id); this.next(at, out); }
  }

  /** Shows every entry whose time has come. */
  private due(entries: readonly Entry[], ms: number, out: ChapterEvent[]): void {
    while (this.entry < entries.length && entries[this.entry]!.at <= ms) this.show(entries[this.entry++]!, out);
  }

  private show(e: Entry, out: ChapterEvent[]): void {
    const s = this.snapshot;
    if (e.do === 'line') s.lines[e.slot] = e.text;
    else if (e.do === 'message') s.message = e.text;
    else if (e.do === 'key') s.message += e.char;
    else if (e.do === 'clear') { s.lines.fill(''); s.message = ''; }
    out.push(e);
  }

  /** Lets the game act, then reacts to what happened. */
  private play(act: (sink: GameEvent[]) => void, at: number, out: ChapterEvent[]): void {
    const s = this.snapshot, sink = this.sink;
    sink.length = 0;
    act(sink);
    s.paused = s.game.paused;
    for (const e of sink) {
      out.push(e);
      if (e === 'failed') {
        s.failures++;
        this.failedFor = 0;
        s.offer = s.game.timed && s.failures >= OFFER_AFTER && this.scale < TIME_SCALES.length - 1;
      } else if (e === 'succeeded') {
        const step = this.steps[this.at]!;
        if (step.kind === 'challenge' && step.to) return this.enter(this.steps.findIndex((x) => x.id === step.to![s.game.picked]), at, out);
        return this.next(at, out);
      }
    }
  }

  private retry(event: InputEvent, confirm: boolean, out: ChapterEvent[]): void {
    const s = this.snapshot;
    if (!this.game.resultReady) return;
    if (confirm) { if (s.offer) this.scale++; }
    else if (!(s.offer && event.type === 'char' && event.char === ' ' && this.failedFor >= REFUSE_GUARD_MS)) return;
    s.offer = false;
    this.entry = 0;
    this.loopMs = 0;
    this.game.setTimeScale(TIME_SCALES[this.scale]!);
    this.play((sink) => this.game.start(event.at, sink), event.at, out);
  }

  /** The first Enter only asks. Nobody loses a scene to one stray press. */
  private skip(at: number, out: ChapterEvent[]): void {
    const s = this.snapshot, step = this.steps[this.at]!;
    if (step.kind !== 'story' || (step.canSkip === false && !this.seen.has(step.id))) return;
    if (s.skipArmed) return this.next(at, out);
    s.skipArmed = true;
    this.skipLeft = SKIP_MS;
    out.push('skipArmed');
  }

  private pause(at: number, out: ChapterEvent[]): void {
    const s = this.snapshot;
    if (s.kind === 'challenge') return this.play((sink) => this.game.handle({ type: 'focusLost', at }, sink), at, out);
    if (s.kind !== 'story' || s.paused) return;
    s.paused = true;
    out.push('paused');
  }

  private next(at: number, out: ChapterEvent[]): void {
    this.enter(Math.min(this.at + 1, this.steps.length - 1), at, out);
  }

  private enter(index: number, at: number, out: ChapterEvent[]): void {
    const s = this.snapshot, step = this.steps[index]!;
    this.at = index;
    this.entry = 0;
    this.loopMs = 0;
    this.skipLeft = 0;
    this.scale = 0;
    Object.assign(s, { id: step.id, kind: step.kind, ms: 0, paused: false, failures: 0, offer: false, skipArmed: false });
    s.lines.fill('');
    if (step.kind === 'end') s.finished++;
    out.push('stepStarted');
    if (step.kind !== 'challenge') return;
    s.message = step.message ?? '';
    this.game = new Game(step.beat);
    this.game.setDeadline(this.deadline);
    s.game = this.game.snapshot;
    this.play((sink) => this.game.start(at, sink), at, out);
  }
}
