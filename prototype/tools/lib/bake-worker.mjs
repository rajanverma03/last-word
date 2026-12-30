import { parentPort, workerData } from 'node:worker_threads';
import { BVH } from './bvh.mjs';
const { pos, nrm, idx, albedo, lights, channels, out, ao, direct, counter } = workerData;
const P = new Float32Array(pos), N = new Float32Array(nrm), I = new Uint32Array(idx), A = new Float32Array(albedo);
const D = new Float32Array(direct), O = new Float32Array(out), AO = new Float32Array(ao), C = new Int32Array(counter);
const bvh = new BVH(P, I), nv = P.length / 3, CH = channels, BATCH = 256;
const S = 6; // light samples per side
function directPass(v) {
  const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2], e = 0.0025;
  for (const L of lights) {
    let sum = 0; const k = 1 / (S * S);
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      const a = (i + 0.5 + ((j * 0.37) % 1 - 0.5) * 0.6) / S * 2 - 1, b = (j + 0.5 + ((i * 0.53) % 1 - 0.5) * 0.6) / S * 2 - 1;
      const lx = L.c[0] + L.u[0] * a + L.v[0] * b - x, ly = L.c[1] + L.u[1] * a + L.v[1] * b - y, lz = L.c[2] + L.u[2] * a + L.v[2] * b - z;
      const d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2), dx = lx / d, dy = ly / d, dz = lz / d;
      const c1 = dx * nx + dy * ny + dz * nz; if (c1 <= 0.001) continue;
      const c2 = L.omni ? 1 : -(dx * L.n[0] + dy * L.n[1] + dz * L.n[2]); if (c2 <= 0.001) continue;
      if (bvh.cast(x + nx * e, y + ny * e, z + nz * e, dx, dy, dz, d - 0.02, true)) continue;
      sum += c1 * c2 / Math.max(d2, 0.004);
    }
    D[v * CH + L.ch] += sum * k * L.power;
  }
}
const RAYS = 160, dirs = [];
for (let i = 0; i < RAYS; i++) { const u = (i + 0.5) / RAYS, ph = i * 2.399963; const r = Math.sqrt(u); dirs.push([r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u)]); }
function bouncePass(v) {
  const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2], e = 0.0025;
  const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny;
  let open = 0;
  for (const d of dirs) {
    const dx = tx * d[0] + bx * d[1] + nx * d[2], dy = ty * d[0] + by * d[1] + ny * d[2], dz = tz * d[0] + bz * d[1] + nz * d[2];
    if (!bvh.cast(x + nx * e, y + ny * e, z + nz * e, dx, dy, dz, 30, false)) { open += 1; continue; }
    open += Math.min(1, bvh.t / 0.7) ** 0.7;
    const t = bvh.tri * 3, i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], w1 = bvh.u, w2 = bvh.v, w0 = 1 - w1 - w2;
    for (let c = 0; c < CH; c++) O[v * CH + c] += (D[i0 * CH + c] * w0 * A[i0] + D[i1 * CH + c] * w1 * A[i1] + D[i2 * CH + c] * w2 * A[i2]) / RAYS;
  }
  AO[v] = open / RAYS;
}
parentPort.on('message', (phase) => {
  for (;;) { const s = Atomics.add(C, 0, BATCH); if (s >= nv) break; for (let v = s; v < Math.min(nv, s + BATCH); v++) (phase === 0 ? directPass : bouncePass)(v); }
  parentPort.postMessage(phase);
});
