import { Clock } from './clock.ts';
import { PhraseChecker } from './typing.ts';
import type { Beat, GameEvent, InputEvent, Snapshot, Stage } from './types.ts';

export const TENSE_AT = 0.5; // share of time left
export const CRITICAL_AT = 0.2;
export const RESUME_MS = 3000;
/** Results ignore the confirm key briefly, so a stray press cannot skip them. */
export const RESULT_GUARD_MS = 400;
/** A hidden character is shown after this many misses, or this long without a key. */
export const REVEAL_AFTER = 2;
export const REVEAL_MS = 14_000;

/** One typing emergency, from the sleeping terminal to success or failure. */
export class Game {
  readonly snapshot: Snapshot;
  private readonly beat: Beat;
  private readonly checkers: readonly PhraseChecker[];
  private timeMs: number;
  private readonly clock = new Clock();
  private phaseMs = 0;
  private resumeMs = 0;
  private missed = 0;

  constructor(beat: Beat) {
    this.beat = beat;
    this.timeMs = beat.timeMs;
    this.checkers = [beat.phrase, ...(beat.then ?? [])].map((p) => new PhraseChecker(p, beat.exactCase));
    this.snapshot = {
      phase: 'ready', stage: 'calm', phrase: beat.phrase, command: 0, commands: this.checkers.length, timed: beat.timeMs > 0, masked: false, hideFrom: beat.hideFrom ?? Infinity, idleMs: 0, index: 0, paused: false, countdown: 0, remainingMs: beat.timeMs, timeLeft: 1,
      accepted: 0, rejected: 0, streak: 0, typingMs: 0, lastCode: '', attempts: 0,
    };
  }

  /** True once a result screen accepts the confirm key. */
  get resultReady(): boolean {
    return (this.snapshot.phase === 'success' || this.snapshot.phase === 'failure') && this.phaseMs >= RESULT_GUARD_MS;
  }

  /** Turns the deadline off or back on. The time already used is kept. */
  setDeadline(on: boolean): void {
    this.snapshot.timed = on && this.beat.timeMs > 0;
  }

  /** Time allowed from the next start, as a multiple of the planned time. */
  setTimeScale(scale: number): void {
    this.timeMs = this.beat.timeMs * scale;
  }

  /** Applies one input event. What happened is appended to `out`. */
  handle(event: InputEvent, out: GameEvent[]): void {
    const s = this.snapshot;
    // Bring the clock up to the moment of the event first, so whichever came
    // earlier wins. A key at exactly the deadline still counts.
    this.run(event.at, out, false);

    if (event.type === 'focusLost') return this.pause(out);
    if (event.type === 'control' && event.action === 'pause') return this.pause(out);

    if (s.paused) {
      // The key that resumes is not counted as typing.
      if (this.resumeMs === 0) {
        this.resumeMs = RESUME_MS;
        s.countdown = Math.ceil(RESUME_MS / 1000);
        out.push('countdown');
      }
      return;
    }
    const confirm = event.type === 'control';
    switch (s.phase) {
      case 'ready':
        return this.start(event.at, out);
      case 'boot':
        if (confirm) this.beginPhrase(out);
        return;
      case 'active':
        if (event.type === 'char') this.type(event.char, event.code, out);
        return;
      default:
        if (confirm && this.phaseMs >= RESULT_GUARD_MS) this.start(event.at, out);
    }
  }

  /** Moves time on. Call once a frame. */
  tick(at: number, out: GameEvent[]): void {
    this.run(at, out, true);
    this.clock.endFrame();
  }

  private run(at: number, out: GameEvent[], expireOnTie: boolean): void {
    const s = this.snapshot;
    const dt = this.clock.step(at);
    if (s.paused) {
      if (this.resumeMs > 0) {
        this.resumeMs = Math.max(0, this.resumeMs - dt);
        const left = Math.ceil(this.resumeMs / 1000);
        if (left !== s.countdown) {
          s.countdown = left;
          if (left > 0) out.push('countdown');
        }
        if (this.resumeMs === 0) {
          s.paused = false;
          out.push('resumed');
        }
      }
      return;
    }
    this.phaseMs += dt;
    if (s.phase === 'boot' && this.phaseMs >= this.beat.bootMs) return this.beginPhrase(out);
    if (s.phase !== 'active') return;
    s.idleMs += dt;
    if (s.accepted > 0) s.typingMs += dt;
    if (s.masked && s.idleMs >= REVEAL_MS) s.masked = false;
    if (s.timed) {
      const left = s.remainingMs - dt;
      s.remainingMs = Math.max(0, left);
      s.timeLeft = s.remainingMs / this.timeMs;
      if (left < 0 || (left === 0 && expireOnTie)) {
        this.finish('failure');
        out.push('failed');
        return;
      }
      const stage: Stage = s.timeLeft <= CRITICAL_AT ? 'critical' : s.timeLeft <= TENSE_AT ? 'tense' : 'calm';
      if (stage !== s.stage) {
        s.stage = stage;
        out.push('stageChanged');
      }
    }
  }

  private type(char: string, code: string, out: GameEvent[]): void {
    const s = this.snapshot;
    const checker = this.checkers[s.command]!;
    s.lastCode = code;
    s.idleMs = 0;
    if (!checker.type(char)) {
      s.rejected++;
      s.streak = 0;
      if (++this.missed >= REVEAL_AFTER) s.masked = false;
      out.push('charRejected');
      return;
    }
    s.accepted++;
    s.streak++;
    s.index = checker.index;
    this.missed = 0;
    this.mask();
    if (s.timed && this.beat.gainMs) {
      s.remainingMs = Math.min(this.timeMs, s.remainingMs + this.beat.gainMs);
      s.timeLeft = s.remainingMs / this.timeMs;
    }
    out.push('charAccepted');
    if (!checker.complete) return;
    if (s.command + 1 < s.commands) {
      this.select(s.command + 1);
      out.push('commandDone');
    } else {
      this.finish('success');
      out.push('succeeded');
    }
  }

  /** Starts, or starts again, from a clean state. */
  start(at: number, out: GameEvent[]): void {
    const s = this.snapshot;
    for (const c of this.checkers) c.reset();
    this.select(0);
    this.clock.start(at);
    this.phaseMs = 0;
    s.phase = 'boot';
    s.stage = 'calm';
    s.accepted = s.rejected = s.streak = s.typingMs = 0;
    s.lastCode = '';
    s.remainingMs = this.timeMs;
    s.timeLeft = 1;
    s.attempts++;
    out.push('activated');
    if (this.beat.bootMs === 0) this.beginPhrase(out);
  }

  private select(command: number): void {
    const s = this.snapshot;
    s.command = command;
    s.phrase = command === 0 ? this.beat.phrase : this.beat.then![command - 1]!;
    s.index = 0;
    s.idleMs = 0;
    this.missed = 0;
    this.mask();
  }

  private mask(): void {
    this.snapshot.masked = this.snapshot.index >= this.snapshot.hideFrom;
  }

  private beginPhrase(out: GameEvent[]): void {
    this.snapshot.phase = 'active';
    this.snapshot.idleMs = 0;
    this.phaseMs = 0;
    out.push('phraseStarted');
  }

  private finish(phase: 'success' | 'failure'): void {
    this.snapshot.phase = phase;
    this.phaseMs = 0;
  }

  private pause(out: GameEvent[]): void {
    const s = this.snapshot;
    // Only the timed states can be paused. Nothing is lost by waiting in the others.
    if (s.phase !== 'boot' && s.phase !== 'active') return;
    this.resumeMs = 0;
    s.countdown = 0;
    if (s.paused) return;
    s.paused = true;
    out.push('paused');
  }
}
