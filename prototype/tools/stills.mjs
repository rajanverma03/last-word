// Renders the scene at set moments of the chapter with the Rive CLI, without a
// browser and without signing. It drives the real chapter, so the words, light
// and camera are the ones the game shows.
// Usage: node tools/stills.mjs <output folder> [name pattern] [WIDTHxHEIGHT]
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { STORY } from '../src/content/story.ts';
import { Chapter } from '../src/core/chapter.ts';
import { Terminal } from '../src/presenters/terminal.ts';
import { Menu } from '../src/ui/menu.ts';
import { CHAR_PART } from '../src/generated/keys.ts';

const OUT = resolve(process.argv[2] ?? 'stills'), FILTER = process.argv[3] ?? '', SIZE = process.argv[4] ?? '1920x1080';
const settings = { sound: true, master: 8, effects: 8, ambience: 7, deadline: true, calm: false };
mkdirSync(OUT, { recursive: true });

// name, step, [ms to wait | text to type | '!' to press a wrong key | 'menu'], ...
const SHOTS = [
  ['01-title', 'title', 2500], ['02-opening', 'opening', 2500], ['03-wake', 'wake', 600], ['04-wake-half', 'wake', 300, 'WA', 900], ['05-startup', 'startup', 3800],
  ['49-valve', 'valve', 3000], ['50-pump', 'pump', 500, 'PUSH', 200, 'PUSH AG', 900], ['51-pump-failed', 'pump', 20500], ['34-lights', 'lights', 500, 'LIGHT', 900], ['35-falling-door', 'falling', 4600], ['36-falling', 'falling', 8600], ['37-knocks', 'knocks', 7000], ['38-count', 'count', 900], ['39-count-wrong', 'count', 700, '2', 200, '!', 200], ['40-counted', 'counted', 5000], ['41-log', 'log', 600, 'OPEN LOG ', 700], ['42-logread', 'logread', 8400], ['43-logread-end', 'logread', 13200], ['44-share', 'share', 600, 'SEND HEAT TO DE', 900], ['45-shared', 'shared', 7000], ['46-open', 'open', 8400], ['47-hold', 'hold', 500, 'I AM HERE', 200, 'STAY ', 2500], ['48-hold-failed', 'hold', 12500], ['06-oxygen', 'oxygen', 900], ['07-oxygen-space', 'oxygen', 600, 'RESTORE', 300], ['08-oxygen-wrong', 'oxygen', 600, 'RESTORE', 200, '!', 150], ['09-oxygen-critical', 'oxygen', 600, 'RESTORE OX', 15300], ['10-oxygen-failed', 'oxygen', 21500],
  ['11-reveal', 'reveal', 5500], ['12-reveal-two', 'reveal', 10200], ['13-scan', 'scan', 600, 'SCAN DECK ', 900], ['14-scan-failed', 'scan', 16500], ['15-scanned', 'scanned', 2600], ['16-scanned-end', 'scanned', 7500],
  ['17-heat', 'heat', 2000], ['18-heat-line-two', 'heat', 2000, 'SEND HEAT TO ', 12500], ['19-heat-failed', 'heat', 23500], ['20-warming', 'warming', 3000], ['21-cold', 'warming', 12000],
  ['22-contact', 'contact', 600, 'WHO ARE', 6500], ['23-answer', 'answer', 5000], ['24-note', 'answer', 7600], ['25-line', 'line', 600, 'BOOST', 1200], ['26-line-two', 'line', 400, 'BOOST SIGNAL', 200, 'KEEP LI', 1800], ['27-line-failed', 'line', 21000],
  ['28-ending-words', 'ending', 10800], ['29-ending-door', 'ending', 14000], ['30-ending-bolt', 'ending', 16500], ['31-end', 'end', 3000], ['60-land', 'oxygen', 600, 'RESTORE ', 40], ['61-chain', 'oxygen', 600, 'RESTORE OXYG', 70], ['62-wrong', 'oxygen', 600, 'RESTORE', 200, '!', 40], ['63-wrong-late', 'oxygen', 600, 'RESTORE', 200, '!', 120], ['64-done', 'pump', 500, 'PUSH', 40], ['65-done-late', 'pump', 500, 'PUSH', 140], ['66-done-steam', 'pump', 500, 'PUSH', 420], ['67-line-two', 'heat', 700, 'SEND HEAT TO DE', 50], ['32-menu', 'oxygen', 900, 'menu', 300], ['33-offer', 'oxygen', 'fail3', 1500],
  ['c01-cell', 'cell', 1900], ['c02-cell-late', 'cell', 7600], ['c03-power', 'power', 500, 'START BACKUP', 900], ['c04-breach', 'breach', 5800], ['c05-vents', 'vents', 600, 'SHUT VENT 1', 200, 'SHUT', 9000], ['c06-held', 'held', 4300], ['c07-ask', 'ask', 600, 'WHY ARE', 1200], ['c08-readit', 'readit', 8000], ['c09-repair', 'repair', 600, 'DO', 900], ['c10-truth', 'truth', 13500], ['c11-truth-end', 'truth', 20000],
  ['c12-memory', 'memory', 600, 'I REMEM', 900], ['c13-forgiven', 'forgiven', 9000], ['c14-call', 'call', 600, 'CAN ', 900], ['c15-answered', 'answered', 3500], ['c16-choice', 'choice', 1500], ['c17-choice-open', 'choice', 900, 'OPEN', 900], ['c18-choice-shut', 'choice', 900, 'LEAVE IT', 900],
  ['d01-jammed', 'jammed', 3300], ['d02-lever', 'lever', 600, 'PULL', 200, 'PULL HA', 900], ['d03-bolt', 'slide', 2400], ['d04-half', 'slide', 3700], ['d05-open', 'slide', 6700], ['d06-letgo', 'slide', 13000], ['d07-grip', 'grip', 600, 'I HAVE', 1500], ['d08-inside', 'inside', 5800], ['d09-hello', 'hello', 1500], ['d10-dawn', 'dawn', 8500], ['d11-end', 'endHello', 2500],
  ['e01-shut', 'shut', 2700], ['e02-thanks', 'thanks', 900], ['e03-fading', 'fading', 6000], ['e04-goodbye', 'goodbye', 900, 'GOOD', 700], ['e05-alone', 'alone', 6000], ['e06-help', 'alone', 11500], ['e07-end', 'endGoodbye', 2500],
].filter(([name]) => new RegExp(FILTER).test(name));

const lines = [`viewport ${SIZE}`];
for (const [name, from, ...acts] of SHOTS) {
  const chapter = new Chapter(STORY, { from }), terminal = new Terminal(), menu = new Menu(settings, () => true), last = {};
  let now = 0; const events = [], held = new Map();
  const write = () => {
    const ghost = terminal.observe(events, chapter.snapshot); events.length = 0;
    if (ghost) held.set(ghost, now + 150);
    const masks = [0, 0, 0]; for (const [p, until] of held) if (until > now) masks[Math.floor((p - 1) / 20)] |= 1 << ((p - 1) % 20);
    const view = { ...terminal.view(chapter.snapshot, settings, menu), keysA: masks[0], keysB: masks[1], keysC: masks[2] };
    for (const [k, v] of Object.entries(view)) if (last[k] !== v) { last[k] = v; lines.push(`data ${k}=${k === 'otherColor' ? (v >>> 0).toString(16).toUpperCase() : typeof v === 'string' ? v.replace(/ $/, '\u00a0') : v}`); }
  };
  const wait = (ms) => { for (let t = 0; t < ms; t += 100) { const d = Math.min(100, ms - t); now += d; chapter.tick(now, events); write(); lines.push(`advance ${d}ms`); } };
  const type = (c, wrong) => { chapter.handle({ type: 'char', char: wrong ? '#' : c, code: `Key${wrong ? 'K' : c}`, at: now }, events); held.set(CHAR_PART[wrong ? 'K' : c], now + 90); write(); };
  lines.push('reload');
  chapter.begin(now, events); write(); lines.push('advance 100ms');
  for (const act of acts) {
    if (typeof act === 'number') wait(act);
    else if (act === '!') type('', true);
    else if (act === 'menu') { chapter.handle({ type: 'focusLost', at: now }, events); menu.show(true); menu.press('down'); menu.press('down'); write(); }
    else if (act === 'fail3') for (let i = 0; i < 2; i++) { while (chapter.snapshot.game.phase !== 'failure') { now += 100; chapter.tick(now, events); } for (let k = 0; k < 6; k++) { now += 100; chapter.tick(now, events); } if (!i) chapter.handle({ type: 'control', action: 'confirm', at: now }, events); }
    else for (const [i, c] of [...act].entries()) { if (i) wait(120); type(c); }
  }
  lines.push(`screenshot ${OUT}/${name}.png`);
}
lines.push('quit');
const run = spawnSync(`${homedir()}/.rive/bin/rive`, [fileURLToPath(new URL('../rive/last_word', import.meta.url)), '--commands'], { input: lines.join('\n') + '\n', encoding: 'utf8', maxBuffer: 1e9 });
const bad = [...new Set((run.stdout + run.stderr).split('\n').filter((l) => /^err|[1-9]\d* (error|warning)/i.test(l)))];
if (bad.length) console.log(bad.slice(0, 20).join('\n'));
console.log(`${SHOTS.length} stills in ${OUT}`);
