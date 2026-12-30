// One place that defines the 3D keyboard: positions, KeyboardEvent.code values
// and the printed atlas cells. Used by the model builder, the RML generator
// and (through the generated file) the web page.
const U = 0.0385, ROW = 0.0405; // key pitch in metres
export const ATLAS_SIZE = 1024;
const CELL = 64, COLS = 16; // key legends fill the top five rows of the atlas

const rows = [
  [['Escape', 'ESC', 1, 'hot'], ...'1234567890'.split('').map((c) => ['Digit' + c, c, 1]), ['Minus', '-', 1], ['Equal', '=', 1], ['Backspace', 'DEL', 1.8, 'mod']],
  [['Tab', 'TAB', 1.4, 'mod'], ...'QWERTYUIOP'.split('').map((c) => ['Key' + c, c, 1]), ['BracketLeft', '[', 1], ['BracketRight', ']', 1], ['Backslash', '\\', 1.4]],
  [['CapsLock', 'CAPS', 1.7, 'mod'], ...'ASDFGHJKL'.split('').map((c) => ['Key' + c, c, 1]), ['Semicolon', ';', 1], ['Quote', "'", 1], ['Enter', 'ENTER', 2.1, 'mod']],
  [['ShiftLeft', 'SHIFT', 2.2, 'mod'], ...'ZXCVBNM'.split('').map((c) => ['Key' + c, c, 1]), ['Comma', ',', 1], ['Period', '.', 1], ['Slash', '/', 1], ['ShiftRight', 'SHIFT', 2.6, 'mod']],
  [['ControlLeft', 'CTRL', 1.4, 'mod'], ['AltLeft', 'ALT', 1.4, 'mod'], ['Space', '', 8.2], ['AltRight', 'ALT', 1.4, 'mod'], ['ControlRight', 'CTRL', 2.4, 'mod']],
];
export const KEYS = [];
let part = 1;
rows.forEach((row, r) => {
  const total = row.reduce((s, k) => s + k[2], 0); let x = -total / 2;
  for (const [code, label, w, kind] of row) {
    const i = part - 1, cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL;
    KEYS.push({ code, label, part, x: (x + w / 2) * U * (14.8 / total), z: (r - 2) * ROW, w: w * U * (14.8 / total), d: ROW, mod: kind === 'mod', hot: kind === 'hot', px: [cx, cy], cell: label ? [cx, cy, cx + CELL, cy + CELL].map((v) => v / ATLAS_SIZE) : null });
    x += w; part++;
  }
});
// Printed labels, one 1024 x 128 strip each, below the key legends.
const strip = (i) => { const x = (i % 2) * 1024, y = 640 + Math.floor(i / 2) * 128; return [x, y, x + 1024, y + 128].map((v) => v / 2048); };
export const LABELS = { deck03: 'DECK 03  AFT CORRIDOR', bulkhead: 'BULKHEAD CONTROL', hazard: '', view: 'VIEWPORT 2  SHUTTER JAM', nostep: 'DO NOT LEAN ON SEAL', life: 'LIFE SUPPORT  CIRCULATION', maker: 'EMERGENCY OPERATING STATION', reserve: 'O2 RESERVE', pressure: 'CABIN PRESSURE   CO2', patch: 'SHIFT 214' };
export const ATLAS = { blank: [0.999, 0.999], text: {} };
Object.keys(LABELS).forEach((k, i) => { ATLAS.text[k] = strip(i); });
{ const y = ATLAS.text.reserve[1], x = ATLAS.text.reserve[0]; ATLAS.text.reserve = [x + 256 / 2048, y, x + 768 / 2048, y + 128 / 2048]; }
{ const [x, y, , y1] = ATLAS.text.patch; ATLAS.text.patch = [x + 312 / 2048, y, x + 712 / 2048, y1]; }
ATLAS.text.note = [0, 1536 / 2048, 512 / 2048, 1];
ATLAS.text.four = [1024 / 2048, 1536 / 2048, 1, 1792 / 2048];
