// Records one failed round, a retry and a success in real Chrome as an MP4.
// Usage: node tools/browser/record.mjs [output.mp4]     Needs the preview running, and Swift (Xcode tools).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep } from './chrome.mjs';

const OUT = process.argv[2] ?? 'round.mp4', BASE = process.env.URL ?? 'http://localhost:4173/';
const dir = mkdtempSync(join(tmpdir(), 'lastword-frames-')), frames = [];
const b = await launch({ width: 1920, height: 1080 });
b.listeners.push((m) => {
  if (m.method !== 'Page.screencastFrame') return;
  const file = join(dir, `${frames.length}.jpg`); writeFileSync(file, Buffer.from(m.params.data, 'base64'));
  frames.push(`${m.params.metadata.timestamp} ${file}`); void b.send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
});
const phase = (p) => b.until(`lastWord.game.snapshot.phase==='${p}'`, 30_000);
await b.open(`${BASE}?debug&sound=off&duration=10`);
await b.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1280, maxHeight: 720, everyNthFrame: 2 });
await sleep(2000); await b.press('x'); await phase('active'); await sleep(700);
await b.type('rest', 260); await b.press('i'); await sleep(900); await b.type('ore', 260);
await phase('failure'); await sleep(3000);
await b.press('Enter'); await phase('active'); await sleep(400); await b.type('restore oxygen', 200); await sleep(7000);
await b.send('Page.stopScreencast'); await b.close();
writeFileSync(join(dir, 'list.txt'), frames.join('\n'));
execFileSync('swift', [new URL('./encode.swift', import.meta.url).pathname.replaceAll('%20', ' '), join(dir, 'list.txt'), OUT], { stdio: 'inherit' });
rmSync(dir, { recursive: true, force: true });
console.log(`${OUT}: ${frames.length} frames`);
