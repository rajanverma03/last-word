// Chapter 01, THE AWAKENING. All story text and timing lives here. The words
// follow docs/phase-03/05-the-awakening-story-proposal.md. Lines marked [+]
// were added in Phase 04 and are listed in docs/phase-04/02.
import { keys, type Entry, type Step } from '../core/chapter.ts';

export interface ChallengeText {
  title: string;
  subtitle: string;
  instruction: string;
  /** Names what runs out, beside the number. */
  left: string;
  failure: [string, string];
}

export const CHALLENGES: Record<string, ChallengeText> = {
  wake: { title: '', subtitle: '', instruction: 'TYPE', left: '', failure: ['', ''] },
  oxygen: { title: 'LIFE SUPPORT FAILURE', subtitle: 'MANUAL OVERRIDE REQUIRED', instruction: 'TYPE COMMAND', left: 'RESERVE LEFT', failure: ['LIFE SUPPORT LOST', 'COMMAND NOT COMPLETED'] },
  scan: { title: 'AIR IN USE BY: 2', subtitle: 'SCANNER CHARGE LOW', instruction: 'TYPE COMMAND', left: 'CHARGE LEFT', failure: ['SCAN LOST', 'SOMETHING KNOCKED ONCE'] }, // [+] subtitle, second failure line
  heat: { title: 'HEATING FAILURE', subtitle: 'POWER FOR ONE DECK', instruction: 'TYPE COMMAND', left: 'HEAT LEFT', failure: ['STATION 03 FROZEN', 'HEAT WAS NOT SENT'] }, // [+] second failure line
  contact: { title: '', subtitle: '', instruction: 'REPLY', left: 'SIGNAL LEFT', failure: ['NO ANSWER', 'THE SIGNAL DROPPED'] }, // [+] second failure line
  line: { title: 'POWER FAILING', subtitle: '', instruction: 'TYPE COMMAND', left: 'POWER LEFT', failure: ['LINE LOST', 'DO NOT'] },
};

const line = (at: number, slot: 0 | 1 | 2, text: string): Entry => ({ at, do: 'line', slot, text });
const cue = (at: number, name: string): Entry => ({ at, do: 'cue', name });
const knocks = (at: number, gap = 620): Entry[] => [cue(at, 'knock'), cue(at + gap, 'knock'), cue(at + gap * 2, 'knock')];

/** Time in the ending when each thing happens. The room reads these too. */
export const ENDING = { door: 11_600, bolt: 14_200, second: 16_600, dark: 17_000 } as const;

export const AWAKENING: readonly Step[] = [
  { kind: 'title', id: 'title' },
  { kind: 'story', id: 'opening', ms: 3000, entries: [{ at: 300, do: 'message', text: 'DO NOT' }] },
  { kind: 'challenge', id: 'wake', message: 'DO NOT', beat: { phrase: 'WAKE', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'startup', ms: 4600, entries: [
    { at: 450, do: 'clear' },
    line(700, 0, 'EMERGENCY POWER\tON'), line(1500, 1, 'CREW RESPONSE\tNONE'), line(2500, 2, 'CABIN OXYGEN\tFALLING'),
  ] },
  { kind: 'challenge', id: 'oxygen', beat: { phrase: 'RESTORE OXYGEN', timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'reveal', ms: 10_800, entries: [
    line(450, 0, 'OXYGEN RESTORED'), line(2300, 1, 'UNKNOWN LIFE SIGN DETECTED'), line(3500, 2, 'LOCATION: SEALED DECK 04'),
    { at: 7300, do: 'clear' }, cue(7600, 'breath'), cue(8600, 'breath'), line(8800, 0, 'AIR IN USE BY: 2'), cue(9600, 'breath'),
  ] },
  { kind: 'challenge', id: 'scan', beat: { phrase: 'SCAN DECK 04', timeMs: 14_000, bootMs: 0 } },
  { kind: 'story', id: 'scanned', ms: 9800, entries: [
    cue(450, 'scan'), ...knocks(1500), line(3700, 0, '1 PERSON'), line(5300, 1, 'DOOR SEALED FROM:'), line(6300, 2, 'STATION 03'), cue(8900, 'heatOff'),
  ] },
  { kind: 'challenge', id: 'heat', beat: { phrase: 'SEND HEAT TO STATION 03', timeMs: 20_000, bootMs: 0 } },
  { kind: 'story', id: 'warming', ms: 12_400, entries: [
    line(450, 0, 'STATION 03 WARMING'), line(2500, 1, 'DECK 04 FALLING'), line(2900, 2, '4 C'), line(3500, 2, '0 C'), line(4100, 2, '-3 C'), line(4700, 2, '-6 C'), line(5300, 2, '-9 C'), line(5900, 2, '-11 C'),
    { at: 7700, do: 'clear' }, ...keys('COLD', 9300, 560),
  ] },
  { kind: 'challenge', id: 'contact', message: 'COLD', beat: { phrase: 'WHO ARE YOU', timeMs: 11_000, bootMs: 0 } },
  { kind: 'story', id: 'answer', ms: 9800, entries: [
    { at: 450, do: 'clear' }, ...keys('SHIFT 214', 2000, 330), cue(5300, 'note'), cue(8700, 'powerDip'),
  ] },
  { kind: 'challenge', id: 'line', beat: { phrase: 'BOOST SIGNAL', then: ['KEEP LINE OPEN'], timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'ending', ms: 19_000, canSkip: false, entries: [
    cue(450, 'silence'), { at: 450, do: 'clear' }, { at: 1700, do: 'message', text: 'DO NOT' }, ...keys(' LEAVE ME', 4000, 640),
    cue(ENDING.door, 'door'), cue(ENDING.bolt, 'bolt'), cue(ENDING.second, 'boltStuck'), cue(ENDING.dark, 'lightsOut'),
  ] },
  { kind: 'end', id: 'end' },
];

/** One command on its own, for tests and reviews (?phrase=...). */
export function practice(phrase: string, timeMs: number): readonly Step[] {
  return [{ kind: 'title', id: 'title' }, { kind: 'challenge', id: 'oxygen', beat: { phrase, timeMs, bootMs: 0 } }, { kind: 'end', id: 'end' }];
}

/** The same content with a different time for every challenge that has one. */
export function withTime(steps: readonly Step[], timeMs: number): readonly Step[] {
  return steps.map((s) => (s.kind === 'challenge' && s.beat.timeMs > 0 ? { ...s, beat: { ...s.beat, timeMs } } : s));
}
