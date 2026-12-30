// Turns browser key events into game input. Knows the browser, not the phrase.
import type { InputEvent } from '../core/types.ts';

export interface KeyboardHandlers {
  input(event: InputEvent): void;
  /** A physical key went down or up, for moving the matching 3D key. */
  key(code: string, down: boolean): void;
  /** Every key came up at once, after focus was lost. */
  releaseAll(): void;
  /** An arrow key. Only the settings screen uses these. */
  arrow?(direction: 'up' | 'down' | 'left' | 'right', at: number): void;
}

/** The parts of KeyboardEvent the adapter reads, so tests need no browser. */
export type KeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'repeat' | 'ctrlKey' | 'metaKey' | 'altKey' | 'isComposing' | 'timeStamp'> & {
  preventDefault(): void;
  getModifierState?(key: string): boolean;
};

const ARROWS: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const USED = new Set([' ', 'Backspace', "'", '/', 'Enter', 'Escape']);

export class KeyboardAdapter {
  private readonly held = new Set<string>();
  private readonly on: KeyboardHandlers;

  constructor(handlers: KeyboardHandlers) {
    this.on = handlers;
  }

  keydown(e: KeyLike): void {
    if (e.isComposing || e.key === 'Dead' || e.key === 'Process') return;
    // AltGr reports as Ctrl+Alt on some systems and types real characters.
    const altGr = (e.getModifierState?.('AltGraph') ?? false) || (e.ctrlKey && e.altKey && !e.metaKey && e.key.length === 1);
    if ((e.ctrlKey || e.metaKey) && !altGr) return; // the browser's shortcut, not ours
    if (USED.has(e.key)) e.preventDefault();
    if (e.repeat || this.held.has(e.code)) return;
    this.held.add(e.code);
    this.on.key(e.code, true);
    const at = e.timeStamp;
    if (e.key === 'Escape') this.on.input({ type: 'control', action: 'pause', at });
    else if (e.key === 'Enter') this.on.input({ type: 'control', action: 'confirm', at });
    else if (Array.from(e.key).length === 1) this.on.input({ type: 'char', char: e.key, code: e.code, at });
    else if (ARROWS[e.key]) this.on.arrow?.(ARROWS[e.key]!, at);
    // Everything else (Shift, Backspace, F keys) does nothing.
  }

  keyup(e: Pick<KeyLike, 'code' | 'key'>): void {
    // macOS sends no keyup for a key released while Cmd is down.
    if (e.key === 'Meta') return this.clear();
    if (this.held.delete(e.code)) this.on.key(e.code, false);
  }

  focusLost(at: number): void {
    this.clear();
    this.on.input({ type: 'focusLost', at });
  }

  private clear(): void {
    this.held.clear();
    this.on.releaseAll();
  }

  /** Listens on the window. Returns a function that stops listening. */
  attach(win: Window): () => void {
    const stop = new AbortController();
    const o = { signal: stop.signal };
    win.addEventListener('keydown', (e) => this.keydown(e), o);
    win.addEventListener('keyup', (e) => this.keyup(e), o);
    win.addEventListener('blur', () => this.focusLost(performance.now()), o);
    win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) this.focusLost(performance.now()); }, o);
    return () => stop.abort();
  }
}
