// Decides every word and number on the ship's terminal, the keyboard lights and
// the title cards. Pure: it turns the game's state into view model values and
// knows neither Rive nor the browser.
import { CHALLENGES } from '../content/awakening.ts';
import type { ChapterEvent, ChapterSnapshot } from '../core/chapter.ts';
import { lineAt, wrapCommand } from '../core/wrap.ts';
import { CHAR_PART, KEY_PART } from '../generated/keys.ts';
import type { Menu } from '../ui/menu.ts';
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
const MENU_ROW = 58, MENU_TOP = 108;

const seen = (c: string) => (c === ' ' ? '\u00b7' : c); // a required space needs a visible mark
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

  /** Notes what happened. Returns the key a ghost pressed, or 0. */
  observe(events: readonly ChapterEvent[], s: ChapterSnapshot, calm = false): number {
    let ghost = 0;
    for (const e of events) {
      if (e === 'charAccepted') { this.correct++; this.lastKey = KEY_PART[s.game.lastCode] ?? 0; this.hint = ''; }
      else if (e === 'charRejected') {
        this.errors++; this.lastKey = KEY_PART[s.game.lastCode] ?? 0;
        if (!calm) this.shakeFlip = !this.shakeFlip;
        const want = Array.from(s.game.phrase)[s.game.index] ?? '';
        this.hint = s.game.masked ? (CHALLENGES[s.id]?.clue ?? 'WRONG KEY') : `WRONG KEY   PRESS ${want === ' ' ? 'SPACE' : want}`;
      } else if (e === 'phraseStarted' || e === 'stepStarted') this.hint = '';
      else if (e === 'failed') this.knocks += s.id === 'scan' || s.id === 'contact' ? 1 : 0;
      else if (typeof e === 'object') {
        if (e.do === 'line') this.lineAt[e.slot] = e.at;
        else if (e.do === 'cue' && (e.name === 'knock' || e.name === 'bolt' || e.name === 'boltStuck')) this.knocks++;
        else if (e.do === 'key') { ghost = this.lastKey = part(e.char); this.ghosts++; }
      }
    }
    return ghost;
  }

  view(s: ChapterSnapshot, settings: Settings, menu: Menu): View {
    const g = s.game, held = s.kind === 'story' && s.ms < HOLD_MS && g.phase === 'success';
    const typing = s.kind === 'challenge' && g.phase !== 'failure';
    const failed = s.kind === 'challenge' && g.phase === 'failure';
    const id = held ? this.heldId(s) : s.id;
    const screen = typing || held ? SCREEN.active : failed ? SCREEN.failure : s.kind !== 'story' || s.id === 'opening' || s.id === 'ending' ? SCREEN.message : s.id === 'startup' || s.id === 'falling' ? SCREEN.startup : SCREEN.story;
    const out: View = { ...atmosphere(s, settings.calm) };

    out.screen = screen;
    out.stage = typing && g.timed ? STAGE[g.stage] : 0;
    out.calm = settings.calm;
    // The menu covers the terminal. Only the countdown after it needs the pause screen.
    out.paused = s.paused && !menu.open;
    out.pauseText = g.countdown > 0 ? `RESUMING IN ${g.countdown}` : 'PRESS ANY KEY TO CONTINUE';
    Object.assign(out, { correct: this.correct, errors: this.errors, errorFlip: this.errors % 2 === 1, shakeFlip: this.shakeFlip, ghosts: this.ghosts, knocks: this.knocks, lastKey: this.lastKey, hint: this.hint });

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
    out.done = own.slice(0, from).join('');
    out.next = from < own.length ? seen(own[from]!) : '';
    // Some characters are not shown, because the player has to know them.
    out.rest = own.slice(from + 1).map((c, i) => (line.start + from + 1 + i >= g.hideFrom ? '?' : c)).join('');
    if (typing && g.masked) out.next = '?';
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
    out.nextKey = live && !g.masked ? part(chars[g.index] ?? '') : 0;
    out.nudge = live && g.idleMs > NUDGE_MS ? 1 : 0;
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
    if (s.kind === 'title') Object.assign(out, { cardTop: 'VAYU STUDIO', cardTitle: 'LAST WORD', cardSub: 'CHAPTER 01   THE AWAKENING', cardA: 'PRESS ANY KEY TO BEGIN', cardB: '', cardFoot: 'ESC  SETTINGS          BEST WITH SOUND' });
    else if (s.kind === 'end') Object.assign(out, { cardTop: 'CHAPTER 01 COMPLETE', cardTitle: 'THE AWAKENING', cardSub: '', cardA: 'THE NOTE SAYS DON\'T OPEN IT. THE VOICE SAYS DON\'T LEAVE.', cardB: 'WHICH ONE IS TELLING THE TRUTH?', cardFoot: 'CHAPTER 02 IS NOT READY YET          ENTER  PLAY AGAIN' });
  }

  /** The challenge that was just finished, for the moment its command stays up. */
  private heldId(s: ChapterSnapshot): string {
    return HELD[s.id] ?? s.id;
  }
}

const HELD: Record<string, string> = { startup: 'wake', falling: 'lights', valve: 'oxygen', reveal: 'pump', scanned: 'scan', counted: 'count', warming: 'heat', answer: 'contact', logread: 'log', shared: 'share', open: 'line', ending: 'hold' };
