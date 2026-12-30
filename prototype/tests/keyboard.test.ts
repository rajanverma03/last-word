import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { KeyboardAdapter, type KeyLike } from '../src/input/keyboard.ts';
import type { InputEvent } from '../src/core/types.ts';

function rig() {
  const inputs: InputEvent[] = [], keys: string[] = [];
  let prevented = 0;
  const pad = new KeyboardAdapter({ input: (e) => inputs.push(e), key: (c, d) => keys.push(`${d ? '+' : '-'}${c}`), releaseAll: () => keys.push('clear') });
  const event = (key: string, code: string, extra: Partial<KeyLike> = {}): KeyLike => ({ key, code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, timeStamp: 5, preventDefault: () => { prevented++; }, ...extra });
  return { inputs, keys, pad, event, prevented: () => prevented, down: (k: string, c: string, x?: Partial<KeyLike>) => pad.keydown(event(k, c, x)), up: (k: string, c: string) => pad.keyup({ key: k, code: c }) };
}
const chars = (list: InputEvent[]) => list.map((e) => e.type === 'char' ? e.char : e.type === 'control' ? `<${e.action}>` : '<lost>').join('');

describe('keyboard adapter', () => {
  test('passes the character, the physical key and the time through', () => {
    const r = rig(); r.down('r', 'KeyR');
    assert.deepEqual(r.inputs, [{ type: 'char', char: 'r', code: 'KeyR', at: 5 }]);
  });
  test('another layout matches by character but moves the physical key', () => {
    const r = rig(); r.down('a', 'KeyQ'); // AZERTY
    assert.equal(chars(r.inputs), 'a');
    assert.deepEqual(r.keys, ['+KeyQ']);
  });
  test('ignores key repeat and a second keydown without a keyup', () => {
    const r = rig(); r.down('r', 'KeyR'); r.down('r', 'KeyR', { repeat: true }); r.down('r', 'KeyR');
    assert.equal(chars(r.inputs), 'r');
    r.up('r', 'KeyR'); r.down('r', 'KeyR');
    assert.equal(chars(r.inputs), 'rr');
  });
  test('modifiers and other keys do nothing on their own', () => {
    const r = rig(); for (const [k, c] of [['Shift', 'ShiftLeft'], ['Alt', 'AltLeft'], ['CapsLock', 'CapsLock'], ['ArrowUp', 'ArrowUp'], ['F5', 'F5'], ['Tab', 'Tab'], ['Backspace', 'Backspace']]) r.down(k!, c!);
    assert.equal(r.inputs.length, 0);
  });
  test('Backspace is consumed so the page cannot navigate', () => {
    const r = rig(); r.down('Backspace', 'Backspace');
    assert.equal(r.prevented(), 1);
  });
  test('leaves browser shortcuts alone', () => {
    const r = rig(); r.down('r', 'KeyR', { metaKey: true }); r.down('l', 'KeyL', { ctrlKey: true });
    assert.equal(r.inputs.length, 0); assert.equal(r.keys.length, 0); assert.equal(r.prevented(), 0);
  });
  test('accepts characters typed with AltGr', () => {
    const r = rig(); r.down('@', 'KeyQ', { ctrlKey: true, altKey: true });
    assert.equal(chars(r.inputs), '@');
  });
  test('prevents defaults only for keys the game uses', () => {
    const r = rig(); r.down(' ', 'Space'); r.down("'", 'Quote'); r.down('/', 'Slash');
    assert.equal(r.prevented(), 3);
    r.down('a', 'KeyA'); r.down('F5', 'F5'); r.down('Tab', 'Tab');
    assert.equal(r.prevented(), 3);
  });
  test('ignores composition and dead keys', () => {
    const r = rig(); r.down('e', 'KeyE', { isComposing: true }); r.down('Dead', 'Quote');
    assert.equal(r.inputs.length, 0);
  });
  test('Enter confirms and Escape pauses', () => {
    const r = rig(); r.down('Enter', 'Enter'); r.down('Escape', 'Escape');
    assert.equal(chars(r.inputs), '<confirm><pause>');
  });
  test('losing focus releases held keys, so they work again afterwards', () => {
    const r = rig(); r.down('r', 'KeyR'); r.pad.focusLost(9); r.down('r', 'KeyR');
    assert.equal(chars(r.inputs), 'r<lost>r');
    assert.ok(r.keys.includes('clear'));
  });
  test('releasing Cmd clears keys whose keyup macOS never sends', () => {
    const r = rig(); r.down('r', 'KeyR'); r.up('Meta', 'MetaLeft'); r.down('r', 'KeyR');
    assert.equal(chars(r.inputs), 'rr');
  });
  test('arrow keys reach the settings and never the game', () => {
    const r = rig(), arrows: string[] = [];
    const pad = new KeyboardAdapter({ input: (e) => r.inputs.push(e), key() {}, releaseAll() {}, arrow: (d) => arrows.push(d) });
    for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) pad.keydown(r.event(k, k));
    assert.deepEqual(arrows, ['up', 'down', 'left', 'right']);
    assert.equal(r.inputs.length, 0);
  });
});
