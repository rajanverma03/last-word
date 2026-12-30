// Films the raw material for the trailer: the real game, drawn at 2560 x 1440 so
// that close shots stay sharp, played by a script.
// Usage: node tools/trailer/take.mjs [folder]     Needs the preview running.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { sleep } from '../browser/chrome.mjs';
import { act, onOneClock, perform, studio } from '../browser/film.mjs';
const DIR = process.argv[2] ?? 'takes'; mkdirSync(DIR, { recursive: true });
const b = await studio({ scale: Number(process.env.SCALE ?? 1.3334), query: `&pixels=${process.env.PIXELS ?? 3700000}`, mbps: 60 });
const go = async (id, wait = 1000) => { await b.step(id, 60_000); await sleep(wait); };
const all = async (wpm, pick = 0) => act(b, await b.evaluate('lastWord.chapter.snapshot.id'), { wpm, pick });
await b.roll(`${DIR}/raw.mp4`);
await b.until('performance.now() - __f.t0 > 9000'); await b.press('Enter');
await go('wake'); await all(38);
await go('lights'); await all(62);
await go('oxygen'); await perform(b, 'restore ', 60); await b.press('i', 70); await sleep(900); await perform(b, 'ox', 50); // then too late, on purpose
await b.phase('failure', 40_000); await sleep(2600); await b.press('Enter'); await b.phase('active'); await sleep(500); await all(75);
await go('pump', 700); await all(75);
await go('scan'); await all(70);
await go('count', 7600); await all(40);
await go('heat', 6000); await all(75);
await go('contact'); await all(55);
await go('log'); await all(65);
await go('share'); await all(65);
await go('line'); await all(80);
await go('hold', 2600); await all(70);
await b.step('end', 60_000); await sleep(3000); await b.press('Enter');
await go('power', 600); await all(60);
await go('vents', 700); await all(75);
await go('ask'); await all(60);
await go('repair', 1500); await all(45);
await go('memory'); await all(50);
await go('call', 700); await all(60);
await go('choice', 6500); await all(45);
await go('lever', 600); await all(75);
await go('grip', 700); await all(70);
await go('hello', 1500); await all(40);
await b.step('endHello', 60_000); await sleep(3000);
const film = await b.cut(); await b.close(); const off = onOneClock(`${DIR}/raw.mp4`, `${DIR}/take.mp4`, film) / 1000; if (!process.env.KEEP) rmSync(`${DIR}/raw.mp4`);
const marks = film.marks.map(([t, id]) => [+(t + off).toFixed(3), id]), log = film.log.map(([t, ...x]) => [+(t + off).toFixed(3), ...x]); writeFileSync(`${DIR}/take.json`, JSON.stringify({ marks, log }, null, 1)); console.log(JSON.stringify(marks));
