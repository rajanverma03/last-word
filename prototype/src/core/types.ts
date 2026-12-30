// The contract between the game rules and everything around them.
// Nothing in src/core may import the DOM, Rive or any renderer.

export type InputEvent =
  | { type: 'char'; char: string; code: string; at: number }
  | { type: 'control'; action: 'pause' | 'confirm'; at: number }
  | { type: 'focusLost'; at: number };

export type GameEvent =
  | 'activated' // the terminal wakes up
  | 'phraseStarted'
  | 'charAccepted'
  | 'charRejected'
  | 'charHelped' // the other person typed a letter of the shared command
  | 'commandDone' // one of several commands on the same clock is finished
  | 'stageChanged'
  | 'succeeded'
  | 'failed'
  | 'paused'
  | 'countdown' // a new second of the resume countdown
  | 'resumed';

export type Phase = 'ready' | 'boot' | 'active' | 'success' | 'failure';
export type Stage = 'calm' | 'tense' | 'critical';

export interface Beat {
  phrase: string;
  /** More commands on the same clock. Each appears as soon as the last is done. */
  then?: readonly string[];
  /** Characters from this place on are not shown: the player has to know them. */
  hideFrom?: number;
  /** Places of single characters that are not shown. */
  gaps?: readonly number[];
  /** A second command offered beside `phrase`. The first letter decides, so they must differ in it. */
  or?: string;
  /** Words of the command that the other person types. */
  helped?: readonly string[];
  /** Each right letter puts this much time back, up to the full time. */
  gainMs?: number;
  /** Match upper and lower case exactly. Off by default. */
  exactCase?: boolean;
  /** Time allowed for the phrase in ms. 0 means no deadline. */
  timeMs: number;
  /** Length of the terminal's start-up before the phrase can be typed. */
  bootMs: number;
}

export interface Snapshot {
  phase: Phase;
  stage: Stage;
  /** The command being typed, and its place among those on the same clock. */
  phrase: string;
  command: number;
  commands: number;
  /** Characters of that command typed so far. */
  index: number;
  paused: boolean;
  /** Seconds left before play resumes, 0 when not counting down. */
  countdown: number;
  remainingMs: number;
  /** 1 at the start, 0 when time is up. Stays 1 without a deadline. */
  timeLeft: number;
  /** False when nothing can run out. */
  timed: boolean;
  /** The next character is not shown. It appears after two misses or a long wait. */
  masked: boolean;
  /** Characters from this place on are kept from the player. Infinity for none. */
  hideFrom: number;
  gaps: readonly number[];
  /** The other command, while neither has been begun. */
  or: string;
  /** Which of the two is being typed, 0 or 1. */
  picked: number;
  /** The next letter is the other person's to type. */
  helped: boolean;
  /** The last letter the other person typed. */
  helpedChar: string;
  /** Time since the last typed character, or since the command appeared. */
  idleMs: number;
  accepted: number;
  rejected: number;
  streak: number;
  /** Time spent typing, from the first right letter. */
  typingMs: number;
  /** The physical key of the last counted character. */
  lastCode: string;
  attempts: number;
}
