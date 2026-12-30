import { Soundscape } from './audio/soundscape.ts';
import type { RoomState } from './audio/mix.ts';
import { practice, withTime } from './content/awakening.ts';
import { CHAPTERS, STARTS, STORY, TEXTS } from './content/story.ts';
import { Chapter, type ChapterEvent } from './core/chapter.ts';
import type { InputEvent } from './core/types.ts';
import { KeyboardAdapter } from './input/keyboard.ts';
import { RiveBridge } from './presenters/rive-bridge.ts';
import { Terminal } from './presenters/terminal.ts';
import { Menu, type Nav } from './ui/menu.ts';
import { loadProgress, reach, saveProgress } from './ui/progress.ts';
import { loadSettings, saveSettings } from './ui/settings.ts';
import { announce } from './ui/speech.ts';

// Review settings, all optional: ?from=scan (start at a step)  ?duration=10
// ?deadline=off  ?motion=reduced  ?sound=off  ?pixels=2000000  ?phrase=...
// ?debug
const query = new URLSearchParams(location.search);
const seconds = Number(query.get('duration'));
const phrase = query.get('phrase')?.trim();
let steps = phrase ? practice(phrase, 18_000) : STORY;
if (seconds > 0) steps = withTime(steps, seconds * 1000);

const box = (() => { try { return localStorage; } catch { return null; } })();
const settings = loadSettings({ sound: true, master: 8, effects: 8, ambience: 7, deadline: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }, box);
if (query.get('deadline') === 'off') settings.deadline = false;
if (query.get('motion') === 'reduced') settings.calm = true;
if (query.get('sound') === 'off') settings.sound = false;

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const stage = find('#stage'), notice = find('#notice'), spoken = find('#spoken');
const message = notice.querySelector('p')!, retry = notice.querySelector('button')!;

const base = import.meta.env.BASE_URL;
const chapter = new Chapter(steps, { deadline: settings.deadline, from: query.get('from') ?? undefined, starts: phrase ? undefined : STARTS });
const menu = new Menu(settings, () => chapter.snapshot.kind === 'story' || chapter.snapshot.kind === 'challenge');
const progress = loadProgress(box);
const terminal = new Terminal(progress);
const audio = new Soundscape(`${base}audio/`, settings);
const bridge = new RiveBridge(stage, { src: `${base}last_word.riv`, pixelBudget: Number(query.get('pixels')) || undefined });
const events: ChapterEvent[] = [];
const keeps = !phrase && !query.has('from');
let live = false;
let begun = false;
let idleKey = ''; // pressed, and not yet known to have typed anything

function publish(now: number): void {
  const s = chapter.snapshot;
  // A place opened by its address is for review and must not touch a player's saved game.
  if (keeps && events.includes('stepStarted') && reach(progress, s.id)) saveProgress(progress, box);
  if (events.includes('paused') && !menu.open) menu.show(true); // focus loss, or Escape during play
  const ghost = terminal.observe(events, s, settings.calm);
  if (ghost) bridge.ghost(ghost, now);
  const view = terminal.view(s, settings, menu);
  bridge.present(view, now);
  audio.update(events, s, view as unknown as RoomState, menu.open);
  if (idleKey) {
    const typed = events.some((e) => e === 'charAccepted' || e === 'charRejected' || e === 'activated');
    if (!typed && !menu.open) audio.tap(idleKey);
    idleKey = '';
  }
  if (events.length === 0) return;
  const words = announce(events, s, TEXTS);
  if (words && !menu.open) spoken.textContent = words;
  events.length = 0;
}

function openMenu(at: number): void {
  chapter.handle({ type: 'control', action: 'pause', at }, events);
  menu.show(chapter.snapshot.paused);
  audio.menu('moved');
  spoken.textContent = `${menu.heading}. ${menu.spoken}. Use the arrow keys to choose and change, Enter to select, Escape to go back.`;
}

function pressMenu(nav: Nav, at: number): void {
  const result = menu.press(nav);
  if (result === 'none') return;
  if (result === 'changed') {
    chapter.setDeadline(settings.deadline);
    audio.apply();
    saveSettings(settings, box);
  }
  audio.menu(result);
  if (result === 'restart') chapter.restart(at, events);
  else if (result === 'close') { chapter.resume(at, events); spoken.textContent = 'Continuing.'; }
  else spoken.textContent = menu.spoken;
}

/** The title: a number picks a chapter, any other key goes on from the saved place. */
function begin(event: InputEvent): void {
  const saved = progress.at || progress.chapters > 1, n = event.type === 'char' ? Number(event.char) : 0;
  const chosen = saved && n >= 1 && n <= progress.chapters ? CHAPTERS[n - 1]!.first : progress.at;
  if (chosen) chapter.goTo(chosen, event.at, events); else chapter.handle(event, events);
}

const keyboard = new KeyboardAdapter({
  input(event: InputEvent) {
    if (!live) return;
    if (event.type !== 'focusLost') audio.unlock();
    if (event.type === 'control' && event.action === 'pause') {
      if (menu.open) pressMenu('back', event.at); else openMenu(event.at);
    } else if (menu.open) {
      if (event.type === 'control') pressMenu('confirm', event.at);
      else if (event.type === 'focusLost') chapter.handle(event, events);
    } else if (chapter.snapshot.kind === 'title' && event.type !== 'focusLost') begin(event);
    else chapter.handle(event, events);
    publish(event.at);
  },
  arrow(direction, at) {
    if (!live || !menu.open) return;
    pressMenu(direction, at);
    publish(at);
  },
  key: (code, down) => { bridge.key(code, down); if (!live) return; if (down) idleKey = code; else audio.release(code); },
  releaseAll: () => bridge.releaseAll(),
});

function frame(now: number): void {
  if (live) {
    chapter.tick(now, events);
    publish(now);
  }
  requestAnimationFrame(frame);
}

function say(text: string, canRetry = false): void {
  notice.hidden = false;
  notice.classList.toggle('busy', !canRetry);
  message.textContent = text;
  retry.hidden = !canRetry;
  if (canRetry) retry.focus();
}

const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));

async function start(): Promise<void> {
  say('Waking the station');
  void audio.load(); // never waited for: the game is complete without sound
  for (let attempt = 0; ; attempt++) {
    try {
      await bridge.load(contextLost);
      break;
    } catch (error) {
      console.error(error);
      if (attempt === 0) continue;
      return say('The scene could not be loaded. Check the connection and try again.', true);
    }
  }
  bridge.present(terminal.view(chapter.snapshot, settings, menu), performance.now());
  // Only visible time counts: browsers stop drawing hidden tabs, which is not a fault.
  let waited = 0, last = await nextFrame();
  while (!bridge.drawn) {
    const now = await nextFrame();
    waited += Math.min(100, now - last);
    last = now;
    if (waited > 15_000) return say('The 3D scene did not start. This browser may have blocked it.', true);
  }
  performance.mark('playable');
  notice.hidden = true;
  if (!begun) {
    begun = true;
    chapter.begin(performance.now(), events);
  }
  live = true;
  if (window.parent !== window) window.focus(); // inside another page, such as itch.io, the keys must reach the game
}

function contextLost(): void {
  live = false;
  chapter.handle({ type: 'focusLost', at: performance.now() }, events); // stops the clock
  if (events.includes('paused') && !menu.open) menu.show(true);
  events.length = 0;
  say('The graphics were reset. Rebuilding');
  setTimeout(() => void start(), 300);
}

retry.addEventListener('click', () => void start());
addEventListener('pointerdown', () => audio.unlock()); // a click on the title is enough for sound
document.addEventListener('visibilitychange', () => audio.hide(document.hidden));
new ResizeObserver(() => bridge.resize()).observe(stage);
if (query.has('debug')) Object.assign(window, { lastWord: { chapter, bridge, audio, menu, settings, terminal, get game() { return chapter.snapshot.game; } } });

if (!document.createElement('canvas').getContext('webgl2')) say('LAST WORD needs WebGL 2. Please use a current version of Google Chrome on a computer.');
else {
  keyboard.attach(window);
  requestAnimationFrame(frame);
  void start();
}
