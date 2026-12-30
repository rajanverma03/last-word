// Films one complete run of Chapter 01 in real Chrome, with the game's own
// sound and nothing added. A script presses the keys. It is not a person playing.
// Usage: node tools/browser/record.mjs [output.mp4]     Needs the preview running, and Swift (Xcode tools).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { CHALLENGES, sleep } from './chrome.mjs';
import { perform, studio } from './film.mjs';

const OUT = process.argv[2] ?? 'full-gameplay.mp4', dir = mkdtempSync(join(tmpdir(), 'lastword-film-')), raw = join(dir, 'raw.mp4');
/** Mistakes made on purpose, so that the feedback for a wrong key can be seen: step, letters before it, wrong key. */
const SLIPS = { oxygen: [9, 'c'], count: [1, '2'], heat: [15, 'r'], line: [8, 'h'] };
const b = await studio();
await b.roll(raw);
await b.until('performance.now() - __f.t0 > 8500'); await b.press('Enter');
for (const id of CHALLENGES) {
  await b.step(id, 60_000); await sleep(id === 'count' ? 8200 : 1100 + Math.random() * 500);
  const words = (await b.evaluate("(() => { const c = lastWord.chapter.steps[lastWord.chapter.at].beat; return [c.phrase, ...(c.then ?? [])]; })()")).map((w) => w.toLowerCase());
  let typed = 0; for (const [i, w] of words.entries()) {
    if (i) await sleep(350); const slip = SLIPS[id]; let rest = w;
    if (slip && slip[0] >= typed && slip[0] < typed + w.length) { const n = slip[0] - typed; await perform(b, w.slice(0, n)); await b.press(slip[1], 70); await sleep(650); rest = w.slice(n); }
    await perform(b, rest); typed += w.length;
  }
}
await b.step('end', 60_000); await sleep(9000);
const { marks, log } = await b.cut(); await b.close();
execFileSync('swift', [fileURLToPath(new URL('./master.swift', import.meta.url)), raw, OUT], { stdio: 'inherit' });
writeFileSync(OUT.replace(/\.mp4$/, '.json'), JSON.stringify({ marks, log }));
rmSync(dir, { recursive: true, force: true }); console.log(OUT, JSON.stringify(marks));
