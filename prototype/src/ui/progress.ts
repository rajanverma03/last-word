// How far the player has come, kept in this browser.
import { STORY, STARTS, ENDINGS } from '../content/story.ts';

export interface Progress {
  /** The step to go on from, or empty for a new game. */
  at: string;
  /** Chapters that can be chosen on the title, 1 or 2. */
  chapters: number;
  /** Endings that have been seen. */
  endings: string[];
}

const STORE = 'last-word-progress';
type Box = Pick<Storage, 'getItem' | 'setItem'>;

export function loadProgress(box: Box | null): Progress {
  let saved: Partial<Record<keyof Progress, unknown>> = {};
  try { saved = JSON.parse(box?.getItem(STORE) ?? '{}') ?? {}; } catch { /* damaged or blocked storage: a new game */ }
  const at = STORY.some((s) => s.id === saved.at) ? String(saved.at) : '';
  return { at, chapters: saved.chapters === 2 ? 2 : 1, endings: Array.isArray(saved.endings) ? Object.keys(ENDINGS).filter((e) => (saved.endings as unknown[]).includes(e)) : [] };
}

/** Notes that a step has begun. Returns true when something worth keeping changed. */
export function reach(p: Progress, id: string): boolean {
  const step = STORY.find((s) => s.id === id);
  if (!step || step.kind === 'title') return false;
  if (id in ENDINGS) { p.at = ''; p.chapters = 2; if (!p.endings.includes(id)) p.endings.push(id); return true; }
  if (step.kind === 'end' || id === STARTS[1]) p.chapters = 2;
  if (step.kind === 'story' && !STARTS.includes(id)) return false; // go on from a command, never from the middle of a scene
  p.at = id;
  return true;
}

export function saveProgress(p: Progress, box: Box | null): void {
  try { box?.setItem(STORE, JSON.stringify(p)); } catch { /* private windows can refuse */ }
}
