// The whole game: both chapters, one after the other.
import type { Step } from '../core/chapter.ts';
import { AWAKENING, CHALLENGES, type ChallengeText } from './awakening.ts';
import { DECK04, DECK04_TEXTS } from './deck04.ts';

export const CHAPTERS = [
  { number: '01', name: 'THE AWAKENING', first: 'opening' },
  { number: '02', name: 'DECK 04', first: 'cell' },
] as const;
export const STARTS: readonly string[] = CHAPTERS.map((c) => c.first);
export const TEXTS: Record<string, ChallengeText> = { ...CHALLENGES, ...DECK04_TEXTS };

export const STORY: readonly Step[] = [...AWAKENING.map((s): Step => (s.kind === 'end' ? { ...s, next: CHAPTERS[1].first } : s)), ...DECK04];

/** The two ways the story can end, by their last step. */
export const ENDINGS: Record<string, string> = { endHello: 'HELLO', endGoodbye: 'GOODBYE' };

/** Every sentence the keyboard writes by itself, for reading aloud once it is complete. */
export const GHOST_LINES: ReadonlySet<string> = new Set(STORY.flatMap((s) => {
  if (s.kind !== 'story') return [];
  let text = '', typing = false; const out: string[] = [];
  for (const e of [...s.entries, { at: 0, do: 'clear' } as const]) {
    if (e.do === 'key') { text += e.char; typing = true; }
    else if (e.do === 'message' || e.do === 'clear') { if (typing) out.push(text); text = e.do === 'message' ? e.text : ''; typing = false; }
  }
  return out;
}));

/** The chapter a step belongs to, 0 or 1. */
export const chapterOf = (id: string): number => (DECK04.some((s) => s.id === id) ? 1 : 0);
