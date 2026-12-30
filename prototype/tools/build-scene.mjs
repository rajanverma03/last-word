// Writes rive/last_word/scene.rml: the page artboard, the terminal screen, its
// state machine and the "Room" view model. Edit this file, not scene.rml.
// Run: npm run build:scene       Check: ~/.rive/bin/rive rive/last_word --verify
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../rive/last_word/scene.rml', import.meta.url));

// ---- view model: everything the page tells the scene ---------------------------
// The page writes targets; room.as and the state machine below decide the motion.
const NUMBERS = {
  // terminal
  screen: 0, stage: 0, barWidth: 1160, barShown: 1, one: 1, two: 0, lineY: 446, otherY: 460, textDim: 1,
  line1: 1, line2: 1, line3: 1, head: 1, menuY: 170, pick: 0,
  // keyboard
  nextKey: 0, nudge: 0, keysA: 0, keysB: 0, keysC: 0, lastKey: 0, correct: 0, errors: 0, ghosts: 0, dones: 0, streak: 0, popX: 640, popY: 446, chainShown: 0, chainHot: 0,
  // room: light, machines and camera. 0 to about 1.5 unless room.as says otherwise
  emergency: 0.42, beacon: 0, over: 0.05, warmth: 0, screenLight: 0.55, fan: 0.35, fanLight: 0.35, level: 1, frost: 0.1, glass: 0, chill: 0.15,
  door: 0.05, back: 0.25, health: 0, danger: 0, alarm: 0, lost: 0, cor1: 0.55, cor2: 0.8, cor3: 0.8, cor4: 0.8,
  yaw: 0, pitch: 0, zoom: 1, lookRate: 0.9, bolt1: 0, bolt2: 0, open: 0, knocks: 0, fade: 1, card: 0, pixelBudget: 3700000,
};
const BOOLEANS = { paused: false, menu: false, errorFlip: false, shakeFlip: false, okFlip: false, doneFlip: false, calm: false, ready: false };
const STRINGS = {
  title: 'LIFE SUPPORT FAILURE', subtitle: 'MANUAL OVERRIDE REQUIRED', instruction: 'TYPE COMMAND', done: 'REST', next: 'O', rest: 'RE OXYGEN', other: '', lineOf: '',
  left: 'RESERVE LEFT', timeText: '18.0', timeUnit: ' s', hint: '', message: '', cursor: '', text1: '', text2: '', text3: '', fail1: 'LIFE SUPPORT LOST', fail2: 'COMMAND NOT COMPLETED',
  popText: '', badText: '', chain: '', pick1a: '', pick1b: '', pick2a: '', pick2b: '',
  again: 'PRESS ENTER TO TRY AGAIN', refuse: '', pauseText: '', foot: '', headRight: '',
  menuTitle: 'PAUSED', menuLabel: 'CONTINUE', menuValue: '', ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => [[`row${i}`, ''], [`val${i}`, '']])),
  cardTop: '', cardTitle: '', cardSub: '', cardA: '', cardB: '', cardFoot: '',
};
const COLORS = { otherColor: 'FF8A938F' };

// ---- ids -------------------------------------------------------------------------
let serial = 400;
const id = () => `0:${serial++}`;
const VM = '0:100', INSTANCE = '0:101', SAIRA = '0:90', MONO = '0:91';
const prop = {};
{ let n = 102; for (const k of [...Object.keys(NUMBERS), ...Object.keys(BOOLEANS), ...Object.keys(STRINGS), ...Object.keys(COLORS)]) { prop[k] = `0:${n === 180 ? (n = 200) : n}`; n++; } }
const bind = (name, key) => { if (!prop[name]) throw new Error(`no property ${name}`); return `<DataBindContext sourcePathIds="${VM}-${prop[name]}" propertyKey="${key}"/>`; };
const KEY = { x: 13, y: 14, scaleX: 16, scaleY: 17, opacity: 18, width: 20, color: 37, text: 268, number: 636, boolean: 634 };

// ---- palette. The ship speaks in Saira, people in Martian Mono ----------------------
const C = { white: 'FFE9EFE6', teal: 'FF6FC9BE', done: 'FF5FD8C4', bright: 'FF8CF0D8', amber: 'FFFF9E1C', ink: 'FF120900', grey: 'FF9FB8B2', dim: 'FF6F8C87', red: 'FFFF4A33', rule: 'FF23403D', glass: 'FF061113' };
const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

// ---- elements. The first one in a list is drawn on top ------------------------------
function text(x, y, size, runs, { align = 0, font = SAIRA, spacing = 2, y0 = '', name = 'Text' } = {}) {
  let styles = '', body = '';
  for (const r of runs) {
    const s = id();
    const block = r.block ? `<TextStyleBackground cornerRadius="8" name="Block"><Fill name="BF"><SolidColor colorValue="${r.block}" name="C"/></Fill></TextStyleBackground>` : '';
    const axis = font === MONO ? `<TextStyleAxis tag="2003265652" axisValue="${r.weight ?? 640}" name="Weight"/>` : '';
    styles += `<TextStylePaint fontSize="${size}" letterSpacing="${spacing}" fontAssetId="${font}" name="Style" id="${s}"><Fill name="Fill"><SolidColor colorValue="${r.color}" name="C" id="${r.id ?? id()}">${r.colorOf ? bind(r.colorOf, KEY.color) : ''}</SolidColor></Fill>${axis}${block}</TextStylePaint>`;
    body += `<TextValueRun styleId="${s}" text="${xml(r.text ?? STRINGS[r.of] ?? '')}" name="Run">${r.of ? bind(r.of, KEY.text) : ''}</TextValueRun>`;
  }
  return `<Text x="${x}" y="${y}" originX="${align}" originY="0.5" name="${name}" id="${id()}">${y0 ? bind(y0, KEY.y) : ''}${styles}${body}</Text>\n`;
}
const label = (x, y, size, color, of, o = {}) => text(x, y, size, [{ color, ...(o.fixed ? { text: o.fixed } : { of }) }], o);
function box(x, y, w, h, r, color, { align = 0, y0 = '', width = '', stroke = 0, colorId = id() } = {}) {
  const paint = `<SolidColor colorValue="${color}" name="C" id="${colorId}"/>`;
  return `<Shape x="${x}" y="${y}" name="Box" id="${id()}">${y0 ? bind(y0, KEY.y) : ''}<Rectangle originX="${align}" originY="0.5" width="${w}" height="${h}" cornerRadiusTL="${r}" cornerRadiusTR="${r}" cornerRadiusBL="${r}" cornerRadiusBR="${r}" name="Path" id="${id()}">${width ? bind(width, KEY.width) : ''}</Rectangle>${stroke ? `<Stroke thickness="${stroke}" name="Stroke">${paint}</Stroke>` : `<Fill name="Fill">${paint}</Fill>`}</Shape>\n`;
}
const node = (nid, name, children, { opacity = 1, of = '' } = {}) => `<Node x="0" y="0" opacity="${opacity}" name="${name}" id="${nid}">${of ? bind(of, KEY.opacity) : ''}\n${children.join('')}</Node>\n`;

const N = Object.fromEntries(['menu', 'paused', 'alarm', 'rows', 'active', 'story', 'failure', 'failButton', 'jolt', 'jolt2', 'hint', 'cursor', 'pop', 'drop', 'chain', 'accept'].map((k) => [k, id()]));
const COLOR = { bar: id(), title: id(), title2: id() };
const phrase = (size) => [{ color: C.done, of: 'done' }, { color: C.ink, of: 'next', block: C.amber }, { color: C.white, of: 'rest' }].map((r) => ({ ...r, size }));

const terminal = [
  node(N.menu, 'Menu', [
    label(1190, 0, 46, C.ink, 'menuValue', { align: 1, y0: 'menuY' }),
    label(90, 0, 46, C.ink, 'menuLabel', { y0: 'menuY' }),
    box(60, 0, 1160, 56, 8, C.amber, { y0: 'menuY' }),
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => [label(90, 108 + i * 58, 46, C.white, `row${i}`), label(1190, 108 + i * 58, 46, C.teal, `val${i}`, { align: 1 })]),
    label(60, 84, 66, C.white, 'menuTitle', { spacing: 4 }),
    label(1220, 650, 32, C.grey, '', { fixed: 'ARROWS  CHOOSE AND CHANGE      ENTER  SELECT      ESC  BACK', align: 1 }),
    box(640, 355.5, 1280, 711, 0, 'FF050C0E', { align: 0.5 }),
  ], { opacity: 0 }),
  node(N.paused, 'Paused', [
    label(640, 300, 130, C.white, '', { fixed: 'PAUSED', align: 0.5, spacing: 12 }),
    label(640, 420, 50, C.amber, 'pauseText', { align: 0.5 }),
    box(640, 355.5, 1280, 711, 0, 'F2050C0E', { align: 0.5 }),
  ], { opacity: 0 }),
  node(N.alarm, 'Alarm frame', [box(640, 355.5, 1256, 687, 16, C.red, { align: 0.5, stroke: 10 })], { opacity: 0 }),
  // Feedback: the letter that just landed jumps off the glass, a wrong one falls
  // away, and the unbroken run is counted between the time and the hint.
  `<Node x="640" y="446" name="Letter" id="${id()}">${bind('popX', KEY.x)}${bind('popY', KEY.y)}
<Node name="Landed" opacity="0" id="${N.pop}">${text(0, 0, 106, [{ color: 'FFD8FFF4', of: 'popText' }], { align: 0.5, font: MONO, spacing: 0, name: 'Landed letter' })}</Node>
<Node name="Refused" opacity="0" id="${N.drop}">${text(0, 0, 106, [{ color: C.red, of: 'badText' }], { align: 0.5, font: MONO, spacing: 0, name: 'Refused letter' })}</Node>
</Node>\n`,
  `<Node x="620" y="650" opacity="0" name="Chain place" id="${id()}">${bind('chainShown', KEY.opacity)}<Node name="Chain" id="${N.chain}">${node(id(), 'Hot', [text(0, 0, 54, [{ color: C.amber, text: 'CHAIN  ' }, { color: C.amber, of: 'chain' }], { align: 0.5, name: 'Chain hot' })], { of: 'chainHot', opacity: 0 })}${text(0, 0, 54, [{ color: C.grey, text: 'CHAIN  ' }, { color: C.bright, of: 'chain' }], { align: 0.5, name: 'Chain count' })}</Node></Node>\n`,
  node(N.accept, 'Accepted', [box(640, 355.5, 1280, 711, 0, 'FF7FE8D2', { align: 0.5 })], { opacity: 0 }),
  // words left by a person: the opening, the reply and the ending share one place
  text(56, 196, 92, [{ color: C.white, of: 'message' }, { color: C.amber, of: 'cursor' }], { font: MONO, spacing: 0, name: 'Message' }),
  node(N.rows, 'Start-up', [
    node(id(), 'Row 1', [label(60, 220, 62, C.grey, 'text1'), label(640, 220, 62, C.teal, 'val1')], { of: 'line1' }),
    node(id(), 'Row 2', [label(60, 320, 62, C.grey, 'text2'), label(640, 320, 62, C.teal, 'val2')], { of: 'line2' }),
    node(id(), 'Row 3', [label(60, 420, 62, C.grey, 'text3'), label(640, 420, 62, C.amber, 'val3')], { of: 'line3' }),
  ], { opacity: 0 }),
  node(N.active, 'Active', [
    // a choice: two commands of the same size, each with its first letter marked
    node(id(), 'Choice', [1, 2].map((i) => text(640, 312 + i * 130, 104, [{ color: C.ink, of: `pick${i}a`, block: C.amber }, { color: C.white, of: `pick${i}b` }], { align: 0.5, font: MONO, spacing: 0, name: `Choice ${i}` })), { of: 'pick', opacity: 0 }),
    node(id(), 'One line', [
      text(56, 152, 96, [{ color: C.white, of: 'title', id: COLOR.title }], { name: 'Title' }),
      label(60, 238, 50, C.grey, 'subtitle'),
      label(60, 340, 38, C.teal, 'instruction', { spacing: 3 }),
      node(N.jolt, 'Phrase', [node(id(), 'Dim', [text(640, 446, 106, phrase(), { align: 0.5, font: MONO, spacing: 0, name: 'Phrase text' })], { of: 'textDim' })]),
    ], { of: 'one' }),
    node(id(), 'Two lines', [
      text(57, 132, 78, [{ color: C.white, of: 'title', id: COLOR.title2 }], { name: 'Title' }),
      label(60, 202, 44, C.grey, 'subtitle'),
      label(60, 268, 38, C.teal, 'instruction', { spacing: 3 }),
      label(1220, 268, 38, C.grey, 'lineOf', { align: 1 }),
      node(N.jolt2, 'Phrase', [text(56, 0, 104, phrase(), { font: MONO, spacing: 0, y0: 'lineY', name: 'Active line' })]),
      text(58, 0, 64, [{ color: 'FF8A938F', of: 'other', colorOf: 'otherColor' }], { font: MONO, spacing: 0, y0: 'otherY', name: 'Other line' }),
    ], { of: 'two', opacity: 0 }),
    node(id(), 'Time', [
      box(60, 590, 1160, 34, 6, C.teal, { width: 'barWidth', colorId: COLOR.bar }),
      box(60, 590, 1160, 34, 6, 'FF14282A'),
      text(60, 650, 38, [{ color: C.grey, of: 'left' }, { color: C.white, text: '     ' }, { color: C.white, of: 'timeText' }, { color: C.white, of: 'timeUnit' }], { name: 'Time' }),
    ], { of: 'barShown' }),
    node(N.hint, 'Hint', [label(1220, 650, 40, C.red, 'hint', { align: 1 })], { opacity: 0 }),
  ], { opacity: 0 }),
  node(N.story, 'Story', [
    node(id(), 'Line 1', [label(640, 215, 120, C.bright, 'text1', { align: 0.5, spacing: 3 }), box(60, 315, 1160, 3, 0, 'FF2C6A62')], { of: 'line1' }),
    node(id(), 'Line 2', [label(640, 392, 70, C.amber, 'text2', { align: 0.5, spacing: 3 })], { of: 'line2' }),
    node(id(), 'Line 3', [label(640, 492, 70, C.white, 'text3', { align: 0.5, spacing: 3 })], { of: 'line3' }),
  ], { opacity: 0 }),
  node(N.failure, 'Failure', [
    label(640, 235, 124, C.red, 'fail1', { align: 0.5, spacing: 3 }),
    label(640, 340, 50, C.grey, 'fail2', { align: 0.5 }),
    node(N.failButton, 'Button', [
      label(640, 490, 50, C.ink, 'again', { align: 0.5 }), box(640, 490, 760, 92, 10, C.amber, { align: 0.5 }),
      label(640, 588, 42, C.grey, 'refuse', { align: 0.5 }),
    ], { opacity: 0 }),
  ], { opacity: 0 }),
  label(640, 672, 34, C.grey, 'foot', { align: 0.5 }),
  node(id(), 'Header', [
    label(60, 48, 30, C.dim, '', { fixed: 'STATION 03' }), label(1220, 48, 30, C.dim, 'headRight', { align: 1 }), box(60, 82, 1160, 3, 0, C.rule),
  ], { of: 'head' }),
];

// ---- animations ---------------------------------------------------------------------
const SCREENS = [['Message', null], ['Start-up', N.rows], ['Active', N.active], ['Story', N.story], ['Failure', N.failure]];
let animations = '';
const track = (object, key, frames, kind = 'Double') => `<KeyedObject objectId="${object}"><KeyedProperty propertyKey="${key}">${frames.map(([f, v]) => `<KeyFrame${kind} value="${kind === 'Double' ? v.toFixed(2) : v}" frame="${f}" interpolationType="linear"/>`).join('')}</KeyedProperty></KeyedObject>`;
function animation(name, duration, tracks, loop = false) { const a = id(); animations += `<LinearAnimation fps="60" duration="${duration}"${loop ? ' loopValue="loop"' : ''} name="${name}" id="${a}">\n  ${tracks.join('\n  ')}\n</LinearAnimation>\n`; return a; }
const show = (on) => SCREENS.filter(([, n]) => n).map(([, n]) => track(n, KEY.opacity, [[0, n === on ? 1 : 0]]));
const screens = SCREENS.map(([name, n]) => animation(name, 90, [...show(n), ...(n === N.failure ? [track(N.failButton, KEY.opacity, [[0, 0], [30, 0], [40, 1]])] : [])]));
const flag = (n, name) => [0, 1].map((v) => animation(`${name} ${v ? 'on' : 'off'}`, 1, [track(n, KEY.opacity, [[0, v]])]));
const paused = flag(N.paused, 'Paused'), menu = flag(N.menu, 'Menu');
const still = [N.jolt, N.jolt2].map((n) => track(n, KEY.x, [[0, 0]]));
const shake = [N.jolt, N.jolt2].map((n) => track(n, KEY.x, [[0, -15], [2, 13], [4, -9], [6, 5], [9, 0]]));
const hint = track(N.hint, KEY.opacity, [[0, 1], [50, 1], [70, 0]]);
const errors = [animation('No error', 1, [track(N.hint, KEY.opacity, [[0, 0]])]), animation('Error A', 70, [hint]), animation('Error B', 70, [hint])];
// The shake is a layer of its own, so that reduced motion can leave it out and keep the words.
const shakes = [animation('Still', 1, still), animation('Shake A', 9, shake), animation('Shake B', 9, shake)];
// Every right letter: the letter grows and fades, and the count bumps.
const both = (n, frames) => [track(n, KEY.scaleX, frames), track(n, KEY.scaleY, frames)];
const landed = [track(N.pop, KEY.opacity, [[0, 0.95], [5, 0.7], [16, 0]]), ...both(N.pop, [[0, 1.05], [5, 1.35], [16, 1.5]]), track(N.pop, KEY.y, [[0, 0], [5, -26], [16, -74]]), ...both(N.chain, [[0, 1.32], [5, 1.08], [11, 1]])];
const lands = [animation('Nothing landed', 1, [track(N.pop, KEY.opacity, [[0, 0]]), ...both(N.chain, [[0, 1]])]), animation('Landed A', 16, landed), animation('Landed B', 16, landed)];
const refused = [track(N.drop, KEY.opacity, [[0, 1], [8, 0.9], [22, 0]]), ...both(N.drop, [[0, 1], [5, 0.85], [22, 0.7]]), track(N.drop, KEY.y, [[0, 52], [6, 70], [22, 150]]), track(N.drop, KEY.x, [[0, 0], [3, 10], [6, -8], [22, 22]])];
const refuses = [animation('Nothing refused', 1, [track(N.drop, KEY.opacity, [[0, 0]])]), animation('Refused A', 22, refused), animation('Refused B', 22, refused)];
const accepted = [track(N.accept, KEY.opacity, [[0, 0.18], [4, 0.13], [20, 0]])];
const accepts = [animation('Nothing accepted', 1, [track(N.accept, KEY.opacity, [[0, 0]])]), animation('Accepted A', 20, accepted), animation('Accepted B', 20, accepted)];
const tone = (bar, title, frame) => [track(COLOR.bar, KEY.color, bar, 'Color'), track(COLOR.title, KEY.color, title, 'Color'), track(COLOR.title2, KEY.color, title, 'Color'), track(N.alarm, KEY.opacity, frame)];
const stages = [
  animation('Calm', 1, tone([[0, C.teal]], [[0, C.white]], [[0, 0]])),
  animation('Tense', 1, tone([[0, C.amber]], [[0, 'FFFFC98A']], [[0, 0]])),
  animation('Critical', 50, tone([[0, C.red], [25, 'FFFF8A6E'], [50, C.red]], [[0, C.red], [25, 'FFFF9C86'], [50, C.red]], [[0, 0.85], [25, 0.3], [50, 0.85]]), true),
];

// ---- state machine: one layer for each independent thing --------------------------------
const when = (name, value) => { const b = typeof value === 'boolean'; const T = b ? 'Boolean' : 'Number'; return `<TransitionViewModelCondition opValue="equal"><TransitionPropertyViewModelComparator><BindableProperty${T}>${bind(name, b ? KEY.boolean : KEY.number)}</BindableProperty${T}></TransitionPropertyViewModelComparator><TransitionValue${T}Comparator value="${value}"/></TransitionViewModelCondition>`; };
function layer(name, list, edges) { // edges: [from, to, ms, property, value]
  const states = list.map(() => id());
  return `<StateMachineLayer name="${name}" id="${id()}">\n<ExitState x="400" y="-120"/>\n<AnyState x="200" y="-120"/>\n<EntryState x="0" y="0"><StateTransition stateToId="${states[0]}"/></EntryState>\n${list.map((a, i) => `<AnimationState x="${160 + i * 200}" y="0" animationId="${a}" id="${states[i]}">${edges.filter((e) => e[0] === i).map(([, to, ms, p, v]) => `<StateTransition stateToId="${states[to]}" duration="${ms}">${when(p, v)}</StateTransition>`).join('')}</AnimationState>`).join('\n')}\n</StateMachineLayer>\n`;
}
const each = (n, ms, p) => Array.from({ length: n * n }, (_, k) => [Math.floor(k / n), k % n]).filter(([a, b]) => a !== b).map(([a, b]) => [a, b, ms[b], p, b]);
const machine = [
  layer('Screen', screens, each(5, [120, 120, 100, 160, 120], 'screen')),
  layer('Pause', paused, [[0, 1, 60, 'paused', true], [1, 0, 120, 'paused', false]]),
  layer('Menu', menu, [[0, 1, 60, 'menu', true], [1, 0, 80, 'menu', false]]),
  layer('Error', errors, [[0, 1, 0, 'errorFlip', true], [1, 2, 0, 'errorFlip', false], [2, 1, 0, 'errorFlip', true]]),
  layer('Shake', shakes, [[0, 1, 0, 'shakeFlip', true], [1, 2, 0, 'shakeFlip', false], [2, 1, 0, 'shakeFlip', true]]),
  layer('Landed', lands, [[0, 1, 0, 'okFlip', true], [1, 2, 0, 'okFlip', false], [2, 1, 0, 'okFlip', true]]),
  layer('Refused', refuses, [[0, 1, 0, 'errorFlip', true], [1, 2, 0, 'errorFlip', false], [2, 1, 0, 'errorFlip', true]]),
  layer('Accepted', accepts, [[0, 1, 0, 'doneFlip', true], [1, 2, 0, 'doneFlip', false], [2, 1, 0, 'doneFlip', true]]),
  layer('Alarm', stages, each(3, [200, 200, 200], 'stage')),
];

// ---- file ------------------------------------------------------------------------------------
const kinds = [['Number', NUMBERS], ['Boolean', BOOLEANS], ['String', STRINGS], ['Color', COLORS]];
writeFileSync(OUT, `<Rive version="1" kind="fragment">
<!-- Generated by tools/build-scene.mjs. Do not edit.
     "Room" is the page: one scripted layout (room.as) that draws the 3D scene.
     "Terminal" is the in-world screen, driven only by the Room view model. The
     script draws it into a canvas, and the 3D screen samples that canvas. -->
<Artboard defaultStateMachineId="0:7" viewModelId="${VM}" viewModelInstanceId="${INSTANCE}" clip="true" width="1920" height="1080" styleId="0:5" name="Room" id="0:2">
  <Fill name="Background"><SolidColor colorValue="FF020405" name="Color"/></Fill>
  <LayoutComponentStyle name="Artboard Style" id="0:5"/>
  <LayoutComponent width="1920" height="1080" styleId="0:11" name="Root" id="0:10">
    <LayoutComponentStyle layoutWidthScaleType="1" layoutHeightScaleType="1" widthUnitsValue="3" heightUnitsValue="3" name="Layout Style" id="0:11"/>
    <ScriptedLayout scriptAssetId="0:80" name="Scene" id="0:12">
      <ScriptInputArtboard artboardId="0:30" name="terminal" id="0:13"/>
    </ScriptedLayout>
  </LayoutComponent>
  <StateMachine name="Main" id="0:7"><StateMachineLayer name="Layer" id="0:8"><AnyState x="200" y="-120"/><ExitState x="400" y="-120"/><EntryState/></StateMachineLayer></StateMachine>
</Artboard>

<Artboard defaultStateMachineId="0:37" viewModelId="${VM}" viewModelInstanceId="${INSTANCE}" x="2100" width="1280" height="711" styleId="0:35" name="Terminal" id="0:30">
<Fill name="Glass"><SolidColor colorValue="${C.glass}" name="Color"/></Fill>
<LayoutComponentStyle name="Terminal Style" id="0:35"/>
${terminal.join('')}
${animations}<StateMachine name="Terminal" id="0:37">
${machine.join('')}</StateMachine>
</Artboard>

<ViewModel defaultInstanceId="${INSTANCE}" name="Room" id="${VM}">
${kinds.flatMap(([T, all]) => Object.keys(all).map((k) => `  <ViewModelProperty${T} name="${k}" id="${prop[k]}"/>`)).join('\n')}
  <ViewModelInstance exports="true" name="Default" id="${INSTANCE}">
${kinds.flatMap(([T, all]) => Object.entries(all).map(([k, v]) => `    <ViewModelInstance${T} propertyValue="${xml(String(v))}" viewModelPropertyId="${prop[k]}"/>`)).join('\n')}
  </ViewModelInstance>
</ViewModel>

<ScriptAsset file="room.as" name="room" id="0:80"/>
<BlobAsset file="assets/room.glb" exportFlags="1" name="room" id="0:85"/>
<FontAsset file="fonts/SairaCondensed-SemiBold.ttf" exportFlags="1" name="SairaCondensed" id="0:90"/>
<FontAsset file="fonts/MartianMono.ttf" exportFlags="1" name="MartianMono" id="0:91"/>
</Rive>
`);
console.log(`scene.rml: ${Object.values(prop).length} view model properties`);
