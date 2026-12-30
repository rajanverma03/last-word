// Takes the review screenshots in real Chrome, always the same moments.
// Usage: node tools/browser/capture.mjs [output folder] [file prefix]
// Needs `npm run build && npm run preview`.
import { mkdirSync } from 'node:fs';
import { launch, sleep } from './chrome.mjs';

const OUT = process.argv[2] ?? 'captures', PRE = process.argv[3] ?? '', BASE = process.env.URL ?? 'http://localhost:4173/';
mkdirSync(OUT, { recursive: true });
const phase = (b, p) => b.until(`lastWord.game.snapshot.phase==='${p}'`, 30_000);
const left = (b, x) => b.until(`lastWord.game.snapshot.timeLeft<=${x}`, 30_000);

for (const scale of [1, 2]) {
  const b = await launch({ width: 1920, height: 1080, scale });
  const shot = async (name) => { await b.shot(`${OUT}/${PRE}${name}-${scale}x.png`); console.log(`${name}-${scale}x`); };
  await b.open(`${BASE}?debug&sound=off`);
  await sleep(1500); await shot('01-standby');
  await b.press('x'); await sleep(1500); await shot('02-startup');
  await phase(b, 'active'); await sleep(400); await shot('03-first-letter');
  await b.type('restore', 90); await sleep(300); await shot('04-space-next');
  await b.press(' '); await b.down('o'); await sleep(40); await shot('05-key-down'); await b.up('o');
  await b.press('z'); await sleep(120); await shot('06-wrong-key');
  await left(b, 0.45); await sleep(300); await shot('07-half-time');
  await left(b, 0.12); await shot('08-critical');
  await phase(b, 'failure'); await sleep(2500); await shot('09-failure');
  await b.press('Enter'); await phase(b, 'active'); await b.type('restore oxygen', 70);
  await sleep(1200); await shot('10-success-1s'); await sleep(5300); await shot('11-success-end');
  if (b.log.length) console.log('console:', b.log);
  await b.close();
}
