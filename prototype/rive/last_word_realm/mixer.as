// Runs on the audio thread: mixes every sound into the output. It allocates
// nothing while it plays. sound.as sends it what to play.
import { AudioProcessor } from "rive/audio";
import { Blob, Ring, Snapshot } from "rive/shared";

/** One sound to play. Times are in seconds inside hits.flac. */
export class Cue {
    at: f64 = 0; length: f64 = 0; gain: f64 = 0; rate: f64 = 1; pan: f64 = 0; place: f64 = 0; delay: f64 = 0;
}
/** How loud everything should be now. */
export class Desk {
    drone: f64 = 0; vent: f64 = 0; wind: f64 = 0; line: f64 = 0; tension: f64 = 0; hum: f64 = 0; pad: f64 = 0; dread: f64 = 0;
    ventRate: f64 = 1; tensionRate: f64 = 1; master: f64 = 1; ambience: f64 = 0.4;
    /** Counts up while the game runs, so the mixer can go silent when it stops. */
    beat: f64 = 0;
}
/** Sent back: how many blocks have been mixed. */
export class Pulse { blocks: f64 = 0; }

export class Args {
    hits: Blob? = null; loops: Blob? = null; cues: Ring<Cue>? = null; desk: Snapshot<Desk>? = null; pulse: Snapshot<Pulse>? = null;
    hitsRate: f64 = 48000; loopsRate: f64 = 32000; loopLength: f64 = 12; seed: f64 = 0;
    starts: StaticArray<f64> = [0, 0, 0, 0, 0, 0, 0, 0];
}

const VOICES: i32 = 28, LOOPS: i32 = 8, LINES: i32 = 8, MAX_RATE: f64 = 5;
const LOOP_PAN: StaticArray<f64> = [0, 0.05, -0.45, 0.1, 0, 0.3, 0, 0];

/** Rounds off what is still too loud, instead of cutting it flat. */
function round(x: f32): f32 {
    let v = Math.abs(<f64>x);
    if (v < 0.85) { return x; }
    let soft = <f32>(0.85 + 0.15 * Math.tanh((v - 0.85) / 0.15));
    return x < 0 ? -soft : soft;
}

/** One echo that comes back and turns into many. */
class Diffuser {
    buffer: StaticArray<f32>; p: i32 = 0;
    constructor(length: i32) { this.buffer = new StaticArray<f32>(length); }
    next(x: f32): f32 {
        let d = this.buffer[this.p], v = x - <f32>0.6 * d;
        this.buffer[this.p] = v;
        this.p++;
        if (this.p == this.buffer.length) { this.p = 0; }
        return d + <f32>0.6 * v;
    }
}

/** The sound of a space: eight delays that feed each other and lose the high tones. */
class Reverb {
    lines: Array<StaticArray<f32>> = [];
    p: StaticArray<i32> = new StaticArray<i32>(LINES);
    loss: StaticArray<f32> = new StaticArray<f32>(LINES);
    low: StaticArray<f32> = new StaticArray<f32>(LINES);
    o: StaticArray<f32> = new StaticArray<f32>(LINES);
    a: Diffuser; b: Diffuser;
    damp: f32; dark: f32; gain: f32;
    left: f32 = 0; right: f32 = 0;
    constructor(rate: f64, times: StaticArray<f64>, seconds: f64, damp: f64, dark: f64, gain: f64) {
        for (let i = 0; i < LINES; i++) {
            let n = <i32>(times[i] * rate);
            this.lines.push(new StaticArray<f32>(n));
            this.loss[i] = <f32>(Math.pow(10, -3 * times[i] / seconds) / Math.sqrt(<f64>LINES));
        }
        this.a = new Diffuser(<i32>(0.0047 * rate));
        this.b = new Diffuser(<i32>(0.0083 * rate));
        this.damp = <f32>damp; this.dark = <f32>dark; this.gain = <f32>gain;
    }
    next(input: f32): void {
        let x = this.b.next(this.a.next(input)) * <f32>0.35, o = this.o, l: f32 = 0, r: f32 = 0;
        for (let i = 0; i < LINES; i++) {
            let low = this.low[i] + (this.lines[i][this.p[i]] - this.low[i]) * this.damp;
            this.low[i] = low;
            let v = low * this.loss[i];
            o[i] = v;
            // taken before the loss of level that mixing eight lines needs
            let heard = v * <f32>2.8284271;
            if ((i & 1) == 1) { r += (i & 2) == 0 ? heard : -heard; } else { l += (i & 2) == 0 ? heard : -heard; }
        }
        for (let s = 1; s < LINES; s *= 2) {
            for (let i = 0; i < LINES; i += 2 * s) {
                for (let j = i; j < i + s; j++) { let a = o[j], c = o[j + s]; o[j] = a + c; o[j + s] = a - c; }
            }
        }
        for (let i = 0; i < LINES; i++) {
            let line = this.lines[i], p = this.p[i];
            line[p] = x + o[i];
            p++;
            this.p[i] = p == line.length ? 0 : p;
        }
        this.left += (l - this.left) * this.dark;
        this.right += (r - this.right) * this.dark;
    }
}

class Voice { pos: f64 = 0; left: f64 = 0; rate: f64 = 1; l: f32 = 0; r: f32 = 0; place: i32 = 0; wait: i32 = 0; on: bool = false; }

export class Mixer extends AudioProcessor<Args> {
    args: Args? = null;
    rate: f64 = 48000; ch: i32 = 2;
    cue: Cue = new Cue(); desk: Desk = new Desk(); pulse: Pulse = new Pulse();
    voices: Array<Voice> = [];
    scratch: StaticArray<f32> = new StaticArray<f32>(1);
    // left and right for each place: near, room, corridor
    near: StaticArray<f32> = new StaticArray<f32>(1);
    room: StaticArray<f32> = new StaticArray<f32>(1);
    hall: StaticArray<f32> = new StaticArray<f32>(1);
    small: Reverb? = null; long: Reverb? = null;
    level: StaticArray<f64> = new StaticArray<f64>(LOOPS);
    want: StaticArray<f64> = new StaticArray<f64>(LOOPS);
    loopPos: StaticArray<f64> = new StaticArray<f64>(LOOPS);
    ventRate: f64 = 0.8; tensionRate: f64 = 1; master: f64 = 0; ambience: f64 = 0;
    beat: f64 = -1; still: f64 = 0;
    // corridor low-pass, left and right
    b0: f32 = 0; a1: f32 = 0; a2: f32 = 0;
    z: StaticArray<f32> = new StaticArray<f32>(4);
    // limiter: it looks a few milliseconds ahead
    ahead: StaticArray<f32> = new StaticArray<f32>(2); ap: i32 = 0; cut: f64 = 0; attack: f64 = 0; release: f64 = 0;

    override init(rate: f64, maxFrames: i32, channels: i32, a: Args): void {
        this.args = a; this.rate = rate; this.ch = channels;
        this.scratch = new StaticArray<f32>(<i32>(<f64>maxFrames * MAX_RATE * 1.2) + 8);
        this.near = new StaticArray<f32>(maxFrames * 2); this.room = new StaticArray<f32>(maxFrames * 2); this.hall = new StaticArray<f32>(maxFrames * 2);
        for (let i = 0; i < VOICES; i++) { this.voices.push(new Voice()); }
        for (let i = 0; i < LOOPS; i++) { this.loopPos[i] = ((a.seed * <f64>(i + 1) * 7.31) % 1) * a.loopLength * a.loopsRate; }
        this.small = new Reverb(rate, [0.0113, 0.0137, 0.0171, 0.0193, 0.0229, 0.0257, 0.0291, 0.0331], 0.9, 0.85, 0.5, 0.389);
        this.long = new Reverb(rate, [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797], 4.0, 0.8, 0.16, 0.978);
        let w = 2 * Math.PI * 2600 / rate, alpha = Math.sin(w) / (2 * Math.pow(10, 0.05)), a0 = 1 + alpha;
        this.b0 = <f32>((1 - Math.cos(w)) / 2 / a0); this.a1 = <f32>(-2 * Math.cos(w) / a0); this.a2 = <f32>((1 - alpha) / a0);
        this.ahead = new StaticArray<f32>(<i32>(0.004 * rate) * 2);
        this.attack = 1 - Math.exp(-1 / (0.002 * rate)); this.release = 1 - Math.exp(-1 / (0.16 * rate));
    }

    override process(out: StaticArray<f32>, frames: i32, startFrame: f64): void {
        let a = this.args!, near = this.near, room = this.room, hall = this.hall, dt = <f64>frames / this.rate;
        this.pulse.blocks++;
        a.pulse!.publish(this.pulse);
        for (let i = 0; i < frames * 2; i++) { near[i] = 0; room[i] = 0; hall[i] = 0; }
        while (a.cues!.receiveInto(this.cue)) { this.take(a); }
        a.desk!.latestInto(this.desk);
        this.loops(a, frames, dt);
        for (let i = 0; i < VOICES; i++) { if (this.voices[i].on) { this.voice(a, this.voices[i], frames); } }
        this.finish(out, frames, dt);
    }

    private take(a: Args): void {
        let c = this.cue;
        for (let i = 0; i < VOICES; i++) {
            let v = this.voices[i];
            if (v.on) { continue; }
            let turn = (Math.max(-1, Math.min(1, c.pan)) + 1) * Math.PI / 4;
            v.on = true;
            v.pos = c.at * a.hitsRate; v.left = c.length * a.hitsRate;
            v.rate = Math.min(MAX_RATE, c.rate * a.hitsRate / this.rate);
            v.l = <f32>(Math.cos(turn) * c.gain); v.r = <f32>(Math.sin(turn) * c.gain);
            v.place = <i32>c.place; v.wait = <i32>(c.delay * this.rate);
            return;
        }
    }

    private voice(a: Args, v: Voice, frames: i32): void {
        if (v.wait >= frames) { v.wait -= frames; return; }
        let from = v.wait, n = frames - from, buf = this.scratch, bus = v.place == 0 ? this.near : v.place == 1 ? this.room : this.hall;
        v.wait = 0;
        let last = Math.ceil(v.left / v.rate);
        if (last <= <f64>n) { n = <i32>last; v.on = false; }
        let first = Math.floor(v.pos), need = <i32>(v.pos - first + <f64>n * v.rate) + 2;
        let got = <i32>a.hits!.readInto<StaticArray<f32>>(<u32>first * 4, buf, 0, need);
        for (let i = got; i < need; i++) { buf[i] = 0; }
        let at = v.pos - first, rate = v.rate, l = v.l, r = v.r;
        for (let i = 0; i < n; i++) {
            let k = <i32>at, f = <f32>(at - <f64>k), x = buf[k] + (buf[k + 1] - buf[k]) * f, j = (from + i) * 2;
            bus[j] += x * l; bus[j + 1] += x * r;
            at += rate;
        }
        v.pos += <f64>n * rate; v.left -= <f64>n * rate;
    }

    private loops(a: Args, frames: i32, dt: f64): void {
        let d = this.desk, w = this.want, near = this.near, buf = this.scratch, size = a.loopLength * a.loopsRate;
        w[0] = d.drone; w[1] = d.vent; w[2] = d.wind; w[3] = d.line; w[4] = d.tension; w[5] = d.hum; w[6] = d.pad; w[7] = d.dread;
        let follow = 1 - Math.exp(-dt / 0.6), quick = 1 - Math.exp(-dt / 0.5), turn = 1 - Math.exp(-dt / 0.9), soft = 1 - Math.exp(-dt / 0.05);
        this.ventRate += (d.ventRate - this.ventRate) * turn; this.tensionRate += (d.tensionRate - this.tensionRate) * turn;
        let before = this.ambience;
        this.ambience += (d.ambience - before) * soft;
        for (let i = 0; i < LOOPS; i++) {
            let old = this.level[i], now = old + (w[i] - old) * (i == 4 ? quick : follow);
            this.level[i] = now;
            let rate = (i == 1 ? this.ventRate : i == 4 ? this.tensionRate : 1.0) * a.loopsRate / this.rate, pos = this.loopPos[i], first = Math.floor(pos);
            this.loopPos[i] = (pos + <f64>frames * rate) % size;
            if (old < 0.0005 && now < 0.0005) { continue; }
            let need = <i32>(pos - first + <f64>frames * rate) + 2, room = <i32>(size - first), start = a.starts[i] * a.loopsRate;
            a.loops!.readInto<StaticArray<f32>>(<u32>(start + first) * 4, buf, 0, need < room ? need : room);
            if (need > room) { a.loops!.readInto<StaticArray<f32>>(<u32>start * 4, buf, room, need - room); }
            let side = (LOOP_PAN[i] + 1) * Math.PI / 4, l = <f32>Math.cos(side), r = <f32>Math.sin(side), at = pos - first;
            let g = <f32>(old * before), step = <f32>((now * this.ambience - old * before) / <f64>frames);
            for (let k = 0; k < frames; k++) {
                let q = <i32>at, f = <f32>(at - <f64>q), x = (buf[q] + (buf[q + 1] - buf[q]) * f) * g;
                near[k * 2] += x * l; near[k * 2 + 1] += x * r;
                g += step; at += rate;
            }
        }
    }

    private filter(x: f32, side: i32): f32 {
        let z = this.z, y = this.b0 * x + z[side];
        z[side] = 2 * this.b0 * x - this.a1 * y + z[side + 2];
        z[side + 2] = this.b0 * x - this.a2 * y;
        return y;
    }

    private finish(out: StaticArray<f32>, frames: i32, dt: f64): void {
        let near = this.near, room = this.room, hall = this.hall, small = this.small!, long = this.long!, ch = this.ch, d = this.desk, size = this.ahead.length;
        // A hidden page stops the game, and then the sound fades out too.
        if (d.beat != this.beat) { this.beat = d.beat; this.still = 0; } else { this.still += dt; }
        let before = this.master;
        this.master += ((this.still > 0.4 ? 0.0 : d.master) - before) * (1 - Math.exp(-dt / 0.03));
        let g = <f32>before, step = <f32>((this.master - before) / <f64>frames);
        for (let i = 0; i < frames; i++) {
            let j = i * 2, rl = room[j], rr = room[j + 1], hl = this.filter(hall[j], 0), hr = this.filter(hall[j + 1], 1);
            small.next((rl + rr) * <f32>0.55);
            long.next((hl + hr) * <f32>0.55);
            let l = near[j] + rl * <f32>0.9 + hl * <f32>0.55 + small.left * small.gain * <f32>0.30 + long.left * long.gain * <f32>0.9;
            let r = near[j + 1] + rr * <f32>0.9 + hr * <f32>0.55 + small.right * small.gain * <f32>0.30 + long.right * long.gain * <f32>0.9;
            l *= g; r *= g; g += step;
            let peak = Math.max(Math.abs(<f64>l), Math.abs(<f64>r)), over = peak > 0.001 ? 20 * Math.log10(peak) + 10.5 : -60.0;
            let want = over <= 0 ? 0.0 : over < 4 ? over * over / 8 * (11.0 / 12.0) : (over - 2) * (11.0 / 12.0);
            this.cut += (want - this.cut) * (want > this.cut ? this.attack : this.release);
            let k = this.cut < 0.001 ? <f32>1.55 : <f32>(1.55 * Math.pow(10, -this.cut / 20));
            let ol = this.ahead[this.ap] * k, or = this.ahead[this.ap + 1] * k;
            this.ahead[this.ap] = l; this.ahead[this.ap + 1] = r;
            this.ap += 2;
            if (this.ap == size) { this.ap = 0; }
            ol = round(ol); or = round(or);
            if (ch == 1) { out[i] = (ol + or) * <f32>0.5; }
            else { out[i * ch] = ol; out[i * ch + 1] = or; }
        }
    }
}
