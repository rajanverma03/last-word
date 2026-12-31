// The rules of the game inside the Rive file: the same as src/core of the web
// version, which tools/realm-compare.mjs plays side by side with this one.
// Nothing here draws or makes a sound.

export const enum Do { line, message, key, clear, cue }
export const enum Kind { title, story, challenge, end }
export const enum Phase { ready, boot, active, success, failure }
export const enum Stage { calm, tense, critical }
export const enum Ev {
    activated, phraseStarted, charAccepted, charRejected, charHelped, commandDone, stageChanged, succeeded, failed,
    paused, countdown, resumed, stepStarted, skipArmed, entry,
}

/** One thing that happens at a set time inside a story step. */
export class Entry {
    at: f64;
    what: Do;
    slot: i32;
    text: string;
    constructor(at: f64, what: Do, slot: i32, text: string) { this.at = at; this.what = what; this.slot = slot; this.text = text; }
}

export class Beat {
    phrase: string = "";
    then: Array<string> = [];
    hideFrom: i32 = 9999;
    gaps: Array<i32> = [];
    or: string = "";
    helped: Array<string> = [];
    gainMs: f64 = 0;
    timeMs: f64 = 0;
    bootMs: f64 = 0;
}

export class Step {
    kind: Kind;
    id: string;
    ms: f64 = 0;
    entries: Array<Entry> = [];
    canSkip: bool = true;
    beat: Beat = new Beat();
    message: string = "";
    loopMs: f64 = 0;
    to: Array<string> = [];
    next: string = "";
    constructor(kind: Kind, id: string) { this.kind = kind; this.id = id; }
}

export class ChallengeText {
    title: string; subtitle: string; instruction: string; left: string; fail1: string; fail2: string; clue: string;
    constructor(title: string, subtitle: string, instruction: string, left: string, fail1: string, fail2: string, clue: string) {
        this.title = title; this.subtitle = subtitle; this.instruction = instruction; this.left = left; this.fail1 = fail1; this.fail2 = fail2; this.clue = clue;
    }
}

/** What happened, with the entry for the ones that come from a story step. */
export class Happened {
    ev: Ev;
    entry: Entry?;
    constructor(ev: Ev, entry: Entry? = null) { this.ev = ev; this.entry = entry; }
}

export const MAX_FRAME_MS: f64 = 250;

export class Clock {
    last: f64 = 0;
    budget: f64 = MAX_FRAME_MS;
    step(at: f64): f64 {
        let passed = Math.min(Math.max(0, at - this.last), this.budget);
        this.last = Math.max(this.last, at);
        this.budget -= passed;
        return passed;
    }
    endFrame(): void { this.budget = MAX_FRAME_MS; }
    start(at: f64): void { this.last = at; this.budget = MAX_FRAME_MS; }
}

/** The plain form of one typed character: small letters, straight quotes. */
export function plain(char: string): string {
    if (char.length == 0) { return char; }
    let c = char.charCodeAt(0);
    if (c == 0x2018 || c == 0x2019) { return "'"; }
    if (c == 0x201c || c == 0x201d) { return "\""; }
    if (c == 0x2013 || c == 0x2014) { return "-"; }
    if (c == 0xa0) { return " "; }
    if (c >= 65 && c <= 90) { return String.fromCharCode(c + 32); }
    return char;
}

export class Checker {
    phrase: string;
    index: i32 = 0;
    constructor(phrase: string) { this.phrase = phrase; }
    get complete(): bool { return this.index >= this.phrase.length; }
    type(char: string): bool {
        if (this.complete || plain(char) != plain(this.phrase.charAt(this.index))) { return false; }
        this.index++;
        return true;
    }
}

export class Snap {
    phase: Phase = Phase.ready;
    stage: Stage = Stage.calm;
    phrase: string = "";
    command: i32 = 0;
    commands: i32 = 1;
    index: i32 = 0;
    paused: bool = false;
    countdown: i32 = 0;
    remainingMs: f64 = 0;
    timeLeft: f64 = 1;
    timed: bool = false;
    masked: bool = false;
    hideFrom: i32 = 9999;
    gaps: Array<i32> = [];
    or: string = "";
    picked: i32 = 0;
    helped: bool = false;
    helpedChar: string = "";
    idleMs: f64 = 0;
    accepted: i32 = 0;
    rejected: i32 = 0;
    streak: i32 = 0;
    typingMs: f64 = 0;
    lastCode: i32 = 0;
    attempts: i32 = 0;
}

const TENSE_AT: f64 = 0.5, CRITICAL_AT: f64 = 0.2, RESUME_MS: f64 = 3000, RESULT_GUARD_MS: f64 = 400;
const REVEAL_AFTER: i32 = 2, REVEAL_MS: f64 = 14000, HELP_MS: f64 = 170, HELP_FIRST_MS: f64 = 420;

/** One typing emergency, from the sleeping terminal to success or failure. */
export class Game {
    s: Snap = new Snap();
    beat: Beat;
    checkers: Array<Checker> = [];
    options: Array<Checker> = [];
    helpMs: f64 = 0;
    timeMs: f64;
    clock: Clock = new Clock();
    phaseMs: f64 = 0;
    resumeMs: f64 = 0;
    missed: i32 = 0;

    constructor(beat: Beat) {
        this.beat = beat;
        this.timeMs = beat.timeMs;
        this.checkers.push(new Checker(beat.phrase));
        for (let i = 0; i < beat.then.length; i++) { this.checkers.push(new Checker(beat.then[i])); }
        if (beat.or != "") { this.options.push(this.checkers[0]); this.options.push(new Checker(beat.or)); }
        let s = this.s;
        s.phrase = beat.phrase; s.commands = this.checkers.length; s.timed = beat.timeMs > 0; s.hideFrom = beat.hideFrom; s.gaps = beat.gaps; s.or = beat.or; s.remainingMs = beat.timeMs;
    }

    get resultReady(): bool { return (this.s.phase == Phase.success || this.s.phase == Phase.failure) && this.phaseMs >= RESULT_GUARD_MS; }
    setDeadline(on: bool): void { this.s.timed = on && this.beat.timeMs > 0; }
    setTimeScale(scale: f64): void { this.timeMs = this.beat.timeMs * scale; }

    /** A character was typed. `code` is the physical key. */
    char(char: string, code: i32, at: f64, out: Array<Happened>): void {
        this.run(at, out, false);
        if (this.s.paused) { this.wake(out); return; }
        if (this.s.phase == Phase.ready) { this.start(at, out); }
        else if (this.s.phase == Phase.active) { this.type(char, code, out); }
    }

    confirm(at: f64, out: Array<Happened>): void {
        this.run(at, out, false);
        if (this.s.paused) { this.wake(out); return; }
        if (this.s.phase == Phase.ready) { this.start(at, out); }
        else if (this.s.phase == Phase.boot) { this.beginPhrase(out); }
        else if (this.s.phase != Phase.active && this.phaseMs >= RESULT_GUARD_MS) { this.start(at, out); }
    }

    pauseAt(at: f64, out: Array<Happened>): void {
        this.run(at, out, false);
        let s = this.s;
        if (s.phase != Phase.boot && s.phase != Phase.active) { return; }
        this.resumeMs = 0;
        s.countdown = 0;
        if (s.paused) { return; }
        s.paused = true;
        out.push(new Happened(Ev.paused));
    }

    tick(at: f64, out: Array<Happened>): void { this.run(at, out, true); this.clock.endFrame(); }

    /** The key that resumes is not counted as typing. */
    private wake(out: Array<Happened>): void {
        if (this.resumeMs != 0) { return; }
        this.resumeMs = RESUME_MS;
        this.s.countdown = <i32>Math.ceil(RESUME_MS / 1000);
        out.push(new Happened(Ev.countdown));
    }

    private run(at: f64, out: Array<Happened>, expireOnTie: bool): void {
        let s = this.s, dt = this.clock.step(at);
        if (s.paused) {
            if (this.resumeMs > 0) {
                this.resumeMs = Math.max(0, this.resumeMs - dt);
                let left = <i32>Math.ceil(this.resumeMs / 1000);
                if (left != s.countdown) { s.countdown = left; if (left > 0) { out.push(new Happened(Ev.countdown)); } }
                if (this.resumeMs == 0) { s.paused = false; out.push(new Happened(Ev.resumed)); }
            }
            return;
        }
        this.phaseMs += dt;
        if (s.phase == Phase.boot && this.phaseMs >= this.beat.bootMs) { this.beginPhrase(out); return; }
        if (s.phase != Phase.active) { return; }
        s.idleMs += dt;
        if (s.accepted > 0 && !s.helped) { s.typingMs += dt; }
        if (s.masked && s.idleMs >= REVEAL_MS) { s.masked = false; }
        if (s.timed) {
            let left = s.remainingMs - dt;
            s.remainingMs = Math.max(0, left);
            s.timeLeft = s.remainingMs / this.timeMs;
            if (left < 0 || (left == 0 && expireOnTie)) { this.finish(Phase.failure); out.push(new Happened(Ev.failed)); return; }
            let stage = s.timeLeft <= CRITICAL_AT ? Stage.critical : s.timeLeft <= TENSE_AT ? Stage.tense : Stage.calm;
            if (stage != s.stage) { s.stage = stage; out.push(new Happened(Ev.stageChanged)); }
        }
        this.help(dt, out);
    }

    /** The other person types their words at their own pace. */
    private help(dt: f64, out: Array<Happened>): void {
        let s = this.s;
        if (!s.helped) { return; }
        this.helpMs -= dt;
        while (s.phase == Phase.active && s.helped && this.helpMs <= 0) {
            this.helpMs += HELP_MS;
            let checker = this.checkers[s.command];
            s.helpedChar = s.phrase.charAt(s.index);
            checker.type(s.helpedChar);
            s.index = checker.index;
            s.idleMs = 0;
            this.mask();
            out.push(new Happened(Ev.charHelped));
            this.move(checker, out);
        }
    }

    private type(char: string, code: i32, out: Array<Happened>): void {
        let s = this.s;
        if (s.helped) { return; }
        if (s.or != "") { this.pick(char); }
        let checker = this.checkers[s.command];
        s.lastCode = code;
        s.idleMs = 0;
        if (!checker.type(char)) {
            s.rejected++;
            s.streak = 0;
            if (++this.missed >= REVEAL_AFTER) { s.masked = false; this.unpick(); }
            out.push(new Happened(Ev.charRejected));
            return;
        }
        s.accepted++;
        s.streak++;
        s.index = checker.index;
        this.missed = 0;
        this.mask();
        if (s.timed && this.beat.gainMs > 0) {
            s.remainingMs = Math.min(this.timeMs, s.remainingMs + this.beat.gainMs);
            s.timeLeft = s.remainingMs / this.timeMs;
        }
        out.push(new Happened(Ev.charAccepted));
        this.move(checker, out);
    }

    /** The first letter of a choice decides which command is being typed. */
    private pick(char: string): void {
        for (let i = 0; i < this.options.length; i++) {
            let o = this.options[i], right = o.type(char);
            o.index = 0;
            if (!right) { continue; }
            this.checkers[0] = o;
            this.s.picked = i;
            this.s.phrase = o.phrase;
            this.s.or = "";
            return;
        }
    }

    /** Two wrong keys in a row give a choice back. */
    private unpick(): void {
        if (this.beat.or == "") { return; }
        for (let i = 0; i < this.options.length; i++) { this.options[i].index = 0; }
        this.checkers[0] = this.options[0];
        this.select(0);
    }

    private move(checker: Checker, out: Array<Happened>): void {
        if (!checker.complete) { return; }
        if (this.s.command + 1 < this.s.commands) { this.select(this.s.command + 1); out.push(new Happened(Ev.commandDone)); }
        else { this.finish(Phase.success); out.push(new Happened(Ev.succeeded)); }
    }

    start(at: f64, out: Array<Happened>): void {
        let s = this.s;
        for (let i = 0; i < this.checkers.length; i++) { this.checkers[i].index = 0; }
        for (let i = 0; i < this.options.length; i++) { this.options[i].index = 0; }
        s.helped = false;
        this.select(0);
        this.clock.start(at);
        this.phaseMs = 0;
        s.phase = Phase.boot;
        s.stage = Stage.calm;
        s.accepted = 0; s.rejected = 0; s.streak = 0; s.typingMs = 0; s.lastCode = 0;
        s.remainingMs = this.timeMs;
        s.timeLeft = 1;
        s.attempts++;
        out.push(new Happened(Ev.activated));
        if (this.beat.bootMs == 0) { this.beginPhrase(out); }
    }

    private select(command: i32): void {
        let s = this.s;
        s.command = command;
        s.phrase = command == 0 ? this.beat.phrase : this.beat.then[command - 1];
        s.index = 0;
        s.idleMs = 0;
        this.missed = 0;
        s.or = this.beat.or;
        s.picked = 0;
        this.mask();
    }

    private mask(): void {
        let s = this.s, helped = this.beat.helped;
        s.masked = s.index >= s.hideFrom || s.gaps.includes(s.index);
        if (helped.length == 0) { return; }
        let from = s.index, to = s.index;
        while (from > 0 && s.phrase.charAt(from - 1) != " ") { from--; }
        while (to < s.phrase.length && s.phrase.charAt(to) != " ") { to++; }
        let now = to > s.index && helped.includes(s.phrase.substring(from, to));
        if (now && !s.helped) { this.helpMs = HELP_FIRST_MS; }
        s.helped = now;
    }

    private beginPhrase(out: Array<Happened>): void {
        this.s.phase = Phase.active;
        this.s.idleMs = 0;
        this.phaseMs = 0;
        out.push(new Happened(Ev.phraseStarted));
    }

    private finish(phase: Phase): void { this.s.phase = phase; this.phaseMs = 0; }
}

export class ChapterSnap {
    id: string = "";
    kind: Kind = Kind.title;
    ms: f64 = 0;
    paused: bool = false;
    lines: Array<string> = ["", "", ""];
    message: string = "";
    game: Snap = new Snap();
    failures: i32 = 0;
    offer: bool = false;
    skipArmed: bool = false;
}

const OFFER_AFTER: i32 = 2, SKIP_MS: f64 = 2500, REFUSE_GUARD_MS: f64 = 1000;
function timeScale(i: i32): f64 { return i == 0 ? 1.0 : i == 1 ? 1.5 : 2.0; }

/** Runs the whole story: a list of steps played in order. */
export class Chapter {
    s: ChapterSnap = new ChapterSnap();
    steps: Array<Step>;
    starts: Array<i32> = [];
    clock: Clock = new Clock();
    sink: Array<Happened> = [];
    game: Game = new Game(new Beat());
    at: i32 = 0;
    entry: i32 = 0;
    loopMs: f64 = 0;
    skipLeft: f64 = 0;
    scale: i32 = 0;
    failedFor: f64 = 0;
    deadline: bool = true;
    seen: Set<string> = new Set<string>();

    constructor(steps: Array<Step>, starts: Array<string>) {
        this.steps = steps;
        for (let i = 0; i < starts.length; i++) { this.starts.push(this.find(starts[i])); }
        for (let i = 0; i < steps.length; i++) { if (steps[i].kind == Kind.challenge) { this.game = new Game(steps[i].beat); break; } }
        this.s.id = steps[0].id;
        this.s.kind = steps[0].kind;
        this.s.game = this.game.s;
    }

    find(id: string): i32 {
        for (let i = 0; i < this.steps.length; i++) { if (this.steps[i].id == id) { return i; } }
        return -1;
    }

    begin(at: f64, out: Array<Happened>): void { this.clock.start(at); this.enter(this.at, at, out); }

    char(char: string, code: i32, at: f64, out: Array<Happened>): void {
        let s = this.s;
        this.run(at, out);
        if (s.paused && s.kind != Kind.challenge) { return; }
        if (s.kind == Kind.title) { this.next(at, out); return; }
        if (s.kind != Kind.challenge) { return; }
        if (s.game.phase == Phase.failure) {
            if (this.game.resultReady && s.offer && char == " " && this.failedFor >= REFUSE_GUARD_MS) { this.again(at, out); }
            return;
        }
        this.sink = [];
        this.game.char(char, code, at, this.sink);
        this.react(at, out);
    }

    confirm(at: f64, out: Array<Happened>): void {
        let s = this.s;
        this.run(at, out);
        if (s.paused && s.kind != Kind.challenge) { return; }
        if (s.kind == Kind.title) { this.next(at, out); return; }
        if (s.kind == Kind.end) { if (s.ms >= SKIP_MS) { this.leave(at, out); } return; }
        if (s.kind == Kind.story) { this.skip(at, out); return; }
        if (s.game.phase == Phase.failure) {
            if (!this.game.resultReady) { return; }
            if (s.offer) { this.scale++; }
            this.again(at, out);
            return;
        }
        this.sink = [];
        this.game.confirm(at, this.sink);
        this.react(at, out);
    }

    pause(at: f64, out: Array<Happened>): void {
        let s = this.s;
        this.run(at, out);
        if (s.kind == Kind.challenge) { this.sink = []; this.game.pauseAt(at, this.sink); this.react(at, out); return; }
        if (s.kind != Kind.story || s.paused) { return; }
        s.paused = true;
        out.push(new Happened(Ev.paused));
    }

    tick(at: f64, out: Array<Happened>): void {
        this.run(at, out);
        if (this.s.kind == Kind.challenge) { this.sink = []; this.game.tick(at, this.sink); this.react(at, out); }
        this.clock.endFrame();
    }

    resume(at: f64, out: Array<Happened>): void {
        let s = this.s;
        this.run(at, out);
        if (!s.paused) { return; }
        if (s.kind == Kind.challenge) { this.sink = []; this.game.confirm(at, this.sink); this.react(at, out); return; }
        s.paused = false;
        out.push(new Happened(Ev.resumed));
    }

    goTo(id: string, at: f64, out: Array<Happened>): void {
        let i = this.find(id);
        if (i < 0) { return; }
        this.s.message = "";
        this.enter(i, at, out);
    }

    restart(at: f64, out: Array<Happened>): void {
        let first = this.starts[0];
        for (let i = 0; i < this.starts.length; i++) { if (this.starts[i] <= this.at) { first = this.starts[i]; } }
        this.s.message = "";
        this.enter(first, at, out);
    }

    setDeadline(on: bool): void { this.deadline = on; this.game.setDeadline(on); if (!on) { this.s.offer = false; } }

    private leave(at: f64, out: Array<Happened>): void {
        let next = this.steps[this.at].next;
        if (next != "") { this.goTo(next, at, out); } else { this.restart(at, out); }
    }

    private run(at: f64, out: Array<Happened>): void {
        let s = this.s, dt = this.clock.step(at);
        if (s.paused) { return; }
        s.ms += dt;
        if (this.skipLeft > 0) { this.skipLeft -= dt; if (this.skipLeft <= 0) { s.skipArmed = false; } }
        if (s.game.phase == Phase.failure) { this.failedFor += dt; }
        let step = this.steps[this.at];
        if (step.kind == Kind.challenge && step.loopMs > 0 && s.game.phase == Phase.active) {
            this.loopMs += dt;
            if (this.loopMs >= step.loopMs) { this.loopMs -= step.loopMs; this.entry = 0; }
            this.due(step.entries, this.loopMs, out);
        }
        if (step.kind != Kind.story) { return; }
        this.due(step.entries, s.ms, out);
        if (s.ms >= step.ms) { this.seen.add(step.id); this.next(at, out); }
    }

    private due(entries: Array<Entry>, ms: f64, out: Array<Happened>): void {
        while (this.entry < entries.length && entries[this.entry].at <= ms) { this.show(entries[this.entry++], out); }
    }

    private show(e: Entry, out: Array<Happened>): void {
        let s = this.s;
        if (e.what == Do.line) { s.lines[e.slot] = e.text; }
        else if (e.what == Do.message) { s.message = e.text; }
        else if (e.what == Do.key) { s.message += e.text; }
        else if (e.what == Do.clear) { this.wipe(); s.message = ""; }
        out.push(new Happened(Ev.entry, e));
    }

    private wipe(): void { for (let i = 0; i < 3; i++) { this.s.lines[i] = ""; } }

    /** Passes on what the game did, then reacts to it. */
    private react(at: f64, out: Array<Happened>): void {
        let s = this.s, sink = this.sink;
        s.paused = s.game.paused;
        for (let i = 0; i < sink.length; i++) {
            let e = sink[i].ev;
            out.push(sink[i]);
            if (e == Ev.failed) {
                s.failures++;
                this.failedFor = 0;
                s.offer = s.game.timed && s.failures >= OFFER_AFTER && this.scale < 2;
            } else if (e == Ev.succeeded) {
                let to = this.steps[this.at].to;
                if (to.length > 0) { this.enter(this.find(to[s.game.picked]), at, out); } else { this.next(at, out); }
                return;
            }
        }
    }

    private again(at: f64, out: Array<Happened>): void {
        this.s.offer = false;
        this.entry = 0;
        this.loopMs = 0;
        this.game.setTimeScale(timeScale(this.scale));
        this.sink = [];
        this.game.start(at, this.sink);
        this.react(at, out);
    }

    private skip(at: f64, out: Array<Happened>): void {
        let step = this.steps[this.at];
        if (!step.canSkip && !this.seen.has(step.id)) { return; }
        if (this.s.skipArmed) { this.next(at, out); return; }
        this.s.skipArmed = true;
        this.skipLeft = SKIP_MS;
        out.push(new Happened(Ev.skipArmed));
    }

    private next(at: f64, out: Array<Happened>): void { this.enter(<i32>Math.min(this.at + 1, this.steps.length - 1), at, out); }

    private enter(index: i32, at: f64, out: Array<Happened>): void {
        let s = this.s, step = this.steps[index];
        this.at = index;
        this.entry = 0;
        this.loopMs = 0;
        this.skipLeft = 0;
        this.scale = 0;
        s.id = step.id; s.kind = step.kind; s.ms = 0; s.paused = false; s.failures = 0; s.offer = false; s.skipArmed = false;
        this.wipe();
        out.push(new Happened(Ev.stepStarted));
        if (step.kind != Kind.challenge) { return; }
        s.message = step.message;
        this.game = new Game(step.beat);
        this.game.setDeadline(this.deadline);
        s.game = this.game.s;
        this.sink = [];
        this.game.start(at, this.sink);
        this.react(at, out);
    }
}

const ONE_LINE: i32 = 14, LINE: i32 = 13;
export class Line { start: i32; text: string; constructor(start: i32, text: string) { this.start = start; this.text = text; } }

/** Breaks a long command into lines, only between words. */
export function wrapCommand(command: string): Array<Line> {
    let lines: Array<Line> = [], n = command.length;
    if (n <= ONE_LINE) { lines.push(new Line(0, command)); return lines; }
    let start = 0;
    while (start < n) {
        let end = n;
        if (end - start > LINE) { let space = command.lastIndexOf(" ", start + LINE); end = space > start ? space + 1 : start + LINE; }
        lines.push(new Line(start, command.substring(start, end)));
        start = end;
    }
    return lines;
}
export function lineAt(lines: Array<Line>, index: i32): i32 {
    let at = 0;
    for (let i = 0; i < lines.length; i++) { if (lines[i].start <= index) { at = i; } }
    return at;
}
