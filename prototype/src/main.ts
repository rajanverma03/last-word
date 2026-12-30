import { SynthAudio } from './audio/synth.ts';
import { AWAKENING } from './content/awakening.ts';
import { Game } from './core/game.ts';
import type { GameEvent, InputEvent } from './core/types.ts';
import { KeyboardAdapter } from './input/keyboard.ts';
import { RiveBridge } from './presenters/rive-bridge.ts';
import { SessionLog } from './session-log.ts';

// Review settings, all optional: ?duration=10  ?deadline=off  ?motion=reduced
// ?sound=off  ?pixels=2000000  ?phrase=...  ?debug  ?player=P1 (playtest notes)
const query = new URLSearchParams(location.search);
const seconds = Number(query.get('duration'));
const beat = {
  ...AWAKENING.beat,
  phrase: query.get('phrase')?.trim() || AWAKENING.beat.phrase,
  timeMs: query.get('deadline') === 'off' ? 0 : seconds > 0 ? seconds * 1000 : AWAKENING.beat.timeMs,
};
const calm = query.get('motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.querySelector<HTMLElement>('#stage')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const spoken = document.querySelector<HTMLElement>('#spoken')!;

const game = new Game(beat);
const audio = query.get('sound') === 'off' ? null : new SynthAudio();
const bridge = new RiveBridge(stage, { src: `${import.meta.env.BASE_URL}last_word.riv`, phrase: beat.phrase, text: AWAKENING.text, calm, pixelBudget: Number(query.get('pixels')) || undefined });
const player = query.get('player')?.trim();
const log = player ? new SessionLog(player, beat.phrase, performance.now()) : null;
const events: GameEvent[] = [];
let live = false;

function publish(now: number): void {
  bridge.present(game.snapshot, events, now);
  if (events.length === 0) return;
  audio?.play(events, game.snapshot);
  log?.observe(events, game.snapshot, now);
  speak();
  events.length = 0;
}

// The same information as the screen, for assistive technology.
function speak(): void {
  const t = AWAKENING.text;
  for (const e of events) {
    if (e === 'phraseStarted') spoken.textContent = `${t.title}. ${t.subtitle}. ${t.instruction}: ${beat.phrase}`;
    else if (e === 'succeeded') spoken.textContent = `${t.success.join('. ')}. Press Enter to play again.`;
    else if (e === 'failed') spoken.textContent = `${t.failure.join('. ')}. Press Enter to try again.`;
    else if (e === 'paused') spoken.textContent = 'Paused. Press any key to continue.';
  }
}

const keyboard = new KeyboardAdapter({
  input(event: InputEvent) {
    if (!live) return;
    if (event.type !== 'focusLost') audio?.unlock();
    game.handle(event, events);
    publish(event.at);
  },
  key: (code, down) => bridge.key(code, down),
  releaseAll: () => bridge.releaseAll(),
});

function frame(now: number): void {
  if (live) {
    game.tick(now, events);
    publish(now);
  }
  requestAnimationFrame(frame);
}

function say(message: string, retry = false): void {
  notice.hidden = false;
  notice.querySelector('p')!.textContent = message;
  notice.querySelector('button')!.hidden = !retry;
}

const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));

async function start(): Promise<void> {
  say('Loading');
  audio?.prepare();
  for (let attempt = 0; ; attempt++) {
    try {
      await bridge.load(contextLost);
      break;
    } catch (error) {
      console.error(error);
      if (attempt === 0) continue;
      return say('The scene could not be loaded.', true);
    }
  }
  publish(performance.now());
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
  live = true;
  log?.ready(performance.now());
}

function contextLost(): void {
  live = false;
  game.handle({ type: 'focusLost', at: performance.now() }, events); // stops the clock
  events.length = 0;
  say('The graphics were reset. Rebuilding.');
  setTimeout(() => void start(), 300);
}

notice.querySelector('button')!.addEventListener('click', () => void start());
new ResizeObserver(() => bridge.resize()).observe(stage);
if (query.has('debug')) Object.assign(window, { lastWord: { game, bridge, audio } });

if (!document.createElement('canvas').getContext('webgl2')) say('LAST WORD needs WebGL 2. Please use a current version of Google Chrome on a computer.');
else {
  keyboard.attach(window);
  requestAnimationFrame(frame);
  void start();
}
