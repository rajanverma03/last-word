// Chapter 01, THE AWAKENING. All story text and timing lives here. The words
// follow docs/phase-03/05-the-awakening-story-proposal.md. Lines marked [+]
// were added in Phase 04 (docs/phase-04/02), lines marked [5] in Phase 05
// (docs/phase-05/02).
import { keys, type Entry, type Step } from '../core/chapter.ts';

export interface ChallengeText {
  title: string;
  subtitle: string;
  instruction: string;
  /** Names what runs out, beside the number. */
  left: string;
  failure: [string, string];
  /** Said after a wrong key while the wanted one is hidden. */
  clue?: string;
}

export const CHALLENGES: Record<string, ChallengeText> = {
  wake: { title: '', subtitle: '', instruction: 'TYPE', left: '', failure: ['', ''] },
  lights: { title: 'CORRIDOR DARK', subtitle: 'POWER READY', instruction: 'TYPE COMMAND', left: '', failure: ['', ''] }, // [5]
  oxygen: { title: 'LIFE SUPPORT FAILURE', subtitle: 'MANUAL OVERRIDE REQUIRED', instruction: 'TYPE COMMAND', left: 'RESERVE LEFT', failure: ['LIFE SUPPORT LOST', 'COMMAND NOT COMPLETED'] },
  pump: { title: 'PUMP STALLED', subtitle: '', instruction: 'TURN IT BY HAND', left: 'AIR LEFT', failure: ['PUMP STOPPED', 'THE AIR RAN OUT'] }, // [5]
  scan: { title: 'AIR IN USE BY: 2', subtitle: 'SCANNER CHARGE LOW', instruction: 'TYPE COMMAND', left: 'CHARGE LEFT', failure: ['SCAN LOST', 'SOMETHING KNOCKED ONCE'] }, // [+] subtitle, second failure line
  count: { title: '', subtitle: '', instruction: 'HOW MANY KNOCKS? TYPE THREE NUMBERS', left: '', failure: ['', ''], clue: 'COUNT AGAIN' }, // [5]
  heat: { title: 'HEATING FAILURE', subtitle: 'POWER FOR ONE DECK', instruction: 'TYPE COMMAND', left: 'HEAT LEFT', failure: ['STATION 03 FROZEN', 'HEAT WAS NOT SENT'] }, // [+] second failure line
  contact: { title: '', subtitle: '', instruction: 'REPLY', left: 'SIGNAL LEFT', failure: ['NO ANSWER', 'THE SIGNAL DROPPED'] }, // [+] second failure line
  log: { title: 'CREW LOG FOUND', subtitle: 'WHOSE LOG?', instruction: 'TYPE COMMAND', left: '', failure: ['', ''], clue: 'LOOK AT THE NOTE' }, // [5]
  share: { title: 'DECK 04 FREEZING', subtitle: 'POWER FOR ONE DECK', instruction: 'TYPE COMMAND', left: '', failure: ['', ''] }, // [5]
  line: { title: 'POWER FAILING', subtitle: '', instruction: 'TYPE COMMAND', left: 'POWER LEFT', failure: ['LINE LOST', 'DO NOT'] },
  hold: { title: '', subtitle: '', instruction: 'REPLY. EVERY LETTER HOLDS THE LINE', left: 'LINE STRENGTH', failure: ['VOICE LOST', 'THEY ARE STILL WAITING'] }, // [5]
};

const line = (at: number, slot: 0 | 1 | 2, text: string): Entry => ({ at, do: 'line', slot, text });
const cue = (at: number, name: string): Entry => ({ at, do: 'cue', name });
const knocks = (at: number, gap = 620): Entry[] => [cue(at, 'knock'), cue(at + gap, 'knock'), cue(at + gap * 2, 'knock')];

/** Two knocks, one knock, four knocks: the number on the note. */
export const TALLY = '|| | ||||';
const CODE_AT = [0, 420, 1620, 2820, 3240, 3660, 4080];
const code = (at: number): Entry[] => CODE_AT.map((t) => cue(at + t, 'knock'));
/** The same knocks, with a mark on the screen for each one. */
const codeWithMarks = (at: number): Entry[] => CODE_AT.flatMap((t, i) => [cue(at + t, 'knock'), { at: at + t, do: 'message', text: ['|', '||', '|| |', '|| | |', '|| | ||', '|| | |||', TALLY][i]! } as Entry]);

/** Time in the ending when each thing happens. The room reads these too. */
export const ENDING = { door: 11_600, bolt: 14_200, second: 16_600, dark: 17_000 } as const;

export const AWAKENING: readonly Step[] = [
  { kind: 'title', id: 'title' },
  { kind: 'story', id: 'opening', ms: 6200, entries: [cue(250, 'wakeUp'), { at: 3300, do: 'message', text: 'DO NOT' }] },
  { kind: 'challenge', id: 'wake', message: 'DO NOT', beat: { phrase: 'WAKE', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'startup', ms: 5200, entries: [
    { at: 450, do: 'clear' },
    line(700, 0, 'EMERGENCY POWER\tON'), line(1500, 1, 'CREW RESPONSE\tNONE'), line(2500, 2, 'CORRIDOR LIGHTS\tOFF'),
  ] },
  { kind: 'challenge', id: 'lights', beat: { phrase: 'LIGHTS ON', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'falling', ms: 9200, entries: [
    { at: 450, do: 'clear' }, line(900, 0, 'CORRIDOR LIGHTS\tON'), cue(1500, 'corridor'), line(3300, 1, 'DECK 04\tSEALED'), cue(5400, 'airLoss'), line(5900, 2, 'CABIN OXYGEN\tFALLING'),
  ] },
  { kind: 'challenge', id: 'oxygen', beat: { phrase: 'RESTORE OXYGEN', timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'valve', ms: 4000, entries: [line(450, 0, 'VALVE OPEN'), cue(1800, 'stall'), line(2000, 1, 'PUMP NOT TURNING')] },
  { kind: 'challenge', id: 'pump', beat: { phrase: 'PUSH', then: ['PUSH AGAIN', 'KEEP PUSHING'], timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'reveal', ms: 11_400, entries: [
    line(450, 0, 'OXYGEN RESTORED'), cue(2200, 'lifeSign'), line(2300, 1, 'UNKNOWN LIFE SIGN DETECTED'), line(3500, 2, 'LOCATION: SEALED DECK 04'),
    { at: 7300, do: 'clear' }, cue(7600, 'breath'), cue(8600, 'breath'), line(8800, 0, 'AIR IN USE BY: 2'), cue(9600, 'breath'),
  ] },
  { kind: 'challenge', id: 'scan', beat: { phrase: 'SCAN DECK 04', timeMs: 14_000, bootMs: 0 } },
  { kind: 'story', id: 'scanned', ms: 8600, entries: [
    cue(450, 'scan'), ...knocks(1500), line(3700, 0, '1 PERSON'), line(5300, 1, 'DOOR SEALED FROM:'), line(6300, 2, 'STATION 03'),
  ] },
  { kind: 'story', id: 'knocks', ms: 8800, entries: [{ at: 100, do: 'clear' }, ...codeWithMarks(1900)] },
  { kind: 'challenge', id: 'count', message: TALLY, beat: { phrase: '214', timeMs: 0, bootMs: 0, hideFrom: 0 }, loop: { ms: 9500, entries: code(3000) } },
  { kind: 'story', id: 'counted', ms: 7600, entries: [
    { at: 450, do: 'clear' }, line(700, 0, '214'), line(2300, 1, 'NO DECK HAS THIS NUMBER'), cue(6000, 'heatOff'),
  ] },
  { kind: 'challenge', id: 'heat', beat: { phrase: 'SEND HEAT TO STATION 03', timeMs: 20_000, bootMs: 0 } },
  { kind: 'story', id: 'warming', ms: 12_400, entries: [
    line(450, 0, 'STATION 03 WARMING'), line(2500, 1, 'DECK 04 FALLING'), line(2900, 2, '4 C'), line(3500, 2, '0 C'), line(4100, 2, '-3 C'), line(4700, 2, '-6 C'), line(5300, 2, '-9 C'), line(5900, 2, '-11 C'),
    { at: 7700, do: 'clear' }, ...keys('COLD', 9300, 560),
  ] },
  { kind: 'challenge', id: 'contact', message: 'COLD', beat: { phrase: 'WHO ARE YOU', timeMs: 11_000, bootMs: 0 } },
  { kind: 'story', id: 'answer', ms: 9400, entries: [
    { at: 450, do: 'clear' }, ...keys('SHIFT 214', 2000, 330), cue(5300, 'note'),
  ] },
  { kind: 'challenge', id: 'log', beat: { phrase: 'OPEN LOG 214', timeMs: 0, bootMs: 0, hideFrom: 9 } },
  { kind: 'story', id: 'logread', ms: 14_800, entries: [
    line(450, 0, 'SHIFT 214'), line(1700, 1, 'LAST ENTRY'), { at: 3700, do: 'clear' },
    { at: 4200, do: 'message', text: 'HEARD IT AGAIN' }, { at: 6500, do: 'message', text: 'BELOW DECK 3' }, { at: 9200, do: 'message', text: 'DO NOT' }, line(11_300, 2, 'ENTRY NOT FINISHED'),
  ] },
  { kind: 'challenge', id: 'share', beat: { phrase: 'SEND HEAT TO DECK 04', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'shared', ms: 9400, entries: [
    line(450, 0, 'DECK 04 HOLDING'), line(2300, 1, 'STATION 03 FALLING'), line(2700, 2, '17 C'), line(3400, 2, '12 C'), line(4100, 2, '8 C'), line(4800, 2, '5 C'), line(5500, 2, '3 C'), cue(7700, 'powerDip'),
  ] },
  { kind: 'challenge', id: 'line', beat: { phrase: 'BOOST SIGNAL', then: ['KEEP LINE OPEN'], timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'open', ms: 9200, entries: [
    line(450, 0, 'LINE OPEN'), cue(1700, 'breath'), { at: 3000, do: 'clear' }, ...keys('STILL THERE', 3800, 340),
  ] },
  { kind: 'challenge', id: 'hold', message: 'STILL THERE', beat: { phrase: 'I AM HERE', then: ['STAY WITH ME'], timeMs: 10_000, bootMs: 0, gainMs: 800 } },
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
