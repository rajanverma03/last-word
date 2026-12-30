// Player settings, kept in this browser.
export interface Settings {
  sound: boolean;
  /** 0 to 10, over everything. */
  master: number;
  /** 0 to 10, for each part of the mix. */
  effects: number;
  ambience: number;
  deadline: boolean;
  calm: boolean;
}

const STORE = 'last-word-settings';
type Box = Pick<Storage, 'getItem' | 'setItem'>;

const level = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 10 ? Math.round(v) : fallback);
const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/** Reads saved settings. Anything missing or damaged falls back to the default. */
export function loadSettings(defaults: Settings, box: Box | null): Settings {
  let saved: Partial<Record<keyof Settings, unknown>> = {};
  try { saved = JSON.parse(box?.getItem(STORE) ?? '{}') ?? {}; } catch { /* damaged or blocked storage: use the defaults */ }
  return { sound: flag(saved.sound, defaults.sound), master: level(saved.master, defaults.master), effects: level(saved.effects, defaults.effects), ambience: level(saved.ambience, defaults.ambience), deadline: flag(saved.deadline, defaults.deadline), calm: flag(saved.calm, defaults.calm) };
}

export function saveSettings(s: Settings, box: Box | null): void {
  try { box?.setItem(STORE, JSON.stringify(s)); } catch { /* private windows can refuse. The settings still hold for this visit. */ }
}
