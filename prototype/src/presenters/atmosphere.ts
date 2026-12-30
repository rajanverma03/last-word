// Decides how the room looks at each moment of the chapter: light, machines,
// cold and the camera. It reads the chapter and returns targets; room.as eases
// toward them. Pure, so every mood can be tested without a renderer.
import { AWAKENING, ENDING } from '../content/awakening.ts';
import { ALONE_DARK, DAWN_DARK, DOOR } from '../content/deck04.ts';
import type { ChapterSnapshot } from '../core/chapter.ts';

/** 0 is off and 1 is the normal full value, unless a line says otherwise. */
export interface Atmosphere {
  /** `danger` shows on the oxygen column, so only the oxygen challenge uses all of it. */
  emergency: number; beacon: number; over: number; warmth: number; screenLight: number;
  fan: number; fanLight: number; level: number; frost: number; glass: number; chill: number;
  door: number; back: number; health: number; danger: number; alarm: number; lost: number;
  /** Corridor lamps, nearest the player first. The last one hangs at the door. */
  cor1: number; cor2: number; cor3: number; cor4: number;
  /** Camera turn in radians, and magnification. */
  yaw: number; pitch: number; zoom: number;
  /** How quickly the view turns. Very high means a cut. */
  lookRate: number;
  bolt1: number; bolt2: number;
  /** How far the leaves of the Deck 04 door are apart. */
  open: number; fade: number; card: number;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** When a cue happens in a story step, in ms. */
function cueAt(id: string, name: string, nth = 0): number {
  const step = AWAKENING.find((s) => s.id === id);
  const found = step?.kind === 'story' ? step.entries.filter((e) => e.do === 'cue' && e.name === name)[nth] : undefined;
  if (!found) throw new Error(`No cue ${name} in ${id}`);
  return found.at;
}
const BREATHS = [0, 1, 2].map((n) => cueAt('reveal', 'breath', n));
const HEAT_OFF = cueAt('counted', 'heatOff'), NOTE = cueAt('answer', 'note'), DIP = cueAt('shared', 'powerDip'), CORRIDOR = cueAt('falling', 'corridor'), AIR_LOSS = cueAt('falling', 'airLoss'), LINE_CLEAR = 3000, SILENCE = cueAt('ending', 'silence');

/** Air left after the second set of lungs has been noticed. */
const SHARED = 0.76;
const LOOK_DOOR = { yaw: 0.10, pitch: 0.035 };

function asleep(): Atmosphere {
  return {
    emergency: 0.42, beacon: 0, over: 0.05, warmth: 0, screenLight: 0.55, fan: 0.35, fanLight: 0.35, level: 1, frost: 0.10, glass: 0, chill: 0.15,
    door: 0.05, back: 0.25, health: 0, danger: 0, alarm: 0, lost: 0, cor1: 0.55, cor2: 0.8, cor3: 0.8, cor4: 0.8,
    yaw: 0, pitch: 0, zoom: 1, lookRate: 0.9, bolt1: 0, bolt2: 0, open: 0, fade: 1, card: 0,
  };
}
const corridor = (a: Atmosphere, l1: number, l2 = l1, l3 = l1, l4 = l1) => { a.cor1 = l1; a.cor2 = l2; a.cor3 = l3; a.cor4 = l4; };

/** Light dies from the door toward the player, one lamp at a time. */
function corridorDies(a: Atmosphere, danger: number, full = 0.8): void {
  const on = (i: number) => 1 - smooth(0.75 - i * 0.2, 0.83 - i * 0.2, danger);
  corridor(a, on(0) * full, on(1) * full, on(2) * full, on(3) * full);
}

type Mood = (a: Atmosphere, s: ChapterSnapshot, t: { ms: number; danger: number; tense: number; critical: number; done: number; lost: boolean }) => void;

const MOODS: Record<string, Mood> = {
  title(a) { a.card = 1; a.fade = 0.30; a.screenLight = 0.22; a.back = 0.12; a.emergency = 0.5; },
  // Black, then a glow from the window, then the words.
  opening(a, _s, { ms }) { dark(a); a.fade = smooth(400, 3000, ms) * 0.9 + 0.1; a.screenLight = ms < 3200 ? 0.05 : 0.62; },
  // Each letter gives the room back one thing: screen, keyboard, lamp, corridor.
  wake(a, _s, { done }) {
    dark(a);
    a.screenLight = done >= 0.25 ? 1 : 0.62;
    a.back = done >= 0.5 ? 0.5 : 0.10;
    a.emergency = done >= 0.75 ? 0.5 : 0.10;
    if (done >= 1) corridor(a, 0.40, 0);
  },
  startup(a, _s, { ms }) {
    a.screenLight = 1; a.back = 0.5; a.emergency = 0.55;
    a.over = 0.42 * smooth(700, 1800, ms); a.fan = mix(0.2, 0.75, smooth(600, 2000, ms)); a.fanLight = 0.85 * smooth(600, 1400, ms);
    a.level = 1; corridor(a, 0.40, 0);
  },
  // The word walks down the corridor, and the last letter lights the door.
  lights(a, _s, { done }) {
    a.back = 0.5; a.emergency = 0.45; a.over = 0.42; a.fan = 0.75; a.fanLight = 0.85;
    const on = (at: number) => (done >= at ? 1.0 : 0);
    corridor(a, Math.max(0.40, on(2 / 9)), on(4 / 9), on(6 / 9), on(1)); a.door = done >= 1 ? 1.2 : 0;
  },
  falling(a, _s, { ms }) {
    const loss = smooth(AIR_LOSS, AIR_LOSS + 1600, ms);
    a.back = 0.5; a.emergency = mix(0.45, 0.55, loss); a.over = 0.42 * (1 - 0.25 * loss); a.fan = mix(0.75, 0.45, loss); a.fanLight = mix(0.85, 0.6, loss); a.level = 1 - 0.04 * loss;
    corridor(a, 0.8, 0.8, 0.8, 1.0 - 0.3 * loss); a.door = 1.4 * (1 - 0.8 * loss);
    if (ms >= CORRIDOR && ms < AIR_LOSS - 300) look(a, 0.20, 0.06, 1.35, 1.1);
  },
  oxygen(a, s, { danger, tense, critical, lost }) {
    a.emergency = 0.55 + 0.40 * tense + 0.10 * critical;
    a.beacon = critical * 0.75;
    a.over = 0.42 - 0.26 * tense - 0.13 * critical;
    a.fan = 0.75 - 0.72 * smooth(0.1, 0.95, danger);
    a.fanLight = 0.85 - 0.70 * danger;
    a.level = s.game.timed ? 1 - danger : 1;
    a.frost = 0.10 + 0.55 * danger;
    a.chill = 0.15 + 0.35 * danger;
    corridorDies(a, danger);
    if (lost) { a.level = 0; a.fan = 0; a.fanLight = 0.02; }
  },
  // Air is there, but nothing moves it.
  valve(a, _s, { ms }) {
    a.over = 0.24; a.emergency = 0.45; a.fan = 0.5 * (1 - smooth(900, 2000, ms)); a.fanLight = 0.4; a.level = 0.18; a.frost = 0.35; a.chill = 0.3; a.back = 0.5; corridor(a, 0.5, 0.2, 0, 0);
  },
  // Every letter turns the fan and lifts the column. Time pulls it down again.
  pump(a, s, { danger, critical, lost }) {
    const air = overall(s);
    a.level = lost ? 0 : clamp(0.18 + 0.80 * air - 0.16 * danger * (1 - air)); a.fan = lost ? 0 : 0.05 + 1.35 * air; a.fanLight = 0.3 + 0.9 * air;
    a.over = 0.22 + 0.35 * air; a.emergency = 0.5 - 0.3 * air + 0.3 * critical; a.beacon = critical * 0.5; a.frost = 0.40 - 0.3 * air + 0.2 * danger; a.chill = 0.35 * (1 - air);
    corridor(a, 0.5 + 0.4 * air, 0.2 + 0.6 * smooth(0.2, 0.5, air), 0.7 * smooth(0.45, 0.75, air), 0.7 * smooth(0.7, 1, air));
  },
  reveal(a, _s, { ms }) {
    const t = ms / 1000;
    a.emergency = 0.05; a.over = smooth(0.5, 1.6, t) * 1.1; a.health = 1; a.chill = 0; a.frost = 0.04;
    a.fan = 1.5; a.fanLight = 1.3; a.door = smooth(1.9, 2.9, t) * 1.7;
    const on = (i: number) => smooth(0.9 + i * 0.4, 1.3 + i * 0.4, t) * 1.25;
    corridor(a, on(0), on(1), on(2), on(3));
    // Someone else is breathing: every breath takes two bites out of the column.
    let level = mix(0.98, 1, smooth(0.2, 1.5, t));
    for (const at of BREATHS) for (const late of [0, 330]) if (ms >= at + late) level -= (1 - SHARED) / 6;
    a.level = level;
    if (ms > 1500 && ms < BREATHS[0]! - 500) look(a, LOOK_DOOR.yaw, LOOK_DOOR.pitch, 1.06);
  },
  // The scan walks down the corridor: one lamp for each finished word.
  scan(a, s, { danger, tense, critical, lost }) {
    const words = wordsDone(s);
    a.over = 0.62 - 0.30 * danger; a.health = 0.6; a.emergency = 0.10 + 0.22 * tense + 0.2 * critical; a.beacon = critical * 0.4;
    a.fan = 0.95; a.fanLight = 0.9; a.level = SHARED - 0.05 * danger; a.door = 0.25;
    corridor(a, words > 0 ? 1.25 : 0.06, words > 1 ? 1.25 : 0.05, words > 2 ? 1.25 : 0.04, 0.04);
    if (lost) { corridor(a, 0); a.door = 0; }
  },
  scanned(a, _s, { ms }) {
    a.over = 0.62; a.health = 0.6; a.emergency = 0.08; a.fan = 0.95; a.fanLight = 0.9; a.level = SHARED - 0.04; a.door = 1.7;
    corridor(a, 0.9, 1.0, 1.15, 1.3);
    if (ms < 3400) look(a, 0.15, 0.05, 1.12);
  },
  // Everything goes quiet, so that the door can be heard.
  knocks(a, _s, { ms }) {
    const hush = smooth(200, 1700, ms);
    a.over = mix(0.62, 0.22, hush); a.health = 0.4; a.emergency = 0.06; a.fan = mix(0.95, 0.35, hush); a.fanLight = 0.5; a.level = SHARED - 0.04; a.door = 1.5; a.back = 0.35;
    corridor(a, 0.35, 0.45, 0.7, 1.2);
    if (ms > 900 && ms < 7600) look(a, 0.13, 0.04, 1.10);
  },
  count(a, _s, { done }) {
    a.over = 0.22; a.health = 0.4; a.emergency = 0.06; a.fan = 0.35; a.fanLight = 0.5; a.level = SHARED - 0.04; a.door = 1.3 + 0.5 * done; a.back = 0.5;
    corridor(a, 0.35, 0.45, 0.7, 1.2);
  },
  counted(a, _s, { ms }) {
    a.over = 0.45; a.health = 0.6; a.emergency = 0.08; a.fan = 0.8; a.fanLight = 0.8; a.level = SHARED - 0.05; a.door = 1.7; corridor(a, 0.6, 0.7, 0.9, 1.2);
    if (ms >= HEAT_OFF) { a.over = 0.30; a.health = 0; a.fan = 0.3; a.fanLight = 0.4; a.chill = 0.4; a.frost = 0.28; a.door = 0.6; corridor(a, 0.4, 0.4, 0.5, 0.6); }
  },
  // Cold tells the time here, not red light.
  heat(a, _s, { danger, critical, lost }) {
    a.over = 0.40 - 0.18 * danger; a.emergency = 0.10 + 0.14 * critical; a.back = 0.45;
    a.frost = 0.30 + 0.62 * danger; a.glass = smooth(0.15, 0.95, danger); a.chill = 0.40 + 0.55 * danger;
    a.fan = 0.45 - 0.30 * danger; a.fanLight = 0.5 - 0.25 * danger; a.level = SHARED - 0.06; a.door = 0.5;
    corridor(a, 0.42 - 0.2 * danger, 0.42 - 0.25 * danger, 0.45, 0.5);
    if (lost) { a.frost = 1; a.glass = 1; a.over = 0.05; }
  },
  warming(a, _s, { ms }) {
    const quiet = smooth(7600, 9000, ms), up = smooth(300, 2200, ms);
    a.over = mix(0.3, 1.0, up) * (1 - 0.72 * quiet); a.warmth = up * (1 - 0.35 * quiet); a.health = 0.8 * up; a.emergency = 0.05;
    a.frost = mix(0.6, 0.14, up); a.glass = 1 - up; a.chill = mix(0.6, 0, up) + 0.15 * quiet;
    a.fan = mix(0.3, 0.9, up) * (1 - 0.5 * quiet); a.fanLight = mix(0.4, 0.9, up); a.level = SHARED - 0.08;
    // What warms this deck is taken from the other one: the far lamps give out.
    const cost = smooth(2500, 5900, ms);
    a.door = 0.9 * (1 - 0.85 * cost); corridor(a, 0.75 - 0.4 * quiet, 0.7 * (1 - 0.6 * cost), 0.7 * (1 - 0.85 * cost), 0.7 * (1 - cost));
    a.back = 0.5 - 0.2 * quiet;
  },
  contact(a, _s, { danger, done, lost }) {
    a.over = 0.26 - 0.10 * danger; a.warmth = 0.6; a.emergency = 0.05; a.frost = 0.18; a.chill = 0.15 + 0.2 * danger; a.back = 0.32;
    a.fan = 0.42; a.fanLight = 0.5; a.level = SHARED - 0.10;
    a.door = 0.15 + 1.45 * done;
    corridor(a, 0.30, 0.22, 0.12, 0.06 + 0.5 * done);
    if (lost) { a.door = 0.05; corridor(a, 0.2, 0.1, 0.05, 0); }
  },
  answer(a, _s, { ms }) {
    a.over = 0.26; a.warmth = 0.6; a.emergency = 0.05; a.frost = 0.2; a.chill = 0.15; a.back = 0.32; a.fan = 0.42; a.fanLight = 0.5; a.level = SHARED - 0.11; a.door = 1.3;
    corridor(a, 0.30, 0.22, 0.2, 0.55);
    if (ms >= NOTE && ms < NOTE + 2900) { look(a, 0.30, -0.20, 1.45, 1.7); a.over = 0.42; }
    else if (ms >= NOTE) a.lookRate = 1.7;
  },
  log(a) { quiet(a); a.over = 0.34; },
  // Reading someone else's words: the room steps back.
  logread(a, _s, { ms }) {
    quiet(a); const near = smooth(3500, 6000, ms);
    a.over = 0.30 * (1 - 0.6 * near); a.back = 0.32 - 0.12 * near; a.fan = 0.42 - 0.2 * near; a.door = 1.0 - 0.6 * near;
    if (ms > 3700 && ms < 13_800) look(a, 0, 0.012, 1.16, 0.35);
  },
  // Each word sends some of this room's warmth away and lights the far door.
  share(a, _s, { done }) {
    quiet(a); a.warmth = 0.7 * (1 - done); a.over = 0.40 - 0.18 * done; a.frost = 0.20 + 0.25 * done; a.chill = 0.15 + 0.45 * done; a.glass = 0.25 * done;
    corridor(a, 0.55 - 0.25 * done, 0.35 + 0.1 * done, 0.2 + 0.5 * done, 0.1 + 0.9 * done); a.door = 0.3 + 1.2 * done; a.back = 0.5;
  },
  shared(a, _s, { ms }) {
    quiet(a); const cost = smooth(2300, 5900, ms);
    a.warmth = 0; a.over = 0.24 - 0.08 * cost; a.frost = 0.45 + 0.2 * cost; a.glass = 0.25 + 0.4 * cost; a.chill = 0.6 + 0.3 * cost; corridor(a, 0.3, 0.45, 0.7, 1.0); a.door = 1.5;
    if (ms >= DIP) { a.over = 0.12; a.fan = 0.2; a.fanLight = 0.2; a.screenLight = 0.7; a.emergency = 0.35; a.door = 0.7; corridor(a, 0.3, 0.3, 0.4, 0.5); }
  },
  // The room gives its power to the line. Whichever is further on, the typing or
  // the clock, switches the next thing off.
  line(a, s, { danger, critical, lost }) {
    const given = Math.max(overall(s), danger), on = (at: number) => 1 - smooth(at - 0.04, at + 0.04, given);
    a.warmth = 0.4; a.health = 0; a.level = SHARED - 0.12; a.frost = 0.22 + 0.2 * danger; a.chill = 0.25 + 0.35 * danger; a.back = 0.55;
    corridor(a, 0.55 * on(0.56), 0.55 * on(0.40), 0.55 * on(0.24), 0.55 * on(0.10));
    a.fan = 0.5 * on(0.68); a.fanLight = 0.6 * on(0.68); a.over = 0.30 * on(0.80); a.emergency = 0.24 * on(0.92) + 0.18 * critical; a.door = 0.7 * on(0.10);
    if (lost) { a.screenLight = 0.45; a.fan = 0; a.fanLight = 0; a.over = 0; corridor(a, 0); a.emergency = 0.12; }
  },
  open(a, _s, { ms }) {
    given(a); a.door = ms < LINE_CLEAR ? 0.9 : 0.5;
    if (ms > 900 && ms < LINE_CLEAR) look(a, 0.08, 0.02, 1.05);
  },
  // The door lamp is as strong as the line.
  hold(a, s, { lost }) {
    given(a); const strength = s.game.timed ? s.game.timeLeft : 1;
    a.door = 0.15 + 1.6 * strength; a.cor4 = 0.7 * strength; a.back = 0.55; a.screenLight = 0.72 + 0.28 * strength; a.frost = 0.42 - 0.12 * strength;
    if (lost) { a.door = 0; a.cor4 = 0; a.screenLight = 0.45; }
  },
  ending(a, _s, { ms }) {
    a.emergency = 0; a.over = 0; a.fan = 0; a.fanLight = 0; a.frost = 0.3; a.chill = 0.5; a.level = SHARED - 0.13; corridor(a, 0); a.door = 0; a.back = 0.42;
    a.screenLight = ms < SILENCE ? 1 : 0.95;
    if (ms >= ENDING.door) { a.door = 2.0; a.cor4 = 0.75; a.cor3 = 0.12; a.screenLight = 0.6; a.back = 0.12; look(a, 0.498, 0.135, 2.7, 1.1); }
    if (ms >= ENDING.bolt) a.bolt1 = 1;
    if (ms >= ENDING.second) a.bolt2 = 0.32;
    if (ms >= ENDING.dark) { a.fade = 0; a.door = 0; a.cor4 = 0; a.screenLight = 0; }
  },
  end(a) { MOODS.ending!(a, undefined as never, { ms: 1e9, danger: 0, tense: 0, critical: 0, done: 0, lost: false }); a.card = 1; a.lookRate = 60; },

  // ---- Chapter 02 ----
  // It begins where the first chapter went dark: at the door, with one bolt left.
  cell(a, _s, { ms }) {
    after(a); dark(a); a.fade = smooth(300, 2400, ms); a.screenLight = ms < 2700 ? 0.05 : 0.8; a.level = 0.60;
    a.door = 1.1 * smooth(300, 1500, ms); a.cor4 = 0.3;
    if (ms < 5600 || ms < 100) { if (ms < 2300) look(a, DOOR_LOOK.yaw, DOOR_LOOK.pitch, DOOR_LOOK.zoom, 60); else look(a, 0, 0, 1, 1.2); }
  },
  power(a, _s, { done }) {
    after(a); dark(a); a.level = 0.60; a.door = 0.6; a.back = 0.3 + 0.2 * done; a.screenLight = 0.85 + 0.15 * done; a.fan = 0.05 + 0.6 * done; a.fanLight = 0.7 * done;
    a.emergency = 0.10 + 0.35 * done; a.over = done >= 0.7 ? 0.42 : 0.05; corridor(a, done >= 0.33 ? 0.8 : 0, done >= 0.55 ? 0.8 : 0, done >= 0.75 ? 0.8 : 0, done >= 1 ? 1 : 0.2);
  },
  breach(a, _s, { ms }) {
    after(a); lit(a); const loss = smooth(7300, 9000, ms); a.level = 0.60 - 0.10 * loss; a.door = 1.4; a.frost = 0.2 + 0.2 * loss; a.emergency = 0.2 + 0.3 * loss;
    if (ms > 2000 && ms < 6600) look(a, 0.20, 0.06, 1.35, 1.1);
  },
  // The column falls until a vent is shut. Each one that shuts gives the room its breath back.
  vents(a, s, { danger, critical, lost }) {
    after(a); lit(a); const air = overall(s);
    a.level = lost ? 0.05 : 0.50 - 0.34 * danger * (1 - 0.6 * air); a.frost = 0.40 + 0.45 * danger - 0.25 * air; a.chill = 0.2 + 0.5 * danger; a.emergency = 0.45 + 0.35 * danger; a.beacon = critical * 0.6;
    a.over = 0.40 - 0.2 * danger; a.fan = 1.5 - 1.1 * air; a.fanLight = 0.6; corridor(a, 0.7, 0.6, 0.5 * (1 - danger), 0.4 * (1 - danger));
  },
  held(a, _s, { ms }) {
    after(a); lit(a); const hush = smooth(4600, 6000, ms); a.health = 0.7 * (1 - hush); a.over = mix(0.7, 0.26, hush); a.level = 0.48; a.back = 0.35; a.door = mix(0.7, 1.4, hush); a.fan = mix(0.8, 0.35, hush); corridor(a, 0.4, 0.4, 0.4, 0.7);
  },
  ask(a, _s, { danger, done, lost }) {
    after(a); near(a); a.over = 0.26 - 0.1 * danger; a.door = 0.4 + 1.2 * done; a.chill = 0.15 + 0.25 * danger;
    if (lost) { a.door = 0.05; corridor(a, 0.2, 0.1, 0.05, 0); }
  },
  readit(a, _s, { ms }) {
    after(a); near(a);
    if (ms >= 6000 && ms < 8700) { look(a, 0.36, -0.30, 2.3, 1.7); a.over = 0.55; } else if (ms >= 6000) a.lookRate = 1.7;
  },
  repair(a, _s, { done }) { after(a); near(a); a.over = 0.40; a.back = 0.4 + 0.2 * done; a.door = 0.6 + 0.8 * done; },
  // Their words come closer and the room falls away, until the ship speaks again.
  truth(a, _s, { ms }) {
    after(a); near(a); const close = smooth(2600, 5000, ms) * (1 - smooth(13_900, 14_300, ms));
    a.over = 0.32 * (1 - 0.7 * close); a.back = 0.32 - 0.14 * close; a.fan = 0.42 - 0.25 * close; a.door = 1.0 - 0.4 * close;
    if (ms > 2800 && ms < 13_700) look(a, 0, 0.012, 1.16, 0.35);
    if (ms >= 17_800) { a.over = 0.10; a.door = 1.6; corridor(a, 0.05, 0.1, 0.3, 0.9); }
  },
  memory(a, _s, { done }) { after(a); near(a); a.over = 0.10 + 0.2 * done; a.warmth = 0.7 * done; a.door = 1.6; corridor(a, 0.1, 0.15, 0.3, 0.9); },
  forgiven(a, _s, { ms }) { after(a); near(a); a.warmth = 0.8; a.door = 1.4; if (ms >= 7700) { a.over = 0.10; a.fan = 0.15; a.fanLight = 0.2; a.emergency = 0.35; corridor(a, 0.2, 0.1, 0, 0.3); } },
  // The call takes the last of the cell. The column of light in the corridor is what is left.
  call(a, s, { danger, critical, lost }) {
    after(a); near(a); const sent = overall(s);
    a.over = 0.22 * (1 - danger); a.emergency = 0.22 + 0.25 * critical; a.fan = 0.3 * (1 - danger); a.fanLight = 0.3 * (1 - danger); a.door = 0.6 + 1.0 * sent; a.back = 0.55; corridor(a, 0.5 * (1 - danger), 0.4 * (1 - danger), 0.3, 0.3 + 0.7 * sent);
    if (lost) { a.over = 0; a.fan = 0; corridor(a, 0); a.screenLight = 0.5; }
  },
  answered(a, _s, { ms }) { after(a); near(a); const joy = smooth(300, 1800, ms) * (1 - smooth(4600, 6200, ms)); a.health = joy; a.over = 0.22 + 0.6 * joy; a.fan = 0.4 + 0.6 * joy; a.level = 0.46; corridor(a, 0.3 + 0.6 * joy, 0.3 + 0.6 * joy, 0.3 + 0.6 * joy, 0.7); a.door = 1.4; },
  // Nothing hurries this one. The room waits.
  choice(a, s) { after(a); near(a); a.fan = 0.2; a.over = 0.24; a.back = 0.4; a.level = 0.46; corridor(a, 0.15, 0.2, 0.4, 0.8); a.door = 1.6; if (!s.game.or && s.game.picked) { a.door = 0.7; a.cor4 = 0.3; } },
  jammed(a, _s, { ms }) { after(a); near(a); a.door = 1.9; corridor(a, 0.3, 0.5, 0.8, 1.2); a.emergency = 0.15; if (ms > 700) look(a, DOOR_LOOK.yaw, DOOR_LOOK.pitch, DOOR_LOOK.zoom, 1.6); if (ms > 3500) look(a, 0, 0, 1, 2.2); },
  lever(a, s, { danger, critical, lost }) {
    after(a); near(a); const free = overall(s); a.door = 1.4 + 0.5 * free; a.bolt2 = lost ? 0.32 : 0.32 + 0.5 * free; a.emergency = 0.25 + 0.3 * danger; a.beacon = critical * 0.4; a.level = 0.46; corridor(a, 0.3 + 0.3 * free, 0.4 + 0.4 * free, 0.6 + 0.4 * free, 0.8 + 0.4 * free);
  },
  slide(a, _s, { ms }) {
    after(a); near(a); a.bolt2 = ms >= DOOR.bolt ? 1 : 0.82; a.open = ms >= DOOR.open ? 1 : 0; a.door = 1.6 - 1.2 * a.open; const dim = 1 - 0.75 * a.open; corridor(a, 0.3 * dim, 0.4 * dim, 0.5 * dim, 0.6 * dim); a.over *= 1 - 0.4 * a.open;
    const wind = smooth(DOOR.wind, DOOR.wind + 2500, ms); a.level = 0.46 - 0.10 * wind; a.frost = 0.25 + 0.4 * wind; a.chill = 0.2 + 0.5 * wind; a.fan = 0.4 + 1.6 * wind; a.emergency = 0.15 + 0.3 * wind;
    if (ms > 300 && ms < 7000) look(a, DOOR_LOOK.yaw, DOOR_LOOK.pitch, DOOR_LOOK.zoom, 1.6);
    if (ms >= 7000) a.lookRate = 1.6;
  },
  // Every letter pulls them a step nearer, and the open door pulls back.
  grip(a, s, { danger, lost }) {
    after(a); near(a); a.bolt2 = 1; a.open = lost ? 0.6 : 1; a.door = 0.4; a.level = 0.36 - 0.24 * danger; a.frost = 0.5 + 0.4 * danger; a.chill = 0.5 + 0.3 * danger; a.fan = 2; a.emergency = 0.3 + 0.4 * danger; a.back = 0.55;
    corridor(a, 0.12 + 0.3 * overall(s), 0.1, 0.1, 0.1); a.over = 0.18; if (lost) a.level = 0.04;
  },
  inside(a, _s, { ms }) {
    after(a); near(a); const calm = smooth(600, 3500, ms), hush = smooth(6600, 9000, ms); a.bolt2 = 1 - smooth(1200, 1800, ms); a.bolt1 = a.bolt2; a.level = 0.30; a.warmth = calm; a.over = mix(0.2, 0.75, calm) * (1 - 0.55 * hush); a.frost = 0.5 - 0.4 * calm; a.chill = 0.4 * (1 - calm); a.fan = 0.6; a.fanLight = 0.7; a.emergency = 0.03;
    a.door = 0.6; corridor(a, 0.7, 0.6, 0.5, 0.4); a.back = 0.45;
    if (ms > 200 && ms < 1500) look(a, 0.20, 0.06, 1.35, 60);
  },
  hello(a, _s, { done }) { after(a); near(a); a.bolt1 = a.bolt2 = 0; a.level = 0.30; a.warmth = 1; a.over = 0.34 + 0.5 * done; a.frost = 0.1; a.chill = 0; a.fan = 0.6; a.fanLight = 0.7; a.door = 0.5; corridor(a, 0.5 + 0.3 * done); a.back = 0.5 + 0.3 * done; },
  dawn(a, _s, { ms }) {
    after(a); near(a); a.bolt1 = a.bolt2 = 0; const low = 1 - smooth(5300, 6300, ms); a.level = 0.03 + 0.97 * (1 - low); a.warmth = 0.8; a.chill = 0.2 * low; a.frost = 0.15; a.over = mix(1.2, 0.25, low); a.health = 1 - low; a.fan = mix(1.5, 0.15, low); a.fanLight = mix(1.3, 0.2, low); a.emergency = 0.12 * low; a.door = 0.6; corridor(a, mix(1.25, 0.2, low));
    if (ms >= DAWN_DARK) a.fade = 0;
  },
  endHello(a) { after(a); a.bolt1 = a.bolt2 = 0; a.fade = 0; a.card = 1; a.lookRate = 60; },

  shut(a, _s, { ms }) { after(a); near(a); a.bolt2 = 0; a.bolt1 = 0; a.level = 0.46; const cold = smooth(3000, 6000, ms); a.over = 0.3 - 0.14 * cold; a.door = 1.4; corridor(a, 0.2, 0.3, 0.5, 0.8); if (ms > 900 && ms < 2800) look(a, 0.20, 0.06, 1.35, 1.6); },
  thanks(a, _s, { done }) { after(a); near(a); a.bolt1 = a.bolt2 = 0; a.over = 0.16; a.warmth = 0.5; a.level = 0.46; a.door = 1.4; a.back = 0.4 + 0.2 * done; corridor(a, 0.2, 0.3, 0.5, 0.8); },
  // The knocks slow down, and the far lamp with them.
  fading(a, _s, { ms }) { after(a); near(a); a.bolt1 = a.bolt2 = 0; const slow = smooth(1500, 7000, ms); a.over = 0.14; a.fan = 0.2; a.level = 0.46; a.door = 1.5 - 0.9 * slow; corridor(a, 0.2, 0.2, 0.35, 0.8 - 0.3 * slow); a.back = 0.3; if (ms > 900 && ms < 6800) look(a, 0.13, 0.04, 1.10); },
  // Each letter lets one more light go.
  goodbye(a, _s, { done }) { after(a); near(a); a.bolt1 = a.bolt2 = 0; const on = (at: number) => (done < at ? 1 : 0); a.over = 0.12; a.fan = 0.2; a.level = 0.46; a.back = 0.45; corridor(a, 0.4 * on(0.9), 0.4 * on(0.6), 0.45 * on(0.4), 0.5 * on(0.2)); a.door = 0.7 * (1 - done); },
  alone(a, _s, { ms }) {
    after(a); near(a); a.bolt1 = a.bolt2 = 0; const come = smooth(8000, 9600, ms); a.door = 0; corridor(a, 0.15 + 0.6 * come, 0.6 * come, 0.5 * come, 0); a.level = 0.44; a.over = 0.10 + 0.55 * come; a.health = 0.7 * come; a.fan = 0.25 + 0.6 * come; a.back = 0.2; a.chill = 0.35 * (1 - come);
    if (ms < 4200) look(a, 0.13, 0.04, 1.10, 0.4);
    if (ms >= ALONE_DARK) a.fade = 0;
  },
  endGoodbye(a) { after(a); a.bolt1 = a.bolt2 = 0; a.fade = 0; a.card = 1; a.lookRate = 60; },
};

const DOOR_LOOK = { yaw: 0.498, pitch: 0.135, zoom: 2.7 };
/** Steps whose picture is the point: reduced motion cuts to the view instead of leaving it out. */
const VIEWS = new Set(['ending', 'end', 'slide']);
/** What the first chapter left behind: one bolt open, the other jammed part of the way. */
function after(a: Atmosphere): void { a.bolt1 = 1; a.bolt2 = 0.32; }
/** The backup cell runs the station. */
function lit(a: Atmosphere): void {
  a.over = 0.42; a.emergency = 0.30; a.fan = 0.65; a.fanLight = 0.7; a.back = 0.5; a.level = 0.60; a.door = 1.0; corridor(a, 0.8, 0.8, 0.8, 1.0);
}
/** Two people talking: one lamp here, one lamp there. */
function near(a: Atmosphere): void { quiet(a); a.level = 0.47; }

function dark(a: Atmosphere): void {
  a.emergency = 0.05; a.over = 0; a.screenLight = 0.62; a.fan = 0.2; a.fanLight = 0.03; a.back = 0.04; a.door = 0; a.frost = 0.22; a.chill = 0.35;
  corridor(a, 0);
}
/** After the reply: one lamp, little air, somebody listening. */
function quiet(a: Atmosphere): void {
  a.over = 0.26; a.warmth = 0.6; a.emergency = 0.05; a.frost = 0.2; a.chill = 0.15; a.back = 0.32; a.fan = 0.42; a.fanLight = 0.5; a.level = SHARED - 0.11; a.door = 1.0;
  corridor(a, 0.30, 0.22, 0.2, 0.55);
}
/** Everything has been given to the line. Only the screen and the door are left. */
function given(a: Atmosphere): void {
  a.over = 0; a.emergency = 0.03; a.fan = 0; a.fanLight = 0; a.frost = 0.42; a.chill = 0.5; a.level = SHARED - 0.13; a.back = 0.45; corridor(a, 0, 0, 0.1, 0.45);
}
function look(a: Atmosphere, yaw: number, pitch: number, zoom: number, rate = 0.9): void {
  a.yaw = yaw; a.pitch = pitch; a.zoom = zoom; a.lookRate = rate;
}
function wordsDone(s: ChapterSnapshot): number {
  return Array.from(s.game.phrase).slice(0, s.game.index).filter((c) => c === ' ').length;
}
/** Progress through all the commands on this clock, 0 to 1. */
function overall(s: ChapterSnapshot): number {
  return (s.game.command + s.game.index / Math.max(1, Array.from(s.game.phrase).length)) / s.game.commands;
}

export function atmosphere(s: ChapterSnapshot, calm: boolean): Atmosphere {
  const a = asleep(), g = s.game, playing = s.kind === 'challenge';
  const lost = playing && g.phase === 'failure';
  const danger = playing && g.timed ? 1 - g.timeLeft : lost ? 1 : 0;
  const tense = smooth(0.40, 0.62, danger), critical = smooth(0.72, 0.86, danger);
  if (playing) { a.screenLight = 1; a.back = 0.5; a.danger = s.id === 'oxygen' ? danger : danger * 0.3; a.alarm = lost ? 0 : critical; }
  else if (s.kind === 'story') { a.screenLight = 1; a.back = 0.5; }
  MOODS[s.id]?.(a, s, { ms: s.ms, danger, tense, critical, done: playing ? g.index / Math.max(1, Array.from(g.phrase).length) : 0, lost });
  if (lost) {
    a.lost = 1; a.danger = s.id === 'oxygen' ? 1 : 0.3; a.back = 0.08; a.beacon = s.id === 'oxygen' ? 0.34 : 0.2; a.emergency = 0.16; a.over = 0; a.chill = Math.max(a.chill, 0.9); a.screenLight = Math.min(a.screenLight, 0.85);
    if (!['line', 'hold', 'grip'].includes(s.id)) corridor(a, 0);
    if (s.id === 'oxygen') a.frost = 1;
  }
  // Reduced motion: the view cuts to a gentler angle and never travels or zooms.
  if (calm) { a.lookRate = 60; if (!VIEWS.has(s.id)) { a.yaw = 0; a.pitch = 0; a.zoom = 1; } }
  return a;
}
