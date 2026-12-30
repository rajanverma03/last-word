// Records the whole chapter, with one failed challenge, in real Chrome as an MP4.
// Usage: node tools/browser/record.mjs [output.mp4]     Needs the preview running, and Swift (Xcode tools).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, sleep } from './chrome.mjs';

const OUT = process.argv[2] ?? 'chapter-01.mp4', BASE = process.env.URL ?? 'http://localhost:4173/';
const dir = mkdtempSync(join(tmpdir(), 'lastword-frames-')), frames = [];
const b = await launch({ width: 1920, height: 1080 });
b.listeners.push((m) => {
  if (m.method !== 'Page.screencastFrame') return;
  const file = join(dir, `${frames.length}.jpg`); writeFileSync(file, Buffer.from(m.params.data, 'base64'));
  frames.push(`${m.params.metadata.timestamp} ${file}`); void b.send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
});
await b.open(`${BASE}?debug`);
await b.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1280, maxHeight: 720, everyNthFrame: 4 });
await sleep(6000); await b.press('x');
await b.step('wake'); await sleep(1200); await b.solve(320);
await b.step('oxygen'); await sleep(900); await b.type('resto', 260); await b.press('i'); await sleep(500); await b.phase('failure'); await sleep(2500); await b.press('Enter'); await b.phase('active'); await sleep(500); await b.solve(210);
for (const id of ['scan', 'heat', 'contact', 'line']) { await b.step(id); await sleep(900); await b.solve(230); }
await b.step('end'); await sleep(5000);
await b.send('Page.stopScreencast'); await b.close();
writeFileSync(join(dir, 'list.txt'), frames.join('\n'));
execFileSync('swift', [new URL('./encode.swift', import.meta.url).pathname.replaceAll('%20', ' '), join(dir, 'list.txt'), OUT], { stdio: 'inherit' });
rmSync(dir, { recursive: true, force: true });
console.log(`${OUT}: ${frames.length} frames`);
