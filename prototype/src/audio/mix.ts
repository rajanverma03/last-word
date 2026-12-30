// Decides what should be heard at each moment. Pure, like atmosphere.ts: the
// player in soundscape.ts only carries it out.
import { DOOR } from '../content/deck04.ts';
import { KEY_PART } from '../generated/keys.ts';
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';

/** The room's own values, so sound follows the same machines and lamps. */
export interface RoomState { fan: number; frost: number; cor1: number; cor2: number; cor3: number; cor4: number }

export const LOOP_NAMES = ['drone', 'vent', 'wind', 'line', 'tension', 'hum', 'pad', 'dread'] as const;
export type LoopName = (typeof LOOP_NAMES)[number];
export type Levels = Record<LoopName, number> & { ventRate: number; tensionRate: number };

/** Where a sound comes from. */
export type Place = 'near' | 'room' | 'corridor';
export interface Shot { name: string; gain?: number; rate?: number; pan?: number; place?: Place; delay?: number }

/** Right letters in a row that earn a small answer. */
export const STREAK = 10;

/** A minor scale of five notes, as semitones. Any two of them sound right together. */
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
/** The note for the n-th right letter in a row: up the scale, then around its top. */
export const note = (streak: number): number => {
  const i = Math.max(0, streak - 1), top = SCALE.length - 1;
  return 2 ** (SCALE[i <= top ? i : top - [1, 3, 2, 0][(i - top - 1) % 4]!]! / 12);
};

/** The sound of a physical key: its place on the board gives side and pitch, so
 *  each key has its own voice. `n` picks the take. */
export function keySound(code: string, n: number): Shot {
  if (code === 'Space') return { name: `space${n % 3}` };
  if (code === 'Enter') return { name: 'enter', pan: 0.22 };
  const part = KEY_PART[code] ?? 0, row = part < 15 ? 0 : part < 29 ? 1 : part < 42 ? 2 : 3, column = part - [1, 15, 29, 42][row]!;
  return { name: `key${n % 10}`, pan: part ? clamp(column / 13) * 0.6 - 0.3 : 0, rate: 1.05 - row * 0.025 + (((part * 7) % 5) - 2) * 0.012 };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** The score: how much of the warm and of the wrong chord each step has. */
const SCORE: Record<string, [pad: number, dread: number]> = {
  title: [0.30, 0.35], opening: [0, 0.35], wake: [0.12, 0.2], startup: [0.1, 0.15], lights: [0.22, 0.1], falling: [0.05, 0.45], oxygen: [0, 0.25], valve: [0.05, 0.3], pump: [0.15, 0.15],
  reveal: [0.45, 0.2], scan: [0, 0.35], scanned: [0, 0.45], knocks: [0, 0.18], count: [0, 0.22], counted: [0.05, 0.4], heat: [0, 0.3], warming: [0.40, 0.1],
  contact: [0.2, 0.2], answer: [0.25, 0.3], log: [0.2, 0.25], logread: [0.12, 0.5], share: [0.45, 0], shared: [0.35, 0.15], line: [0, 0.3], open: [0.3, 0.1], hold: [0.5, 0], ending: [0, 0.05], end: [0.4, 0.1],
  cell: [0.05, 0.45], power: [0.18, 0.2], breach: [0.05, 0.45], vents: [0, 0.3], held: [0.3, 0.15], ask: [0.2, 0.2], readit: [0.2, 0.3], repair: [0.15, 0.3], truth: [0.2, 0.45], memory: [0.35, 0.2], forgiven: [0.45, 0.05], call: [0.2, 0.2], answered: [0.4, 0.15], choice: [0.18, 0.3],
  jammed: [0.1, 0.3], lever: [0.15, 0.25], slide: [0.3, 0.2], grip: [0.5, 0], inside: [0.5, 0], hello: [0.6, 0], dawn: [0.55, 0], endHello: [0.55, 0], shut: [0.2, 0.3], thanks: [0.4, 0.1], fading: [0.25, 0.25], goodbye: [0.35, 0.1], alone: [0.12, 0.35], endGoodbye: [0.35, 0.2],
};
const LINE_STEPS = new Set(['contact', 'answer', 'log', 'logread', 'share', 'shared', 'line', 'open', 'hold', 'ask', 'readit', 'memory', 'forgiven', 'call', 'choice', 'shut', 'thanks', 'fading', 'goodbye']);

export function levels(s: ChapterSnapshot, room: RoomState, menuOpen: boolean): Levels {
  const g = s.game, playing = s.kind === 'challenge' && g.phase === 'active', lost = s.kind === 'challenge' && g.phase === 'failure';
  const danger = playing && g.timed ? 1 - g.timeLeft : 0;
  const out: Levels = {
    drone: 0.55, vent: 0.75 * clamp(room.fan / 1.2), wind: 0.10 + 0.75 * room.frost, line: 0, tension: 0.9 * clamp((danger - 0.35) / 0.5) ** 1.5,
    hum: 0.55 * clamp((room.cor1 + room.cor2 + room.cor3 + room.cor4) / 4), pad: SCORE[s.id]?.[0] ?? 0, dread: SCORE[s.id]?.[1] ?? 0,
    ventRate: 0.70 + 0.34 * room.fan, tensionRate: 1 + 0.22 * clamp((danger - 0.5) * 2),
  };
  if (LINE_STEPS.has(s.id)) { out.line = 0.7; out.drone = 0.35; out.tension *= 0.7; }
  if (s.id === 'line') { out.line = 0.8 * (1 - 0.4 * danger); out.drone = 0.35 * (1 - 0.6 * danger); }
  // Every letter lifts the voice out of the noise. Waiting lets it sink.
  if (s.id === 'hold') { out.line = 0.35 + 0.6 * danger; out.drone = 0.12; out.pad *= 0.4 + 0.6 * (1 - danger); }
  // The open door: air rushing out past both of you.
  if (s.id === 'grip' || (s.id === 'slide' && s.ms > DOOR.open)) { out.wind = 1.25; out.vent = 0.4; out.drone = 0.3; if (s.id === 'grip') out.wind = 0.9 + 0.35 * danger; }
  if (s.id === 'inside' || s.id === 'hello') { out.wind = 0.06; out.line = 0; out.drone = 0.2; }
  if (s.id === 'alone') { out.line = 0; out.drone = 0.2; }
  if (s.id === 'open') out.drone = 0.14;
  // Deaf rooms make knocks louder.
  if (s.id === 'knocks' || s.id === 'count') { out.drone = 0.25; out.vent *= 0.5; out.wind = 0.12; }
  if (s.id === 'opening' && s.ms < 3200) { out.drone = 0.22; out.vent = 0; }
  if (lost) { out.drone = 0.30; out.vent = 0; out.tension = 0; out.line = 0; out.pad = 0; out.dread = 0.5; }
  // The quietest moment of the chapter, so that eight key presses can be heard.
  if (s.id === 'ending') Object.assign(out, { drone: 0.12, vent: 0, wind: 0.14, line: s.ms < 17_000 ? 0.10 : 0 });
  if (s.kind === 'end') Object.assign(out, { drone: 0.16, vent: 0, wind: 0.10, line: 0 });
  if (s.kind === 'title') Object.assign(out, { drone: 0.5, vent: 0.12, wind: 0.22 });
  if (menuOpen || s.paused) for (const k of LOOP_NAMES) out[k] *= k === 'tension' ? 0 : 0.3;
  return out;
}

/** Seconds between two calls of the warning horn, or 0 for none. */
export function hornEvery(s: ChapterSnapshot): number {
  if (s.kind !== 'challenge' || s.game.phase !== 'active' || !s.game.timed || (s.id !== 'oxygen' && s.id !== 'line' && s.id !== 'vents')) return 0;
  return s.game.stage === 'critical' ? 2.6 : s.game.stage === 'tense' ? 5.2 : 0;
}

const HUSHED = new Set(['choice', 'inside', 'hello', 'dawn', 'endHello', 'fading', 'goodbye', 'alone', 'endGoodbye']);
/** Something elsewhere on the ship, and how long until the next. Never regular. */
export function stray(s: ChapterSnapshot, rnd: () => number): { shot: Shot | null; wait: number } {
  const quiet = HUSHED.has(s.id) || s.id === 'ending' || s.id === 'end' || s.id === 'knocks' || s.id === 'count' || s.id === 'opening' || (s.kind === 'challenge' && s.game.phase === 'failure');
  if (quiet) return { shot: null, wait: 3 };
  const names = ['creak0', 'creak1', 'creak2', 'clank0', 'clank1', 'clank2', 'groan'], name = names[Math.floor(rnd() * names.length)]!;
  return { shot: { name, gain: name.startsWith('clank') ? 0.34 : 0.45, pan: rnd() * 1.4 - 0.7, rate: 0.85 + rnd() * 0.3, place: 'corridor' }, wait: 13 + rnd() * 17 };
}

/** The sounds for one event. `n` counts events, for picking between takes. */
export function shots(e: ChapterEvent, s: ChapterSnapshot, n: number): Shot[] {
  const g = s.game;
  if (typeof e === 'object') {
    switch (e.do) {
      case 'line': return (s.id === 'warming' && e.slot === 2 && e.at > 3000) || (s.id === 'shared' && e.slot === 2) ? [{ name: 'tick', gain: 1.2, rate: s.id === 'shared' ? 1 - (e.at - 2700) / 9000 : 1 }] : [{ name: 'line' }];
      case 'message': return s.id === 'knocks' ? [{ name: 'tick', gain: 0.8 }] : s.id === 'logread' || s.id === 'truth' ? [{ name: 'ghost1', gain: 0.35, rate: 1.2 }, { name: 'static', gain: 0.25, rate: 1.4 }] : [{ name: 'boot', gain: 0.35, rate: 0.8 }];
      case 'key': return e.char === ' ' ? [{ name: `ghost${n % 3}`, gain: 0.8, rate: 0.85, place: 'room' }] : [{ name: `ghost${n % 3}`, place: 'room' }];
      case 'clear': return [{ name: 'tick', gain: 0.6, rate: 0.7 }];
      case 'cue': return CUES[e.name]?.(n) ?? [];
    }
  }
  switch (e) {
    case 'charHelped': return [{ name: `ghost${n % 3}`, place: 'room' }];
    case 'charAccepted': {
      // The tone climbs with an unbroken run, then stays: a streak you can hear.
      return [keySound(g.lastCode, n), { name: 'good', rate: note(g.streak), gain: Math.min(1.25, 0.8 + g.streak * 0.03) },
        ...(s.id === 'pump' || s.id === 'lever' ? [{ name: 'stroke', rate: 0.8 + 0.4 * (g.command + g.index / 12) / 3, gain: 0.8, place: 'room' as const }] : []),
        ...(s.id === 'hold' || s.id === 'grip' ? [{ name: 'hold', rate: 0.75 + 0.5 * g.timeLeft, place: 'room' as const }] : []),
        ...(Array.from(g.phrase)[g.index - 1] === ' ' ? [{ name: 'word', gain: 0.8, delay: 0.03 }] : []),
        ...(g.streak > 0 && g.streak % STREAK === 0 ? [{ name: 'streak', delay: 0.06, rate: 2 ** (Math.min(4, g.streak / STREAK - 1) / 12) }] : [])];
    }
    case 'charRejected': return [{ ...keySound(g.lastCode, n), gain: 0.8 }, { name: 'bad' }];
    case 'commandDone': return [{ name: 'done' }];
    case 'activated': return s.id === 'wake' ? [] : g.attempts > 1 ? [{ name: 'enter' }, { name: 'retry' }, { name: 'boot', gain: 0.5, delay: 0.5 }] : [{ name: 'boot', gain: 0.8 }];
    case 'stageChanged': return g.stage === 'calm' ? [] : [{ name: g.stage }];
    case 'failed': return [{ name: 'fail' }, ...(s.id === 'scan' ? [{ name: 'knock1', delay: 1.5, place: 'corridor' as const, gain: 0.8 }] : s.id === 'contact' || s.id === 'ask' ? [0, 1, 2].map((k) => ({ name: `knock${k}`, delay: 1.4 + k * 0.62, place: 'corridor' as const, gain: 0.8 })) : s.id === 'hold' || s.id === 'line' || s.id === 'call' ? [{ name: 'static', delay: 0.1 }] : s.id === 'lever' || s.id === 'grip' ? [{ name: 'boltStuck', delay: 0.1, place: 'corridor' as const }] : [])];
    case 'succeeded': return SUCCESS[s.id] ?? [{ name: 'done' }];
    case 'countdown': return [{ name: 'move', gain: 0.8 }];
    case 'stepStarted': return s.id === 'opening' ? [{ name: 'start' }] : s.kind === 'end' ? [{ name: 'endCard', delay: 0.6 }] : [];
    default: return [];
  }
}

// Success is announced after the next step has begun, so these are keyed by it.
const SUCCESS: Record<string, Shot[]> = {
  startup: [{ name: 'boot' }],
  falling: [{ name: 'done' }],
  counted: [{ name: 'done' }, { name: 'knock0', delay: 0.9, place: 'corridor', pan: 0.42, gain: 0.7 }],
  logread: [{ name: 'done', rate: 0.9 }, { name: 'logOpen', delay: 0.2, place: 'room' }],
  shared: [{ name: 'done' }, { name: 'heater', delay: 0.1, pan: 0.4, place: 'corridor' }, { name: 'success', delay: 0.5, rate: 0.75, gain: 0.5 }],
  open: [{ name: 'done' }, { name: 'lineOpen', delay: 0.15 }],
  valve: [{ name: 'done' }, { name: 'valve', delay: 0.15, pan: 0.35, place: 'room' }],
  reveal: [{ name: 'done' }, { name: 'success', delay: 0.5 }],
  scanned: [{ name: 'done' }],
  warming: [{ name: 'done' }, { name: 'heater', delay: 0.1, pan: -0.2, place: 'room' }, { name: 'success', delay: 0.5, rate: 0.89, gain: 0.7 }],
  answer: [{ name: 'done', rate: 0.84 }],
  ending: [{ name: 'done', rate: 0.75, gain: 0.7 }],
  breach: [{ name: 'done' }, { name: 'start', delay: 0.1, gain: 0.6 }],
  held: [{ name: 'done' }, { name: 'valve', delay: 0.1, pan: 0.35, place: 'room' }, { name: 'success', delay: 0.5, gain: 0.7 }],
  truth: [{ name: 'done', rate: 0.9 }, { name: 'logOpen', delay: 0.2, place: 'room' }],
  answered: [{ name: 'done' }, { name: 'lineOpen', delay: 0.15 }, { name: 'success', delay: 0.6, gain: 0.8 }],
  jammed: [{ name: 'done' }, { name: 'bolt', delay: 0.2, pan: 0.25, place: 'corridor', gain: 0.7 }],
  slide: [{ name: 'done' }],
  inside: [{ name: 'done' }, { name: 'success', delay: 1.6, rate: 0.89, gain: 0.7 }],
  dawn: [{ name: 'done', rate: 0.84 }, { name: 'success', delay: 0.4, rate: 0.75, gain: 0.7 }],
  shut: [{ name: 'done', rate: 0.75 }, { name: 'boltStuck', delay: 0.2, pan: 0.25, place: 'corridor' }],
  alone: [{ name: 'done', rate: 0.67, gain: 0.6 }],
};

const CUES: Record<string, (n: number) => Shot[]> = {
  hull: () => [{ name: 'groan', gain: 1.1, pan: 0.35, place: 'corridor' }, { name: 'creak2', gain: 0.8, pan: 0.3, place: 'corridor', delay: 0.8 }],
  doorOpen: () => [{ name: 'doorSlide', gain: 1.1, pan: 0.25, place: 'corridor' }, { name: 'reveal', gain: 0.8, pan: 0.2, place: 'room', delay: 0.5 }],
  doorShut: () => [{ name: 'doorShut', gain: 1.1, pan: 0.25, place: 'corridor' }],
  rescue: () => [{ name: 'lifeSign', gain: 0.9 }, { name: 'start', gain: 0.8, delay: 0.2 }],
  stall: () => [{ name: 'powerDown', gain: 0.45, rate: 1.3, place: 'room' }, { name: 'boltStuck', gain: 0.35, rate: 1.2, place: 'room', delay: 0.2 }],
  wakeUp: () => [{ name: 'wakeUp' }],
  corridor: () => [{ name: 'reveal', pan: 0.3, place: 'room' }],
  airLoss: () => [{ name: 'airLoss', pan: 0.35, place: 'room' }, { name: 'alert', delay: 0.9, place: 'corridor', pan: 0.3 }],
  lifeSign: () => [{ name: 'lifeSign' }, { name: 'reveal', gain: 0.8, pan: 0.3, place: 'room', delay: 0.2 }],
  breath: () => [{ name: 'breath', pan: 0.4, place: 'corridor', gain: 1.3 }, { name: 'column', pan: 0.35, delay: 0.05 }],
  scan: () => [{ name: 'scan', pan: 0.3, place: 'corridor' }],
  knock: (n) => [{ name: `knock${n % 3}`, pan: 0.42, place: 'corridor', gain: 0.75 }],
  heatOff: () => [{ name: 'powerDown', gain: 0.8 }],
  note: () => [{ name: 'creak1', gain: 0.6, place: 'room' }],
  powerDip: () => [{ name: 'powerDown', rate: 1.15 }],
  silence: () => [{ name: 'powerDown', gain: 0.55, rate: 0.7 }],
  door: () => [{ name: 'ending', gain: 0.9 }],
  bolt: () => [{ name: 'bolt', pan: 0.25, place: 'corridor' }],
  boltStuck: () => [{ name: 'boltStuck', pan: 0.25, place: 'corridor', gain: 0.8 }],
  lightsOut: () => [{ name: 'lampOff', gain: 1.2, rate: 0.7 }],
};
