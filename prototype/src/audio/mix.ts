// Decides what should be heard at each moment. Pure, like atmosphere.ts: the
// player in soundscape.ts only carries it out.
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';

/** The room's own values, so sound follows the same machines and lamps. */
export interface RoomState { fan: number; frost: number; cor1: number; cor2: number; cor3: number; cor4: number }

export type LoopName = 'drone' | 'vent' | 'wind' | 'line' | 'tension';
export type Levels = Record<LoopName, number> & { ventRate: number; tensionRate: number };

/** Where a sound comes from. */
export type Place = 'near' | 'room' | 'corridor';
export interface Shot { name: string; gain?: number; rate?: number; pan?: number; place?: Place; delay?: number }

const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function levels(s: ChapterSnapshot, room: RoomState, menuOpen: boolean): Levels {
  const g = s.game, playing = s.kind === 'challenge' && g.phase === 'active', lost = s.kind === 'challenge' && g.phase === 'failure';
  const danger = playing && g.timed ? 1 - g.timeLeft : 0;
  const out: Levels = {
    drone: 0.55, vent: 0.75 * clamp(room.fan / 1.2), wind: 0.10 + 0.75 * room.frost, line: 0, tension: 0.9 * clamp((danger - 0.35) / 0.5) ** 1.5,
    ventRate: 0.70 + 0.34 * room.fan, tensionRate: 1 + 0.22 * clamp((danger - 0.5) * 2),
  };
  if (s.id === 'contact' || s.id === 'answer' || s.id === 'line') { out.line = 0.7; out.drone = 0.35; out.tension *= 0.7; }
  if (s.id === 'line') { out.line = 0.8 * (1 - 0.4 * danger); out.drone = 0.35 * (1 - 0.6 * danger); }
  if (lost) { out.drone = 0.30; out.vent = 0; out.tension = 0; out.line = 0; }
  // The quietest moment of the chapter, so that eight key presses can be heard.
  if (s.id === 'ending') Object.assign(out, { drone: 0.12, vent: 0, wind: 0.14, line: s.ms < 17_000 ? 0.10 : 0 });
  if (s.kind === 'end') Object.assign(out, { drone: 0.16, vent: 0, wind: 0.10, line: 0 });
  if (s.kind === 'title') Object.assign(out, { drone: 0.5, vent: 0.12, wind: 0.22 });
  if (menuOpen || s.paused) for (const k of ['drone', 'vent', 'wind', 'line', 'tension'] as const) out[k] *= k === 'tension' ? 0 : 0.3;
  return out;
}

/** The sounds for one event. `n` counts events, for picking between takes. */
export function shots(e: ChapterEvent, s: ChapterSnapshot, n: number): Shot[] {
  const g = s.game;
  if (typeof e === 'object') {
    switch (e.do) {
      case 'line': return s.id === 'warming' && e.slot === 2 && e.at > 3000 ? [{ name: 'tick', gain: 1.2 }] : [{ name: 'line' }];
      case 'message': return [{ name: 'boot', gain: 0.35, rate: 0.8 }];
      case 'key': return e.char === ' ' ? [{ name: `ghost${n % 3}`, gain: 0.8, rate: 0.85, place: 'room' }] : [{ name: `ghost${n % 3}`, place: 'room' }];
      case 'clear': return [{ name: 'tick', gain: 0.6, rate: 0.7 }];
      case 'cue': return CUES[e.name]?.(n) ?? [];
    }
  }
  switch (e) {
    case 'charAccepted': {
      const pan = -0.12 + 0.24 * ((g.index * 7) % 5) / 4;
      // The tone climbs with an unbroken run, then stays: a streak you can hear.
      return [{ name: `key${n % 8}`, pan }, { name: 'good', rate: 2 ** (Math.min(g.streak, 12) / 24) }];
    }
    case 'charRejected': return [{ name: `key${n % 8}`, gain: 0.8, rate: 0.85 }, { name: 'bad' }];
    case 'commandDone': return [{ name: 'done' }];
    case 'activated': return s.id === 'wake' ? [] : [{ name: 'boot', gain: g.attempts > 1 ? 0.6 : 0.8 }];
    case 'stageChanged': return g.stage === 'calm' ? [] : [{ name: g.stage }];
    case 'failed': return [{ name: 'fail' }, ...(s.id === 'scan' ? [{ name: 'knock1', delay: 1.5, place: 'corridor' as const, gain: 0.8 }] : s.id === 'contact' ? [0, 1, 2].map((k) => ({ name: `knock${k}`, delay: 1.4 + k * 0.62, place: 'corridor' as const, gain: 0.8 })) : [])];
    case 'succeeded': return SUCCESS[s.id] ?? [{ name: 'done' }];
    case 'countdown': return [{ name: 'move', gain: 0.8 }];
    case 'stepStarted': return s.id === 'opening' ? [{ name: 'powerDown', gain: 0.35, rate: 0.8 }] : [];
    default: return [];
  }
}

// Success is announced after the next step has begun, so these are keyed by it.
const SUCCESS: Record<string, Shot[]> = {
  startup: [{ name: 'boot' }],
  reveal: [{ name: 'done' }, { name: 'valve', delay: 0.15, pan: 0.35, place: 'room' }, { name: 'success', delay: 0.5 }],
  scanned: [{ name: 'done' }],
  warming: [{ name: 'done' }, { name: 'heater', delay: 0.1, pan: -0.2, place: 'room' }, { name: 'success', delay: 0.5, rate: 0.89, gain: 0.7 }],
  answer: [{ name: 'done', rate: 0.84 }],
  ending: [{ name: 'done', rate: 0.75, gain: 0.7 }],
};

const CUES: Record<string, (n: number) => Shot[]> = {
  breath: () => [{ name: 'breath', pan: 0.4, place: 'corridor', gain: 1.3 }],
  scan: () => [{ name: 'scan', pan: 0.3, place: 'corridor' }],
  knock: (n) => [{ name: `knock${n % 3}`, pan: 0.42, place: 'corridor' }],
  heatOff: () => [{ name: 'powerDown', gain: 0.8 }],
  note: () => [{ name: 'creak1', gain: 0.6, place: 'room' }],
  powerDip: () => [{ name: 'powerDown', rate: 1.15 }],
  silence: () => [{ name: 'powerDown', gain: 0.55, rate: 0.7 }],
  door: () => [{ name: 'ending', gain: 0.9 }],
  bolt: () => [{ name: 'bolt', pan: 0.25, place: 'corridor' }],
  boltStuck: () => [{ name: 'boltStuck', pan: 0.25, place: 'corridor', gain: 0.8 }],
  lightsOut: () => [{ name: 'lampOff', gain: 1.2, rate: 0.7 }],
};
