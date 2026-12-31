// Decides what should be heard at each moment: the same rules as src/audio/mix.ts.
// sound.as carries them out.
import { ChapterSnap, Do, Ev, Happened, Kind, Phase, Stage } from "./core";
import { keyPart } from "./content";
import { Mood } from "./moods";
import { Place, Shot, cueShots, failShots, score, successShots } from "./shots";

export const DRONE: i32 = 0, VENT: i32 = 1, WIND: i32 = 2, LINE: i32 = 3, TENSION: i32 = 4, HUM: i32 = 5, PAD: i32 = 6, DREAD: i32 = 7, LOOPS: i32 = 8;

export class Levels {
    of: StaticArray<f64> = new StaticArray<f64>(LOOPS);
    ventRate: f64 = 1;
    tensionRate: f64 = 1;
}

function clamp(v: f64): f64 { return Math.max(0, Math.min(1, v)); }

const SCALE: StaticArray<f64> = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const TURN: StaticArray<i32> = [1, 3, 2, 0];
/** The note for the n-th right letter in a row: up the scale, then around its top. */
export function note(streak: i32): f64 {
    let i = streak > 1 ? streak - 1 : 0, top = SCALE.length - 1;
    return Math.pow(2, SCALE[i <= top ? i : top - TURN[(i - top - 1) % 4]] / 12);
}

/** Each key has its own side and pitch. `n` picks the take. */
export function keySound(key: i32, n: i32, gain: f64 = 1): Shot {
    if (key == 32) { return new Shot("space" + (n % 3).toString(), gain); }
    if (key == 257) { return new Shot("enter", gain, 1, 0.22); }
    let part = keyPart(key), row = part < 15 ? 0 : part < 29 ? 1 : part < 42 ? 2 : 3, first = row == 0 ? 1 : row == 1 ? 15 : row == 2 ? 29 : 42;
    return new Shot("key" + (n % 10).toString(), gain, 1.05 - <f64>row * 0.025 + <f64>((part * 7) % 5 - 2) * 0.012, part > 0 ? clamp(<f64>(part - first) / 13) * 0.6 - 0.3 : 0.0);
}

const LINE_STEPS: Array<string> = ["contact", "answer", "log", "logread", "share", "shared", "line", "open", "hold", "ask", "readit", "memory", "forgiven", "call", "choice", "shut", "thanks", "fading", "goodbye"];
const DOOR_OPEN: f64 = 3000;

export function levels(s: ChapterSnap, room: Mood, menuOpen: bool): Levels {
    let l = new Levels(), o = l.of, g = s.game, id = s.id, chord = score(id);
    let playing = s.kind == Kind.challenge && g.phase == Phase.active, lost = s.kind == Kind.challenge && g.phase == Phase.failure;
    let danger = playing && g.timed ? 1 - g.timeLeft : 0.0;
    o[DRONE] = 0.55; o[VENT] = 0.75 * clamp(room.fan / 1.2); o[WIND] = 0.10 + 0.75 * room.frost; o[LINE] = 0; o[TENSION] = 0.9 * Math.pow(clamp((danger - 0.35) / 0.5), 1.5);
    o[HUM] = 0.55 * clamp((room.cor1 + room.cor2 + room.cor3 + room.cor4) / 4); o[PAD] = chord[0]; o[DREAD] = chord[1];
    l.ventRate = 0.70 + 0.34 * room.fan;
    l.tensionRate = 1 + 0.22 * clamp((danger - 0.5) * 2);
    if (LINE_STEPS.includes(id)) { o[LINE] = 0.7; o[DRONE] = 0.35; o[TENSION] *= 0.7; }
    if (id == "line") { o[LINE] = 0.8 * (1 - 0.4 * danger); o[DRONE] = 0.35 * (1 - 0.6 * danger); }
    // Every letter lifts the voice out of the noise. Waiting lets it sink.
    if (id == "hold") { o[LINE] = 0.35 + 0.6 * danger; o[DRONE] = 0.12; o[PAD] *= 0.4 + 0.6 * (1 - danger); }
    if (id == "grip" || (id == "slide" && s.ms > DOOR_OPEN)) { o[WIND] = id == "grip" ? 0.9 + 0.35 * danger : 1.25; o[VENT] = 0.4; o[DRONE] = 0.3; }
    if (id == "inside" || id == "hello") { o[WIND] = 0.06; o[LINE] = 0; o[DRONE] = 0.2; }
    if (id == "alone") { o[LINE] = 0; o[DRONE] = 0.2; }
    if (id == "open") { o[DRONE] = 0.14; }
    if (id == "knocks" || id == "count") { o[DRONE] = 0.25; o[VENT] *= 0.5; o[WIND] = 0.12; }
    if (id == "opening" && s.ms < 3200) { o[DRONE] = 0.22; o[VENT] = 0; }
    if (lost) { o[DRONE] = 0.30; o[VENT] = 0; o[TENSION] = 0; o[LINE] = 0; o[PAD] = 0; o[DREAD] = 0.5; }
    // The quietest moment of the chapter, so that eight key presses can be heard.
    if (id == "ending") { o[DRONE] = 0.12; o[VENT] = 0; o[WIND] = 0.14; o[LINE] = s.ms < 17000 ? 0.10 : 0.0; }
    if (s.kind == Kind.end) { o[DRONE] = 0.16; o[VENT] = 0; o[WIND] = 0.10; o[LINE] = 0; }
    if (s.kind == Kind.title) { o[DRONE] = 0.5; o[VENT] = 0.12; o[WIND] = 0.22; }
    if (menuOpen || s.paused) { for (let i = 0; i < LOOPS; i++) { o[i] *= i == TENSION ? 0.0 : 0.3; } }
    return l;
}

/** Seconds between two calls of the warning horn, or 0 for none. */
export function hornEvery(s: ChapterSnap): f64 {
    if (s.kind != Kind.challenge || s.game.phase != Phase.active || !s.game.timed || (s.id != "oxygen" && s.id != "line" && s.id != "vents")) { return 0; }
    return s.game.stage == Stage.critical ? 2.6 : s.game.stage == Stage.tense ? 5.2 : 0.0;
}

const HUSHED: Array<string> = ["choice", "inside", "hello", "dawn", "endHello", "fading", "goodbye", "alone", "endGoodbye", "ending", "end", "knocks", "count", "opening"];
const STRAYS: Array<string> = ["creak0", "creak1", "creak2", "clank0", "clank1", "clank2", "groan"];
/** Something elsewhere on the ship, or nothing where the story wants silence. */
export function stray(s: ChapterSnap): Shot? {
    if (HUSHED.includes(s.id) || (s.kind == Kind.challenge && s.game.phase == Phase.failure)) { return null; }
    let name = STRAYS[<i32>(Math.random() * <f64>STRAYS.length) % STRAYS.length];
    return new Shot(name, name.startsWith("clank") ? 0.34 : 0.45, 0.85 + Math.random() * 0.3, Math.random() * 1.4 - 0.7, Place.corridor);
}

/** Adds the sounds for one event. `n` counts events, for picking between takes. */
export function shots(h: Happened, s: ChapterSnap, n: i32, out: Array<Shot>): void {
    let g = s.game, e = h.ev, id = s.id, entry = h.entry, third = (n % 3).toString();
    if (entry != null) {
        if (entry.what == Do.line) {
            if ((id == "warming" && entry.slot == 2 && entry.at > 3000) || (id == "shared" && entry.slot == 2)) { out.push(new Shot("tick", 1.2, id == "shared" ? 1 - (entry.at - 2700) / 9000 : 1.0)); }
            else { out.push(new Shot("line")); }
        } else if (entry.what == Do.message) {
            if (id == "knocks") { out.push(new Shot("tick", 0.8)); }
            else if (id == "logread" || id == "truth") { out.push(new Shot("ghost1", 0.35, 1.2)); out.push(new Shot("static", 0.25, 1.4)); }
            else { out.push(new Shot("boot", 0.35, 0.8)); }
        } else if (entry.what == Do.key) {
            if (entry.text == " ") { out.push(new Shot("ghost" + third, 0.8, 0.85, 0, Place.room)); } else { out.push(new Shot("ghost" + third, 1, 1, 0, Place.room)); }
        } else if (entry.what == Do.clear) { out.push(new Shot("tick", 0.6, 0.7)); }
        else { cueShots(entry.text, n, out); }
        return;
    }
    if (e == Ev.charHelped) { out.push(new Shot("ghost" + third, 1, 1, 0, Place.room)); }
    else if (e == Ev.charAccepted) {
        // The tone climbs with an unbroken run, then stays: a streak you can hear.
        out.push(keySound(g.lastCode, n));
        out.push(new Shot("good", Math.min(1.25, 0.8 + <f64>g.streak * 0.03), note(g.streak)));
        if (id == "pump" || id == "lever") { out.push(new Shot("stroke", 0.8, 0.8 + 0.4 * (<f64>g.command + <f64>g.index / 12) / 3, 0, Place.room)); }
        if (id == "hold" || id == "grip") { out.push(new Shot("hold", 1, 0.75 + 0.5 * g.timeLeft, 0, Place.room)); }
        if (g.index > 0 && g.phrase.charAt(g.index - 1) == " ") { out.push(new Shot("word", 0.8, 1, 0, Place.near, 0.03)); }
        if (g.streak > 0 && g.streak % 10 == 0) { out.push(new Shot("streak", 1, Math.pow(2, Math.min(4, <f64>g.streak / 10 - 1) / 12), 0, Place.near, 0.06)); }
    }
    else if (e == Ev.charRejected) { out.push(keySound(g.lastCode, n, 0.8)); out.push(new Shot("bad")); }
    else if (e == Ev.commandDone) { out.push(new Shot("done")); }
    else if (e == Ev.activated) {
        if (id == "wake") { return; }
        if (g.attempts > 1) { out.push(new Shot("enter")); out.push(new Shot("retry")); out.push(new Shot("boot", 0.5, 1, 0, Place.near, 0.5)); }
        else { out.push(new Shot("boot", 0.8)); }
    }
    else if (e == Ev.stageChanged) { if (g.stage != Stage.calm) { out.push(new Shot(g.stage == Stage.tense ? "tense" : "critical")); } }
    else if (e == Ev.failed) { failShots(id, out); }
    else if (e == Ev.succeeded) { successShots(id, out); }
    else if (e == Ev.countdown) { out.push(new Shot("move", 0.8)); }
    else if (e == Ev.stepStarted) {
        if (id == "opening") { out.push(new Shot("start")); }
        else if (s.kind == Kind.end) { out.push(new Shot("endCard", 1, 1, 0, Place.near, 0.6)); }
    }
}
