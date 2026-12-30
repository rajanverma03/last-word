// How long the game takes, from the first key to the last card, and how long
// each step takes. A script plays, without mistakes, at a steady speed, so this
// is a floor and not a player's time.
// Usage: node tools/browser/duration.mjs [output.json] [wpm ...]
import { writeFileSync } from 'node:fs';
import { launch, sleep } from './chrome.mjs';
const OUT = process.argv[2] ?? 'duration.json', speeds = process.argv.slice(3).map(Number), BASE = process.env.URL ?? 'http://localhost:4173/';
const report = { date: new Date().toISOString(), method: 'Scripted Chrome run, no mistakes, 0.3 s before each command, hidden numbers known in advance. One word is five characters.', runs: [] };
report.runs = await Promise.all((speeds.length ? speeds : [92, 40, 25]).map(async (wpm) => {
  const b = await launch({ width: 1366, height: 768 }); await b.open(`${BASE}?debug`);
  await b.evaluate(`(() => { window.__d = []; const f = () => { const s = lastWord.chapter.snapshot; if (__d.at(-1)?.[0] !== s.id) __d.push([s.id, performance.now(), s.kind]); requestAnimationFrame(f); }; f(); })()`);
  await b.press('x'); await b.whole(async () => { await sleep(300); await b.solve(12_000 / wpm); });
  const d = await b.evaluate('__d'); await b.close(); const steps = {}; let story = 0;
  for (let i = 1; i < d.length - 1; i++) { const s = +((d[i + 1][1] - d[i][1]) / 1000).toFixed(1); steps[d[i][0]] = s; if (d[i][2] === 'story') story += s; }
  const total = (d.at(-1)[1] - d[1][1]) / 1000, end = d.findIndex((x) => x[0] === 'end'), first = +((d[end][1] - d[1][1]) / 1000).toFixed(1); return { wpm, chapter01S: first, chapter02S: +((d.at(-1)[1] - d[end + 1][1]) / 1000).toFixed(1), totalS: +total.toFixed(1), storyS: +story.toFixed(1), typingS: +(total - story).toFixed(1), steps };
}));
for (const r of report.runs) console.log(JSON.stringify(r)); writeFileSync(OUT, JSON.stringify(report, null, 1));
