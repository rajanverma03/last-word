// Carries out what mix.as decides: the same job as src/audio/soundscape.ts.
// The mixing itself runs on the audio thread, in mixer.as. Without it, for
// example on a page that is not isolated, only the single sounds are played.
import { Audio, AudioHandle, AudioSound, AudioSource } from "rive/audio";
import { Context } from "rive/host";
import { Ring, Snapshot } from "rive/shared";
import { ChapterSnap, Happened, Kind, Stage } from "./core";
import { LOOP_AT, LOOP_LENGTH, hits } from "./content";
import { Settings } from "./menu";
import { Mood } from "./moods";
import { DREAD, DRONE, HUM, LINE, PAD, TENSION, VENT, WIND, hornEvery, keySound, levels, shots, stray } from "./mix";
import { Args, Cue, Desk, Mixer, Pulse } from "./mixer";
import { Place, Shot } from "./shots";

class Playing { sound: AudioSound; until: f64; constructor(sound: AudioSound, until: f64) { this.sound = sound; this.until = until; } }

export class Sound {
    settings: Settings;
    clips: Map<string, StaticArray<f32>> = hits();
    source: AudioSource? = null;
    handle: AudioHandle? = null;
    cues: Ring<Cue> = Ring.create<Cue>(16384);
    desk: Snapshot<Desk> = Snapshot.create<Desk>();
    pulse: Snapshot<Pulse> = Snapshot.create<Pulse>();
    now: f64 = 0; count: i32 = 0;
    d: Desk = new Desk(); p: Pulse = new Pulse(); cue: Cue = new Cue();
    blocks: f64 = -1; heardAt: f64 = -9; running: bool = false; plain: bool = false;
    lit: i32 = -1; lampAt: f64 = 0; strayAt: f64 = 9; hornAt: f64 = 0; crackleAt: f64 = 0;
    playing: Array<Playing> = [];
    list: Array<Shot> = [];
    constructor(settings: Settings) { this.settings = settings; }

    async load(context: Context): Promise<void> {
        let one = context.audio("hits"), bed = context.audio("loops");
        this.source = one;
        if (one == null || bed == null) { return; }
        let a = new Args();
        a.hitsRate = <f64>one.sampleRate; a.loopsRate = <f64>bed.sampleRate;
        a.loopLength = LOOP_LENGTH; a.seed = Math.random();
        for (let i = 0; i < 8; i++) { a.starts[i] = LOOP_AT[i]; }
        a.cues = this.cues; a.desk = this.desk; a.pulse = this.pulse;
        a.hits = await one.toBlob(0, 1);
        a.loops = await bed.toBlob(0, 1);
        this.handle = Audio.start(() => new Mixer(), a);
        return;
    }

    /** Call once in every frame. */
    tick(seconds: f64): void {
        this.now += seconds;
        let h = this.handle;
        if (h != null && !this.plain && h.failed != null) { this.plain = true; console.log("mixer: " + h.failed!); }
        if (this.pulse.latestInto(this.p) && this.p.blocks != this.blocks) { this.blocks = this.p.blocks; this.heardAt = this.now; }
        // Nothing is queued while sound is not allowed yet, or it would all burst out later.
        this.running = this.plain || this.now - this.heardAt < 0.3;
        for (let i = this.playing.length - 1; i >= 0; i--) {
            if (this.now < this.playing[i].until) { continue; }
            this.playing[i].sound.stop(480);
            this.playing.splice(i, 1);
        }
        this.d.beat++;
        this.send();
    }

    private send(): void {
        let s = this.settings, d = this.d;
        d.master = s.sound ? Math.pow(<f64>s.master / 8, 1.6) : 0.0;
        d.ambience = Math.pow(<f64>s.ambience / 10, 1.6) * 0.75;
        this.desk.publish(d);
    }

    update(events: Array<Happened>, s: ChapterSnap, room: Mood, menuOpen: bool): void {
        let list = this.list, now = this.now;
        list.length = 0;
        for (let i = 0; i < events.length; i++) { shots(events[i], s, this.count++, list); }
        for (let i = 0; i < list.length; i++) { this.play(list[i]); }
        let l = levels(s, room, menuOpen), d = this.d, o = l.of;
        d.drone = o[DRONE]; d.vent = o[VENT]; d.wind = o[WIND]; d.line = o[LINE]; d.tension = o[TENSION]; d.hum = o[HUM]; d.pad = o[PAD]; d.dread = o[DREAD];
        d.ventRate = l.ventRate; d.tensionRate = l.tensionRate;
        this.send();
        this.lamps(room);
        if (menuOpen || s.paused || !this.running) { return; }
        if (now > this.strayAt && (s.kind == Kind.story || s.kind == Kind.challenge)) {
            let one = stray(s);
            if (one != null) { this.play(one); }
            this.strayAt = now + (one != null ? 13 + Math.random() * 17 : 3.0);
        }
        let horn = hornEvery(s);
        if (horn > 0 && now > this.hornAt) {
            this.play(new Shot("alert", s.game.stage == Stage.critical ? 0.7 : 0.45, 1, 0.3, Place.corridor));
            this.hornAt = now + horn;
        }
        if (s.id == "heat" && room.frost > 0.4 && now > this.crackleAt) {
            this.play(new Shot("frost", 0.3 + room.frost * 0.7, 0.9 + Math.random() * 0.3, -0.5));
            this.crackleAt = now + 2.2 + Math.random() * 2.5 * (1.2 - room.frost);
        }
    }

    /** A key that types nothing right now still clicks. */
    tap(key: i32): void { this.play(keySound(key, this.count++, 0.7)); }

    release(key: i32): void {
        let k = keySound(key, 0);
        this.play(new Shot("up" + (this.count++ % 6).toString(), 1, (key == 32 || key == 257 ? 0.72 : k.rate) * (0.96 + Math.random() * 0.08), k.pan));
    }

    menu(moved: bool): void { this.play(new Shot(moved ? "move" : "change")); }

    /** Corridor lamps are heard when they go on or off, from where they hang. */
    private lamps(room: Mood): void {
        let before = this.lit, lit = (room.cor1 > 0.28 ? 1 : 0) | (room.cor2 > 0.28 ? 2 : 0) | (room.cor3 > 0.28 ? 4 : 0) | (room.cor4 > 0.28 ? 8 : 0);
        this.lit = lit;
        if (before < 0 || before == lit) { return; }
        for (let i = 0; i < 4; i++) {
            let bit = 1 << i, n = <f64>i;
            if ((lit & bit) == (before & bit)) { continue; }
            this.lampAt = Math.max(this.lampAt + 0.07, this.now);
            this.play(new Shot((lit & bit) != 0 ? "lampOn" : "lampOff", 0.75 - n * 0.12, 1 - n * 0.05, 0.45 - n * 0.05, i == 0 ? Place.room : Place.corridor, this.lampAt - this.now));
        }
    }

    private play(shot: Shot): void {
        if (!this.running || !this.clips.has(shot.name)) { return; }
        let clip = this.clips.get(shot.name), c = this.cue, gain = shot.gain * Math.pow(<f64>this.settings.effects / 10, 1.6) * 1.3;
        if (this.plain) { this.playPlain(<f64>clip[0], <f64>clip[1], gain, shot.delay); return; }
        c.at = <f64>clip[0]; c.length = <f64>clip[1]; c.gain = gain; c.rate = shot.rate; c.pan = shot.pan; c.place = <f64>shot.place; c.delay = shot.delay;
        this.cues.send(c);
    }

    private playPlain(at: f64, length: f64, gain: f64, delay: f64): void {
        let source = this.source;
        if (source == null || !this.settings.sound || this.playing.length > 12) { return; }
        let sound = delay > 0.02 ? Audio.playInTime(source, delay) : Audio.play(source);
        if (sound == null) { return; }
        sound.volume = <f32>Math.min(1, gain * this.d.master);
        sound.seek(at);
        this.playing.push(new Playing(sound, this.now + delay + length));
    }
}
