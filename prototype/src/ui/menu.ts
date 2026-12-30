// The pause and settings screen, as plain state. The terminal draws it and the
// page reads it out; this file knows neither.
import type { Settings } from './settings.ts';

export type Nav = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
export type MenuResult = 'none' | 'moved' | 'changed' | 'close' | 'restart';

type Row = { id: string; label: () => string; value?: () => string; change?: (step: -1 | 1) => void };

const onOff = (v: boolean) => (v ? 'ON' : 'OFF');
const clamp = (v: number) => Math.max(0, Math.min(10, v));

export class Menu {
  open = false;
  selected = 0;
  private asking = false;
  private title = 'PAUSED';
  private first = 'CONTINUE';
  private readonly rows: Row[];
  private readonly canRestart: () => boolean;

  constructor(settings: Settings, canRestart: () => boolean) {
    const s = settings;
    this.rows = [
      { id: 'continue', label: () => this.first },
      { id: 'sound', label: () => 'SOUND', value: () => onOff(s.sound), change: () => { s.sound = !s.sound; } },
      { id: 'master', label: () => 'MASTER VOLUME', value: () => `${s.master * 10}%`, change: (d) => { s.master = clamp(s.master + d); } },
      { id: 'effects', label: () => 'SOUND EFFECTS', value: () => `${s.effects * 10}%`, change: (d) => { s.effects = clamp(s.effects + d); } },
      { id: 'ambience', label: () => 'SHIP AMBIENCE', value: () => `${s.ambience * 10}%`, change: (d) => { s.ambience = clamp(s.ambience + d); } },
      { id: 'deadline', label: () => 'TIME LIMITS', value: () => onOff(s.deadline), change: () => { s.deadline = !s.deadline; } },
      { id: 'calm', label: () => 'REDUCED MOTION', value: () => onOff(s.calm), change: () => { s.calm = !s.calm; } },
      { id: 'restart', label: () => (this.asking ? 'PRESS ENTER AGAIN TO RESTART' : 'RESTART CHAPTER') },
    ];
    this.canRestart = canRestart;
  }

  show(paused: boolean): void {
    this.open = true;
    this.selected = 0;
    this.asking = false;
    this.title = paused ? 'PAUSED' : 'SETTINGS';
    this.first = paused ? 'CONTINUE' : 'BACK';
  }

  press(nav: Nav): MenuResult {
    const n = this.count, row = this.rows[this.selected]!;
    if (nav === 'back') return this.close();
    if (nav === 'up' || nav === 'down') {
      this.selected = (this.selected + (nav === 'up' ? n - 1 : 1)) % n;
      this.asking = false;
      return 'moved';
    }
    if (row.change) {
      row.change(nav === 'left' ? -1 : 1);
      return 'changed';
    }
    if (nav !== 'confirm') return 'none';
    if (row.id === 'continue') return this.close();
    if (!this.asking) { this.asking = true; return 'moved'; }
    this.open = false;
    return 'restart';
  }

  get heading(): string { return this.title; }
  /** Restart is left out where there is nothing to restart. */
  get count(): number { return this.canRestart() ? this.rows.length : this.rows.length - 1; }
  label(i: number): string { return i < this.count ? this.rows[i]!.label() : ''; }
  value(i: number): string { return i < this.count ? (this.rows[i]!.value?.() ?? '') : ''; }
  /** The selected row in words, for a screen reader. */
  get spoken(): string {
    const value = this.value(this.selected);
    return `${this.label(this.selected)}${value ? `, ${value}` : ''}`;
  }

  private close(): MenuResult {
    this.open = false;
    return 'close';
  }
}
