// The pause and settings screen, and the settings themselves. A Rive file
// remembers nothing between visits, so both start fresh each time.

export const enum Nav { up, down, left, right, confirm, back }
export const enum Pressed { none, moved, changed, close, restart }

export class Settings {
    sound: bool = true;
    master: i32 = 8;
    effects: i32 = 8;
    ambience: i32 = 7;
    deadline: bool = true;
    calm: bool = false;
}

function onOff(v: bool): string { return v ? "ON" : "OFF"; }
function percent(v: i32): string { return (v * 10).toString() + "%"; }
function level(v: i32): i32 { return v < 0 ? 0 : v > 10 ? 10 : v; }

const CONTINUE: i32 = 0, SOUND: i32 = 1, MASTER: i32 = 2, EFFECTS: i32 = 3, AMBIENCE: i32 = 4, DEADLINE: i32 = 5, CALM: i32 = 6, RESTART: i32 = 7;

export class Menu {
    open: bool = false;
    selected: i32 = 0;
    asking: bool = false;
    title: string = "PAUSED";
    first: string = "CONTINUE";
    /** Restart is left out where there is nothing to restart. */
    canRestart: bool = false;
    settings: Settings;
    constructor(settings: Settings) { this.settings = settings; }

    get count(): i32 { return this.canRestart ? 8 : 7; }

    show(paused: bool): void {
        this.open = true;
        this.selected = 0;
        this.asking = false;
        this.title = paused ? "PAUSED" : "SETTINGS";
        this.first = paused ? "CONTINUE" : "BACK";
    }

    press(nav: Nav): Pressed {
        let n = this.count, row = this.selected;
        if (nav == Nav.back) { return this.close(); }
        if (nav == Nav.up || nav == Nav.down) {
            this.selected = (row + (nav == Nav.up ? n - 1 : 1)) % n;
            this.asking = false;
            return Pressed.moved;
        }
        if (row != CONTINUE && row != RESTART) { this.change(row, nav == Nav.left ? -1 : 1); return Pressed.changed; }
        if (nav != Nav.confirm) { return Pressed.none; }
        if (row == CONTINUE) { return this.close(); }
        if (!this.asking) { this.asking = true; return Pressed.moved; }
        this.open = false;
        return Pressed.restart;
    }

    private change(row: i32, d: i32): void {
        let s = this.settings;
        if (row == SOUND) { s.sound = !s.sound; }
        else if (row == MASTER) { s.master = level(s.master + d); }
        else if (row == EFFECTS) { s.effects = level(s.effects + d); }
        else if (row == AMBIENCE) { s.ambience = level(s.ambience + d); }
        else if (row == DEADLINE) { s.deadline = !s.deadline; }
        else if (row == CALM) { s.calm = !s.calm; }
    }

    private close(): Pressed { this.open = false; return Pressed.close; }

    label(row: i32): string {
        if (row >= this.count) { return ""; }
        switch (row) {
            case CONTINUE: return this.first;
            case SOUND: return "SOUND";
            case MASTER: return "MASTER VOLUME";
            case EFFECTS: return "SOUND EFFECTS";
            case AMBIENCE: return "SHIP AMBIENCE";
            case DEADLINE: return "TIME LIMITS";
            case CALM: return "REDUCED MOTION";
            default: return this.asking ? "PRESS ENTER AGAIN TO RESTART" : "RESTART CHAPTER";
        }
    }

    value(row: i32): string {
        let s = this.settings;
        switch (row) {
            case SOUND: return onOff(s.sound);
            case MASTER: return percent(s.master);
            case EFFECTS: return percent(s.effects);
            case AMBIENCE: return percent(s.ambience);
            case DEADLINE: return onOff(s.deadline);
            case CALM: return onOff(s.calm);
            default: return "";
        }
    }
}
