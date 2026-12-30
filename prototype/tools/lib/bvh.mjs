// Bounding volume hierarchy and light baking maths. Runs inside workers.
export class BVH {
  constructor(pos, idx) {
    this.pos = pos; this.idx = idx;
    const n = idx.length / 3; this.order = new Uint32Array(n); const cen = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.order[i] = i; for (let k = 0; k < 3; k++) cen[i * 3 + k] = (pos[idx[i * 3] * 3 + k] + pos[idx[i * 3 + 1] * 3 + k] + pos[idx[i * 3 + 2] * 3 + k]) / 3; }
    this.box = new Float32Array(n * 2 * 6); this.meta = new Int32Array(n * 2 * 2); this.count = 0;
    this.build(0, n, cen); this.stack = new Int32Array(128);
    this.t = 0; this.tri = -1; this.u = 0; this.v = 0;
  }
  build(s, e, cen) {
    const id = this.count++, b = this.box, { pos, idx, order } = this;
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) { const t = order[i]; for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 3; j++) { const c = pos[idx[t * 3 + j] * 3 + k]; if (c < lo[k]) lo[k] = c; if (c > hi[k]) hi[k] = c; }
      const c = cen[t * 3 + k]; if (c < cl[k]) cl[k] = c; if (c > ch[k]) ch[k] = c; } }
    for (let k = 0; k < 3; k++) { b[id * 6 + k] = lo[k] - 1e-5; b[id * 6 + 3 + k] = hi[k] + 1e-5; }
    if (e - s <= 4) { this.meta[id * 2] = s; this.meta[id * 2 + 1] = e; return id; }
    const ext = ch.map((c, k) => c - cl[k]), ax = ext[0] > ext[1] && ext[0] > ext[2] ? 0 : ext[1] > ext[2] ? 1 : 2;
    const sub = Array.from(order.subarray(s, e)).sort((p, q) => cen[p * 3 + ax] - cen[q * 3 + ax]); order.set(sub, s);
    const m = (s + e) >> 1; this.build(s, m, cen); const r = this.build(m, e, cen);
    this.meta[id * 2] = -r; this.meta[id * 2 + 1] = 0; return id;
  }
  // any = true stops at the first hit nearer than tmax.
  cast(ox, oy, oz, dx, dy, dz, tmax, any) {
    const { box, meta, stack, order, idx, pos } = this; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let sp = 0; stack[sp++] = 0; let best = tmax; this.tri = -1;
    while (sp) {
      const n = stack[--sp], o = n * 6;
      const ax = (box[o] - ox) * ix, bx = (box[o + 3] - ox) * ix, ay = (box[o + 1] - oy) * iy, by = (box[o + 4] - oy) * iy, az = (box[o + 2] - oz) * iz, bz = (box[o + 5] - oz) * iz;
      const t0 = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)), t1 = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
      if (!(t1 >= Math.max(t0, 0) && t0 < best)) continue;
      const m0 = meta[n * 2], m1 = meta[n * 2 + 1];
      if (m1 === 0) { stack[sp++] = -m0; stack[sp++] = n + 1; continue; }
      for (let i = m0; i < m1; i++) {
        const t = order[i], a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
        const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2], e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = ox - pos[a], ty = oy - pos[a + 1], tz = oz - pos[a + 2], u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const h = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (h > 1e-4 && h < best) { best = h; this.tri = t; this.u = u; this.v = v; this.t = h; if (any) return true; }
      }
    }
    return this.tri >= 0;
  }
}
