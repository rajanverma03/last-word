// Builds the spacecraft corner: models it, bakes light per vertex, writes a GLB.
// Run: npm run build:room     All geometry is original and generated here.
import { Worker } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Mesh, X, V, circle, rrProfile, rrPath, catmull } from './lib/mesh.mjs';
import { KEYS, ATLAS } from './lib/keyboard-layout.mjs';

const OUT = fileURLToPath(new URL('../rive/last_word/assets/', import.meta.url));
const deg = Math.PI / 180;

// ---- materials: albedo, roughness, metal, emissive group ------------------
// Emissive groups are read by shaders/room.wgsl. Keep the two in step.
export const E = { none: 0, key: 1, cor: 2, emergency: 3, overhead: 4, gauge: 5, led: 6, door: 7, screen: 8, space: 9, fanLight: 10, beacon: 11, needle: 12, frost: 13, cloth: 14, boltLamp: 15, beyond: 16 };
const M = (c, rough, metal = 0, em = 0, aux = 0) => ({ c, rough, metal, em, aux });
const mat = {
  panel: M([0.50, 0.52, 0.50], 0.55), panelB: M([0.36, 0.39, 0.39], 0.6), teal: M([0.085, 0.17, 0.18], 0.5),
  dark: M([0.055, 0.063, 0.07], 0.5, 0.25), steel: M([0.36, 0.37, 0.38], 0.36, 0.9), gun: M([0.12, 0.125, 0.135], 0.42, 0.8),
  rubber: M([0.02, 0.021, 0.023], 0.85), desk: M([0.10, 0.125, 0.14], 0.44, 0.1), deskTrim: M([0.045, 0.05, 0.055], 0.38, 0.5),
  shell: M([0.42, 0.43, 0.405], 0.5), shellDark: M([0.07, 0.075, 0.08], 0.48), copper: M([0.55, 0.28, 0.16], 0.4, 0.9),
  red: M([0.45, 0.045, 0.03], 0.45), paper: M([0.70, 0.67, 0.58], 0.9), ceramic: M([0.62, 0.62, 0.58], 0.22), coffee: M([0.02, 0.012, 0.008], 0.1),
  key: M([0.085, 0.092, 0.10], 0.5, 0, E.key), keyMod: M([0.075, 0.135, 0.145], 0.5, 0, E.key), keyHot: M([0.38, 0.05, 0.035], 0.5, 0, E.key),
  screen: M([0.01, 0.012, 0.014], 0.12, 0, E.screen), space: M([0, 0, 0], 0.05, 0, E.space), strap: M([0.17, 0.12, 0.07], 0.85),
  cloth: M([0.21, 0.165, 0.10], 0.95, 0, E.cloth), clothDark: M([0.075, 0.07, 0.06], 0.95, 0, E.cloth), clothBand: M([0.55, 0.52, 0.42], 0.8, 0, E.cloth), bolt: M([0.50, 0.07, 0.035], 0.45, 0.2),
};
const em = (group, aux = 0) => M([0.6, 0.6, 0.6], 0.4, 0, group, aux);

const g = new Mesh(), d = new Mesh(); // solid geometry, decals
const at = (x, y, z, fn) => g.with(X.move(x, y, z), fn);
const box = (x, y, z, w, h, dd, r, m, o) => at(x, y, z, () => g.box(w, h, dd, r, m, o));
const EYE = [0, 1.25, 0];
const facet = (yaw) => X.rotY(-yaw * deg); // local -z points outward at this yaw

function decal(xf, w, h, cell, tint = [0.8, 0.8, 0.76]) { // cell: [u0,v0,u1,v1]
  d.stack[0] = X.id();
  d.with(xf, () => d.grid(5, 9, (i, j) => ({ p: [(j / 8 - 0.5) * w, (0.5 - i / 4) * h, 0], n: [0, 0, 1], uv: [cell[0] + (cell[2] - cell[0]) * j / 8, cell[1] + (cell[3] - cell[1]) * i / 4] }), M(tint, 0.7)));
}
const bolt = (x, y, z, r = 0.011) => at(x, y, z, () => g.with(X.rotX(90 * deg), () => { g.lathe([[r, 0], [r, r * 0.5, 0, 1], [r * 0.75, r * 0.8, 0, 1], [0.0001, r * 0.8]], 8, mat.steel); }));

// ---- desk -------------------------------------------------------------------
function desk() {
  box(0, 0.735, -0.86, 1.5, 0.05, 1.18, 0.018, mat.desk, { tess: 0.035, skip: '-y' });
  box(0, 0.66, -0.4, 1.5, 0.12, 0.2, 0.03, mat.deskTrim, { tess: 0.08 });
  for (const s of [-1, 1]) g.with(X.mul(X.move(s * 0.75, 0, -0.62), X.rotY(-s * 36 * deg), X.move(s * 0.55, 0, 0)), () => {
    box(0, 0.735, -0.1, 1.12, 0.05, 0.86, 0.018, mat.desk, { tess: 0.045, skip: '-y' });
    box(0, 0.785, -0.5, 1.12, 0.07, 0.07, 0.02, mat.deskTrim, { tess: 0.06 });
  });
  // raised back ledge and seams
  box(0, 0.775, -1.36, 1.46, 0.09, 0.1, 0.022, mat.deskTrim, { tess: 0.06 });
  for (const x of [-0.47, 0.47]) box(x, 0.7605, -0.86, 0.006, 0.004, 1.08, 0.0015, mat.rubber, { tess: 0.2 });
}

// ---- keyboard ----------------------------------------------------------------
export const KB = { x: 0, y: 0.79, z: -0.80, tilt: 8 * deg };
function keyboard() {
  g.with(X.mul(X.move(KB.x, KB.y, KB.z), X.rotX(KB.tilt)), () => {
    const W = 0.64, D = 0.262;
    g.with(X.move(0, -0.006, 0), () => {
      g.box(W, 0.03, D, 0.013, mat.shellDark, { tess: 0.025 });
      box(0, 0.017, -D / 2 + 0.014, W - 0.006, 0.022, 0.028, 0.009, mat.shell, { tess: 0.03 });
      box(0, 0.017, D / 2 - 0.012, W - 0.006, 0.022, 0.024, 0.009, mat.shell, { tess: 0.03 });
      for (const s of [-1, 1]) {
        box(s * (W / 2 - 0.013), 0.018, 0, 0.026, 0.026, D, 0.01, mat.shell, { tess: 0.03 });
        for (const z of [-0.105, 0.105]) at(s * (W / 2 - 0.013), 0.031, z, () => g.lathe([[0.0065, 0], [0.0065, 0.002, 0, 1], [0.004, 0.003], [0.0001, 0.0022]], 10, mat.steel));
      }
    });
    for (const k of KEYS) {
      g.curPart = k.part;
      const w = k.w - 0.0045, dp = k.d - 0.0045;
      g.with(X.move(k.x, 0.0235, k.z), () => {
        const c = k.cell, s = 0.0135; // half size of the printed square in metres
        g.box(w, 0.021, dp, 0.0052, k.hot ? mat.keyHot : k.mod ? mat.keyMod : mat.key, {
          tess: 0.012, taper: 0.0075, dish: 0.0014, skip: '-y',
          uvTop: (x, z) => c ? [clamp((x + s) / (2 * s)) * (c[2] - c[0]) + c[0], clamp((z + s) / (2 * s)) * (c[3] - c[1]) + c[1]] : [ATLAS.blank[0], ATLAS.blank[1]],
        });
      });
    }
    g.curPart = 0;
  });
  // coiled lead to the terminal
  const pts = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 26 * Math.PI; pts.push([0.24 + Math.sin(t * 3) * 0.05 + Math.cos(a) * 0.007, 0.782 + Math.sin(a) * 0.007, -0.945 - t * 0.17]); }
  g.sweep(pts, circle(0.0032, 6), mat.rubber, {});
}
const clamp = (v) => Math.max(0.002, Math.min(0.998, v));

// ---- terminal ----------------------------------------------------------------
export const SCREEN = { y: 1.075, z: -1.12, w: 0.74, h: 0.4111, tilt: -7 * deg };
function terminal() {
  g.with(X.mul(X.move(0, SCREEN.y, SCREEN.z), X.rotX(SCREEN.tilt)), () => {
    const w = SCREEN.w, h = SCREEN.h;
    // slightly domed glass
    g.grid(13, 23, (i, j) => { const x = (j / 22 - 0.5), y = (0.5 - i / 12); return { p: [x * (w + 0.02), y * (h + 0.02), -0.012 + 0.016 * (1 - (x * 2) ** 2) * (1 - (y * 2) ** 2)], n: V.norm([x * 0.16, y * 0.16, 1]), uv: [0.5 + x * (1 + 0.02 / w), 0.5 - y * (1 + 0.02 / h)] }; }, mat.screen);
    // bezel: inner lip, wide shell, cooling hood
    g.sweep(rrPath(0, 0, w / 2 + 0.012, h / 2 + 0.012, 0.03, 0.004, 5, 0.03), rrProfile(0.026, 0.03, 0.007), mat.rubber, { closed: true, up: [0, 0, 1] });
    g.sweep(rrPath(0, 0.004, w / 2 + 0.05, h / 2 + 0.046, 0.05, -0.012, 6, 0.03), rrProfile(0.062, 0.075, 0.018), mat.shell, { closed: true, up: [0, 0, 1] });
    box(0, 0.004, -0.15, w + 0.13, h + 0.12, 0.24, 0.04, mat.shellDark, { tess: 0.06, skip: '+z' });
    box(0, h / 2 + 0.077, -0.035, w + 0.17, 0.02, 0.2, 0.009, mat.shell, { tess: 0.04 });
    for (const s of [-1, 1]) {
      box(s * (w / 2 + 0.079), 0.03, -0.045, 0.018, h * 0.86, 0.17, 0.008, mat.shell, { tess: 0.04 });
      for (const y of [-h / 2 - 0.04, h / 2 + 0.046]) bolt(s * (w / 2 + 0.045), y, 0.026, 0.0085);
    }
    // vents along the hood
    for (let i = 0; i < 18; i++) box(-0.26 + i * 0.0306, h / 2 + 0.0885, -0.05, 0.018, 0.004, 0.12, 0.0019, mat.rubber, { tess: 0.1 });
    // chin: status lamps, knobs, maker plate
    box(0, -h / 2 - 0.0855, 0.0, w + 0.12, 0.044, 0.07, 0.012, mat.shellDark, { tess: 0.03 });
    for (let i = 0; i < 4; i++) at(-0.36 + i * 0.026, -h / 2 - 0.085, 0.036, () => g.with(X.rotX(90 * deg), () => { g.lathe([[0.0082, -0.002], [0.0082, 0.002, 0, 1], [0.006, 0.0025]], 12, mat.gun); g.lathe([[0.0056, 0], [0.0046, 0.004], [0.0001, 0.0056]], 10, em(E.led, i)); }));
    for (let i = 0; i < 2; i++) at(0.30 + i * 0.05, -h / 2 - 0.085, 0.034, () => g.with(X.mul(X.rotX(90 * deg), X.rotY(i * 0.9)), () => { g.lathe([[0.0165, 0], [0.0165, 0.004, 0, 1], [0.0125, 0.006], [0.0115, 0.02, 0, 1], [0.009, 0.022], [0.0001, 0.022]], 18, mat.gun); box(0, 0.022, -0.006, 0.0022, 0.002, 0.01, 0.0007, mat.paper); }));
  });
  // foot and yoke
  box(0, 0.79, -1.24, 0.42, 0.05, 0.22, 0.02, mat.gun, { tess: 0.04 });
  for (const s of [-1, 1]) box(s * 0.15, 0.85, -1.26, 0.035, 0.15, 0.09, 0.012, mat.steel, { tess: 0.04 });
}

// ---- reserve gauge (a physical timer) ------------------------------------------
export const GAUGE = { x: 0.70, z: -1.0, y0: 0.835, y1: 1.165 };
function gauge() {
  const G = GAUGE;
  at(G.x, 0, G.z, () => g.with(X.rotY(-22 * deg), () => {
    box(0, 0.785, 0, 0.15, 0.06, 0.13, 0.016, mat.shell, { tess: 0.03 });
    box(0, 1.215, -0.005, 0.13, 0.055, 0.1, 0.018, mat.shell, { tess: 0.03 });
    box(0, 1.0, -0.045, 0.118, 0.40, 0.022, 0.008, mat.shellDark, { tess: 0.03 });
    for (const s of [-1, 1]) at(s * 0.052, 0, 0.012, () => g.lathe([[0.0055, 0.80], [0.0055, 1.20]], 8, mat.steel));
    at(0, 0, 0.004, () => {
      g.lathe([[0.034, 0.812], [0.034, 0.830, 0, 1], [0.029, 0.834]], 20, mat.steel);
      g.lathe([[0.029, 1.168], [0.034, 1.172, 0, 1], [0.034, 1.192]], 20, mat.steel);
      const n = 22; for (let i = 0; i < n; i++) { const y0 = G.y0 + (G.y1 - G.y0) * i / n, y1 = G.y0 + (G.y1 - G.y0) * (i + 1) / n; g.lathe([[0.0235, y0], [0.0235, y1]], 20, em(E.gauge), { uvFn: (a, y) => [a / 6.283, (y - G.y0) / (G.y1 - G.y0)] }); }
    });
    for (let i = 0; i <= 10; i++) box(0.047, G.y0 + 0.33 * i / 10, -0.032, i % 5 ? 0.012 : 0.022, 0.003, 0.004, 0.001, mat.paper);
    at(0, 1.243, 0, () => g.lathe([[0.014, 0], [0.014, 0.014, 0, 1], [0.008, 0.018], [0.008, 0.05]], 12, mat.copper));
  }));
  g.tube([[G.x, 1.285, G.z], [G.x - 0.012, 1.325, G.z - 0.005], [G.x - 0.065, 1.345, G.z - 0.06], [G.x - 0.11, 1.40, G.z - 0.35], [0.50, 1.60, -2.25]], 0.0085, mat.copper, { seg: 8 });
}

// ---- left instrument block --------------------------------------------------------
function instruments() {
  g.with(X.mul(X.move(-0.665, 0, -1.02), X.rotY(24 * deg)), () => {
    box(0, 0.865, 0, 0.27, 0.21, 0.17, 0.02, mat.teal, { tess: 0.03 });
    g.with(X.mul(X.move(0, 0.985, 0.02), X.rotX(20 * deg)), () => {
      box(0, 0, 0, 0.262, 0.05, 0.15, 0.014, mat.shell, { tess: 0.03 });
      for (let i = 0; i < 5; i++) at(-0.095 + i * 0.047, 0.026, 0.02, () => { g.lathe([[0.010, 0], [0.010, 0.004, 0, 1], [0.006, 0.006]], 10, mat.steel); g.with(X.rotX((i % 3 ? -24 : 24) * deg), () => g.lathe([[0.0032, 0.003], [0.0042, 0.028], [0.003, 0.032], [0.0001, 0.033]], 8, mat.steel)); });
      for (let i = 0; i < 5; i++) at(-0.095 + i * 0.047, 0.0265, -0.035, () => g.lathe([[0.0062, 0], [0.005, 0.004], [0.0001, 0.0056]], 10, em(E.led, 4 + i)));
    });
    for (const s of [-1, 1]) at(s * 0.066, 0.868, 0.086, () => g.with(X.rotX(90 * deg), () => {
      g.lathe([[0.054, -0.004], [0.054, 0.006, 0, 1], [0.049, 0.011, 0, 1], [0.0445, 0.006], [0.0445, 0.003]], 28, mat.steel);
      g.lathe([[0.0445, 0.0032], [0.0001, 0.0032]], 28, mat.paper, {});
      for (let k = 0; k <= 8; k++) g.with(X.mul(X.rotY((-130 + k * 32.5) * deg), X.move(0, 0.0036, -0.037)), () => g.box(0.0022, 0.001, k % 4 ? 0.006 : 0.011, 0.0004, mat.rubber));
      g.curPart = s < 0 ? 101 : 102;
      box(0, 0.0052, -0.013, 0.003, 0.0014, 0.044, 0.0006, em(E.needle)); g.curPart = 0;
      g.lathe([[0.005, 0.003], [0.005, 0.008, 0, 1], [0.0001, 0.009]], 10, mat.gun);
    }));
  });
}

// ---- crew items: somebody was sitting here ------------------------------------------
const NOTE = X.mul(X.move(0.505, 0.763, -0.80), X.rotY(-11 * deg), [[1.3, 0, 0], [0, 1.3, 0], [0, 0, 1.3], [0, 0, 0]]);
function crew() {
  at(-0.475, 0.76, -0.80, () => {
    g.lathe([[0.0001, 0.0], [0.034, 0.0, 0, 1], [0.038, 0.004, 0, .5], [0.0385, 0.088], [0.0375, 0.091], [0.0355, 0.089], [0.0345, 0.066]], 28, mat.ceramic);
    g.lathe([[0.0345, 0.066], [0.0001, 0.066]], 28, mat.coffee);
    g.sweep(catmull([[-0.036, 0.072, 0.006], [-0.06, 0.07, 0.014], [-0.066, 0.045, 0.016], [-0.055, 0.022, 0.012], [-0.036, 0.02, 0.006]], 5), circle(0.0052, 8), mat.ceramic, {});
  });
  g.with(NOTE, () => { // clipboard and note
    box(0, 0, 0, 0.13, 0.005, 0.19, 0.002, mat.strap, { tess: 0.03 });
    box(0, 0.0036, 0.006, 0.116, 0.0016, 0.166, 0.0006, mat.paper, { tess: 0.02 });
    box(0, 0.007, -0.084, 0.05, 0.009, 0.018, 0.003, mat.steel);
    box(0.052, 0.0085, -0.01, 0.007, 0.007, 0.12, 0.0033, mat.red, { tess: 0.03 });
  });
}

// ---- centre facet: life support unit -------------------------------------------------
export const FAN = { x: 0, y: 1.66, z: -2.16, r: 0.255 };
function centre() {
  const F = FAN;
  g.with(X.move(0, 0, -2.4), () => g.plate(-0.72, 0.72, 0, 2.4, { cx: 0, cy: F.y, hw: 0.36, hh: 0.33, r: 0.05 }, mat.panelB, { rings: 9 }));
  // housing
  g.with(X.move(0, F.y, F.z), () => {
    g.plate(-0.42, 0.42, -0.37, 0.37, { cx: 0, cy: 0, hw: F.r + 0.02, hh: F.r + 0.02, r: F.r + 0.0199 }, mat.panel, { rings: 7, seg: 80 });
    for (const [x, y, w, h] of [[0, 0.385, 0.87, 0.035], [0, -0.385, 0.87, 0.035], [-0.42, 0, 0.035, 0.77], [0.42, 0, 0.035, 0.77]]) box(x, y, -0.10, w, h, 0.24, 0.012, mat.panel, { tess: 0.05 });
    g.with(X.rotX(90 * deg), () => {
      g.lathe([[F.r + 0.05, 0.004], [F.r + 0.045, 0.018, 0, 1], [F.r + 0.02, 0.02, 0, 1], [F.r + 0.012, 0.008], [F.r + 0.012, -0.05], [F.r + 0.012, -0.12], [F.r + 0.012, -0.20]], 72, mat.gun);
      g.lathe([[F.r + 0.012, -0.20], [0.12, -0.20], [0.0001, -0.20]], 48, em(E.fanLight), { uvFn: (a) => [a, 0] });
    });
    for (const r of [0.085, 0.145, 0.205, 0.255]) g.sweep(ringPath(r, 56, 0.022), circle(0.0036, 6), mat.steel, { closed: true, up: [0, 0, 1] });
    for (let k = 0; k < 4; k++) g.with(X.rotZ((45 + 90 * k) * deg), () => box(0.15, 0, 0.020, 0.24, 0.010, 0.006, 0.002, mat.steel));
    g.with(X.rotX(90 * deg), () => g.lathe([[0.045, 0.012], [0.045, 0.026, 0, 1], [0.035, 0.034, 0, 1], [0.0001, 0.036]], 24, mat.gun));
    for (const [x, y] of [[-0.36, 0.31], [0.36, 0.31], [-0.36, -0.31], [0.36, -0.31]]) bolt(x, y, 0.002, 0.014);
    g.curPart = 100; // rotor
    g.with(X.move(0, 0, -0.06), () => {
      g.with(X.rotX(90 * deg), () => g.lathe([[0.05, -0.03], [0.052, 0.02, 0, 1], [0.0001, 0.028]], 20, mat.gun));
      for (let k = 0; k < 7; k++) g.with(X.rotZ((k / 7) * Math.PI * 2), () => {
        for (const side of [1, -1]) g.grid(8, 5, (i, j) => { const t = i / 7, r = 0.045 + t * (F.r - 0.055), a = (j / 4 - 0.5) * (0.62 - 0.12 * t) + t * 0.22, tw = (0.62 - 0.35 * t); return { p: [Math.cos(a) * r, Math.sin(a) * r, (j / 4 - 0.5) * -0.075 * tw * 1.4 + side * 0.0012], n: V.norm([Math.sin(a) * 0.4 * tw, -Math.cos(a) * 0.4 * tw * -1, side]) }; }, mat.gun);
      });
    });
    g.curPart = 0;
  });
  // pipes and conduits either side
  for (const s of [-1, 1]) {
    for (const [x, r, m] of [[0.50, 0.026, mat.steel], [0.565, 0.018, mat.copper], [0.62, 0.03, mat.panelB]]) {
      g.with(X.move(s * x, 0, -2.33), () => { g.lathe(range(0.4, 2.4, 22).map((y) => [r, y]), 14, m); for (const y of [1.28, 1.95]) { g.lathe([[r + 0.001, y - 0.03], [r + 0.011, y - 0.028, 0, 1], [r + 0.011, y + 0.028, 0, 1], [r + 0.001, y + 0.03]], 14, mat.gun); } });
    }
    box(s * 0.56, 1.45, -2.34, 0.24, 0.05, 0.07, 0.012, mat.gun, { tess: 0.05 });
  }
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const ringPath = (r, n, z = 0) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * r, Math.sin(i / n * 6.28318) * r, z]);

// ---- left facet: viewport ---------------------------------------------------------------
export const WIN = { x: -0.02, y: 1.42, hw: 0.60, hh: 0.43, r: 0.17 };
function viewport() {
  const w = WIN;
  g.with(facet(-31), () => {
    const z = -2.4;
    g.with(X.move(0, 0, z), () => g.plate(-2.0, 0.70, 0, 2.4, { cx: w.x, cy: w.y, hw: w.hw + 0.02, hh: w.hh + 0.02, r: w.r + 0.02 }, mat.panelB, { rings: 8, seg: 72 }));
    // deep reveal, frame and inner seal
    g.sweep(rrPath(w.x, w.y, w.hw + 0.055, w.hh + 0.055, w.r + 0.05, z + 0.02, 9, 0.06), rrProfile(0.11, 0.09, 0.024), mat.panel, { closed: true, up: [0, 0, 1] });
    g.sweep(rrPath(w.x, w.y, w.hw + 0.006, w.hh + 0.006, w.r + 0.006, z - 0.07, 9, 0.06), rrProfile(0.03, 0.17, 0.008), mat.gun, { closed: true, up: [0, 0, 1] });
    for (const p of rrPath(w.x, w.y, w.hw + 0.063, w.hh + 0.063, w.r + 0.055, 0, 2, 0.17)) bolt(p[0], p[1], z + 0.064, 0.0125);
    g.with(X.move(w.x, w.y, z - 0.13), () => g.grid(9, 13, (i, j) => { const x = (j / 12 - 0.5) * 2, y = (0.5 - i / 8) * 2; return { p: [x * (w.hw + 0.02), y * (w.hh + 0.02), 0], n: [0, 0, 1], uv: [x * 0.5 + 0.5, y * 0.5 + 0.5] }; }, mat.space));
    // blast shutter jammed part way down
    for (let i = 0; i < 3; i++) box(w.x, w.y + w.hh - 0.02 - i * 0.052, z - 0.055 - (i % 2) * 0.004, w.hw * 2, 0.05, 0.022, 0.006, mat.teal, { tess: 0.06 });
    box(w.x, w.y + w.hh - 0.02 - 2.55 * 0.052, z - 0.045, w.hw * 1.96, 0.022, 0.036, 0.008, mat.gun, { tess: 0.06 });
    // panelling around it
    for (const [x, y, ww, hh] of [[-0.42, 0.62, 0.6, 0.42], [0.24, 0.62, 0.6, 0.42], [-1.13, 1.42, 0.62, 0.82], [-1.13, 0.62, 0.62, 0.42]]) { box(x, y, z + 0.012, ww, hh, 0.035, 0.012, mat.panel, { tess: 0.06, skip: '-z' }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) bolt(x + sx * (ww / 2 - 0.03), y + sy * (hh / 2 - 0.03), z + 0.029, 0.008); }
    for (let i = 0; i < 9; i++) box(0.24, 0.50 + i * 0.03, z + 0.034, 0.44, 0.012, 0.02, 0.005, mat.gun, { tess: 0.09 });
    // hand rail
    g.tube([[-0.62, 0.86, z + 0.05], [-0.6, 0.87, z + 0.13], [-0.4, 0.87, z + 0.14], [0.3, 0.87, z + 0.14], [0.5, 0.87, z + 0.13], [0.52, 0.86, z + 0.05]], 0.015, mat.steel, { seg: 12, per: 6 });
    // corner post between facets
    g.with(X.move(0.665, 0, z + 0.02), () => g.box(0.09, 4.8, 0.09, 0.02, mat.gun, { tess: 0.09 }));
    // caged emergency lamp above the window
    lamp(w.x + 0.0, 1.985, z + 0.05);
  });
}
function lamp(x, y, z) {
  at(x, y, z, () => {
    box(0, 0, -0.02, 0.30, 0.085, 0.05, 0.016, mat.gun, { tess: 0.04 });
    box(0, 0, 0.018, 0.25, 0.046, 0.05, 0.021, em(E.emergency), { tess: 0.05 });
    for (let i = 0; i < 6; i++) g.sweep(catmull([[-0.11 + i * 0.044, 0.036, 0], [-0.11 + i * 0.044, 0.034, 0.045], [-0.11 + i * 0.044, 0, 0.056], [-0.11 + i * 0.044, -0.034, 0.045], [-0.11 + i * 0.044, -0.036, 0]], 3), circle(0.0028, 6), mat.steel, {});
  });
}

// ---- right facet: corridor -----------------------------------------------------------------
export const COR = { yaw: 30, y0: 0.06, hw: 0.60, top: 2.06, len: 1.75, n: 4 };
const BOLTS = [1.635, 1.215];
function corridor() {
  const C = COR, z0 = -2.4, cy = (C.y0 + C.top) / 2, hh = (C.top - C.y0) / 2;
  g.with(facet(C.yaw), () => {
    g.with(X.move(0, 0, z0), () => g.plate(-0.70, 2.0, -0.4, 2.7, { cx: 0, cy, hw: C.hw, hh, r: 0.2 }, mat.panelB, { rings: 8, seg: 72 }));
    g.sweep(rrPath(0, cy, C.hw + 0.04, hh + 0.04, 0.24, z0 + 0.02, 8, 0.08), rrProfile(0.13, 0.13, 0.03), mat.panel, { closed: true, up: [0, 0, 1] });
    g.sweep(rrPath(0, cy, C.hw - 0.008, hh - 0.008, 0.2, z0 - 0.03, 12, 0.08), rrProfile(0.03, 0.17, 0.009), mat.rubber, { closed: true, up: [0, 0, 1] });
    for (const y of [0.8, 1.2, 1.6]) for (const s of [-1, 1]) bolt(s * (C.hw + 0.045), y, z0 + 0.086, 0.014);
    // control box beside the hatch
    box(0.86, 1.32, z0 + 0.04, 0.2, 0.3, 0.09, 0.018, mat.teal, { tess: 0.05 }); box(0.86, 1.39, z0 + 0.088, 0.13, 0.07, 0.01, 0.004, em(E.led, 9)); for (let i = 0; i < 6; i++) box(0.82 + (i % 3) * 0.04, 1.30 - Math.floor(i / 3) * 0.04, z0 + 0.09, 0.026, 0.026, 0.014, 0.005, mat.shell);
    const OUT = (s) => (s > 0 ? '+x' : '-x') + '+z-z', ring = rrPath(0, cy, C.hw + 0.10, hh + 0.055, 0.30, 0, 9, 0.5);
    ring.push(ring[0]);
    g.grid(ring.length, C.n * 4 + 1, (i, j) => { const p = ring[i]; return { p: [p[0], p[1], z0 - 0.02 - j * C.len / 4], n: V.norm([-p[0], cy - p[1], 0]) }; }, mat.dark);
    for (let i = 0; i < C.n; i++) {
      const far = 1.35 + i * 0.75; // fewer triangles with distance
      const za = z0 - 0.12 - i * C.len, zm = za - C.len / 2;
      // rib
      g.sweep(rrPath(0, cy, C.hw + 0.02, hh + 0.02, 0.24, za - C.len + 0.04, i < 2 ? 9 : 4, 0.3 * far), rrProfile(0.11, 0.13, 0.026), mat.gun, { closed: true, up: [0, 0, 1] });
      g.sweep(rrPath(0, cy, C.hw - 0.035, hh - 0.035, 0.2, za - C.len + 0.04, i < 2 ? 9 : 4, 0.3 * far), rrProfile(0.012, 0.07, 0.004), mat.panel, { closed: true, up: [0, 0, 1] });
      for (const s of [-1, 1]) {
        box(s * (C.hw + 0.07), 0.55, zm, 0.06, 0.62, C.len - 0.16, 0.02, mat.panelB, { tess: 0.22 * far, skip: OUT(s) });
        box(s * (C.hw + 0.085), 1.16, zm, 0.06, 0.5, C.len - 0.16, 0.02, mat.panel, { tess: 0.22 * far, skip: OUT(s) });
        box(s * (C.hw + 0.05), 1.70, zm, 0.06, 0.46, C.len - 0.16, 0.02, mat.panelB, { tess: 0.22 * far, skip: OUT(s) });
        box(s * (C.hw + 0.12), 1.2, zm, 0.05, 2.2, C.len, 0.01, mat.dark, { tess: 0.3 * far, skip: OUT(s) });
        g.with(X.mul(X.move(s * (C.hw + 0.015), 0.93, za), X.rotX(-90 * deg)), () => g.lathe(range(0, C.len, i < 2 ? 5 : 3).map((y) => [0.018, y]), 7, mat.steel));
        g.with(X.mul(X.move(s * (C.hw - 0.0), 1.86, za), X.rotX(-90 * deg)), () => g.lathe(range(0, C.len, i < 2 ? 5 : 3).map((y) => [s < 0 ? 0.045 : 0.03, y]), 9, s < 0 ? mat.panel : mat.copper));
      }
      for (let k = 0; k < 7; k++) box(0, 0.075, za - 0.12 - k * 0.24, 1.02, 0.03, 0.2, 0.008, mat.gun, { tess: 0.26 * far, skip: '-y' });
      box(0, 0.0, zm, 1.4, 0.04, C.len, 0.005, mat.dark, { tess: 0.35 * far, skip: '-y-x+x' });
      box(0, 2.12, zm, 1.4, 0.05, C.len, 0.01, mat.dark, { tess: 0.25 * far, skip: '+y-x+x' });
      box(0, 2.035, zm, 0.34, 0.09, 0.95, 0.03, mat.panel, { tess: 0.2 * far, skip: '+y' });
      box(0, 1.986, zm, 0.20, 0.03, 0.80, 0.012, em(E.cor, i), { tess: 0.4 * far, skip: '+y' });
    }
    // loose cable hanging in the corridor
    g.tube([[-0.2, 2.05, z0 - 0.8], [-0.24, 1.72, z0 - 0.86], [-0.17, 1.56, z0 - 0.94], [-0.05, 1.66, z0 - 1.0], [0.02, 2.05, z0 - 1.1]], 0.011, mat.rubber, { seg: 8 });
    g.tube([[-0.28, 2.05, z0 - 0.9], [-0.31, 1.62, z0 - 0.92], [-0.27, 1.40, z0 - 0.9]], 0.007, mat.red, { seg: 8 });
    // sealed door
    const zd = z0 - 0.12 - C.n * C.len;
    for (const s of [-1, 1]) {
      g.curPart = s < 0 ? 105 : 106; // the leaves slide apart in Chapter 02
      box(s * 0.30, 1.0, zd - 0.05, 0.585, 1.98, 0.12, 0.03, mat.teal, { tess: 0.14, skip: '-z' });
      box(s * 0.33, 1.42, zd + 0.02, 0.40, 0.56, 0.05, 0.03, mat.panelB, { tess: 0.14, skip: '-z' });
      box(s * 0.33, 0.62, zd + 0.02, 0.40, 0.70, 0.05, 0.03, mat.panelB, { tess: 0.14, skip: '-z' });
      box(s * 0.29, 1.04, zd + 0.05, 0.58, 0.10, 0.07, 0.02, mat.gun, { tess: 0.14, skip: '-z' });
    }
    g.curPart = 0;
    beyond(zd);
    g.curPart = 106;
    at(0, 1.04, zd + 0.09, () => g.with(X.rotX(90 * deg), () => g.lathe([[0.15, 0], [0.15, 0.03, 0, 1], [0.12, 0.045, 0, 1], [0.05, 0.05], [0.0001, 0.05]], 28, mat.steel)));
    // Two bolts hold the leaves together. The scene script slides them open.
    BOLTS.forEach((y, i) => {
      for (const x of [-0.30, 0.30]) { g.curPart = x < 0 ? 105 : 106; box(x, y, zd + 0.075, 0.13, 0.13, 0.08, 0.014, mat.gun, { tess: 0.05, skip: '-z' }); }
      g.curPart = 105;
      box(-0.46, y, zd + 0.06, 0.085, 0.085, 0.05, 0.014, em(E.boltLamp, i), { tess: 0.05, skip: '-z' });
      g.curPart = 103 + i;
      box(0, y, zd + 0.10, 0.76, 0.072, 0.05, 0.018, mat.bolt, { tess: 0.06 });
      box(0.02, y, zd + 0.135, 0.05, 0.12, 0.05, 0.014, mat.steel, { tess: 0.05 });
      g.curPart = 0;
    });
    box(0, 1.83, zd + 0.03, 0.62, 0.15, 0.06, 0.018, mat.gun, { tess: 0.05 });
    box(0, 1.83, zd + 0.062, 0.56, 0.10, 0.012, 0.005, em(E.door), { tess: 0.05 });
  });
}

// Behind the door: a small torn room full of light, and the person who has been in it.
function beyond(zd) {
  const wall = em(E.beyond, 1), m = { ...wall, c: [0.30, 0.34, 0.36] };
  g.grid(9, 9, (i, j) => ({ p: [(j / 8 - 0.5) * 2.2, 2.3 - i / 8 * 2.4, zd - 2.2], n: [0, 0, 1], uv: [j / 8, i / 8] }), em(E.beyond, 0));
  for (const s of [-1, 1]) box(s * 0.86, 1.1, zd - 1.2, 0.10, 2.3, 1.9, 0.01, m, { tess: 0.3, skip: '-z' });
  box(0, 0.03, zd - 1.2, 1.7, 0.06, 1.9, 0.01, m, { tess: 0.3, skip: '-z-y' }); box(0, 2.16, zd - 1.2, 1.7, 0.10, 1.9, 0.01, m, { tess: 0.3, skip: '-z+y' });
  for (const [x, lean] of [[-0.62, 0.16], [0.60, -0.10]]) g.tube([[x, 0.1, zd - 1.7], [x + lean, 1.1, zd - 1.72], [x + lean * 1.6, 2.1, zd - 1.7]], 0.045, mat.dark, { seg: 7 });
  // A person, seen only against the light: one hand on the frame, weight on one leg.
  at(-0.07, 0.06, zd - 0.50, () => {
    const c = mat.clothDark, flat = (z, fn) => g.with([[1, 0, 0], [0, 1, 0], [0, 0, z], [0, 0, 0]], fn);
    // a loose work jacket: hem, waist, chest, sloping shoulders, collar
    flat(0.60, () => g.lathe([[0.0001, 0.70], [0.150, 0.70], [0.172, 0.73], [0.168, 0.84], [0.150, 0.98], [0.158, 1.12], [0.182, 1.25], [0.190, 1.32], [0.176, 1.375], [0.140, 1.415], [0.090, 1.445], [0.068, 1.475], [0.072, 1.515], [0.0001, 1.515]], 22, c));
    g.with(X.mul(X.move(-0.012, 1.615, 0.02), X.rotZ(0.10)), () => {
      g.lathe([[0.0001, -0.122], [0.036, -0.116], [0.058, -0.090], [0.072, -0.045], [0.078, 0.005], [0.080, 0.045], [0.070, 0.085], [0.046, 0.112], [0.0001, 0.122]], 18, c);
      // hair that has not been cut for a long time
      for (const [x, y, l, w] of [[-0.066, 0.045, 0.125, 0.020], [0.066, 0.05, 0.135, 0.021], [-0.045, 0.085, 0.10, 0.026], [0.046, 0.088, 0.11, 0.026], [0.0, 0.10, 0.03, 0.036]]) limb([[x * 0.6, y + 0.03, -0.02], [x * 1.16, y - l * 0.35, -0.03], [x * 1.10, y - l, -0.03]], [w, w, w * 0.4], c);
    });
    // trousers and boots
    limb([[-0.078, 0.80, 0], [-0.086, 0.46, 0.02], [-0.092, 0.17, 0], [-0.094, 0.13, 0]], [0.088, 0.066, 0.060, 0.066], c);
    limb([[0.078, 0.80, 0], [0.128, 0.47, 0.07], [0.142, 0.17, 0.03], [0.144, 0.13, 0.03]], [0.088, 0.066, 0.060, 0.066], c);
    for (const [x, z] of [[-0.098, 0.03], [0.156, 0.06]]) limb([[x, 0.19, z - 0.03], [x, 0.08, z - 0.02], [x * 1.08, 0.02, z + 0.04]], [0.056, 0.060, 0.052], c);
    // sleeves, cuffs and hands
    limb([[-0.120, 1.350, 0], [-0.205, 1.262, 0.03], [-0.315, 1.145, 0.10], [-0.395, 1.26, 0.20], [-0.445, 1.36, 0.26]], [0.050, 0.060, 0.052, 0.046, 0.044], c);
    limb([[0.120, 1.350, 0], [0.206, 1.24, 0.0], [0.248, 1.06, 0.01], [0.240, 0.90, 0.05], [0.234, 0.82, 0.07]], [0.050, 0.060, 0.052, 0.046, 0.044], c);
    limb([[-0.445, 1.35, 0.26], [-0.470, 1.415, 0.275], [-0.482, 1.455, 0.28]], [0.028, 0.036, 0.024], c);
    for (const [dx, dy] of [[-0.040, 0.050], [-0.020, 0.072], [0.004, 0.074], [0.026, 0.060], [0.044, 0.018]]) limb([[-0.476 + dx * 0.4, 1.44, 0.28], [-0.480 + dx, 1.45 + dy, 0.285]], [0.011, 0.008], c);
    limb([[0.234, 0.83, 0.07], [0.232, 0.76, 0.08], [0.226, 0.69, 0.09], [0.222, 0.655, 0.095]], [0.027, 0.036, 0.026, 0.010], c);
  });
}
// A soft shape along a path whose thickness changes on the way.
function limb(path, radii, m) {
  const K = 5, n = (path.length - 1) * K + 1, S = 10;
  const mixAt = (list, i) => { const k = Math.min(list.length - 2, Math.floor(i / K)), t = i / K - k; return [list[k], list[k + 1], t]; };
  const point = (i) => { const k = Math.min(path.length - 2, Math.floor(i / K)), t = i / K - k, q = (j) => path[Math.max(0, Math.min(path.length - 1, j))], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)]; return [0, 1, 2].map((x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t)); };
  const thick = (i) => { const [a, b, t] = mixAt(radii, i), e = Math.min(i, n - 1 - i); return (a + (b - a) * t * t * (3 - 2 * t)) * (e === 0 ? 0.02 : e === 1 ? 0.80 : 1); };
  g.grid(n, S + 1, (i, j) => {
    const p = point(i), t = V.norm(V.sub(point(Math.min(n - 1, i + 1)), point(Math.max(0, i - 1)))), side = V.norm(V.cross(t, [0, 0, 1])), up = V.cross(side, t), a = j / S * Math.PI * 2;
    const d = V.add(V.mul(side, Math.cos(a)), V.mul(up, Math.sin(a)));
    return { p: V.add(p, V.mul(d, thick(i))), n: d };
  }, m, true);
}

// ---- crew jacket, left over the rail below the window ------------------------------------------
const JACKET = { x: -0.385, y: 0.884, z: -2.4 + 0.14 };
function jacket() {
  const J = JACKET, W = 0.185, R = 0.034, front = 0.50, back = 0.20, total = back + Math.PI * R + front;
  // Distance along the cloth from the back hem, over the rail, to the front hem.
  const along = (d) => d < back ? [J.y - (back - d), -R, 0] : d < back + Math.PI * R ? (() => { const a = (d - back) / R; return [J.y + Math.sin(a) * R, -Math.cos(a) * R, 0]; })() : [J.y - (d - back - Math.PI * R), R, (d - back - Math.PI * R) / front];
  const cloth = (u, d) => {
    const [y, z, hang] = along(d), calmPatch = Math.exp(-(((u - 0.42) / 0.42) ** 2) - (((hang - 0.34) / 0.16) ** 2));
    const fold = (Math.sin(u * 7.1 + hang * 1.6 + 0.6) * 0.016 + Math.sin(u * 13.7 - hang * 2.4) * 0.007 + Math.sin(u * 3.1 + hang * 5) * 0.008) * Math.sqrt(hang + 0.02) * (1 - 0.9 * calmPatch);
    const sag = Math.sin(d * 46 + u * 5) * 0.0022 * (1 - calmPatch), hem = hang * hang * (Math.sin(u * 4.3 + 1) * 0.018 + u * 0.015);
    return [J.x + u * W * (1 - 0.10 * Math.sin(hang * 2.6)) + Math.sin(hang * 6) * 0.004, y - hem, J.z + z + fold + sag + 0.012 * hang];
  };
  const sheet = (u0, u1, d0, d1, rows, cols, m, lift = 0) => g.grid(rows, cols, (i, j) => {
    const u = u0 + (u1 - u0) * j / (cols - 1), d = d0 + (d1 - d0) * i / (rows - 1), e = 0.004;
    const p = cloth(u, d), n = V.norm(V.cross(V.sub(cloth(u, d - e), cloth(u, d + e)), V.sub(cloth(u - e, d), cloth(u + e, d)))), k = n[2] < 0 && d > back + 0.1 ? -1 : 1;
    const out = d < back + Math.PI * R / 2 && n[2] > 0 && d < back ? V.mul(n, -1) : V.mul(n, k);
    return { p: V.add(p, V.mul(out, lift)), n: out, uv: [u, d] };
  }, m);
  g.with(facet(-31), () => {
    sheet(-1, 1, 0.12, total, 46, 40, mat.cloth);
    sheet(-1, 1, total - 0.055, total + 0.004, 5, 34, mat.clothDark, 0.004); // hem
    sheet(-1, 1, total - 0.15, total - 0.125, 3, 34, mat.clothBand, 0.0035);
    sheet(-0.05, 0.03, back + 0.12, total - 0.055, 24, 3, mat.clothDark, 0.004); // front closure
    // one sleeve hanging in front, one slipping behind the edge
    const sleeve = (pts) => { const path = catmull(pts, 7); g.sweep(path, Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.28318, k = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5); return { x: Math.cos(a) * 0.043 * k, y: Math.sin(a) * 0.026 * k, nx: Math.cos(a) * 0.6, ny: Math.sin(a) }; }), mat.cloth, { up: [0, 0, 1], caps: true }); const n = path.length; g.sweep([path[n - 5], path[n - 3], V.add(path[n - 1], [0, -0.006, 0])], Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.28318; return { x: Math.cos(a) * 0.046, y: Math.sin(a) * 0.029, nx: Math.cos(a) * 0.6, ny: Math.sin(a) }; }), mat.clothDark, { up: [0, 0, 1], caps: true }); };
    sleeve([[J.x - 0.115, J.y + 0.03, J.z + 0.03], [J.x - 0.135, J.y - 0.05, J.z + 0.075], [J.x - 0.15, J.y - 0.22, J.z + 0.085], [J.x - 0.135, J.y - 0.40, J.z + 0.10], [J.x - 0.15, J.y - 0.56, J.z + 0.095]]);
    sleeve([[J.x + 0.15, J.y + 0.02, J.z + 0.02], [J.x + 0.19, J.y - 0.07, J.z + 0.05], [J.x + 0.20, J.y - 0.24, J.z + 0.05], [J.x + 0.215, J.y - 0.46, J.z + 0.06]]);
  });
}

// ---- overhead foreground: frames the top of the view -------------------------------------------
function overhead() {
  g.with(X.mul(X.move(0, 1.80, -1.30), X.rotX(12 * deg)), () => {
    box(0, 0.10, 0, 2.7, 0.14, 0.34, 0.035, mat.dark, { tess: 0.07 });
    box(0, 0.03, 0.02, 0.62, 0.05, 0.20, 0.016, mat.gun, { tess: 0.05 });
    box(0, 0.0, 0.02, 0.52, 0.026, 0.09, 0.012, em(E.overhead), { tess: 0.05 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { box(s * (0.46 + i * 0.075), 0.022, 0.05, 0.05, 0.018, 0.075, 0.006, i % 3 ? mat.shellDark : mat.shell); }
  });
  g.tube([[-0.62, 1.88, -1.32], [-0.60, 1.66, -1.36], [-0.45, 1.50, -1.38], [-0.34, 1.42, -1.33], [-0.30, 1.33, -1.28]], 0.012, mat.rubber, { seg: 9, per: 8 });
  g.tube([[-0.70, 1.88, -1.32], [-0.70, 1.60, -1.38], [-0.52, 1.44, -1.40], [-0.38, 1.38, -1.34], [-0.33, 1.30, -1.28]], 0.008, mat.strap, { seg: 8, per: 8 });
  g.tube([[0.72, 1.88, -1.34], [0.74, 1.70, -1.36], [0.88, 1.60, -1.37], [1.02, 1.70, -1.36], [1.05, 1.88, -1.34]], 0.010, mat.rubber, { seg: 8, per: 8 });
  // beacon on the overhead beam
  at(0.60, 1.79, -1.22, () => { g.with(X.rotX(180 * deg), () => { g.lathe([[0.036, -0.02], [0.036, 0.012, 0, 1], [0.030, 0.016]], 20, mat.gun); g.lathe([[0.026, 0.014], [0.026, 0.05], [0.018, 0.066], [0.0001, 0.070]], 18, em(E.beacon)); }); });
}

const count = {};
for (const part of [desk, keyboard, terminal, gauge, instruments, crew, centre, viewport, corridor, jacket, overhead]) { const before = g.idx.length; part(); count[part.name] = (g.idx.length - before) / 3; }
// Closes the room behind the player so light bounces plausibly. Not exported.
g.bakeOnly = true;
box(0, -0.03, -0.6, 7, 0.06, 5, 0.01, mat.dark, { tess: 0.4 }); box(0, 2.45, -0.6, 7, 0.06, 5, 0.01, mat.dark, { tess: 0.4 });
box(0, 1.2, 1.5, 7, 2.6, 0.06, 0.01, mat.panelB, { tess: 0.4 });
g.bakeOnly = false;

// ---- decals ------------------------------------------------------------------------------------
const T = ATLAS.text, fr = facet(COR.yaw), fl = facet(-31);
const eps = 0.0016;
decal(X.mul(fr, X.move(0, 2.215, -2.4 + 0.004)), 0.62, 0.0775, T.deck03);
decal(X.mul(fr, X.move(0.86, 1.54, -2.396)), 0.22, 0.0275, T.bulkhead);
decal(X.mul(fr, X.move(-0.645, 0.62, -2.315 + eps), X.rotZ(90 * deg)), 0.5, 0.0625, T.hazard, [0.75, 0.74, 0.7]);
decal(X.mul(fl, X.move(-0.42, 0.72, -2.3705 + eps)), 0.4, 0.05, T.view);
decal(X.mul(fl, X.move(JACKET.x + 0.42 * 0.185, JACKET.y - 0.17, JACKET.z + 0.0475)), 0.105, 0.026, T.patch, [0.86, 0.80, 0.62]);
decal(X.mul(fl, X.move(0.46, 0.985, -2.398)), 0.3, 0.0375, T.nostep);
decal(X.move(0, FAN.y - 0.325, FAN.z + eps), 0.46, 0.0575, T.life, [0.05, 0.06, 0.065]);
decal(X.mul(X.move(0, SCREEN.y, SCREEN.z), X.rotX(SCREEN.tilt), X.move(-0.02, -SCREEN.h / 2 - 0.0855, 0.0352)), 0.3, 0.0375, T.maker, [0.62, 0.62, 0.58]);
decal(X.mul(X.move(GAUGE.x, 0.785, GAUGE.z), X.rotY(-22 * deg), X.move(0, 0, 0.0652)), 0.128, 0.032, T.reserve, [0.05, 0.06, 0.065]);
decal(X.mul(X.move(-0.665, 0, -1.02), X.rotY(24 * deg), X.move(0, 0.79, 0.0853)), 0.2, 0.025, T.pressure);
decal(X.mul(NOTE, X.move(0, 0.0052, 0.012), X.rotX(-90 * deg)), 0.108, 0.108, T.note, [0.04, 0.05, 0.10]);
{ // The name of the deck is painted across both leaves, so it parts with them.
  const zd = -2.4 - 0.12 - COR.n * COR.len, [u0, v0, u1, v1] = T.four, um = (u0 + u1) / 2;
  d.curPart = 105; decal(X.mul(fr, X.move(-0.225, 1.42, zd + 0.052)), 0.45, 0.225, [u0, v0, um, v1], [0.75, 0.76, 0.72]);
  d.curPart = 106; decal(X.mul(fr, X.move(0.225, 1.42, zd + 0.052)), 0.45, 0.225, [um, v0, u1, v1], [0.75, 0.76, 0.72]); d.curPart = 0; }

// ---- light groups ---------------------------------------------------------------------------------
const inF = (yaw, p) => X.pt(facet(yaw), p), dirF = (yaw, v) => X.dir(facet(yaw), v);
// Channels: 0 emergency, 1 window, 2 screen, 3 overhead, 4 beacon, 5 door, 6-9 corridor sections, 10 fan duct
const lights = [
  { ch: 0, c: inF(-31, [WIN.x, 1.985, -2.28]), u: dirF(-31, [0.12, 0, 0]), v: [0, 0.02, 0], n: dirF(-31, [0, 0, 1]), omni: true, power: 0.55 },
  { ch: 0, c: [0.60, 1.70, -1.20], u: [0.02, 0, 0], v: [0, 0.02, 0], n: [0, -1, 0], omni: true, power: 0.30 },
  { ch: 1, c: inF(-31, [WIN.x, WIN.y - 0.06, -2.50]), u: dirF(-31, [WIN.hw, 0, 0]), v: [0, WIN.hh * 0.85, 0], n: dirF(-31, [0, 0, 1]), power: 2.2 },
  { ch: 2, c: X.pt(X.mul(X.move(0, SCREEN.y, SCREEN.z), X.rotX(SCREEN.tilt)), [0, 0, 0.015]), u: [SCREEN.w / 2, 0, 0], v: X.dir(X.rotX(SCREEN.tilt), [0, SCREEN.h / 2, 0]), n: X.dir(X.rotX(SCREEN.tilt), [0, 0, 1]), power: 0.55 },
  { ch: 3, c: [0, 1.775, -1.27], u: [0.26, 0, 0], v: [0, 0, 0.045], n: [0, -1, 0], power: 0.9 },
  { ch: 4, c: [0.60, 1.69, -1.20], u: [0.01, 0, 0], v: [0, 0.01, 0], n: [0, -1, 0], omni: true, power: 0.6 },
  { ch: 5, c: inF(COR.yaw, [0, 1.83, -2.4 - 0.12 - COR.n * COR.len + 0.09]), u: dirF(COR.yaw, [0.28, 0, 0]), v: [0, 0.05, 0], n: dirF(COR.yaw, [0, 0, 1]), power: 0.7 },
  { ch: 10, c: [0, FAN.y, FAN.z - 0.185], u: [0.2, 0, 0], v: [0, 0.2, 0], n: [0, 0, 1], power: 0.8 },
];
for (let i = 0; i < COR.n; i++) lights.push({ ch: 6 + i, c: inF(COR.yaw, [0, 1.965, -2.4 - 0.12 - (i + 0.5) * COR.len]), u: dirF(COR.yaw, [0.1, 0, 0]), v: dirF(COR.yaw, [0, 0, 0.4]), n: [0, -1, 0], power: 1.1 });
const CH = 11;

async function bake() {
  const nvG = g.pos.length / 3, nv = nvG + d.pos.length / 3, sab = (T, a) => { const b = new SharedArrayBuffer(a.length * T.BYTES_PER_ELEMENT); new T(b).set(a); return b; };
  const mats = [...g.mat, ...d.mat], lum = mats.map((m) => (0.3 * m.c[0] + 0.5 * m.c[1] + 0.2 * m.c[2]) * (m.metal > 0.5 ? 0.6 : 1));
  const data = { pos: sab(Float32Array, [...g.pos, ...d.pos]), nrm: sab(Float32Array, [...g.nrm, ...d.nrm]), idx: sab(Uint32Array, g.idx.filter((_, i) => { const t = (i / 3) | 0; return ![E.fanLight, E.overhead, E.beacon, E.emergency, E.cor].includes(g.mat[g.idx[t * 3]].em) && g.part[g.idx[t * 3]] !== 100; })), albedo: sab(Float32Array, lum), lights, channels: CH, out: sab(Float32Array, new Float32Array(nv * CH)), ao: sab(Float32Array, new Float32Array(nv)), direct: sab(Float32Array, new Float32Array(nv * CH)), counter: new SharedArrayBuffer(4) };
  const ws = Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Worker(new URL('./lib/bake-worker.mjs', import.meta.url), { workerData: data }));
  const run = (p) => { Atomics.store(new Int32Array(data.counter), 0, 0); return Promise.all(ws.map((w) => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(p); }))); };
  await run(0); await run(1); ws.forEach((w) => w.terminate());
  const D = new Float32Array(data.direct), O = new Float32Array(data.out); const tot = new Float32Array(D.length);
  for (let i = 0; i < D.length; i++) tot[i] = D[i] + O[i] * 1.35;
  return { light: tot, ao: new Float32Array(data.ao), nvG };
}

// ---- GLB ---------------------------------------------------------------------------------------------
const STRIDE = 44;
// The player is seated: the eye only breathes by about 2 mm and turns on the
// spot. A fixed part that faces away from every point the eye can reach is
// never drawn, so it is left out of the file. It still blocks light in the bake.
// Moving parts (keys, rotor, needles) are kept whole. If a later chapter moves
// the camera, widen EYE_BOX or the back of things will be missing.
const EYE_BOX = { c: [0, 1.27, 0.06], r: 0.03 };
function facesAway(mesh, t) {
  const [a, b, c] = [0, 1, 2].map((k) => mesh.idx[t * 3 + k]);
  if (mesh.part[a]) return false;
  const p = (v) => [mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]], P = p(a);
  const n = V.norm(V.cross(V.sub(p(b), P), V.sub(p(c), P)));
  return V.dot(n, V.sub(EYE_BOX.c, P)) < -EYE_BOX.r;
}
let hidden = 0;
function pack(mesh, light, ao, base) {
  const keep = new Int32Array(mesh.pos.length / 3).fill(-1); let n = 0; const idx = [];
  for (let t = 0; t < mesh.flags.length; t++) if (!mesh.flags[t] && !(facesAway(mesh, t) && ++hidden)) for (let k = 0; k < 3; k++) { const v = mesh.idx[t * 3 + k]; if (keep[v] < 0) keep[v] = n++; idx.push(keep[v]); }
  const buf = new ArrayBuffer(n * STRIDE), dv = new DataView(buf); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255))), s8 = (x) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  for (let v = 0; v < keep.length; v++) { const o = keep[v] * STRIDE; if (keep[v] < 0) continue; const m = mesh.mat[v];
    for (let k = 0; k < 3; k++) { const p = mesh.pos[v * 3 + k]; dv.setFloat32(o + k * 4, p, true); lo[k] = Math.min(lo[k], p); hi[k] = Math.max(hi[k], p); dv.setInt8(o + 12 + k, s8(mesh.nrm[v * 3 + k])); }
    dv.setInt8(o + 15, s8(mesh.edge[v]));
    const L = (c) => u8(Math.sqrt(Math.min(1, light[(base + v) * CH + c] / 2.0))); // square-root encoded, 2.0 = full scale
    dv.setUint8(o + 16, u8(ao[base + v])); for (let c = 0; c < 11; c++) dv.setUint8(o + 17 + c, L(c));
    for (let k = 0; k < 3; k++) dv.setUint8(o + 28 + k, u8(Math.sqrt(m.c[k]))); dv.setUint8(o + 31, u8(m.rough));
    dv.setUint8(o + 32, u8(m.metal)); dv.setUint8(o + 33, m.em); dv.setUint8(o + 34, mesh.part[v]); dv.setUint8(o + 35, m.aux);
    dv.setFloat32(o + 36, mesh.uv[v * 2], true); dv.setFloat32(o + 40, mesh.uv[v * 2 + 1], true);
  }
  return { vbuf: Buffer.from(buf), ibuf: Buffer.from(new Uint32Array(idx).buffer), n, ni: idx.length, lo, hi };
}
function writeGLB(path, parts) {
  const views = [], acc = [], meshes = [], nodes = [], bins = []; let off = 0;
  const view = (b, o) => { views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...o }); bins.push(b); off += b.length; return views.length - 1; };
  for (const [name, p] of parts) {
    const vb = view(p.vbuf, { byteStride: STRIDE, target: 34962 }), ib = view(p.ibuf, { target: 34963 });
    const a = (o, componentType, type, extra = {}) => { acc.push({ bufferView: vb, byteOffset: o, componentType, count: p.n, type, ...extra }); return acc.length - 1; };
    const attributes = { POSITION: a(0, 5126, 'VEC3', { min: p.lo, max: p.hi }), NORMAL: a(12, 5120, 'VEC3', { normalized: true }), _BAKE0: a(16, 5121, 'VEC4', { normalized: true }), _BAKE1: a(20, 5121, 'VEC4', { normalized: true }), _BAKE2: a(24, 5121, 'VEC4', { normalized: true }), _ALBEDO: a(28, 5121, 'VEC4', { normalized: true }), _PARAMS: a(32, 5121, 'VEC4'), TEXCOORD_0: a(36, 5126, 'VEC2') };
    acc.push({ bufferView: ib, componentType: 5125, count: p.ni, type: 'SCALAR' });
    meshes.push({ name, primitives: [{ attributes, indices: acc.length - 1 }] }); nodes.push({ name, mesh: meshes.length - 1 });
  }
  let json = JSON.stringify({ asset: { version: '2.0', generator: 'LAST WORD build-room' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] });
  while (json.length % 4) json += ' ';
  const bin = Buffer.concat(bins), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + json.length + bin.length, 8); h.writeUInt32LE(json.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  writeFileSync(path, Buffer.concat([h, Buffer.from(json), h2, bin]));
}
const t0 = Date.now(); const b = await bake();
mkdirSync(OUT, { recursive: true });
const solid = pack(g, b.light, b.ao, 0), decals = pack(d, b.light, b.ao, b.nvG);
writeGLB(OUT + 'room.glb', [['room', solid], ['decals', decals]]);
for (const [n, t] of Object.entries(count)) console.log(n.padEnd(12), t);
console.log(`left out, facing away from the seat: ${hidden} triangles`);
console.log(`room: ${solid.n} vertices, ${solid.ni / 3} triangles; decals: ${decals.ni / 3} triangles; bake ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---- constants the scene script shares with the model -------------------------
const v3 = (n, v, w = 0) => `export const ${n}: StaticArray<f32> = [${[...v, w].map((x) => { const s = (+x).toFixed(5); return s; }).join(', ')}];\n`;
const S = X.mul(X.move(0, SCREEN.y, SCREEN.z), X.rotX(SCREEN.tilt)), Wn = [WIN.x, WIN.y - 0.05, -2.44];
const dial = (s) => X.mul(X.move(-0.665, 0, -1.02), X.rotY(24 * deg), X.move(s * 0.066, 0.868, 0.086));
let as = '// Generated by tools/build-room.mjs. Do not edit.\n';
as += v3('SCREEN_C', X.pt(S, [0, 0, 0.004]), SCREEN.w / 2) + v3('SCREEN_U', X.dir(S, [1, 0, 0])) + v3('SCREEN_V', X.dir(S, [0, 1, 0]), SCREEN.h / 2);
as += v3('WIN_C', inF(-31, Wn), WIN.hw) + v3('WIN_U', dirF(-31, [1, 0, 0])) + v3('WIN_V', [0, 1, 0], WIN.hh);
as += v3('LAMP_P', inF(-31, [WIN.x, 1.985, -2.33])) + v3('BEACON_P', [0.60, 1.74, -1.22]) + v3('OVER_P', [0, 1.77, -1.27]);
as += v3('COR_P', inF(COR.yaw, [0, 1.95, -2.4 - 0.12 - 0.5 * COR.len])) + v3('COR_DIR', dirF(COR.yaw, [0, 0, -1]), COR.len);
as += v3('DIAL_A', X.pt(dial(-1), [0, 0, 0])) + v3('DIAL_B', X.pt(dial(1), [0, 0, 0])) + v3('DIAL_N', X.dir(dial(1), [0, 0, 1]));
as += v3('FAN_P', [FAN.x, FAN.y, FAN.z]) + v3('KEY_N', [0, Math.cos(KB.tilt), Math.sin(KB.tilt)]);
// The middle of each key's top, three numbers for each part number, from 0
as += `export const KEY_POS: StaticArray<f32> = [0, 0, 0, ${KEYS.flatMap((k) => X.pt(X.mul(X.move(KB.x, KB.y, KB.z), X.rotX(KB.tilt)), [k.x, 0.036, k.z])).map((v) => v.toFixed(5)).join(', ')}];\n`;
as += `export const KEY_COUNT: i32 = ${KEYS.length};\nexport const LEGENDS: string[] = [${KEYS.map((k) => JSON.stringify(k.label)).join(', ')}];\n`;
const { LABELS } = await import('./lib/keyboard-layout.mjs');
as += `export const STRIP_TEXT: string[] = [${Object.values(LABELS).map((l) => JSON.stringify(l)).join(', ')}];\nexport const STRIP_WIDE: bool[] = [${Object.keys(LABELS).map((k) => k !== 'reserve').join(', ')}];\n`;
writeFileSync(fileURLToPath(new URL('../rive/last_word/room_data.as', import.meta.url)), as);
mkdirSync(new URL('../src/generated/', import.meta.url), { recursive: true });
writeFileSync(new URL('../src/generated/keys.ts', import.meta.url), `// Generated by tools/build-room.mjs. Do not edit.\n// KeyboardEvent.code to the number of the matching key in the 3D model.\nexport const KEY_PART: Record<string, number> = ${JSON.stringify(Object.fromEntries(KEYS.map((k) => [k.code, k.part])), null, 1)};\n// Character to the key that types it on the drawn (US) keyboard, for the hint light.\nexport const CHAR_PART: Record<string, number> = ${JSON.stringify({ ...Object.fromEntries(KEYS.filter((k) => k.label.length === 1).map((k) => [k.label, k.part])), ' ': KEYS.find((k) => k.code === 'Space').part }, null, 1)};\n`);
