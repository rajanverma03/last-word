// The whole game in one script: takes the keys from Rive, runs the story and
// writes the picture and the sound. room.as draws what this file decides.
import { Layout, Context } from "rive/host";
import { KeyboardEvent, TextInput } from "rive/events";
import { Chapter, Ev, Happened, Kind } from "./core";
import { STARTS, endingWord, keyPart, story } from "./content";
import { Menu, Nav, Pressed, Settings } from "./menu";
import { Board, Progress, Terminal } from "./terminal";
import { Sound } from "./sound";
import { PropertyBoolean } from "rive/data";

const ESCAPE: i32 = 256, ENTER: i32 = 257, PAD_ENTER: i32 = 335, RIGHT: i32 = 262, LEFT: i32 = 263, DOWN: i32 = 264, UP: i32 = 265, LEFT_META: i32 = 343, RIGHT_META: i32 = 347;
/** Shortest time a key stays down on screen, and how long a key nobody touched does. */
const MIN_HOLD_MS: f64 = 50, GHOST_HOLD_MS: f64 = 150;

export class Game extends Layout {
    board: Board? = null;
    ready: PropertyBoolean? = null;
    settings: Settings = new Settings();
    menu: Menu = new Menu(this.settings);
    sound: Sound = new Sound(this.settings);
    loading: bool = false;
    progress: Progress = new Progress();
    terminal: Terminal = new Terminal(this.progress);
    chapter: Chapter = new Chapter(story(), STARTS);
    events: Array<Happened> = [];
    now: f64 = 0;
    /** The most pixels the room is drawn with. It only ever goes down. */
    pixels: f64 = 3000000;
    slowFrames: i32 = 0;
    frames: i32 = 0;
    live: bool = false;
    /** The last key went down for the first time, so its letter counts. Repeats do not. */
    fresh: bool = true;
    code: i32 = 0;
    /** Rive Realm sends keys but no text (seen on 31 December 2026). A key whose
     *  text has not come by the next frame types the letter printed on it. */
    waiting: string = "";
    hasText: bool = false;
    idleKey: i32 = 0;
    isDown: StaticArray<bool> = new StaticArray<bool>(64);
    heldUntil: StaticArray<f64> = new StaticArray<f64>(64);

    override init(context: Context): bool {
        let vm = context.viewModel();
        if (vm == null) { return true; }
        this.board = new Board(vm);
        this.ready = vm.getBoolean("ready");
        if (!this.loading) { this.loading = true; this.sound.load(context); } // never waited for: the game is complete without sound
        this.board!.num("pixelBudget", this.pixels);
        this.terminal.view(this.board!, this.chapter.s, this.settings, this.menu);
        return true;
    }

    override advance(seconds: f64): bool {
        if (this.waiting != "") { let letter = this.waiting; this.waiting = ""; this.letter(letter); }
        this.now += seconds * 1000;
        this.sound.tick(seconds);
        if (this.board == null) { return true; }
        if (!this.live) {
            // The story waits until the room can be seen.
            if (this.ready == null || !this.ready!.value) { return true; }
            this.live = true;
            this.chapter.begin(this.now, this.events);
        }
        this.pace(seconds);
        this.chapter.tick(this.now, this.events);
        this.publish();
        return true;
    }

    /** A slow computer gets a softer picture, so that typing stays quick: fewer
     *  pixels when a third of the last 120 frames took longer than a 45th of a second. */
    private pace(seconds: f64): void {
        if (seconds > 0.25) { this.frames = 0; this.slowFrames = 0; return; } // the page was hidden
        this.frames++;
        if (seconds > 0.0222) { this.slowFrames++; }
        if (this.frames < 120) { return; }
        if (this.slowFrames > 40 && this.pixels > 900000 && this.board != null) { this.pixels *= 0.7; this.board!.num("pixelBudget", this.pixels); }
        this.frames = 0;
        this.slowFrames = 0;
    }

    override keyboardEvent(e: KeyboardEvent): bool {
        let key = <i32>e.key;
        if (e.phase == "up") {
            if (key == LEFT_META || key == RIGHT_META) { this.releaseAll(); } // macOS sends no release for a key let go while Cmd is down
            else { this.release(key); if (this.live) { this.sound.release(key); } }
            return false;
        }
        let shortcut = (e.control || e.meta) && !(e.control && e.alt);
        this.fresh = e.phase == "down" && !shortcut;
        let ours = key == ESCAPE || key == ENTER || key == PAD_ENTER || key == 32 || key == 39 || key == 47 || key == 259 || (key >= RIGHT && key <= UP);
        if (!this.fresh || !this.live) { return ours && !shortcut; }
        this.code = key;
        this.idleKey = key;
        let part = keyPart(key);
        if (part > 0) { this.isDown[part] = true; this.heldUntil[part] = this.now + MIN_HOLD_MS; }
        if (key == ESCAPE) { if (this.menu.open) { this.pressMenu(Nav.back); } else { this.openMenu(); } }
        else if (key == ENTER || key == PAD_ENTER) {
            if (this.menu.open) { this.pressMenu(Nav.confirm); }
            else if (this.chapter.s.kind == Kind.title) { this.begin(""); }
            else { this.chapter.confirm(this.now, this.events); }
        }
        else if (this.menu.open) {
            if (key == UP) { this.pressMenu(Nav.up); } else if (key == DOWN) { this.pressMenu(Nav.down); } else if (key == LEFT) { this.pressMenu(Nav.left); } else if (key == RIGHT) { this.pressMenu(Nav.right); }
        } else { if (!this.hasText && key >= 32 && key < 128) { this.waiting = String.fromCharCode(key); } this.keys(); return ours; } // a letter follows as text, and is published there or in the next frame
        this.publish();
        return ours;
    }

    override textEvent(e: TextInput): bool {
        if (!this.live || !this.fresh || this.menu.open || e.text.length != 1 || e.text.charCodeAt(0) < 32) { return false; }
        this.hasText = true;
        this.waiting = "";
        this.letter(e.text);
        return true;
    }

    private letter(char: string): void {
        if (this.chapter.s.kind == Kind.title) { this.begin(char); }
        else { this.chapter.char(char, this.code, this.now, this.events); }
        this.publish();
    }

    /** The title: a number picks a chapter, any other key goes on from the last place. */
    private begin(char: string): void {
        let p = this.progress, saved = p.at != "" || p.chapters > 1, n = char == "1" ? 1 : char == "2" ? 2 : 0;
        let chosen = saved && n >= 1 && n <= p.chapters ? STARTS[n - 1] : p.at;
        if (chosen != "") { this.chapter.goTo(chosen, this.now, this.events); } else { this.chapter.confirm(this.now, this.events); }
    }

    private openMenu(): void {
        this.chapter.pause(this.now, this.events);
        this.menu.show(this.chapter.s.paused);
        this.sound.menu(true);
    }

    private pressMenu(nav: Nav): void {
        let result = this.menu.press(nav);
        if (result == Pressed.none) { return; }
        if (result == Pressed.changed) { this.chapter.setDeadline(this.settings.deadline); }
        this.sound.menu(result == Pressed.moved);
        if (result == Pressed.restart) { this.chapter.restart(this.now, this.events); }
        else if (result == Pressed.close) { this.chapter.resume(this.now, this.events); }
    }

    private publish(): void {
        let board = this.board, s = this.chapter.s, events = this.events;
        if (board == null) { return; }
        for (let i = 0; i < events.length; i++) {
            if (events[i].ev == Ev.stepStarted) { this.reach(s.id); }
            if (events[i].ev == Ev.paused && !this.menu.open) { this.menu.show(true); }
        }
        this.menu.canRestart = s.kind == Kind.story || s.kind == Kind.challenge;
        let ghost = this.terminal.observe(events, s, this.settings.calm);
        if (ghost > 0) { this.heldUntil[ghost] = this.now + GHOST_HOLD_MS; }
        let room = this.terminal.view(board, s, this.settings, this.menu);
        this.sound.update(events, s, room, this.menu.open);
        if (this.idleKey > 0) {
            let typed = false;
            for (let i = 0; i < events.length; i++) { let e = events[i].ev; if (e == Ev.charAccepted || e == Ev.charRejected || e == Ev.activated) { typed = true; } }
            if (!typed && !this.menu.open) { this.sound.tap(this.idleKey); }
            this.idleKey = 0;
        }
        this.keys();
        if (events.length > 0) { this.events = []; }
    }

    /** Notes that a step has begun, so that the title can go on from there. */
    private reach(id: string): void {
        let p = this.progress, i = this.chapter.find(id), kind = this.chapter.steps[i].kind;
        if (kind == Kind.title) { return; }
        if (endingWord(id) != "") { p.at = ""; if (!p.endings.includes(id)) { p.endings.push(id); } return; }
        if (kind == Kind.story && !STARTS.includes(id)) { return; }
        p.at = id;
    }

    private release(key: i32): void {
        let part = keyPart(key);
        if (part == 0 || !this.isDown[part]) { return; }
        this.isDown[part] = false;
        this.keys();
    }
    private releaseAll(): void { for (let i = 0; i < 64; i++) { this.isDown[i] = false; } this.keys(); }

    /** Pressed keys travel as three 20-bit masks. */
    private keys(): void {
        let board = this.board, a = 0, b = 0, c = 0;
        if (board == null) { return; }
        for (let part = 1; part < 64; part++) {
            if (!this.isDown[part] && this.now >= this.heldUntil[part]) { continue; }
            let k = part - 1, bit = 1 << (k % 20);
            if (k < 20) { a |= bit; } else if (k < 40) { b |= bit; } else { c |= bit; }
        }
        board.num("keysA", a); board.num("keysB", b); board.num("keysC", c);
    }
}
