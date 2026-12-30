// Chapter 02, DECK 04: the end of the story. All its text and timing lives here.
// Why it goes this way is written down in docs/phase-07/01-the-end-of-the-story.md.
import { keys, type Entry, type Step } from '../core/chapter.ts';
import type { ChallengeText } from './awakening.ts';

export const DECK04_TEXTS: Record<string, ChallengeText> = {
  power: { title: 'STATION 03 DARK', subtitle: 'ONE BACKUP CELL', instruction: 'TYPE COMMAND', left: '', failure: ['', ''] },
  vents: { title: 'AIR LEAKING AWAY', subtitle: '', instruction: 'CLOSE THE VENTS', left: 'AIR LEFT', failure: ['AIR LOST', 'THE VENTS STAYED OPEN'] },
  ask: { title: '', subtitle: '', instruction: 'REPLY', left: 'SIGNAL LEFT', failure: ['NO ANSWER', 'THE SIGNAL DROPPED'] },
  repair: { title: 'LOG 214 DAMAGED', subtitle: 'LAST LINE', instruction: 'FILL IN THE MISSING LETTERS', left: '', failure: ['', ''], clue: 'LOOK AT THE NOTE' },
  memory: { title: 'YOU ARE SHIFT 215', subtitle: '', instruction: 'REPLY', left: '', failure: ['', ''] },
  call: { title: 'ONE CALL LEFT', subtitle: '', instruction: 'TYPE YOUR WORDS. THEY TYPE THE OTHERS', left: 'POWER LEFT', failure: ['CALL LOST', 'NOBODY HEARD IT'] },
  choice: { title: 'HELP IN 5 HOURS', subtitle: 'AIR FOR ONE: 9 HOURS.  AIR FOR TWO: 4 HOURS', instruction: 'THIS ONE IS YOURS. TYPE ONE', left: '', failure: ['', ''] },
  lever: { title: 'BOLT JAMMED', subtitle: '', instruction: 'PULL IT FREE', left: 'STRENGTH', failure: ['THE BOLT SLIPPED BACK', 'THEY ARE STILL WAITING'] },
  grip: { title: '', subtitle: '', instruction: 'REPLY. EVERY LETTER HOLDS THEM', left: 'GRIP', failure: ['GRIP LOST', 'THE AIR IS PULLING THEM BACK'] },
  hello: { title: '', subtitle: '', instruction: 'REPLY', left: '', failure: ['', ''] },
  thanks: { title: '', subtitle: '', instruction: 'REPLY', left: '', failure: ['', ''] },
  goodbye: { title: '', subtitle: '', instruction: 'REPLY', left: '', failure: ['', ''] },
};

const line = (at: number, slot: 0 | 1 | 2, text: string): Entry => ({ at, do: 'line', slot, text });
const cue = (at: number, name: string): Entry => ({ at, do: 'cue', name });
const clear = (at: number): Entry => ({ at, do: 'clear' });
const message = (at: number, text: string): Entry => ({ at, do: 'message', text });

/** Times inside the story steps that the room follows too. */
export const DOOR = { bolt: 900, open: 3000, wind: 4300 } as const;
export const DAWN_DARK = 9600, ALONE_DARK = 13_000;

export const DECK04: readonly Step[] = [
  { kind: 'story', id: 'cell', ms: 8600, entries: [
    cue(250, 'wakeUp'), line(3000, 0, 'MAIN POWER\tGONE'), line(4300, 1, 'BACKUP CELL\tREADY'), line(5900, 2, 'DECK 04\tONE BOLT LEFT'),
  ] },
  { kind: 'challenge', id: 'power', beat: { phrase: 'START BACKUP CELL', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'breach', ms: 10_400, entries: [
    line(450, 0, 'POWER ON'), cue(2200, 'hull'), line(2600, 1, 'DECK 04 IS LOSING AIR'), line(4200, 2, 'THE HULL IS OPEN'), clear(6900), line(7300, 0, 'YOUR AIR FEEDS IT'), cue(7600, 'airLoss'),
  ] },
  { kind: 'challenge', id: 'vents', beat: { phrase: 'SHUT VENT 1', then: ['SHUT VENT 2', 'SHUT VENT 3'], timeMs: 20_000, bootMs: 0 } },
  { kind: 'story', id: 'held', ms: 10_000, entries: [
    line(450, 0, 'LEAK STOPPED'), line(2200, 1, 'AIR FOR ONE'), line(3000, 2, '9 HOURS'), clear(5000), ...keys('I HEAR YOU', 5800, 330),
  ] },
  { kind: 'challenge', id: 'ask', message: 'I HEAR YOU', beat: { phrase: 'WHY ARE YOU THERE', timeMs: 14_000, bootMs: 0 } },
  { kind: 'story', id: 'readit', ms: 9600, entries: [clear(450), ...keys('READ THE REST', 1800, 300), clear(5900), cue(6000, 'note')] },
  // The letters that are gone can be read on the note beside the keyboard.
  { kind: 'challenge', id: 'repair', beat: { phrase: 'DO NOT OPEN 04', gaps: [1, 4, 7, 9, 13], timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'truth', ms: 20_600, entries: [
    line(450, 0, 'LOG 214 RESTORED'), clear(2700),
    message(3200, 'I WROTE THE NOTE'), message(6000, 'THE HULL IS OPEN'), message(8800, 'I CAN CLOSE IT'), message(11_400, 'LOCK ME IN'),
    clear(14_000), line(14_400, 0, 'DOOR LOCKED BY'), line(15_900, 1, 'SHIFT 215'), line(17_800, 2, 'THAT IS YOU'),
  ] },
  { kind: 'challenge', id: 'memory', beat: { phrase: 'I REMEMBER NOW', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'forgiven', ms: 9400, entries: [clear(450), ...keys('NOT YOUR FAULT', 1900, 320), cue(7700, 'powerDip')] },
  { kind: 'challenge', id: 'call', beat: { phrase: 'CAN ANYONE HEAR US', then: ['WE ARE TWO'], helped: ['ANYONE', 'US', 'ARE'], timeMs: 22_000, bootMs: 0 } },
  { kind: 'story', id: 'answered', ms: 15_200, entries: [
    line(450, 0, 'CALL ANSWERED'), line(2200, 1, 'HELP IN 5 HOURS'), clear(4600), line(5000, 0, 'AIR FOR TWO'), line(6500, 2, '4 HOURS'), clear(8900), ...keys('DO NOT OPEN IT', 9700, 300),
  ] },
  { kind: 'challenge', id: 'choice', beat: { phrase: 'OPEN THE DOOR', or: 'LEAVE IT SHUT', timeMs: 0, bootMs: 0 }, to: ['jammed', 'shut'] },

  // ---- the door opens ----
  { kind: 'story', id: 'jammed', ms: 4400, entries: [line(450, 0, 'DOOR UNLOCKED'), cue(1800, 'boltStuck'), line(2100, 1, 'SECOND BOLT JAMMED')] },
  { kind: 'challenge', id: 'lever', beat: { phrase: 'PULL', then: ['PULL HARDER', 'DO NOT STOP'], timeMs: 18_000, bootMs: 0 } },
  { kind: 'story', id: 'slide', ms: 13_400, entries: [clear(450), cue(DOOR.bolt, 'bolt'), cue(DOOR.open, 'doorOpen'), cue(DOOR.wind, 'airLoss'), ...keys('DO NOT LET GO', 7800, 320)] },
  { kind: 'challenge', id: 'grip', message: 'DO NOT LET GO', beat: { phrase: 'I HAVE YOU', then: ['HOLD ON TO ME'], timeMs: 10_000, bootMs: 0, gainMs: 800 } },
  { kind: 'story', id: 'inside', ms: 13_600, entries: [
    clear(400), line(450, 0, 'DOOR CLOSED'), cue(500, 'doorShut'), line(2600, 1, 'AIR IN USE BY: 2'), line(4000, 2, 'STATION 03'), clear(6800), ...keys('HELLO', 9600, 560),
  ] },
  { kind: 'challenge', id: 'hello', message: 'HELLO', beat: { phrase: 'HELLO', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'dawn', ms: 11_400, canSkip: false, entries: [clear(500), line(1200, 0, '5 HOURS LATER'), line(3400, 1, 'YOU BOTH BREATHED SLOWLY'), cue(5300, 'rescue'), line(5700, 2, 'CREW FOUND: 2'), cue(DAWN_DARK, 'lightsOut')] },
  { kind: 'end', id: 'endHello', next: 'choice' },

  // ---- the door stays shut ----
  { kind: 'story', id: 'shut', ms: 10_600, entries: [line(450, 0, 'DOOR STAYS SHUT'), clear(2900), ...keys('DO NOT BE SORRY', 3800, 340)] },
  { kind: 'challenge', id: 'thanks', message: 'DO NOT BE SORRY', beat: { phrase: 'YOU SAVED ME', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'fading', ms: 13_000, entries: [clear(450), cue(1700, 'knock'), cue(3100, 'knock'), cue(5300, 'knock'), ...keys('GOODBYE', 7400, 620)] },
  { kind: 'challenge', id: 'goodbye', message: 'GOODBYE', beat: { phrase: 'GOODBYE', timeMs: 0, bootMs: 0 } },
  { kind: 'story', id: 'alone', ms: 14_600, canSkip: false, entries: [clear(450), line(4600, 0, 'AIR IN USE BY: 1'), cue(8000, 'rescue'), line(8300, 1, 'HELP ARRIVED'), line(9700, 2, 'CREW FOUND: 1'), cue(ALONE_DARK, 'lightsOut')] },
  { kind: 'end', id: 'endGoodbye', next: 'choice' },
];
