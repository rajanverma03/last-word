// Takes the review screenshots in real Chrome, always the same moments of one
// continuous run. Usage: node tools/browser/capture.mjs [output folder] [scale]
// Needs `npm run build && npm run preview`.
import { mkdirSync } from 'node:fs';
import { launch, sleep } from './chrome.mjs';

const OUT = process.argv[2] ?? 'captures', scale = Number(process.argv[3] ?? 1), BASE = process.env.URL ?? 'http://localhost:4173/';
mkdirSync(OUT, { recursive: true });
const b = await launch({ width: 1920, height: 1080, scale });
const shot = async (name) => { await b.shot(`${OUT}/${name}.png`); console.log(name); };
const left = (x) => b.until(`lastWord.game.timeLeft<=${x}`, 40_000);
const storyAt = (id, ms) => b.until(`lastWord.chapter.snapshot.id==='${id}' && lastWord.chapter.snapshot.ms>=${ms}`, 40_000);
await b.open(`${BASE}?debug`);
await sleep(Number(process.env.SPLASH ?? 6000)); await shot('01-title');
await b.press('x'); await storyAt('opening', 5200); await shot('02-do-not');
await b.step('wake'); await sleep(500); await b.type('wa', 200); await sleep(700); await shot('03-wake'); await b.type('ke', 200);
await storyAt('startup', 3600); await shot('04-start-up');
await b.step('lights'); await sleep(300); await b.type('lights', 120); await sleep(400); await shot('05-lights-on'); await b.type(' on', 120); await storyAt('falling', 4300); await shot('06-corridor'); await storyAt('falling', 8000); await shot('07-oxygen-falling');
await b.step('oxygen'); await sleep(500); await b.type('restore', 100); await sleep(250); await shot('08-oxygen'); await b.press('z'); await sleep(120); await shot('09-wrong-key');
await left(0.1); await shot('10-oxygen-critical'); await b.phase('failure'); await sleep(2500); await shot('11-oxygen-lost');
await b.press('Enter'); await b.phase('active'); await b.solve(80);
await b.step('pump'); await sleep(2500); await b.type('push', 100); await sleep(500); await b.type('push ag', 100); await sleep(300); await shot('12-pump'); await b.solve(100);
await storyAt('reveal', 5600); await shot('13-life-sign'); await storyAt('reveal', 10_200); await shot('14-air-in-use');
await b.step('scan'); await sleep(300); await b.type('scan deck ', 100); await sleep(800); await shot('15-scan'); await b.type('04', 100); await storyAt('scanned', 7600); await shot('16-sealed');
await storyAt('knocks', 6400); await shot('17-knocks'); await b.step('count'); await sleep(600); await b.type('2', 100); await sleep(500); await shot('18-count'); await b.solve(200);
await b.step('heat'); await sleep(1500); await b.type('send heat to st', 100); await left(0.18); await shot('19-heat-critical'); await b.solve(60); await storyAt('warming', 6600); await shot('20-warming'); await storyAt('warming', 11_900); await shot('21-cold');
await b.step('contact'); await sleep(300); await b.type('who are', 120); await sleep(1200); await shot('22-contact'); await b.solve(100); await storyAt('answer', 7600); await shot('23-note');
await b.step('log'); await sleep(300); await b.type('open log 2', 100); await sleep(500); await shot('24-log'); await b.solve(120); await storyAt('logread', 8000); await shot('25-last-entry');
await b.step('share'); await sleep(300); await b.type('send heat to', 100); await sleep(400); await shot('26-share-heat'); await b.solve(80); await storyAt('shared', 6900); await shot('27-freezing');
await b.step('line'); await sleep(300); await b.type('boost signal', 100); await sleep(500); await b.type('keep li', 100); await sleep(800); await shot('28-line'); await b.solve(80); await storyAt('open', 8500); await shot('29-still-there');
await b.step('hold'); await sleep(300); await b.type('i am here', 110); await sleep(500); await b.type('stay ', 110); await sleep(300); await shot('30-stay-with-me'); await b.solve(100);
await storyAt('ending', 10_800); await shot('31-do-not-leave-me'); await storyAt('ending', 15_600); await shot('32-first-bolt'); await b.step('end'); await sleep(2500); await shot('33-complete');
await b.open(`${BASE}?debug&from=oxygen`); await sleep(6000); await b.press('Escape'); await sleep(500); await b.press('ArrowDown'); await b.press('ArrowDown'); await sleep(300); await shot('34-settings');
if (b.log.length) console.log('console:', b.log);
await b.close();
