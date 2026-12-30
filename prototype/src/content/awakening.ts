import type { Beat } from '../core/types.ts';

// PROVISIONAL story text for the Phase 02 prototype, not locked narrative.
export interface BeatText {
  title: string;
  subtitle: string;
  instruction: string;
  success: [string, string, string];
  failure: [string, string];
}

export const AWAKENING: { beat: Beat; text: BeatText } = {
  beat: { phrase: 'RESTORE OXYGEN', timeMs: 18_000, bootMs: 2_000 },
  text: {
    title: 'LIFE SUPPORT FAILURE',
    subtitle: 'MANUAL OVERRIDE REQUIRED',
    instruction: 'TYPE COMMAND',
    success: ['OXYGEN RESTORED', 'UNKNOWN LIFE SIGN DETECTED', 'LOCATION: SEALED DECK 04'],
    failure: ['LIFE SUPPORT LOST', 'COMMAND NOT COMPLETED'],
  },
};
