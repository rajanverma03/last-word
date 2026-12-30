// What a screen reader hears. The same information as the terminal, in words.
import { TALLY, type ChallengeText } from '../content/awakening.ts';
import { CHAPTERS, ENDINGS, GHOST_LINES } from '../content/story.ts';
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';

const sentence = (parts: (string | undefined)[]) => parts.filter(Boolean).join('. ');

const HEARD = '2 knocks, 1 knock, 4 knocks';
/** The command, without giving away what the player has to know. */
const command = (s: ChapterSnapshot) => (s.game.or ? `Type one of two: ${s.game.phrase}, or ${s.game.or}` : s.game.gaps.length ? 'Fill in the missing letters. The note beside the keyboard says: don\'t open 04. Type: DO NOT OPEN 04' : s.game.hideFrom === 0 ? `Type the three numbers. ${HEARD}` : s.game.hideFrom < Infinity ? `Type: ${s.game.phrase.slice(0, s.game.hideFrom).trim()}, then the shift number on the note` : `Type: ${s.game.phrase}`);

/** The text to announce for these events, or an empty string for none. */
export function announce(events: readonly ChapterEvent[], s: ChapterSnapshot, texts: Record<string, ChallengeText>): string {
  const t = texts[s.id], out: string[] = [];
  for (const e of events) {
    if (typeof e === 'object') {
      if (e.do === 'message' && e.text.startsWith('|')) { if (e.text === TALLY) out.push(HEARD); }
      else if (e.do === 'line' || e.do === 'message') out.push(e.text.replace('\t', ': '));
      // Letters that type themselves are read once the words are complete.
      else if (e.do === 'key' && GHOST_LINES.has(s.message)) out.push(s.message);
    } else if (e === 'stepStarted' && s.kind === 'title') out.push('LAST WORD. Press any key to begin. With a saved game, any key goes on, 1 starts chapter 1 and 2 starts chapter 2. Escape opens settings.');
    else if (e === 'stepStarted' && s.id in ENDINGS) out.push(`The end. The last word was ${ENDINGS[s.id]}. Press Enter to choose again.`);
    else if (e === 'stepStarted' && s.id === CHAPTERS[1].first) out.push('Chapter 02, Deck 04');
    else if (e === 'stepStarted' && s.kind === 'end') out.push('Chapter 01 complete. The note says don\'t open it. The voice says don\'t leave. Which one is telling the truth? Press Enter for chapter 02.');
    else if (e === 'phraseStarted' || e === 'commandDone') out.push(sentence([e === 'phraseStarted' ? t?.title : undefined, command(s), e === 'phraseStarted' && s.game.timed ? `${Math.round(s.game.remainingMs / 1000)} seconds` : undefined]));
    else if (e === 'failed') out.push(sentence([...(t?.failure ?? []), s.offer ? 'Press Enter to try with more time, or Space for the same time' : 'Press Enter to try again']));
    else if (e === 'skipArmed') out.push('Press Enter again to skip');
  }
  return out.join('. ');
}
