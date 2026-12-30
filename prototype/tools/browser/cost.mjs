// Cost of one frame at each step of the chapter, with Chrome's display limit off.
// Usage: node tools/browser/cost.mjs [output.json]     Needs the preview running.
import { launch, sleep } from './chrome.mjs'; import { writeFileSync } from 'node:fs';
const out = {};
for (const [w,h,scale] of [[1920,1080,1],[1366,768,1],[1920,1080,2]]) { const row = out[w+'x'+h+' '+scale+'x'] = {};
 const b = await launch({width:w,height:h,scale, args:['--disable-gpu-vsync','--disable-frame-rate-limit']}); await b.open('http://localhost:4173/?debug'); await sleep(5500);
 for (const [id,wait] of [['title',500],['opening',500],['wake',500],['lights',700],['falling',6500],['oxygen',14500],['pump',1500],['reveal',4500],['scan',3000],['count',4500],['heat',2000],['heat',17000],['warming',4000],['contact',3000],['answer',6000],['logread',6000],['share',2000],['shared',6000],['line',3000],['open',5000],['hold',3000],['ending',13500],['end',1500]]) {
  await b.jump(id); await sleep(wait);
  const ms = await b.evaluate("new Promise(r=>{let n=0,t0;const f=t=>{t0??=t;n++;t-t0>1500?r((t-t0)/(n-1)):requestAnimationFrame(f)};requestAnimationFrame(f)})");
  row[id+(wait>14000?' late':'')] = +ms.toFixed(2); }
 await b.close(); }
console.table(out); writeFileSync(process.argv[2] ?? 'frame-cost.json', JSON.stringify({date:new Date().toISOString(), unit:'ms per frame, display limit off', ...out},null,1));
