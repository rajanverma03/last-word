// Small procedural modelling kit. Everything in the room is built from these
// primitives, so no external model is used. Units are metres, y is up.

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

// Affine transforms as [xAxis, yAxis, zAxis, origin].
export const X = {
  id: () => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]],
  move: (x, y, z) => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z]],
  rotX: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, s], [0, -s, c], [0, 0, 0]]; },
  rotY: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, -s], [0, 1, 0], [s, 0, c], [0, 0, 0]]; },
  rotZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, s, 0], [-s, c, 0], [0, 0, 1], [0, 0, 0]]; },
  dir: (m, v) => [
    m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
    m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
    m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]],
  pt: (m, v) => V.add(X.dir(m, v), m[3]),
  mul: (...ms) => ms.reduce((a, b) => [X.dir(a, b[0]), X.dir(a, b[1]), X.dir(a, b[2]), X.pt(a, b[3])]),
};

export class Mesh {
  constructor() {
    this.pos = []; this.nrm = []; this.uv = []; this.edge = [];
    this.mat = []; this.part = []; this.idx = [];
    this.flags = []; // per triangle: 1 = occluder only, never drawn
    this.stack = [X.id()];
    this.curPart = 0; this.bakeOnly = false;
  }
  get m() { return this.stack[this.stack.length - 1]; }
  with(xf, fn) { this.stack.push(X.mul(this.m, xf)); fn(); this.stack.pop(); }
  vert(p, n, uv, edge, mat) {
    const P = X.pt(this.m, p), N = V.norm(X.dir(this.m, n));
    this.pos.push(...P); this.nrm.push(...N); this.uv.push(uv[0], uv[1]);
    this.edge.push(edge); this.mat.push(mat); this.part.push(this.curPart);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); this.flags.push(this.bakeOnly ? 1 : 0); }
  // rows x cols vertex grid; orientation fixed per quad against the normals.
  grid(rows, cols, f, mat, closeCols = false) {
    const ids = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = f(r, c); ids.push(this.vert(v.p, v.n, v.uv || [0, 0], v.e || 0, mat));
    }
    const cc = closeCols ? cols : cols - 1;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cc; c++) {
      const a = ids[r * cols + c], b = ids[r * cols + (c + 1) % cols];
      const d = ids[(r + 1) * cols + c], e = ids[(r + 1) * cols + (c + 1) % cols];
      this.quad(a, b, e, d);
    }
  }
  quad(a, b, c, d) { this.face(a, b, c); this.face(a, c, d); }
  face(a, b, c) {
    const P = (i) => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]];
    const N = (i) => [this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]];
    const g = V.cross(V.sub(P(b), P(a)), V.sub(P(c), P(a)));
    if (V.len(g) < 1e-12) return;
    const n = V.add(V.add(N(a), N(b)), N(c));
    if (V.dot(g, n) >= 0) this.tri(a, b, c); else this.tri(a, c, b);
  }

  // Box centred on the origin with rounded edges. taper shrinks the +y face.
  box(w, h, d, r, mat, { tess = 0.08, taper = 0, skip = '', dish = 0, uvTop = null } = {}) {
    const H = [w / 2, h / 2, d / 2];
    r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
    const lines = (hh) => {
      const inner = hh - r, n = Math.max(1, Math.ceil((2 * inner) / tess)), out = [[-hh, 1], [-inner - r * 0.414, 0.6]];
      for (let i = 0; i <= n; i++) out.push([-inner + (2 * inner * i) / n, 0]);
      out.push([inner + r * 0.414, 0.6], [hh, 1]);
      return out;
    };
    const L = H.map(lines), names = ['x', 'y', 'z'];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      if (skip.includes((s > 0 ? '+' : '-') + names[ax])) continue;
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      this.grid(L[u].length, L[v].length, (i, j) => {
        const p = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = L[u][i][0]; p[v] = L[v][j][0];
        const q = p.map((c, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, c)));
        const n = V.norm(V.sub(p, q)); let o = V.add(q, V.mul(n, r));
        const e = Math.max(L[u][i][1], L[v][j][1]);
        let uv = [0, 0];
        if (taper) { const t = (o[1] / h + 0.5) * taper; o = [o[0] * (1 - t / w), o[1], o[2] * (1 - t / d)]; }
        if (ax === 1 && s > 0) {
          if (dish) { const k = 1 - Math.min(1, (p[0] / H[0]) ** 2); o[1] -= dish * k; n[0] += (-2 * dish * p[0]) / (H[0] ** 2) * -1; }
          if (uvTop) uv = uvTop(p[0], p[2]);
        }
        return { p: o, n: V.norm(n), e, uv };
      }, mat);
    }
  }

  // Surface of revolution around +y. profile: [radius, y, sharpNormal?]
  lathe(profile, seg, mat, { uvFn = null, cap = false } = {}) {
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      const dn = V.norm([y1 - y0, r0 - r1, 0]);
      const smooth = (q, other) => q === undefined ? dn : V.norm(V.add(dn, other));
      const prev = profile[k - 1], next = profile[k + 2];
      const nPrev = prev && !profile[k][2] ? V.norm([y0 - prev[1], prev[0] - r0, 0]) : dn;
      const nNext = next && !profile[k + 1][2] ? V.norm([next[1] - y1, r1 - next[0], 0]) : dn;
      const n0 = smooth(prev, nPrev), n1 = smooth(next, nNext);
      this.grid(2, seg, (i, j) => {
        const a = (j / seg) * Math.PI * 2, r = i ? r1 : r0, y = i ? y1 : y0, n = i ? n1 : n0;
        return { p: [Math.cos(a) * r, y, Math.sin(a) * r], n: [Math.cos(a) * n[0], n[1], Math.sin(a) * n[0]],
          uv: uvFn ? uvFn(a, y) : [0, 0], e: profile[k + i][3] || 0 };
      }, mat, true);
    }
  }

  // Sweep a closed profile [{x,y,nx,ny,e}] along a path of points.
  sweep(path, profile, mat, { closed = false, up = null, caps = false } = {}) {
    const n = path.length, frames = [];
    let ref = up;
    for (let i = 0; i < n; i++) {
      const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const t = V.norm(V.sub(b, a));
      if (!ref) ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let N = V.norm(V.sub(ref, V.mul(t, V.dot(ref, t))));
      const B = V.cross(t, N);
      if (!up) ref = N;
      frames.push([N, B, t]);
    }
    const rows = closed ? n + 1 : n;
    this.grid(rows, profile.length, (i, j) => {
      const k = i % n, [N, B] = frames[k], q = profile[j];
      return { p: V.add(path[k], V.add(V.mul(B, q.x), V.mul(N, q.y))), n: V.add(V.mul(B, q.nx), V.mul(N, q.ny)), e: q.e || 0 };
    }, mat, true);
    if (caps && !closed) for (const end of [0, n - 1]) {
      const [N, B, t] = frames[end], nn = end ? t : V.mul(t, -1);
      const c = this.vert(path[end], nn, [0, 0], 0, mat);
      const ring = profile.map((q) => this.vert(V.add(path[end], V.add(V.mul(B, q.x), V.mul(N, q.y))), nn, [0, 0], 0, mat));
      for (let j = 0; j < ring.length; j++) this.face(c, ring[j], ring[(j + 1) % ring.length]);
    }
  }
  tube(points, r, mat, { seg = 10, per = 8, caps = true } = {}) {
    this.sweep(catmull(points, per), circle(r, seg), mat, { caps });
  }

  // Flat plate in xy at z=0 facing +z, with a rounded-rectangle hole.
  plate(x0, x1, y0, y1, hole, mat, { rings = 8, seg = 72 } = {}) {
    const { cx, cy, hw, hh, r } = hole, angs = [];
    for (let i = 0; i < seg; i++) angs.push((i / seg) * Math.PI * 2);
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) angs.push((Math.atan2(y - cy, x - cx) + Math.PI * 2) % (Math.PI * 2));
    angs.sort((a, b) => a - b);
    this.grid(rings + 1, angs.length, (i, j) => {
      const c = Math.cos(angs[j]), s = Math.sin(angs[j]);
      const ti = rayRoundRect(c, s, hw, hh, r);
      const to = Math.min(c > 0 ? (x1 - cx) / c : c < 0 ? (x0 - cx) / c : 1e9, s > 0 ? (y1 - cy) / s : s < 0 ? (y0 - cy) / s : 1e9);
      const k = (i / rings) ** 1.4, t = ti + (to - ti) * k;
      return { p: [cx + c * t, cy + s * t, 0], n: [0, 0, 1] };
    }, mat, true);
  }
}

export function rayRoundRect(c, s, hw, hh, r) {
  let lo = 0, hi = hw + hh;
  const inside = (t) => {
    const x = Math.abs(c * t), y = Math.abs(s * t);
    const dx = Math.max(0, x - (hw - r)), dy = Math.max(0, y - (hh - r));
    return x <= hw && y <= hh && dx * dx + dy * dy <= r * r + 1e-12;
  };
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; }
  return lo;
}
export function circle(r, seg) {
  return Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return { x: c * r, y: s * r, nx: c, ny: s }; });
}
// Rounded rectangle as a sweep profile (closed, with normals).
export function rrProfile(w, h, r, seg = 3) {
  const out = [], hw = w / 2 - r, hh = h / 2 - r;
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= seg; i++) {
    const a = (a0 + i / seg) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    out.push({ x: sx * hw + c * r, y: sy * hh + s * r, nx: c, ny: s, e: i === 0 || i === seg ? 0.3 : 1 });
  }
  return out;
}
// Rounded rectangle as a closed path in the xy plane.
export function rrPath(cx, cy, hw, hh, r, z = 0, seg = 7, step = 0.12) {
  const out = [], cs = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  for (let q = 0; q < 4; q++) {
    const [sx, sy, a0] = cs[q];
    for (let i = 0; i <= seg; i++) { const a = (a0 + i / seg) * Math.PI / 2; out.push([cx + sx * (hw - r) + Math.cos(a) * r, cy + sy * (hh - r) + Math.sin(a) * r, z]); }
    const nq = cs[(q + 1) % 4], a = nq[2] * Math.PI / 2, last = out[out.length - 1];
    const nx = [cx + nq[0] * (hw - r) + Math.cos(a) * r, cy + nq[1] * (hh - r) + Math.sin(a) * r, z];
    const L = V.len(V.sub(nx, last)), n = Math.max(1, Math.round(L / step));
    for (let i = 1; i < n; i++) out.push(V.add(last, V.mul(V.sub(nx, last), i / n)));
  }
  return out;
}
export function catmull(p, per) {
  if (p.length < 3) { const out = []; for (let i = 0; i <= per; i++) out.push(V.add(p[0], V.mul(V.sub(p[1], p[0]), i / per))); return out; }
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  out.push(p[p.length - 1]); return out;
}
