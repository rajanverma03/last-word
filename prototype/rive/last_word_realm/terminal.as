// Decides every word and number on the ship's terminal, the keyboard lights and
// the title cards, and writes them into the Room view model.
import { ViewModel, PropertyNumber, PropertyString, PropertyBoolean, PropertyColor } from "rive/data";
import { Color } from "rive/color";
import { ChallengeText, ChapterSnap, Do, Ev, Happened, Kind, Phase, lineAt, wrapCommand } from "./core";
import { CHAPTER_NAMES, CHAPTER_NUMBERS, STARTS, chapterOf, charPart, endingWord, keyPart, texts } from "./content";
import { Menu, Settings } from "./menu";
import { Mood, mood } from "./moods";

/** Writes values into the view model, and only the ones that changed. */
export class Board {
    vm: ViewModel;
    numbers: Map<string, PropertyNumber> = new Map<string, PropertyNumber>();
    strings: Map<string, PropertyString> = new Map<string, PropertyString>();
    flags: Map<string, PropertyBoolean> = new Map<string, PropertyBoolean>();
    color: PropertyColor?;
    constructor(vm: ViewModel) { this.vm = vm; this.color = vm.getColor("otherColor"); }

    num(name: string, value: f64): void {
        if (!this.numbers.has(name)) { let found = this.vm.getNumber(name); if (found == null) { console.log("no number " + name); return; } this.numbers.set(name, found); }
        let p = this.numbers.get(name);
        if (p.value != value) { p.value = value; }
    }
    text(name: string, value: string): void {
        if (!this.strings.has(name)) { let found = this.vm.getString(name); if (found == null) { console.log("no string " + name); return; } this.strings.set(name, found); }
        let p = this.strings.get(name);
        if (p.value != value) { p.value = value; }
    }
    flag(name: string, value: bool): void {
        if (!this.flags.has(name)) { let found = this.vm.getBoolean(name); if (found == null) { console.log("no flag " + name); return; } this.flags.set(name, found); }
        let p = this.flags.get(name);
        if (p.value != value) { p.value = value; }
    }
}

/** How far the player has come during this visit. */
export class Progress {
    at: string = "";
    chapters: i32 = 2;
    endings: Array<string> = [];
}

const MESSAGE: i32 = 0, STARTUP: i32 = 1, ACTIVE: i32 = 2, STORY: i32 = 3, FAILURE: i32 = 4;
const BAR_WIDTH: f64 = 1160, HOLD_MS: f64 = 400, NUDGE_MS: f64 = 8000, FADE_MS: f64 = 260, LETTER: f64 = 0.75;
const CHAIN_SHOWN: i32 = 4, CHAIN_HOT: i32 = 10, MENU_ROW: f64 = 58, MENU_TOP: f64 = 108;
const DOT = "\u00b7";

/** A required space needs a visible mark. */
function seen(c: string): string { return c == " " ? DOT : c; }
function printed(key: i32): string { return key == 32 ? DOT : (key >= 65 && key <= 90) || (key >= 48 && key <= 57) ? String.fromCharCode(key) : ""; }
function part(char: string): i32 { return charPart(char.toUpperCase()); }

/** The challenge that was just finished, for the moment its command stays up. */
function heldId(id: string): string {
    const FROM: Array<string> = ["startup", "falling", "valve", "reveal", "scanned", "counted", "warming", "answer", "logread", "shared", "open", "ending", "breach", "held", "readit", "truth", "forgiven", "answered", "jammed", "shut", "slide", "inside", "dawn", "fading", "alone"];
    const TO: Array<string> = ["wake", "lights", "oxygen", "pump", "scan", "count", "heat", "contact", "log", "share", "line", "hold", "power", "vents", "ask", "repair", "memory", "call", "choice", "choice", "lever", "grip", "hello", "thanks", "goodbye"];
    let i = FROM.indexOf(id);
    return i < 0 ? id : TO[i];
}

export class Terminal {
    correct: i32 = 0; errors: i32 = 0; ghosts: i32 = 0; knocks: i32 = 0; lastKey: i32 = 0; dones: i32 = 0;
    shakeFlip: bool = false;
    hint: string = "";
    lineTimes: StaticArray<f64> = [0, 0, 0];
    popText: string = ""; badText: string = "";
    popX: f64 = 640; popY: f64 = 446;
    right: i32 = 0; wrong: i32 = 0; typedMs: f64 = 0; best: i32 = 0;
    progress: Progress;
    texts: Map<string, ChallengeText> = texts();
    none: ChallengeText = new ChallengeText("", "", "TYPE COMMAND", "", "", "", "");
    constructor(progress: Progress) { this.progress = progress; }

    find(id: string): ChallengeText { return this.texts.has(id) ? this.texts.get(id) : this.none; }

    /** Notes what happened. Returns the key a ghost pressed, or 0. */
    observe(events: Array<Happened>, s: ChapterSnap, calm: bool): i32 {
        let ghost = 0, g = s.game, commandDone = false;
        for (let i = 0; i < events.length; i++) { if (events[i].ev == Ev.commandDone) { commandDone = true; } }
        for (let i = 0; i < events.length; i++) {
            let e = events[i].ev, entry = events[i].entry;
            if (e == Ev.charHelped) { this.lastKey = part(g.helpedChar); ghost = this.lastKey; this.ghosts++; }
            else if (e == Ev.charAccepted) {
                this.correct++; this.lastKey = keyPart(g.lastCode); this.hint = "";
                this.right++; this.best = <i32>Math.max(this.best, g.streak);
                // After the last letter of one of several commands, the next one is already up.
                let next = g.index == 0 || commandDone;
                this.popText = next ? "" : seen(g.phrase.charAt(g.index - 1));
                if (!next) { this.place(g.phrase, g.index - 1); }
            } else if (e == Ev.charRejected) {
                this.errors++; this.lastKey = keyPart(g.lastCode);
                this.wrong++;
                this.badText = printed(g.lastCode);
                this.place(g.phrase, g.index);
                if (!calm) { this.shakeFlip = !this.shakeFlip; }
                let want = g.phrase.charAt(g.index), clue = this.find(s.id).clue;
                this.hint = g.or != "" ? "TYPE ONE OF THE TWO" : g.masked ? (clue != "" ? clue : "WRONG KEY") : "WRONG KEY   PRESS " + (want == " " ? "SPACE" : want);
            } else if (e == Ev.phraseStarted || e == Ev.stepStarted) {
                this.hint = "";
                if (e == Ev.stepStarted && STARTS.includes(s.id)) { this.right = 0; this.wrong = 0; this.typedMs = 0; this.best = 0; }
            } else if (e == Ev.commandDone) { this.dones++; }
            else if (e == Ev.succeeded) { this.dones++; this.typedMs += g.typingMs; }
            else if (e == Ev.failed) { if (s.id == "scan" || s.id == "contact") { this.knocks++; } }
            else if (entry != null) {
                if (entry.what == Do.line) { this.lineTimes[entry.slot] = entry.at; }
                else if (entry.what == Do.cue) { if (entry.text == "knock" || entry.text == "bolt" || entry.text == "boltStuck") { this.knocks++; } }
                else if (entry.what == Do.key) { this.lastKey = part(entry.text); ghost = this.lastKey; this.ghosts++; }
            }
        }
        return ghost;
    }

    /** Puts the jumping letter over character `i` of the command. */
    private place(phrase: string, i: i32): void {
        let lines = wrapCommand(phrase), two = lines.length > 1, at = two ? lineAt(lines, i) : 0, line = lines[at];
        let wide = LETTER * (two ? 104.0 : 106.0), column = <f64>(i - line.start) + 0.5;
        this.popX = two ? 56 + column * wide : 640 + (column - <f64>line.text.length / 2) * wide;
        this.popY = two ? (at == 0 ? 355.0 : 440.0) : 446.0;
    }

    /** How the player typed, in one line. */
    get result(): string {
        if (this.right == 0 || this.typedMs == 0) { return ""; }
        let speed = <i32>Math.floor(<f64>this.right / 5 / (this.typedMs / 60000) + 0.5), share = 100 * this.right / (this.right + this.wrong);
        return speed.toString() + " WPM     " + share.toString() + "% RIGHT     BEST CHAIN " + this.best.toString();
    }

    /** Writes the whole picture. Returns the mood, because the sound follows it. */
    view(b: Board, s: ChapterSnap, settings: Settings, menu: Menu): Mood {
        let g = s.game, held = s.kind == Kind.story && s.ms < HOLD_MS && g.phase == Phase.success;
        let typing = s.kind == Kind.challenge && g.phase != Phase.failure, failed = s.kind == Kind.challenge && g.phase == Phase.failure;
        let id = held ? heldId(s.id) : s.id;
        let screen = typing || held ? ACTIVE : failed ? FAILURE : s.kind != Kind.story || s.id == "opening" || s.id == "ending" ? MESSAGE : s.id == "startup" || s.id == "falling" || s.id == "cell" ? STARTUP : STORY;
        let m = mood(s, settings.calm), streak = typing || held ? g.streak : 0;
        m.back += 0.55 * Math.min(1, <f64>streak / 20);
        if (menu.open) {
            m.screenLight = 1; // the menu must be readable even where the story is dark
            m.fade = Math.max(m.fade, 0.8);
            m.card = 0; m.yaw = 0; m.pitch = 0; m.zoom = 1; m.lookRate = 60;
        }
        this.room(b, m);
        b.num("screen", screen);
        b.num("stage", typing && g.timed ? <f64>g.stage : 0.0);
        b.flag("calm", settings.calm);
        b.flag("paused", s.paused && !menu.open);
        b.text("pauseText", g.countdown > 0 ? "RESUMING IN " + g.countdown.toString() : "PRESS ANY KEY TO CONTINUE");
        b.num("correct", this.correct); b.num("errors", this.errors); b.num("ghosts", this.ghosts); b.num("knocks", this.knocks); b.num("lastKey", this.lastKey); b.num("dones", this.dones); b.num("streak", streak);
        b.flag("errorFlip", this.errors % 2 == 1); b.flag("shakeFlip", this.shakeFlip); b.flag("okFlip", this.correct % 2 == 1); b.flag("doneFlip", this.dones % 2 == 1);
        b.text("hint", this.hint);
        b.text("popText", settings.calm ? "" : this.popText); b.text("badText", settings.calm ? "" : this.badText);
        b.num("popX", this.popX); b.num("popY", this.popY);
        b.text("chain", streak.toString()); b.num("chainShown", streak >= CHAIN_SHOWN ? 1 : 0); b.num("chainHot", streak >= CHAIN_HOT ? 1 : 0);
        this.command(b, s, id, held, typing);
        this.words(b, s, screen, settings, menu);
        if (menu.open) {
            for (let i = 0; i < 8; i++) { let n = (i + 1).toString(); b.text("row" + n, menu.label(i)); b.text("val" + n, i < menu.count ? menu.value(i) : ""); }
            b.text("menuTitle", menu.title); b.text("menuLabel", menu.label(menu.selected)); b.text("menuValue", menu.value(menu.selected));
            b.num("menuY", MENU_TOP + MENU_ROW * <f64>(menu.selected + 1));
        }
        this.cards(b, s);
        return m;
    }

    private room(b: Board, m: Mood): void {
        b.num("emergency", m.emergency); b.num("beacon", m.beacon); b.num("over", m.over); b.num("warmth", m.warmth); b.num("screenLight", m.screenLight);
        b.num("fan", m.fan); b.num("fanLight", m.fanLight); b.num("level", m.level); b.num("frost", m.frost); b.num("glass", m.glass); b.num("chill", m.chill);
        b.num("door", m.door); b.num("back", m.back); b.num("health", m.health); b.num("danger", m.danger); b.num("alarm", m.alarm); b.num("lost", m.lost);
        b.num("cor1", m.cor1); b.num("cor2", m.cor2); b.num("cor3", m.cor3); b.num("cor4", m.cor4);
        b.num("yaw", m.yaw); b.num("pitch", m.pitch); b.num("zoom", m.zoom); b.num("lookRate", m.lookRate);
        b.num("bolt1", m.bolt1); b.num("bolt2", m.bolt2); b.num("open", m.open); b.num("fade", m.fade); b.num("card", m.card);
    }

    /** The command, on one line or two, and its clock. */
    private command(b: Board, s: ChapterSnap, id: string, held: bool, typing: bool): void {
        let g = s.game, t = this.find(id), lines = wrapCommand(g.phrase), two = lines.length > 1, at = two ? lineAt(lines, g.index) : 0, line = lines[at];
        let own = line.text, from = held ? own.length : g.index - line.start, choosing = g.or != "";
        b.text("title", t.title);
        b.text("subtitle", g.commands > 1 && s.message == "" ? "COMMAND " + (g.command + 1).toString() + " OF " + g.commands.toString() : t.subtitle);
        b.text("instruction", t.instruction);
        b.num("one", two ? 0 : 1); b.num("two", two ? 1 : 0); b.num("pick", choosing && typing ? 1 : 0);
        b.text("pick1a", choosing ? g.phrase.charAt(0) : ""); b.text("pick1b", choosing ? g.phrase.substring(1) : "");
        b.text("pick2a", choosing ? g.or.charAt(0) : ""); b.text("pick2b", choosing ? g.or.substring(1) : "");
        b.text("done", own.substring(0, from));
        let next = from < own.length ? seen(own.charAt(from)) : "", rest = "";
        // Some characters are not shown, because the player has to know them.
        for (let i = from + 1; i < own.length; i++) { let k = line.start + i; rest += k >= g.hideFrom || g.gaps.includes(k) ? "?" : own.charAt(i); }
        if (typing && g.masked) { next = "?"; }
        if (choosing && typing) { next = ""; rest = ""; }
        b.text("next", next); b.text("rest", rest);
        b.text("lineOf", two ? "LINE " + (at + 1).toString() + " OF " + lines.length.toString() : "");
        b.num("lineY", at == 0 ? 355 : 440); b.num("otherY", at == 0 ? 460 : 335);
        b.text("other", two ? lines[at == 0 ? 1 : at - 1].text.trimEnd() : "");
        let color = b.color, want = at == 0 ? <Color>0xff8a938f : <Color>0xff4fae9f;
        if (color != null && color.value != want) { color.value = want; }
        b.num("textDim", id == "contact" ? 1 - 0.26 * (typing && g.timed ? 1 - g.timeLeft : 0.0) : 1.0);
        b.num("barShown", g.timed ? 1 : 0);
        b.num("barWidth", Math.max(1, Math.floor(BAR_WIDTH * g.timeLeft + 0.5)));
        b.text("left", t.left != "" ? t.left : "TIME LEFT");
        let tenths = <i32>Math.ceil(g.remainingMs / 100);
        b.text("timeText", (tenths / 10).toString() + "." + (tenths % 10).toString());
        let live = typing && !s.paused;
        b.num("nextKey", live && !g.masked && !choosing && !g.helped ? part(g.phrase.charAt(g.index)) : 0);
        b.num("nudge", live && !choosing && g.idleMs > NUDGE_MS ? 1 : 0);
    }

    /** Story lines, words left by a person, failure text and the edges of the screen. */
    private words(b: Board, s: ChapterSnap, screen: i32, settings: Settings, menu: Menu): void {
        let t = this.find(s.id), show = screen == STARTUP || screen == STORY;
        for (let i = 0; i < 3; i++) {
            let n = (i + 1).toString(), text = s.lines[i], tab = text.indexOf("\t");
            b.text("text" + n, tab < 0 ? text : text.substring(0, tab));
            if (!menu.open) { b.text("val" + n, tab < 0 ? "" : text.substring(tab + 1)); }
            b.num("line" + n, show && text != "" ? Math.min(1, Math.max(0, (s.ms - this.lineTimes[i]) / FADE_MS)) : 0.0);
        }
        let dropped = screen == FAILURE && s.id == "line";
        let message = screen == FAILURE || s.kind == Kind.title || s.kind == Kind.end ? "" : s.message;
        let cursor = settings.calm || s.ms % 1060 < 620;
        b.text("message", message);
        b.text("cursor", message != "" && screen == MESSAGE && s.ms < 11000 && cursor ? "_" : "");
        b.text("fail1", t.fail1);
        b.text("fail2", dropped && cursor ? t.fail2 + " _" : t.fail2);
        b.text("again", s.offer ? "ENTER   TRY WITH MORE TIME" : "PRESS ENTER TO TRY AGAIN");
        b.text("refuse", s.offer ? "SPACE   SAME TIME AGAIN" : "");
        b.text("foot", s.skipArmed ? "PRESS ENTER AGAIN TO SKIP" : "");
        b.num("head", s.kind == Kind.title || s.kind == Kind.end || s.id == "opening" || s.id == "wake" || s.id == "ending" ? 0 : 1);
        b.text("headRight", settings.sound ? "ESC  SETTINGS" : "SOUND OFF      ESC  SETTINGS");
        b.flag("menu", menu.open);
    }

    private card(b: Board, top: string, title: string, sub: string, a: string, c: string, foot: string): void {
        b.text("cardTop", top); b.text("cardTitle", title); b.text("cardSub", sub); b.text("cardA", a); b.text("cardB", c); b.text("cardFoot", foot);
    }
    private cards(b: Board, s: ChapterSnap): void {
        let p = this.progress, at = p.at == STARTS[0] ? "" : p.at, last = endingWord(s.id);
        if (s.kind == Kind.title) {
            let here = at != "" ? chapterOf(at) : 0, choose = "1   START AGAIN";
            if (p.chapters > 1) { choose = "1   " + CHAPTER_NAMES[0] + "          2   " + CHAPTER_NAMES[1]; }
            this.card(b, "VAYU STUDIO", "LAST WORD", "CHAPTER " + CHAPTER_NUMBERS[here] + "   " + CHAPTER_NAMES[here], at != "" ? "PRESS ANY KEY TO CONTINUE" : "PRESS ANY KEY TO BEGIN", at != "" || p.chapters > 1 ? choose : "", "ESC  SETTINGS          BEST WITH SOUND");
        } else if (last != "") {
            this.card(b, "THE END", "LAST WORD", this.result, "THE LAST WORD WAS " + last + ".", p.endings.length > 1 ? "YOU HAVE HEARD BOTH." : "THERE IS ANOTHER ONE.", "ENTER  CHOOSE AGAIN");
        } else if (s.kind == Kind.end) {
            this.card(b, "CHAPTER 01 COMPLETE", "THE AWAKENING", this.result, "THE NOTE SAYS DON'T OPEN IT. THE VOICE SAYS DON'T LEAVE.", "WHICH ONE IS TELLING THE TRUTH?", "ENTER  CHAPTER 02");
        }
    }
}
