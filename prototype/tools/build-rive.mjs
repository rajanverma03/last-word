// Builds the signed Rive file the web page loads and copies it into public/.
// Signing happens on Rive's servers, so this needs `rive login`. Each run uses
// one of the plan's monthly publishes. It never publishes a page.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../rive/last_word', import.meta.url));
const target = fileURLToPath(new URL('../public/last_word.riv', import.meta.url));
const local = `${homedir()}/.rive/bin/rive`;
const rive = existsSync(local) ? local : 'rive';
execFileSync(rive, [project, '--publish=local'], { stdio: 'inherit' });
copyFileSync(`${project}/build/last_word.riv`, target);
console.log(`public/last_word.riv: ${(statSync(target).size / 1e6).toFixed(2)} MB`);
