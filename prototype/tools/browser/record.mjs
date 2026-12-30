// Films the whole game with both endings in real Chrome, with the game's own
// sound and nothing added. A script presses the keys. It is not a person playing.
// Usage: node tools/browser/record.mjs [output.mp4]     Needs the preview running, and Swift (Xcode tools).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { sleep } from './chrome.mjs';
import { act, onOneClock, studio } from './film.mjs';

const OUT = process.argv[2] ?? 'full-gameplay.mp4', dir = mkdtempSync(join(tmpdir(), 'lastword-film-')), raw = join(dir, 'raw.mp4'), even = join(dir, 'even.mp4');
/** Mistakes made on purpose, so that the feedback for a wrong key can be seen: step, letters before it, wrong key. */
const SLIPS = { oxygen: [9, 'c'], count: [1, '2'], heat: [15, 'r'], line: [8, 'h'], vents: [14, 'c'], repair: [1, 'i'] };
// Drawn a third larger than the video and scaled down, so that small text stays clean.
const b = await studio({ scale: 4 / 3, query: '&pixels=3700000', mbps: 50 });
await b.roll(raw);
await b.until('performance.now() - __f.t0 > 9500'); await b.press('Enter');
await b.whole(async (id, pick) => {
  await sleep(id === 'count' ? 8200 : id === 'choice' ? 4200 : 1100 + Math.random() * 500);
  await act(b, id, { pick, slip: SLIPS[id] });
}, { both: true, cards: 6500 });
await sleep(9000);
const to = await b.mark(); const film = await b.cut(); await b.close(); const off = onOneClock(raw, even, film) / 1000;
const marks = film.marks.map(([t, id]) => [+Math.max(0, t + off - 2.5).toFixed(3), id]), log = film.log.map(([t, ...x]) => [+(t + off - 2.5).toFixed(3), ...x]);
execFileSync('swift', ['-suppress-warnings', fileURLToPath(new URL('./master.swift', import.meta.url)), even, OUT, '2.5', String(to + off)], { stdio: 'inherit' });
writeFileSync(OUT.replace(/\.mp4$/, '.json'), JSON.stringify({ marks, log }));
rmSync(dir, { recursive: true, force: true }); console.log(OUT, JSON.stringify(marks));
