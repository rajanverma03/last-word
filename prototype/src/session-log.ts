// Playtest notes. Only runs with ?player=P1 in the address. It keeps the timing
// and result of each round in this browser and sends nothing anywhere. The player
// sees no difference. The facilitator reads it at /playtest.html.
import type { GameEvent, Snapshot } from './core/types.ts';

export const STORE = 'last-word-playtest';

export interface Round {
  player: string;
  /** The step of the chapter, such as oxygen. */
  challenge: string;
  attempt: number;
  /** When the round started, as local date and time. */
  started: string;
  /** Seconds the player looked at the previous screen before starting this round. */
  waitedS: number;
  /** Seconds from the command appearing to the first key, right or wrong. */
  firstKeyS: number | null;
  firstKeyRight: boolean | null;
  result: 'success' | 'failure' | 'unfinished';
  typed: number;
  wrong: number;
  /** Each mistake as position, expected character and physical key pressed. */
  mistakes: string[];
  timeLeftS: number | null;
  pauses: number;
}

const round1 = (ms: number) => Math.round(ms / 100) / 10;

export class SessionLog {
  private readonly player: string;
  private readonly save: (round: Round) => void;
  private round: Round | null = null;
  private screenAt: number;
  private promptAt = 0;

  constructor(player: string, now: number, save: (round: Round) => void = append) {
    this.player = player;
    this.screenAt = now;
    this.save = save;
  }

  /** Call once when the first screen becomes visible. */
  ready(now: number): void {
    if (!this.round) this.screenAt = now;
  }

  observe(events: readonly GameEvent[], s: Snapshot, now: number, challenge = ''): void {
    const chars = Array.from(s.phrase);
    for (const e of events) {
      if (e === 'activated') {
        this.round = { player: this.player, challenge, attempt: s.attempts, started: new Date().toLocaleString(), waitedS: round1(now - this.screenAt), firstKeyS: null, firstKeyRight: null, result: 'unfinished', typed: 0, wrong: 0, mistakes: [], timeLeftS: null, pauses: 0 };
      }
      const r = this.round;
      if (!r) continue;
      if (e === 'phraseStarted') this.promptAt = now;
      else if (e === 'charAccepted' || e === 'charRejected') {
        if (r.firstKeyS === null) { r.firstKeyS = round1(now - this.promptAt); r.firstKeyRight = e === 'charAccepted'; }
        if (e === 'charRejected') r.mistakes.push(`${s.index + 1}:${chars[s.index] === ' ' ? 'SPACE' : chars[s.index]}<${s.lastCode}`);
      } else if (e === 'paused') r.pauses++;
      else if (e === 'succeeded' || e === 'failed') { r.result = e === 'succeeded' ? 'success' : 'failure'; r.timeLeftS = round1(s.remainingMs); this.screenAt = now; }
      r.typed = s.accepted;
      r.wrong = s.rejected;
      if (e !== 'charAccepted') this.save(r);
    }
  }
}

/** Adds the round, or updates it if it is already there. */
function append(round: Round): void {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? '[]') as Round[];
    const at = all.findIndex((r) => r.player === round.player && r.started === round.started && r.challenge === round.challenge && r.attempt === round.attempt);
    if (at < 0) all.push(round); else all[at] = round;
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch (error) {
    console.error('The playtest notes could not be saved.', error);
  }
}
