// Decides every word and number on the ship's terminal, the keyboard lights and
// the title cards. Pure: it turns the game's state into view model values and
// knows neither Rive nor the browser.
import { CHAPTERS, chapterOf, ENDINGS, TEXTS as CHALLENGES } from '../content/story.ts';
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';
import { lineAt, wrapCommand } from '../core/wrap.ts';
import { CHAR_PART, KEY_PART } from '../generated/keys.ts';
import type { Menu } from '../ui/menu.ts';
import type { Progress } from '../ui/progress.ts';
import type { Settings } from '../ui/settings.ts';
import { atmosphere } from './atmosphere.ts';

export type View = Record<string, number | string | boolean>;

const SCREEN = { message: 0, startup: 1, active: 2, story: 3, failure: 4 } as const;
const STAGE = { calm: 0, tense: 1, critical: 2 } as const;
const BAR_WIDTH = 1160;
/** How long a finished command stays on the screen of the story that follows. */
export const HOLD_MS = 400;
/** Without a key for this long, the lit key pulses more strongly. */
export const NUDGE_MS = 8000;
const FADE_MS = 260;
const TEAL = 0xff4fae9f, GREY = 0xff8a938f;
/** Width of one letter of Martian Mono, as a share of its size. */
const LETTER = 0.75;
/** A run this long is worth showing, and one this long is worth celebrating. */
export const CHAIN_SHOWN = 4, CHAIN_HOT = 10;
const MENU_ROW = 58, MENU_TOP = 108;

const seen = (c: string) => (c === ' ' ? '\u00b7' : c); // a required space needs a visible mark
/** The letter printed on a key, for showing a wrong one. */
const printed = (code: string) => /^(?:Key|Digit)(.)$/.exec(code)?.[1] ?? (code === 'Space' ? '\u00b7' : '');
const part = (char: string) => CHAR_PART[char.toUpperCase()] ?? 0;

export class Terminal {
  /** Counters: the scene reacts to each change. */
  private correct = 0;
  private errors = 0;
  private ghosts = 0;
  private knocks = 0;
  private lastKey = 0;
  private shakeFlip = false;
  private hint = '';
  private readonly lineAt = [0, 0, 0];
  private dones = 0;
  /** The letter that just landed or was refused, and where. */
  private popText = '';
  private badText = '';
  private popX = 640;
  private popY = 446;
  /** Totals of the commands finished in this run, for the last card. */
  private tally = { right: 0, wrong: 0, ms: 0, best: 0 };
  private readonly progress: Progress;

  constructor(progress: Progress = { at: '', chapters: 1, endings: [] }) {
    this.progress = progress;
  }

  /** Notes what happened. Returns the key a ghost pressed, or 0. */
  observe(events: readonly ChapterEvent[], s: ChapterSnapshot, calm = false): number {
    let ghost = 0;
    for (const e of events) {
      if (e === 'charHelped') { ghost = this.lastKey = part(s.game.helpedChar); this.ghosts++; }
      else if (e === 'charAccepted') {
        this.correct++; this.lastKey = KEY_PART[s.game.lastCode] ?? 0; this.hint = '';
        this.tally.right++; this.tally.best = Math.max(this.tally.best, s.game.streak);
        // After the last letter of one of several commands, the next one is already up.
        const next = s.game.index === 0 || events.includes('commandDone');
        this.popText = next ? '' : seen(Array.from(s.game.phrase)[s.game.index - 1] ?? '');
        if (!next) this.place(s.game.phrase, s.game.index - 1);
      }
      else if (e === 'charRejected') {
        this.errors++; this.lastKey = KEY_PART[s.game.lastCode] ?? 0;
        this.tally.wrong++;
        this.badText = printed(s.game.lastCode);
        this.place(s.game.phrase, s.game.index);
        if (!calm) this.shakeFlip = !this.shakeFlip;
        const want = Array.from(s.game.phrase)[s.game.index] ?? '';
        this.hint = s.game.or ? 'TYPE ONE OF THE TWO' : s.game.masked ? (CHALLENGES[s.id]?.clue ?? 'WRONG KEY') : `WRONG KEY   PRESS ${want === ' ' ? 'SPACE' : want}`;
      } else if (e === 'phraseStarted' || e === 'stepStarted') {
        this.hint = '';
        if (e === 'stepStarted' && CHAPTERS.some((c) => c.first === s.id)) this.tally = { right: 0, wrong: 0, ms: 0, best: 0 };
      } else if (e === 'commandDone') this.dones++;
      else if (e === 'succeeded') { this.dones++; this.tally.ms += s.game.typingMs; }
      else if (e === 'failed') this.knocks += s.id === 'scan' || s.id === 'contact' ? 1 : 0;
      else if (typeof e === 'object') {
        if (e.do === 'line') this.lineAt[e.slot] = e.at;
        else if (e.do === 'cue' && (e.name === 'knock' || e.name === 'bolt' || e.name === 'boltStuck')) this.knocks++;
        else if (e.do === 'key') { ghost = this.lastKey = part(e.char); this.ghosts++; }
      }
    }
    return ghost;
  }

  /** Puts the jumping letter over character `i` of the command. */
  private place(phrase: string, i: number): void {
    const lines = wrapCommand(phrase), two = lines.length > 1, at = two ? Math.min(lineAt(lines, i), lines.length - 1) : 0, line = lines[at]!;
    const wide = LETTER * (two ? 104 : 106), column = i - line.start + 0.5;
    this.popX = two ? 56 + column * wide : 640 + (column - Array.from(line.text).length / 2) * wide;
    this.popY = two ? (at === 0 ? 355 : 440) : 446;
  }

  /** How the player typed, in one line. Empty when nothing was typed. */
  private get result(): string {
    const { right, wrong, ms, best } = this.tally;
    if (!right || !ms) return '';
    return `${Math.round(right / 5 / (ms / 60_000))} WPM     ${Math.floor(100 * right / (right + wrong))}% RIGHT     BEST CHAIN ${best}`;
  }

  view(s: ChapterSnapshot, settings: Settings, menu: Menu): View {
    const g = s.game, held = s.kind === 'story' && s.ms < HOLD_MS && g.phase === 'success';
    const typing = s.kind === 'challenge' && g.phase !== 'failure';
    const failed = s.kind === 'challenge' && g.phase === 'failure';
    const id = held ? this.heldId(s) : s.id;
    const screen = typing || held ? SCREEN.active : failed ? SCREEN.failure : s.kind !== 'story' || s.id === 'opening' || s.id === 'ending' ? SCREEN.message : s.id === 'startup' || s.id === 'falling' || s.id === 'cell' ? SCREEN.startup : SCREEN.story;
    const out: View = { ...atmosphere(s, settings.calm) };

    out.screen = screen;
    out.stage = typing && g.timed ? STAGE[g.stage] : 0;
    out.calm = settings.calm;
    // The menu covers the terminal. Only the countdown after it needs the pause screen.
    out.paused = s.paused && !menu.open;
    out.pauseText = g.countdown > 0 ? `RESUMING IN ${g.countdown}` : 'PRESS ANY KEY TO CONTINUE';
    Object.assign(out, { correct: this.correct, errors: this.errors, errorFlip: this.errors % 2 === 1, shakeFlip: this.shakeFlip, ghosts: this.ghosts, knocks: this.knocks, lastKey: this.lastKey, hint: this.hint });
    const streak = typing || held ? g.streak : 0;
    Object.assign(out, { dones: this.dones, streak, okFlip: this.correct % 2 === 1, doneFlip: this.dones % 2 === 1, popText: settings.calm ? '' : this.popText, badText: settings.calm ? '' : this.badText, popX: this.popX, popY: this.popY });
    Object.assign(out, { chain: String(streak), chainShown: streak >= CHAIN_SHOWN ? 1 : 0, chainHot: streak >= CHAIN_HOT ? 1 : 0 });
    // The keyboard's own light grows with an unbroken run.
    out.back = (out.back as number) + 0.55 * Math.min(1, streak / 20);

    this.command(out, s, id, held, typing);
    this.words(out, s, screen, settings, menu);
    this.menu(out, menu);
    this.cards(out, s);
    return out;
  }

  /** The command, on one line or two, and its clock. */
  private command(out: View, s: ChapterSnapshot, id: string, held: boolean, typing: boolean): void {
    const g = s.game, t = CHALLENGES[id], chars = Array.from(g.phrase), lines = wrapCommand(g.phrase);
    const two = lines.length > 1, at = two ? Math.min(lineAt(lines, g.index), lines.length - 1) : 0, line = lines[at]!;
    const own = Array.from(line.text), from = held ? own.length : g.index - line.start;
    out.title = t?.title ?? '';
    out.subtitle = g.commands > 1 && !s.message ? `COMMAND ${g.command + 1} OF ${g.commands}` : (t?.subtitle ?? '');
    out.instruction = t?.instruction ?? 'TYPE COMMAND';
    out.one = two ? 0 : 1;
    out.two = two ? 1 : 0;
    out.pick = g.or && typing ? 1 : 0;
    for (const [i, words] of [g.phrase, g.or].entries()) { out[`pick${i + 1}a`] = g.or ? words[0]! : ''; out[`pick${i + 1}b`] = g.or ? words.slice(1) : ''; }
    out.done = own.slice(0, from).join('');
    out.next = from < own.length ? seen(own[from]!) : '';
    // Some characters are not shown, because the player has to know them.
    out.rest = own.slice(from + 1).map((c, i) => (line.start + from + 1 + i >= g.hideFrom || g.gaps.includes(line.start + from + 1 + i) ? '?' : c)).join('');
    if (typing && g.masked) out.next = '?';
    if (g.or && typing) out.next = out.rest = '';
    out.lineOf = two ? `LINE ${at + 1} OF ${lines.length}` : '';
    // The line being typed stays in one place on the way down, and the finished
    // or coming line sits beside it. Letters keep their size and never move.
    out.lineY = at === 0 ? 355 : 440;
    out.otherY = at === 0 ? 460 : 335;
    out.other = two ? (lines[at === 0 ? 1 : at - 1]?.text.trimEnd() ?? '') : '';
    out.otherColor = at === 0 ? GREY : TEAL;
    const danger = typing && g.timed ? 1 - g.timeLeft : 0;
    out.textDim = id === 'contact' ? 1 - 0.26 * danger : 1;
    out.barShown = g.timed ? 1 : 0;
    out.barWidth = Math.max(1, Math.round(BAR_WIDTH * g.timeLeft));
    out.left = t?.left || 'TIME LEFT';
    out.timeText = (Math.ceil(g.remainingMs / 100) / 10).toFixed(1);
    const live = typing && !s.paused;
    out.nextKey = live && !g.masked && !g.or && !g.helped ? part(chars[g.index] ?? '') : 0;
    out.nudge = live && !g.or && g.idleMs > NUDGE_MS ? 1 : 0;
  }

  /** Story lines, words left by a person, failure text and the edges of the screen. */
  private words(out: View, s: ChapterSnapshot, screen: number, settings: Settings, menu: Menu): void {
    const t = CHALLENGES[s.id], show = screen === SCREEN.startup || screen === SCREEN.story;
    s.lines.forEach((text, i) => {
      const [name, value] = text.split('\t'); // the start-up report has two columns
      out[`text${i + 1}`] = name!;
      out[`val${i + 1}`] = value ?? '';
      out[`line${i + 1}`] = show && text ? Math.min(1, Math.max(0, (s.ms - this.lineAt[i]!) / FADE_MS)) : 0;
    });
    const failed = screen === SCREEN.failure, dropped = failed && s.id === 'line';
    out.message = failed || s.kind === 'title' || s.kind === 'end' ? '' : s.message;
    const cursor = settings.calm || s.ms % 1060 < 620;
    // After the last word nobody types any more, so the cursor goes too.
    out.cursor = out.message && screen === SCREEN.message && s.ms < 11_000 && cursor ? '_' : '';
    out.fail1 = t?.failure[0] ?? '';
    out.fail2 = dropped ? `${t!.failure[1]}${cursor ? ' _' : ''}` : (t?.failure[1] ?? '');
    out.again = s.offer ? 'ENTER   TRY WITH MORE TIME' : 'PRESS ENTER TO TRY AGAIN';
    out.refuse = s.offer ? 'SPACE   SAME TIME AGAIN' : '';
    out.foot = s.skipArmed ? 'PRESS ENTER AGAIN TO SKIP' : '';
    out.head = s.kind === 'title' || s.kind === 'end' || s.id === 'opening' || s.id === 'wake' || s.id === 'ending' ? 0 : 1;
    out.headRight = settings.sound ? 'ESC  SETTINGS' : 'SOUND OFF      ESC  SETTINGS';
    out.menu = menu.open;
  }

  private menu(out: View, menu: Menu): void {
    if (!menu.open) return;
    for (let i = 0; i < 8; i++) { out[`row${i + 1}`] = menu.label(i); out[`val${i + 1}`] = menu.value(i); }
    out.menuTitle = menu.heading;
    out.menuLabel = menu.label(menu.selected);
    out.menuValue = menu.value(menu.selected);
    out.menuY = MENU_TOP + MENU_ROW * (menu.selected + 1);
    out.screenLight = 1; // the menu must be readable even where the story is dark
    out.fade = Math.max(out.fade as number, 0.8);
    out.card = 0;
    out.yaw = 0; out.pitch = 0; out.zoom = 1; out.lookRate = 60;
  }

  private cards(out: View, s: ChapterSnapshot): void {
    const { chapters, endings } = this.progress, at = this.progress.at === CHAPTERS[0].first ? '' : this.progress.at, card = { cardTop: 'VAYU STUDIO', cardTitle: 'LAST WORD', cardFoot: 'ESC  SETTINGS          BEST WITH SOUND' };
    if (s.kind === 'title') {
      const here = CHAPTERS[at ? chapterOf(at) : 0]!, choose = chapters > 1 ? CHAPTERS.map((c, i) => `${i + 1}   ${c.name}`).join('          ') : '1   START AGAIN';
      Object.assign(out, card, { cardSub: `CHAPTER ${here.number}   ${here.name}`, cardA: at ? 'PRESS ANY KEY TO CONTINUE' : 'PRESS ANY KEY TO BEGIN', cardB: at || chapters > 1 ? choose : '' });
    } else if (s.id in ENDINGS) {
      Object.assign(out, { cardTop: 'THE END', cardTitle: 'LAST WORD', cardSub: this.result, cardA: `THE LAST WORD WAS ${ENDINGS[s.id]}.`, cardB: endings.length > 1 ? 'YOU HAVE HEARD BOTH.' : 'THERE IS ANOTHER ONE.', cardFoot: 'ENTER  CHOOSE AGAIN' });
    }
    else if (s.kind === 'end') Object.assign(out, { cardTop: 'CHAPTER 01 COMPLETE', cardTitle: 'THE AWAKENING', cardSub: this.result, cardA: 'THE NOTE SAYS DON\'T OPEN IT. THE VOICE SAYS DON\'T LEAVE.', cardB: 'WHICH ONE IS TELLING THE TRUTH?', cardFoot: 'ENTER  CHAPTER 02' });
  }

  /** The challenge that was just finished, for the moment its command stays up. */
  private heldId(s: ChapterSnapshot): string {
    return HELD[s.id] ?? s.id;
  }
}

const HELD: Record<string, string> = { startup: 'wake', falling: 'lights', valve: 'oxygen', reveal: 'pump', scanned: 'scan', counted: 'count', warming: 'heat', answer: 'contact', logread: 'log', shared: 'share', open: 'line', ending: 'hold',
  breach: 'power', held: 'vents', readit: 'ask', truth: 'repair', forgiven: 'memory', answered: 'call', jammed: 'choice', shut: 'choice', slide: 'lever', inside: 'grip', dawn: 'hello', fading: 'thanks', alone: 'goodbye' };

