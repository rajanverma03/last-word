// Plays the same key presses through the web version's code and through the
// Rive Realm version, and compares every word, number and light on the way.
// Every sound asked for is compared too, apart from the random ones.
// The Realm file runs in the Rive CLI, so this needs no browser and no signing.
// Usage: node tools/realm-compare.mjs [door|shut] [frames between checks]
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAPTERS, STARTS, STORY } from '../src/content/story.ts';
import { Chapter } from '../src/core/chapter.ts';
import { Terminal } from '../src/presenters/terminal.ts';
import { keySound, levels, LOOP_NAMES, shots } from '../src/audio/mix.ts';
import { Menu } from '../src/ui/menu.ts';
import { reach } from '../src/ui/progress.ts';

const PICK = process.argv[2] === 'shut' ? 1 : 0, EVERY = Number(process.argv[3] ?? 15), FRAME = Math.fround(1 / 60) * 1000;
const settings = { sound: true, master: 8, effects: 8, ambience: 7, deadline: true, calm: false }, progress = { at: '', chapters: 2, endings: [] };
const chapter = new Chapter(STORY, { starts: STARTS }), menu = new Menu(settings, () => ['story', 'challenge'].includes(chapter.snapshot.kind)), terminal = new Terminal(progress);
const dir = mkdtempSync(join(tmpdir(), 'realm-')), lines = ['viewport 480x270', 'advance 1', 'draw 1', 'advance 1'], checks = [], events = [] = [];
const heard = [];
let now = 0, frames = 0, ticks = 0, count = 0, tapped = '', view = {};

function publish() {
  if (events.includes('stepStarted')) reach(progress, chapter.snapshot.id);
  if (events.includes('paused') && !menu.open) menu.show(true);
  const s = chapter.snapshot, typed = events.some((e) => ['charAccepted', 'charRejected', 'activated'].includes(e));
  terminal.observe(events, s, settings.calm);
  view = { ...view, ...terminal.view(s, settings, menu) };
  for (const e of events) for (const x of shots(e, s, count++)) sound(x);
  events.length = 0;
  if (ticks % 60 === 0) { const l = levels(s, view, menu.open); heard.push(['levels', ...LOOP_NAMES.map((k) => l[k]), l.ventRate, l.tensionRate]); }
  if (tapped && !typed && !menu.open) sound({ ...keySound(tapped, count++), gain: 0.7 });
  tapped = '';
}
function sound({ name, gain = 1, rate = 1, pan = 0, place = 'near', delay = 0 }) { heard.push([name, gain, rate, pan, ['near', 'room', 'corridor'].indexOf(place), delay]); }
function check() { const file = join(dir, `${checks.length}.json`); lines.push(`data-dump ${file}`); checks.push({ file, id: chapter.snapshot.id, ms: chapter.snapshot.ms, view: { ...view } }); }
function frame() { now += FRAME; ticks++; chapter.tick(now, events); publish(); }
function wait(n) { for (let i = 0; i < n; i++) { frame(); lines.push('advance 1'); if (++frames % EVERY === 0) check(); } }
const NAME = { ' ': 'space', Enter: 'enter', Escape: 'escape', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'confirm', Escape: 'back' };
function press(key) {
  const char = key.length === 1, code = key === ' ' ? 'Space' : /\d/.test(key) ? `Digit${key}` : char ? `Key${key.toUpperCase()}` : key;
  const name = NAME[key] ?? (/\d/.test(key) ? key.charCodeAt(0) : key.toLowerCase());
  tapped = code;
  // The CLI plays one frame after every key command, so a letter clicks once before it is typed.
  lines.push(`key ${name}:down`);
  if (char) { frame(); lines.push(`text ${key.toLowerCase()}`); }
  if (menu.open) {
    const r = NAV[key] ? menu.press(NAV[key]) : 'none';
    if (r !== 'none') sound({ name: r === 'moved' ? 'move' : 'change' });
    if (r === 'changed') chapter.setDeadline(settings.deadline);
    if (r === 'restart') chapter.restart(now, events); else if (r === 'close') chapter.resume(now, events);
  } else if (key === 'Escape') { chapter.handle({ type: 'control', action: 'pause', at: now }, events); menu.show(chapter.snapshot.paused); sound({ name: 'move' }); }
  else {
    const event = char ? { type: 'char', char: key.toLowerCase(), code, at: now } : { type: 'control', action: 'confirm', at: now };
    const n = Number(key);
    if (chapter.snapshot.kind === 'title') { const go = n >= 1 && n <= 2 ? CHAPTERS[n - 1].first : progress.at; if (go) chapter.goTo(go, now, events); else chapter.handle(event, events); }
    else chapter.handle(event, events);
  }
  publish(); frame(); lines.push(`key ${name}:up`); { const k = keySound(code, 0); sound({ name: `up${count++ % 6}`, pan: k.pan, rate: NaN }); } frame(); check();
}
/** Types the current command to its end, at a steady pace, letting the other person type theirs. */
function solve(id, gap = 6) {
  for (let guard = 0; chapter.snapshot.id === id && guard < 4000; guard++) {
    const g = chapter.snapshot.game;
    if (g.phase !== 'active' || g.helped) { wait(1); continue; }
    press([...(PICK && g.or ? g.or : g.phrase)][g.index]); wait(gap);
  }
}
const until = (test, what) => { for (let i = 0; !test(); i++) { if (i > 4000) throw new Error(`stuck at ${chapter.snapshot.id}: ${what}`); wait(1); } };

chapter.begin(now, events); publish();
wait(30); press('Escape'); wait(5); for (const k of ['ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter', 'Enter', 'Escape']) { press(k); wait(2); }
press('x');
for (const step of STORY.slice(1)) {
  if (chapter.snapshot.id === 'endHello' || chapter.snapshot.id === 'endGoodbye') break;
  const s = STORY.find((x) => x.id === chapter.snapshot.id);
  if (s.kind === 'story') until(() => chapter.snapshot.id !== s.id, 'story');
  else if (s.kind === 'end') { wait(200); press('Enter'); }
  else {
    wait(20);
    if (s.id === 'oxygen') { press('r'); wait(4); press('k'); wait(4); press('Escape'); wait(30); press('Enter'); wait(200); }
    if (s.id === 'log') { solve0('open log '); press('9'); wait(5); press('9'); wait(20); }
    if (s.id === 'repair') { press('d'); wait(3); press('k'); wait(3); press('k'); wait(10); }
    if (s.id === 'choice') { press(PICK ? 'l' : 'o'); wait(4); press('q'); wait(4); press('q'); wait(10); }
    if (s.id === 'scan') { // fail twice, look at the offer of more time, refuse it once, then take it
      for (let i = 0; i < 2; i++) { until(() => chapter.snapshot.game.phase === 'failure', 'failure'); wait(90); press(i ? ' ' : 'Enter'); wait(10); }
      until(() => chapter.snapshot.game.phase === 'failure', 'failure'); wait(90); press('Enter'); wait(10);
    }
    if (s.id === 'count') wait(700);
    if (s.id === 'heat') wait(600);
    solve(s.id, s.id === 'hold' ? 20 : 6);
  }
}
function solve0(text) { for (const c of text) { press(c); wait(4); } }
wait(200);
lines.push('quit');

// A copy that says every sound it asks for
const rive = fileURLToPath(new URL('../rive/', import.meta.url)), copy = join(dir, 'last_word_realm');
cpSync(`${rive}last_word_realm`, copy, { recursive: true }); cpSync(`${rive}last_word`, join(dir, 'last_word'), { recursive: true });
const patch = (from, to) => { const f = join(copy, 'sound.as'), t = readFileSync(f, 'utf8'); if (!t.includes(from)) throw new Error(`sound.as changed: ${from}`); writeFileSync(f, t.replace(from, from + to)); };
patch('this.now - this.heardAt < 0.3;', ' this.running = true;');
patch('private play(shot: Shot): void {', ' console.log("@ " + shot.name + " " + [shot.gain, shot.rate, shot.pan, <f64>shot.place, shot.delay].join(" "));');
patch('d.tensionRate = l.tensionRate;', ' if ((d.beat - 3) % 60 == 0) { console.log("@ levels " + o.join(" ") + " " + l.ventRate.toString() + " " + l.tensionRate.toString()); }');
const run = spawnSync(`${homedir()}/.rive/bin/rive`, [copy, '--commands'], { input: lines.join('\n') + '\n', encoding: 'utf8', maxBuffer: 1e9 });
const noise = [...new Set((run.stdout + run.stderr).split('\n').filter((l) => /^err|console|trap|[1-9]\d* error/i.test(l) && !l.includes('@ ')))];
if (noise.length) console.log(noise.slice(0, 10).join('\n'));
let compared = 0; const wrong = new Map();
for (const c of checks) {
  const got = Object.fromEntries(JSON.parse(readFileSync(c.file, 'utf8')).viewModel.properties.map((p) => [p.name, p.value]));
  for (const [k, want] of Object.entries(c.view)) {
    if (k === 'otherColor') continue;
    compared++;
    const have = got[k], same = typeof want === 'number' ? Math.abs(have - want) < 0.002 * Math.max(1, Math.abs(want)) : have === want;
    if (!same) { const w = wrong.get(k) ?? []; w.push(`${c.id} ${Math.round(c.ms)} ms: web ${JSON.stringify(want)}, realm ${JSON.stringify(have)}`); wrong.set(k, w); }
  }
}
rmSync(dir, { recursive: true, force: true });
const RANDOM = /^(creak\d|clank\d|groan|frost|alert|lampO)/, asked = (run.stdout + run.stderr).split('\n').filter((l) => l.includes('@ ')).map((l) => l.split('@ ')[1].split(' ').map((v, i) => (i ? Number(v) : v)));
const mine = heard.filter((x) => !RANDOM.test(x[0])), theirs = asked.filter((x) => !RANDOM.test(x[0]));
for (let i = 0; i < Math.max(mine.length, theirs.length); i++) {
  compared++;
  if (mine[i]?.[0] === theirs[i]?.[0] && mine[i].every((v, j) => !j || Number.isNaN(v) || Math.abs(v - theirs[i][j]) < 0.002)) continue;
  wrong.set('sound', [...(wrong.get('sound') ?? []), `number ${i}: web ${JSON.stringify(mine[i])}, realm ${JSON.stringify(theirs[i])}`]);
}
for (const [k, w] of wrong) console.log(`${k}: ${w.length} different\n   ${w.slice(0, 3).join('\n   ')}`);
console.log(`${PICK ? 'door shut' : 'door opened'}: ${checks.length} moments over ${Math.round(now / 1000)} s of play, ${compared} values compared, ${mine.length} of them sounds, ${[...wrong.values()].reduce((n, w) => n + w.length, 0)} different. Last step: ${chapter.snapshot.id}`);
process.exitCode = wrong.size ? 1 : 0;
