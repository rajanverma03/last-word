// Films the raw material for the trailer: the real game, drawn at up to 4K so
// that close shots stay sharp, played by a script.
// Usage: node tools/trailer/take.mjs [folder]     Needs the preview running.
import { mkdirSync, writeFileSync } from 'node:fs';
import { sleep } from '../browser/chrome.mjs';
import { perform, studio } from '../browser/film.mjs';
const DIR = process.argv[2] ?? 'takes'; mkdirSync(DIR, { recursive: true });
const b = await studio({ scale: Number(process.env.SCALE ?? 2), query: `&pixels=${process.env.PIXELS ?? 8294400}`, mbps: 60 });
const go = async (id, wait = 1000) => { await b.step(id, 60_000); await sleep(wait); };
const all = async (wpm) => { for (const [i, w] of (await b.evaluate("(() => { const c = lastWord.chapter.steps[lastWord.chapter.at].beat; return [c.phrase, ...(c.then ?? [])]; })()")).entries()) { if (i) await sleep(300); await perform(b, w.toLowerCase(), wpm); } };
await b.roll(`${DIR}/take.mp4`);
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
await b.step('end', 60_000); await sleep(6000);
const { marks, log } = await b.cut(); writeFileSync(`${DIR}/take.json`, JSON.stringify({ marks, log }, null, 1)); await b.close(); console.log(JSON.stringify(marks));
