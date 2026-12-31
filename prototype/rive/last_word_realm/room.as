// The 3D scene. Loads the room model, draws it with the shaders in shaders/,
// and eases the lights, machines and camera toward the targets in the Room view
// model. It never decides anything about the game: it only reads the view model.
import { Layout, Context } from "rive/host";
import { Artboard } from "rive/artboard";
import { PropertyNumber, PropertyBoolean, PropertyString } from "rive/data";
import { Renderer } from "rive/renderer";
import { Canvas } from "rive/canvas";
import { Image, ImageSampler } from "rive/image";
import { BlendMode, Paint, PaintStyle } from "rive/paint";
import { Path } from "rive/path";
import { Vector } from "rive/vector";
import { Mat2D } from "rive/mat2d";
import { Mat4 } from "rive/mat4";
import { Font, Text, TextRunStyle } from "rive/text";
import { parseJson } from "rive/json";
import { Dynamic } from "rive/dynamic";
import {
    GPUBindGroup, GPUBindGroupLayout, GPUBindGroupSampler, GPUBindGroupTexture, GPUBindGroupUBO, GPUBlendState, GPUBuffer, GPUCanvas,
    GPUColorAttachment, GPUColorTargetDesc, GPUDepthStencilDesc, GPUPassDesc, GPUPipeline, GPUPipelineDesc, GPUSampler,
    GPUShaderModule, GPUTexture, GPUTextureDesc, GPUTextureView, GPUVertexAttribute, GPUVertexBufferLayout,
} from "rive/gpu";
import {
    BlendFactor, BufferUsage, CompareFunction, CullMode, Filter, IndexFormat, LoadOp, StoreOp, TextureFormat, VertexFormat,
    VertexStepMode, WrapMode,
} from "rive/gpu_enums";
import * as D from "./room_data";

const TERM_W: u32 = 1280;
const TERM_H: u32 = 711;
const ATLAS: u32 = 2048; // the layout below is in units of 1024
const DUST: i32 = 260;
const LEVELS: i32 = 4;
const SPARKS: i32 = 512;
const WAVES: i32 = 6;
const ROOM_FLOATS: i32 = 16 + 28 * 4 + 48 * 4;

// Everything in the room that eases toward a target the page sets, with its
// speed. 95% of a change takes about 3 divided by the speed, in seconds.
const enum L {
    emergency, beacon, over, warmth, screenLight, fan, fanLight, level, frost, glass, chill, door, back, health, danger, alarm, lost,
    cor1, cor2, cor3, cor4, yaw, pitch, zoom, bolt1, bolt2, open, fade, card, count
}
const NAMES: string[] = ["emergency", "beacon", "over", "warmth", "screenLight", "fan", "fanLight", "level", "frost", "glass", "chill", "door", "back", "health", "danger", "alarm", "lost",
    "cor1", "cor2", "cor3", "cor4", "yaw", "pitch", "zoom", "bolt1", "bolt2", "open", "fade", "card"];
const RATES: StaticArray<f32> = [3, 5, 2.2, 1.4, 9, 1.6, 2.2, 14, 1.2, 1.2, 1.4, 1.8, 3, 2.5, 14, 6, 8, 12, 12, 12, 12, 0, 0, 0, 5, 5, 1.1, 6, 5];
const CARD: string[] = ["cardTop", "cardTitle", "cardSub", "cardA", "cardB", "cardFoot"];

class Floats {
    data: ArrayBuffer;
    at: i32 = 0;
    constructor(count: i32) { this.data = new ArrayBuffer(count * 4); }
    begin(): void { this.at = 0; }
    put(a: f32, b: f32, c: f32, d: f32): void {
        let p = changetype<usize>(this.data) + <usize>this.at * 4;
        store<f32>(p, a); store<f32>(p, b, 4); store<f32>(p, c, 8); store<f32>(p, d, 12);
        this.at += 4;
    }
    arr(v: StaticArray<f32>): void { this.put(v[0], v[1], v[2], v[3]); }
    mat(m: Mat4): void { m.writeToBuffer(this.data, <u32>this.at * 4); this.at += 16; }
}

// A value that moves toward its target at `rate` per second.
class Ease {
    v: f32;
    rate: f32;
    constructor(v: f32, rate: f32) { this.v = v; this.rate = rate; }
    to(target: f32, dt: f32): f32 {
        this.v += (target - this.v) * (1 - Mathf.exp(-this.rate * dt));
        return this.v;
    }
}

function clamp01(x: f32): f32 { return x < 0 ? 0 : x > 1 ? 1 : x; }
function smooth(a: f32, b: f32, x: f32): f32 { let t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function mix(a: f32, b: f32, t: f32): f32 { return a + (b - a) * t; }

// Tiling value noise in three channels, used for surface wear and haze.
function makeNoise(size: i32): ArrayBuffer {
    let out = new ArrayBuffer(size * size * 4);
    let p = changetype<usize>(out);
    let cells: i32 = 64;
    let table = new StaticArray<f32>(cells * cells * 3);
    let s: u32 = 9781;
    for (let i = 0; i < table.length; i++) {
        s = s * 1664525 + 1013904223;
        table[i] = <f32>(s >> 8) / 16777215.0;
    }
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            for (let c = 0; c < 3; c++) {
                let sum: f32 = 0, amp: f32 = 0.5, total: f32 = 0;
                for (let f = 8; f <= 64; f *= 2) {
                    let fx = <f32>x * <f32>f / <f32>size, fy = <f32>y * <f32>f / <f32>size;
                    let ix = <i32>fx, iy = <i32>fy;
                    let tx = fx - <f32>ix, ty = fy - <f32>iy;
                    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
                    let x1 = (ix + 1) % f, y1 = (iy + 1) % f, o = c * cells * cells;
                    let a = table[o + iy * cells + ix], b = table[o + iy * cells + x1];
                    let d = table[o + y1 * cells + ix], e = table[o + y1 * cells + x1];
                    sum += amp * mix(mix(a, b, tx), mix(d, e, tx), ty);
                    total += amp; amp *= 0.62;
                }
                let v = (sum / total - 0.5) * 1.75 + 0.5;
                store<u8>(p + <usize>((y * size + x) * 4 + c), <u8>(clamp01(v) * 255));
            }
            store<u8>(p + <usize>((y * size + x) * 4 + 3), 255);
        }
    }
    return out;
}

export class Room extends Layout {
    @input terminal: Artboard? = null;
    @input titleCard: Artboard? = null;
    titleShown: Artboard? = null;
    screen: Artboard? = null;
    context: Context? = null;

    // view model
    targets: Array<PropertyNumber?> = [];
    v: StaticArray<f32> = new StaticArray<f32>(L.count);
    lookRate: PropertyNumber? = null;
    nudge: PropertyNumber? = null;
    ghosts: PropertyNumber? = null;
    knocks: PropertyNumber? = null;
    dones: PropertyNumber? = null;
    streak: PropertyNumber? = null;
    cardText: Array<PropertyString?> = [];
    cardSeen: Array<string> = [];
    cardDrawn: Array<Text?> = [];
    nextKey: PropertyNumber? = null;
    lastKey: PropertyNumber? = null;
    correct: PropertyNumber? = null;
    errors: PropertyNumber? = null;
    pixelBudget: PropertyNumber? = null;
    keysA: PropertyNumber? = null;
    keysB: PropertyNumber? = null;
    keysC: PropertyNumber? = null;
    calm: PropertyBoolean? = null;
    paused: PropertyBoolean? = null;
    readyFlag: PropertyBoolean? = null;

    // targets
    out: GPUCanvas? = null;
    termCanvas: Canvas? = null;
    atlas: Canvas? = null;
    atlasDrawn: bool = false;
    noise: Image? = null;
    msaa: GPUTexture? = null;
    msaaView: GPUTextureView? = null;
    depth: GPUTexture? = null;
    depthView: GPUTextureView? = null;
    hdr: GPUTexture? = null;
    hdrView: GPUTextureView? = null;
    mips: Array<GPUTexture> = [];
    mipViews: Array<GPUTextureView> = [];
    groups: Array<GPUBindGroup> = [];

    // pipelines and buffers
    room: GPUPipeline? = null;
    decal: GPUPipeline? = null;
    dust: GPUPipeline? = null;
    down: GPUPipeline? = null;
    up: GPUPipeline? = null;
    grade: GPUPipeline? = null;
    vbuf: GPUBuffer? = null;
    ibuf: GPUBuffer? = null;
    dvbuf: GPUBuffer? = null;
    dibuf: GPUBuffer? = null;
    dustBuf: GPUBuffer? = null;
    spark: GPUPipeline? = null;
    sparkBuf: GPUBuffer? = null;
    sparkUbo: GPUBuffer? = null;
    sparkGroup: GPUBindGroup? = null;
    indexCount: u32 = 0;
    decalCount: u32 = 0;
    roomUbo: GPUBuffer? = null;
    dustUbo: GPUBuffer? = null;
    postUbos: Array<GPUBuffer> = [];
    roomGroup: GPUBindGroup? = null;
    shared: GPUBindGroupLayout? = null;
    dustGroup: GPUBindGroup? = null;
    linear: GPUSampler? = null;
    tiled: GPUSampler? = null;

    roomData: Floats = new Floats(ROOM_FLOATS);
    dustData: Floats = new Floats(16 + 7 * 4);
    postData: Floats = new Floats(12);
    sparkData: Floats = new Floats(16 + 4 * 4);
    sparks: Floats = new Floats(SPARKS * 8);
    sparkAt: i32 = 0;
    sparkSeed: u32 = 77;
    sparksNew: bool = true;

    width: f32 = 1920;
    height: f32 = 1080;
    scale: f32 = 1;
    pxW: u32 = 0;
    pxH: u32 = 0;
    sizedBudget: f64 = 0;

    // live state
    time: f32 = 0;
    pulseAt: f32 = 0;
    started: bool = false;
    seenCorrect: f64 = 0;
    seenErrors: f64 = 0;
    seenGhosts: f64 = 0;
    seenKnocks: f64 = 0;
    seenDones: f64 = 0;
    // Feedback: a touch of the camera, a flash of the screen, and the wave that
    // runs through the keys from the one that was hit.
    lift: StaticArray<f32> = new StaticArray<f32>(64);
    kick: f32 = 0;
    kickV: f32 = 0;
    jar: f32 = 0;
    punch: f32 = 0;
    flash: f32 = 0;
    tear: f32 = 0;
    red: f32 = 0;
    redAt: f32 = -1;
    waveKey: StaticArray<i32> = new StaticArray<i32>(WAVES);
    waveAt: StaticArray<f32> = new StaticArray<f32>(WAVES);
    waveSize: StaticArray<f32> = new StaticArray<f32>(WAVES);
    waveNext: i32 = 0;
    dip: f32 = 0;
    jolt: f32 = 0;
    ghostTint: f32 = 0;
    fanAngle: f32 = 0;
    press: StaticArray<f32> = new StaticArray<f32>(64);
    good: StaticArray<f32> = new StaticArray<f32>(64);
    bad: StaticArray<f32> = new StaticArray<f32>(64);
    swells: StaticArray<f32> = new StaticArray<f32>(64);
    eGlow: Ease = new Ease(0, 14);
    vp: Mat4 = Mat4.identity();

    override init(context: Context): bool {
        this.context = context;
        let vm = context.viewModel();
        if (vm != null) {
            for (let i = 0; i < NAMES.length; i++) { this.targets.push(vm.getNumber(NAMES[i])); }
            for (let i = 0; i < CARD.length; i++) { this.cardText.push(vm.getString(CARD[i])); this.cardSeen.push(""); this.cardDrawn.push(null); }
            this.lookRate = vm.getNumber("lookRate");
            this.nudge = vm.getNumber("nudge");
            this.ghosts = vm.getNumber("ghosts");
            this.knocks = vm.getNumber("knocks");
            this.dones = vm.getNumber("dones");
            this.streak = vm.getNumber("streak");
            this.nextKey = vm.getNumber("nextKey");
            this.lastKey = vm.getNumber("lastKey");
            this.correct = vm.getNumber("correct");
            this.errors = vm.getNumber("errors");
            this.pixelBudget = vm.getNumber("pixelBudget");
            this.keysA = vm.getNumber("keysA");
            this.keysB = vm.getNumber("keysB");
            this.keysC = vm.getNumber("keysC");
            this.calm = vm.getBoolean("calm");
            this.paused = vm.getBoolean("paused");
            this.readyFlag = vm.getBoolean("ready");
        }
        let terminal = this.terminal;
        if (terminal != null) {
            this.screen = terminal.instance(vm);
        }
        this.out = context.gpuCanvas();
        this.termCanvas = context.canvas(TERM_W, TERM_H);
        this.atlas = context.canvas(ATLAS, ATLAS);
        this.noise = Image.fromPixels(256, 256, makeNoise(256));
        this.linear = new GPUSampler(Filter.linear, Filter.linear, Filter.linear, WrapMode.clampToEdge, WrapMode.clampToEdge);
        this.tiled = new GPUSampler(Filter.linear, Filter.linear, Filter.linear, WrapMode.repeat, WrapMode.repeat);
        if (!this.loadModel(context)) {
            context.log("room model missing");
            return false;
        }
        return this.makePipelines(context);
    }

    private loadModel(context: Context): bool {
        let blob = context.blob("room");
        if (blob == null) { return false; }
        let head = new ArrayBuffer(20);
        blob.readInto(0, head);
        let jsonLen = load<u32>(changetype<usize>(head), 12);
        let text = new ArrayBuffer(jsonLen);
        blob.readInto(20, text);
        let json = parseJson(String.UTF8.decode(text)).value;
        let views = Dynamic.get(json, "bufferViews");
        let base = 20 + jsonLen + 8;
        for (let i = 0; i < 4; i++) {
            let view = Dynamic.at(views, i);
            let off = base + <u32>Dynamic.asNumber(Dynamic.get(view, "byteOffset"));
            let len = <u32>Dynamic.asNumber(Dynamic.get(view, "byteLength"));
            let bytes = new ArrayBuffer(len);
            blob.readInto(off, bytes);
            let buffer = new GPUBuffer((i & 1) == 0 ? BufferUsage.vertex : BufferUsage.index, len, bytes, true);
            if (i == 0) { this.vbuf = buffer; } else if (i == 1) { this.ibuf = buffer; this.indexCount = len / 4; }
            else if (i == 2) { this.dvbuf = buffer; } else { this.dibuf = buffer; this.decalCount = len / 4; }
        }
        return true;
    }

    private makePipelines(context: Context): bool {
        let sRoom = context.shader("shaders/room");
        let sDust = context.shader("shaders/dust");
        let sPost = context.shader("shaders/post");
        let sSpark = context.shader("shaders/spark");
        if (sRoom == null || sDust == null || sPost == null || sSpark == null) {
            context.log("shaders missing");
            return false;
        }
        let layout = new GPUVertexBufferLayout();
        layout.stride = 44;
        layout.attributes = [
            new GPUVertexAttribute(VertexFormat.float3, 0, 0), new GPUVertexAttribute(VertexFormat.snorm8x4, 1, 12),
            new GPUVertexAttribute(VertexFormat.unorm8x4, 2, 16), new GPUVertexAttribute(VertexFormat.unorm8x4, 3, 20),
            new GPUVertexAttribute(VertexFormat.unorm8x4, 4, 24), new GPUVertexAttribute(VertexFormat.unorm8x4, 5, 28),
            new GPUVertexAttribute(VertexFormat.uint8x4, 6, 32), new GPUVertexAttribute(VertexFormat.float2, 7, 36),
        ];
        // Both scene pipelines share one layout, so one bind group serves both.
        this.shared = GPUBindGroupLayout.fromShader(sRoom, 0);
        this.room = this.scenePipeline(sRoom, "fs", layout, true, false);
        this.decal = this.scenePipeline(sRoom, "fs_decal", layout, false, false);
        let dl = new GPUVertexBufferLayout();
        dl.stride = 16;
        dl.stepMode = VertexStepMode.instance;
        dl.attributes = [new GPUVertexAttribute(VertexFormat.float4, 0, 0)];
        this.dust = this.scenePipeline(sDust, "fs", dl, false, true);

        let sl = new GPUVertexBufferLayout();
        sl.stride = 32;
        sl.stepMode = VertexStepMode.instance;
        sl.attributes = [new GPUVertexAttribute(VertexFormat.float4, 0, 0), new GPUVertexAttribute(VertexFormat.float4, 1, 16)];
        this.spark = this.scenePipeline(sSpark, "fs", sl, false, true);
        this.sparkBuf = new GPUBuffer(BufferUsage.vertex, <u32>SPARKS * 32, this.sparks.data);
        this.sparkUbo = new GPUBuffer(BufferUsage.uniform, 128);

        let seeds = new Floats(DUST * 4);
        let s: u32 = 4211;
        for (let i = 0; i < DUST; i++) {
            let r = new StaticArray<f32>(4);
            for (let k = 0; k < 4; k++) { s = s * 1664525 + 1013904223; r[k] = <f32>(s >> 8) / 16777215.0; }
            seeds.put(r[0] * 2 - 1, r[1] * 2 - 1, r[2], r[3]);
        }
        this.dustBuf = new GPUBuffer(BufferUsage.vertex, <u32>DUST * 16, seeds.data, true);

        this.down = this.postPipeline(sPost, "fs_down", TextureFormat.rgba16float, false);
        this.up = this.postPipeline(sPost, "fs_up", TextureFormat.rgba16float, true);
        let out = this.out;
        this.grade = this.postPipeline(sPost, "fs_grade", out != null ? <TextureFormat>out.format : TextureFormat.rgba8unorm, false);

        this.roomUbo = new GPUBuffer(BufferUsage.uniform, <u32>ROOM_FLOATS * 4);
        this.dustUbo = new GPUBuffer(BufferUsage.uniform, 176);
        for (let i = 0; i < LEVELS * 2; i++) { this.postUbos.push(new GPUBuffer(BufferUsage.uniform, 48)); }
        return true;
    }

    private scenePipeline(module: GPUShaderModule, fs: string, layout: GPUVertexBufferLayout, solid: bool, add: bool): GPUPipeline {
        let d = new GPUPipelineDesc();
        d.vertexModule = module; d.vertexEntryPoint = "vs";
        d.fragmentModule = module; d.fragmentEntryPoint = fs;
        d.vertexBuffers = [layout];
        let c = new GPUColorTargetDesc();
        c.format = TextureFormat.rgba16float;
        if (!solid) {
            let b = new GPUBlendState();
            b.srcColor = BlendFactor.one; b.dstColor = add ? BlendFactor.one : BlendFactor.oneMinusSrcAlpha;
            b.srcAlpha = BlendFactor.zero; b.dstAlpha = BlendFactor.one;
            c.blend = b;
        }
        d.colorTargets = [c];
        d.indexFormat = add ? IndexFormat.none : IndexFormat.uint32;
        d.cullMode = solid ? CullMode.back : CullMode.none;
        let z = new GPUDepthStencilDesc();
        z.format = TextureFormat.depth24plusStencil8;
        z.compare = CompareFunction.lessEqual;
        z.write = solid;
        if (!solid && !add) { z.depthBias = -2; z.depthBiasSlopeScale = -1; }
        d.depthStencil = z;
        d.sampleCount = 4;
        if (!add) { d.bindGroupLayouts = [this.shared]; }
        return new GPUPipeline(d);
    }

    private postPipeline(module: GPUShaderModule, fs: string, format: TextureFormat, add: bool): GPUPipeline {
        let d = new GPUPipelineDesc();
        d.vertexModule = module; d.vertexEntryPoint = "vs";
        d.fragmentModule = module; d.fragmentEntryPoint = fs;
        let c = new GPUColorTargetDesc();
        c.format = format;
        if (add) { let b = new GPUBlendState(); b.dstColor = BlendFactor.one; b.dstAlpha = BlendFactor.one; c.blend = b; }
        d.colorTargets = [c];
        return new GPUPipeline(d);
    }

    override resize(width: f64, height: f64, scale: f64): void {
        this.width = <f32>width;
        this.height = <f32>height;
        this.scale = <f32>scale;
        this.sizedBudget = 0;
    }

    private target(w: u32, h: u32, format: TextureFormat, samples: u32): GPUTexture {
        let d = new GPUTextureDesc();
        d.width = w; d.height = h; d.format = format; d.renderTarget = true; d.sampleCount = samples;
        return new GPUTexture(d);
    }

    // Makes the render targets for the current size, capped by the pixel budget.
    private allocate(): void {
        let budget = this.pixelBudget != null ? this.pixelBudget!.value : 3700000;
        if (budget == this.sizedBudget) { return; }
        this.sizedBudget = budget;
        let w = this.width * this.scale, h = this.height * this.scale;
        let k = Mathf.min(1, Mathf.sqrt(<f32>budget / Mathf.max(1, w * h)));
        let pw = <u32>Mathf.max(16, Mathf.round(w * k)), ph = <u32>Mathf.max(16, Mathf.round(h * k));
        if (pw == this.pxW && ph == this.pxH) { return; }
        this.pxW = pw; this.pxH = ph;
        let out = this.out;
        if (out != null) { out.resize(pw, ph); }
        for (let i = 0; i < this.groups.length; i++) { this.groups[i].release(); }
        this.groups = [];
        for (let i = 0; i < this.mips.length; i++) { this.mipViews[i].release(); this.mips[i].release(); }
        this.mips = []; this.mipViews = [];
        if (this.msaa != null) {
            this.msaaView!.release(); this.msaa!.release();
            this.depthView!.release(); this.depth!.release();
            this.hdrView!.release(); this.hdr!.release();
        }
        this.msaa = this.target(pw, ph, TextureFormat.rgba16float, 4); this.msaaView = this.msaa!.view();
        this.depth = this.target(pw, ph, TextureFormat.depth24plusStencil8, 4); this.depthView = this.depth!.view();
        this.hdr = this.target(pw, ph, TextureFormat.rgba16float, 1); this.hdrView = this.hdr!.view();
        let mw = pw, mh = ph;
        for (let i = 0; i < LEVELS; i++) {
            mw = <u32>max<u32>(1, mw / 2); mh = <u32>max<u32>(1, mh / 2);
            let t = this.target(mw, mh, TextureFormat.rgba16float, 1);
            this.mips.push(t); this.mipViews.push(t.view());
        }
        // down 0..3, up 2..0, grade
        for (let i = 0; i < LEVELS; i++) { this.groups.push(this.postGroup(this.down!, i, i == 0 ? this.hdrView! : this.mipViews[i - 1], null)); }
        for (let i = 0; i < LEVELS - 1; i++) { this.groups.push(this.postGroup(this.up!, LEVELS + i, this.mipViews[LEVELS - 1 - i], null)); }
        this.groups.push(this.postGroup(this.grade!, LEVELS * 2 - 1, this.hdrView!, this.mipViews[0]));
    }

    private postGroup(pipe: GPUPipeline, ubo: i32, src: GPUTextureView, glow: GPUTextureView?): GPUBindGroup {
        let textures = [new GPUBindGroupTexture(1, src)];
        if (glow != null) { textures.push(new GPUBindGroupTexture(2, glow)); }
        return new GPUBindGroup(pipe.getBindGroupLayout(0), [new GPUBindGroupUBO(0, this.postUbos[ubo])], textures, [new GPUBindGroupSampler(3, this.linear!)]);
    }

    // Key legends and stencilled signs, drawn once with Rive text.
    private drawAtlas(context: Context): void {
        let atlas = this.atlas;
        let font = context.font("SairaCondensed");
        if (atlas == null || font == null) { return; }
        let frame = atlas.beginFrame(0x00000000);
        if (frame == null) { return; }
        frame.save();
        frame.transform(Mat2D(2, 0, 0, 2, 0, 0));
        let white = new Paint(); white.style = PaintStyle.fill; white.color = 0xFFFFFFFF;
        for (let i = 0; i < D.KEY_COUNT; i++) {
            let label = D.LEGENDS[i];
            if (label.length == 0) { continue; }
            this.label(frame, font, label, label.length == 1 ? 50 : label.length > 4 ? 22 : 30, <f32>(i % 16) * 64 + 32, <f32><i32>(i / 16) * 64 + 32, true);
        }
        for (let i = 0; i < D.STRIP_TEXT.length; i++) {
            let x = <f32>(i % 2) * 512, y: f32 = 320 + <f32><i32>(i / 2) * 64;
            if (D.STRIP_TEXT[i].length > 0) { this.label(frame, font, D.STRIP_TEXT[i], 40, x + 256, y + 32, true); continue; }
            for (let k = 0; k < 11; k++) { // hazard stripes
                let p = new Path(); let a = x + <f32>k * 48;
                p.moveTo(Vector.xy(a + 22, y + 6)); p.lineTo(Vector.xy(a + 46, y + 6)); p.lineTo(Vector.xy(a + 24, y + 58)); p.lineTo(Vector.xy(a, y + 58)); p.close();
                frame.drawPath(p, white);
            }
        }
        this.label(frame, font, "DECK 04", 150, 768, 832, true);
        // the note on the clipboard
        const note: string[] = ["shift 213   ok", "shift 214", "heard it again", "below deck 3", "DON'T OPEN 04"];
        for (let i = 0; i < note.length; i++) { this.label(frame, font, note[i], i == 4 ? 42 : 38, 14, 796 + <f32>i * 48, false); }
        frame.restore();
        atlas.endFrame();
        this.atlasDrawn = true;
    }

    private label(frame: Renderer, font: Font, text: string, size: f32, x: f32, y: f32, centre: bool): void {
        let style = new TextRunStyle(font);
        style.size = size;
        let ink = new Paint(); ink.style = PaintStyle.fill; ink.color = 0xFFFFFFFF;
        style.paint = ink;
        let t = new Text();
        t.append(text, style);
        let b = t.bounds();
        let w = b.v1.x - b.v0.x, h = b.v1.y - b.v0.y;
        frame.save();
        frame.transform(Mat2D(1, 0, 0, 1, centre ? x - w / 2 - b.v0.x : x, y - h / 2 - b.v0.y));
        t.draw(frame);
        frame.restore();
    }

    private num(p: PropertyNumber?, fallback: f32): f32 { return p != null ? <f32>p.value : fallback; }

    override advance(seconds: f64): bool {
        let dt = <f32>Math.min(seconds, 0.1);
        let paused = this.paused != null && this.paused!.value;
        let calm = this.calm != null && this.calm!.value;
        let screen = this.screen;
        if (screen != null) { screen.advance(seconds); }
        // The animated title starts again each time its card appears. With reduced motion it is finished and still.
        let words = this.cardText.length > 1 ? this.cardText[1] : null;
        let card = this.titleCard;
        if (card != null && words != null && words.value == "LAST WORD" && this.v[L.card] >= 0.004) {
            let still = this.calm != null && this.calm!.value;
            if (this.titleShown == null) { this.titleShown = card.instance(); if (still) { for (let i = 0; i < 190; i++) { this.titleShown!.advance(1.0 / 60); } } }
            if (!still) { this.titleShown!.advance(seconds); }
        } else { this.titleShown = null; }
        this.keys(dt, calm);
        if (!paused) { this.time += dt; }
        let live: f32 = paused ? 0 : dt;
        let look = this.num(this.lookRate, 1), v = this.v;
        for (let i = 0; i < L.count; i++) {
            let target = this.num(this.targets[i], 0);
            let rate: f32 = i == L.yaw || i == L.pitch || i == L.zoom ? look : RATES[i];
            v[i] = this.started ? v[i] + (target - v[i]) * (1 - Mathf.exp(-rate * live)) : target;
        }
        this.started = true;
        this.dip *= Mathf.exp(-9 * dt);
        this.jolt *= Mathf.exp(-7 * live);
        this.flash *= Mathf.exp(-9 * dt);
        this.tear *= Mathf.exp(-11 * dt);
        this.red *= Mathf.exp(-6 * dt);
        this.jar *= Mathf.exp(-10 * dt);
        this.punch *= Mathf.exp(-6.5 * dt);
        for (let i = 0; i < 4; i++) { // a stiff spring, in small steps so that slow frames stay calm
            let h = Mathf.min(dt, 0.04) / 4;
            this.kickV += (-900 * this.kick - 34 * this.kickV) * h;
            this.kick += this.kickV * h;
        }
        this.ghostTint *= Mathf.exp(-1.6 * dt);
        this.eGlow.to(this.num(this.nextKey, 0) > 0 && !paused ? 1 : 0, dt);
        // Lamps breathe slowly. The rate stays under one cycle a second, and the
        // light never drops to black, so nothing here flashes.
        this.pulseAt += live * 6.2832 * (0.35 + 0.35 * smooth(0.40, 0.62, v[L.danger]) + 0.25 * v[L.alarm]);
        if (this.pulseAt > 6.2831853) { this.pulseAt -= 6.2831853; }
        this.fanAngle -= v[L.fan] * live * 7;
        if (this.fanAngle < -6.2831853) { this.fanAngle += 6.2831853; }
        this.fill(calm ? 0.75 : 0.5 + 0.5 * Mathf.sin(this.pulseAt), calm);
        return true;
    }

    private rnd(): f32 { this.sparkSeed = this.sparkSeed * 1664525 + 1013904223; return <f32>(this.sparkSeed >> 8) / 16777215.0; }

    // Throws `n` particles from a place. `kind`: 0 sparks, 1 sparks of a fault, 2 steam, 3 embers.
    private toss(n: i32, kind: i32, x: f32, y: f32, z: f32, vx: f32, vy: f32, vz: f32, spread: f32, wide: f32): void {
        for (let i = 0; i < n; i++) {
            this.sparks.at = this.sparkAt * 8;
            this.sparks.put(x + (this.rnd() - 0.5) * wide, y, z + (this.rnd() - 0.5) * wide * 0.4, this.time);
            let force: f32 = 0.45 + 0.55 * this.rnd();
            this.sparks.put((vx + (this.rnd() * 2 - 1) * spread) * force, (vy + this.rnd() * spread * 0.6) * force, (vz + (this.rnd() * 2 - 1) * spread) * force, <f32>kind + this.rnd() * 0.98);
            this.sparkAt = (this.sparkAt + 1) % SPARKS;
        }
        this.sparksNew = true;
    }

    private wave(key: i32, size: f32): void {
        this.waveKey[this.waveNext] = key; this.waveAt[this.waveNext] = this.time; this.waveSize[this.waveNext] = size;
        this.waveNext = (this.waveNext + 1) % WAVES;
    }

    // How strongly the waves lift key `i` now. They cross the keyboard in about a quarter of a second.
    private swell(i: i32): f32 {
        let sum: f32 = 0;
        for (let w = 0; w < WAVES; w++) {
            let from = this.waveKey[w], size = this.waveSize[w];
            if (size <= 0 || from <= 0 || from > D.KEY_COUNT) { continue; }
            let dx = D.KEY_POS[i * 3] - D.KEY_POS[from * 3], dz = D.KEY_POS[i * 3 + 2] - D.KEY_POS[from * 3 + 2];
            let far = Mathf.sqrt(dx * dx + dz * dz), reach: f32 = size >= 1 ? 9 : 0.075;
            let late = (this.time - this.waveAt[w] - far / 1.9) / 0.040;
            if (far < 0.01 || late * late > 9) { continue; }
            sum += size * Mathf.exp(-late * late) * Mathf.exp(-far / reach);
        }
        return sum;
    }

    // Everything that answers the player at once. None of it decides anything.
    private answer(hit: bool, miss: bool, done: bool, last: i32, calm: bool): void {
        if (last <= 0 || last > D.KEY_COUNT) { last = 56; }
        let x = D.KEY_POS[last * 3], y = D.KEY_POS[last * 3 + 1], z = D.KEY_POS[last * 3 + 2];
        let chain = <f32>Math.min(24, this.streak != null ? this.streak!.value : 0);
        if (hit) {
            this.wave(last, 0.34);
            if (!calm) {
                this.kickV -= 0.075;
                this.toss(11 + <i32>(chain * 0.5), 0, x, y, z, 0, 0.95, -0.12, 0.75, 0.030);
                if (chain >= 10) { this.toss(2 + <i32>((chain - 8) / 3), 3, x, y, z, 0, 0.30, 0, 0.18, 0.03); }
            }
        }
        if (miss) {
            this.tear = calm ? 0 : 1;
            // Never more than two red pulses in a second, however fast the mistakes come.
            if (this.time - this.redAt > 0.5) { this.red = 1; this.redAt = this.time; }
            if (!calm) { this.jar = 1; this.kickV -= 0.14; this.toss(26, 1, x, y, z, 0, 0.75, 0.05, 1.1, 0.03); }
        }
        if (done) {
            this.wave(last, 1);
            this.flash = calm ? 0.35 : 1;
            if (!calm) {
                this.punch = 1; this.tear = Mathf.max(this.tear, 0.35);
                for (let s: f32 = -1; s <= 1; s += 2) {
                    this.toss(24, 0, D.SCREEN_C[0] + s * 0.38, 0.875, -1.045, s * 0.45, 1.5, 0.30, 0.7, 0.05);
                    this.toss(16, 2, D.SCREEN_C[0] + s * 0.40, 0.90, -1.05, s * 1.15, 0.45, 0.20, 0.30, 0.02);
                }
                this.toss(14, 3, x, y, z, 0, 0.35, -0.05, 0.35, 0.10);
            }
        }
    }

    private keys(dt: f32, calm: bool): void {
        let a = <i32>this.num(this.keysA, 0), b = <i32>this.num(this.keysB, 0), c = <i32>this.num(this.keysC, 0);
        let last = <i32>this.num(this.lastKey, 0) & 63;
        let correct = this.correct != null ? this.correct!.value : 0;
        let errors = this.errors != null ? this.errors!.value : 0;
        if (correct > this.seenCorrect) { this.good[last] = 1; }
        if (errors > this.seenErrors) { this.bad[last] = 1; this.dip = 1; }
        let dones = this.dones != null ? this.dones!.value : 0;
        if (this.started) { this.answer(correct > this.seenCorrect, errors > this.seenErrors, dones > this.seenDones, last, calm); }
        this.seenDones = dones;
        let ghosts = this.num(this.ghosts, 0), knocks = this.num(this.knocks, 0);
        if (ghosts > this.seenGhosts) { this.good[last] = 1.6; this.ghostTint = 1; }
        else if (correct > this.seenCorrect) { this.ghostTint = 0; }
        if (knocks > this.seenKnocks) { this.jolt = 1; }
        this.seenGhosts = ghosts;
        this.seenKnocks = knocks;
        this.seenCorrect = correct;
        this.seenErrors = errors;
        for (let i = 1; i < 64; i++) {
            let k = i - 1;
            let bits = k < 20 ? a : k < 40 ? b : c;
            let down: f32 = ((bits >> (k % 20)) & 1) != 0 ? 1 : 0;
            // Down within a frame. Back up on a spring that overshoots a little.
            if (down > 0) { this.press[i] = mix(this.press[i], 1, 1 - Mathf.exp(-140 * dt)); this.lift[i] = 0; }
            else if (this.press[i] != 0) {
                for (let n = 0; n < 4; n++) {
                    let h = Mathf.min(dt, 0.04) / 4;
                    this.lift[i] += (-4200 * this.press[i] - 52 * this.lift[i]) * h;
                    this.press[i] += this.lift[i] * h;
                }
                if (Mathf.abs(this.press[i]) < 0.002 && Mathf.abs(this.lift[i]) < 0.2) { this.press[i] = 0; this.lift[i] = 0; }
            }
            this.good[i] *= Mathf.exp(-<f32>(this.ghostTint > 0.05 ? 4 : 6.5) * dt);
            this.bad[i] *= Mathf.exp(-8 * dt);
        }
    }

    private fill(pulse: f32, calm: bool): void {
        let t = this.time, u = this.roomData, v = this.v;
        let aspect = this.width / Mathf.max(1, this.height);
        // Keep the keyboard and terminal in view on narrow windows.
        let half: f32 = Mathf.tan(0.4887);
        if (aspect < 1.5) { half *= 1.5 / aspect; }
        half /= Mathf.max(0.5, v[L.zoom] * (1 + 0.022 * this.punch));
        let br: f32 = calm ? 0 : 1, jolt = this.jolt;
        let ex = Mathf.sin(t * 0.43) * 0.0016 * br, ey = 1.27 + Mathf.sin(t * 0.9) * 0.0022 * br, ez: f32 = 0.06;
        let yaw = v[L.yaw], pitch: f32 = -0.158 + v[L.pitch] + jolt * jolt * Mathf.sin(t * 46) * 0.0022 * br + this.kick;
        yaw += this.jar * this.jar * Mathf.sin(t * 71) * 0.0042 * br;
        let proj = Mat4.perspective(2 * Mathf.atan(half), aspect, 0.08, 30);
        let view = Mat4.lookAt(ex, ey, ez, ex + Mathf.sin(yaw), ey + Mathf.tan(pitch), ez - Mathf.cos(yaw), 0, 1, 0);
        Mat4.multiply(this.vp, proj, view);

        let g = v[L.health], sc = v[L.screenLight] * (1 - this.dip * 0.25) * (1 + 0.85 * this.flash), lost = v[L.lost];
        let danger = v[L.danger], critical = v[L.alarm], warm = v[L.warmth], shock = 1 - 0.45 * jolt * br;
        let em = v[L.emergency] * (0.62 + 0.38 * pulse);
        let bc = v[L.beacon] * (0.35 + 0.65 * pulse) + (calm ? 0 : 0.70 * this.red);
        let ov = v[L.over] * (1 - this.dip * 0.35) + 0.45 * this.flash, fl = v[L.fanLight], dr = v[L.door] * (1 + 1.1 * jolt * br);
        u.begin();
        u.mat(this.vp);
        u.put(ex, ey, ez, t);
        // Amber lamps, turning red only near the end.
        u.put(em * 5.2, em * mix(1.75, 0.55, critical), em * mix(0.42, 0.20, critical), v[L.open]);
        u.put(0.34, 0.66, 0.78, 0);
        u.put(sc * mix(mix(0.46, 0.62, critical), 0.95, lost), sc * mix(mix(0.95, 0.62, critical), 0.26, lost), sc * mix(mix(0.92, 0.55, critical), 0.18, lost), 0);
        u.put(ov * mix(mix(2.3, 3.6, g), 4.3, warm), ov * mix(mix(2.9, 3.3, g), 2.9, warm), ov * mix(mix(3.0, 2.7, g), 1.55, warm), 0);
        u.put(bc * 6, bc * 0.42, bc * 0.18, 0);
        u.put(dr * 2.6, dr * 1.5, dr * 0.5, 0);
        u.put(mix(0.62, 1.7, g), mix(0.98, 1.6, g), mix(1.0, 1.3, g), 0.15);
        u.put(this.lamp(0, shock, calm), this.lamp(1, shock, calm), this.lamp(2, shock, calm), this.lamp(3, shock, calm));
        u.put(fl * mix(0.75, 1.1, g), fl * mix(1.9, 2.2, g), fl * mix(1.95, 1.9, g), this.fanAngle);
        u.put(v[L.level], danger, pulse * (0.3 + danger), v[L.frost]);
        let nudge = this.num(this.nudge, 0);
        u.put(this.num(this.nextKey, 0), this.eGlow.v * (calm ? 1 + 0.4 * nudge : 0.86 + 0.14 * Mathf.sin(t * 5) + nudge * (0.35 + 0.45 * Mathf.sin(t * 5))), v[L.back], g);
        let shake: f32 = calm ? 0 : Mathf.sin(t * 17) * 0.012 * danger;
        u.put(mix(1.9, -1.7, v[L.level]) + shake, mix(-1.7, 1.5, v[L.frost]) - shake, v[L.bolt1] * 0.34, v[L.bolt2] * 0.34 + jolt * v[L.bolt2] * 0.02);
        u.arr(D.SCREEN_C);
        u.put(D.SCREEN_U[0], D.SCREEN_U[1], D.SCREEN_U[2], sc * 1.45);
        u.arr(D.SCREEN_V);
        u.arr(D.WIN_C); u.arr(D.WIN_U); u.arr(D.WIN_V);
        u.arr(D.LAMP_P);
        u.put(D.BEACON_P[0], D.BEACON_P[1], D.BEACON_P[2], this.ghostTint); u.put(D.OVER_P[0], D.OVER_P[1], D.OVER_P[2], v[L.glass]); u.arr(D.COR_P);
        u.arr(D.DIAL_A); u.arr(D.DIAL_B); u.arr(D.DIAL_N); u.arr(D.FAN_P); u.arr(D.KEY_N);
        for (let i = 0; i < 64; i += 4) { u.put(this.press[i] + this.dent(i), this.press[i + 1] + this.dent(i + 1), this.press[i + 2] + this.dent(i + 2), this.press[i + 3] + this.dent(i + 3)); }
        for (let i = 0; i < 64; i += 4) { u.put(this.good[i] + this.swells[i], this.good[i + 1] + this.swells[i + 1], this.good[i + 2] + this.swells[i + 2], this.good[i + 3] + this.swells[i + 3]); }
        for (let i = 0; i < 64; i += 4) { u.put(this.bad[i], this.bad[i + 1], this.bad[i + 2], this.bad[i + 3]); }

        let p = this.sparkData;
        p.begin();
        p.mat(this.vp);
        p.put(ex, ey, ez, t);
        p.put(Mathf.cos(yaw), 0, Mathf.sin(yaw), 0);
        p.put(0, 1, 0, 0);
        p.arr(D.SCREEN_C);

        let d = this.dustData;
        d.begin();
        d.mat(this.vp);
        d.put(ex, ey, ez, t);
        d.put(Mathf.cos(yaw), 0, Mathf.sin(yaw), 0);
        d.put(0, 1, 0, 0);
        d.put(em * 0.7 + ov * 0.25, em * 0.25 + ov * 0.25, em * 0.08 + ov * 0.25, 0);
        d.put(sc * 0.4, sc * 0.8, sc * 0.8, 0);
        d.arr(D.LAMP_P); d.arr(D.SCREEN_C);
    }

    // A passing wave lights a key and pushes it down a little.
    private dent(i: i32): f32 {
        let s: f32 = i > 0 && i <= D.KEY_COUNT ? this.swell(i) : 0;
        this.swells[i] = s * 0.8;
        return s * 0.42;
    }

    // One corridor lamp. A lamp that is failing flickers slowly, never fully.
    private lamp(i: i32, shock: f32, calm: bool): f32 {
        let on = this.v[L.cor1 + i], t = this.time;
        let failing: f32 = calm ? 0 : 1 - Mathf.abs(on * 2 - 1);
        if (on > 1 || on < 0.02) { failing = 0; }
        return on * shock * (1 - failing * 0.35 * clamp01(Mathf.sin(t * 5.1 + <f32>i * 2) * Mathf.sin(t * 7.7 + <f32>i * 4) * 2));
    }

    // The title and end cards, over the scene. Sizes are for a page 1080 high.
    private drawCard(renderer: Renderer, context: Context): void {
        let shown = this.v[L.card];
        if (shown < 0.004) { return; }
        let font = context.font("SairaCondensed");
        if (font == null) { return; }
        const sizes: StaticArray<f32> = [40, 230, 58, 46, 46, 44];
        const spacing: StaticArray<f32> = [10, 20, 14, 3, 3, 5];
        const ys: StaticArray<f32> = [268, 420, 572, 690, 748, 900];
        const inks: StaticArray<u32> = [0xFF9FB8B2, 0xFFE9EFE6, 0xFFFF9E1C, 0xFFE9EFE6, 0xFFE9EFE6, 0xFF9FB8B2];
        let k = Mathf.min(this.width / 1920, this.height / 1080);
        renderer.save();
        renderer.modulateOpacity(clamp01(shown));
        renderer.transform(Mat2D(k, 0, 0, k, this.width / 2, this.height / 2 - 540 * k));
        for (let i = 0; i < CARD.length; i++) {
            let p = this.cardText[i];
            let words = p != null ? p.value : "";
            if (words != this.cardSeen[i]) {
                this.cardSeen[i] = words;
                let style = new TextRunStyle(font);
                style.size = i == 1 && words.length > 10 ? 170 : sizes[i]; style.letterSpacing = spacing[i];
                let ink = new Paint(); ink.style = PaintStyle.fill; ink.color = inks[i];
                style.paint = ink;
                let made = new Text();
                made.append(words, style);
                this.cardDrawn[i] = made;
            }
            let text = this.cardDrawn[i];
            if (words.length == 0 || text == null) { continue; }
            let title = this.titleShown;
            if (i == 1 && title != null) {
                renderer.save();
                renderer.transform(Mat2D(0.74, 0, 0, 0.74, -710.4, 5.2));
                title.draw(renderer);
                renderer.restore();
                continue;
            }
            let b = text.bounds();
            renderer.save();
            renderer.transform(Mat2D(1, 0, 0, 1, -(b.v0.x + b.v1.x - spacing[i]) / 2, ys[i] - (b.v0.y + b.v1.y) / 2));
            text.draw(renderer);
            renderer.restore();
        }
        renderer.restore();
    }

    private post(i: i32, x: f32, y: f32, z: f32, w: f32, b0: f32 = 0, b1: f32 = 0, b2: f32 = 0, b3: f32 = 0, c0: f32 = 0): void {
        let p = this.postData;
        p.begin(); p.put(x, y, z, w); p.put(b0, b1, b2, b3); p.put(c0, 0, 0, 0);
        this.postUbos[i].update(0, p.data);
    }

    private fullscreen(view: GPUTextureView, pipe: GPUPipeline, group: GPUBindGroup, keep: bool, label: string): void {
        let out = this.out!;
        let d = new GPUPassDesc();
        let c = new GPUColorAttachment();
        c.view = view; c.loadOp = keep ? LoadOp.load : LoadOp.clear;
        d.color = [c]; d.label = label;
        let pass = out.beginRenderPass(d);
        pass.setPipeline(pipe);
        pass.setBindGroup(0, group);
        pass.draw(3);
        pass.finish();
    }

    private sceneGroup(term: GPUTextureView, atlas: GPUTextureView, noise: GPUTextureView): GPUBindGroup {
        return new GPUBindGroup(this.shared!, [new GPUBindGroupUBO(0, this.roomUbo!)],
            [new GPUBindGroupTexture(1, term), new GPUBindGroupTexture(2, atlas), new GPUBindGroupTexture(3, noise)],
            [new GPUBindGroupSampler(4, this.linear!), new GPUBindGroupSampler(5, this.tiled!)]);
    }

    override draw(renderer: Renderer): void {
        let context = this.context, out = this.out, term = this.termCanvas, atlas = this.atlas, noise = this.noise;
        if (context == null || out == null || term == null || atlas == null || noise == null) { return; }
        this.allocate();
        if (!this.atlasDrawn) { this.drawAtlas(context); }
        let frame = term.beginFrame(0xFF061113);
        if (frame != null) {
            let screen = this.screen;
            if (screen != null) { screen.draw(frame); }
            term.endFrame();
        }
        if (this.roomGroup == null) {
            let a = term.image.view(), b = atlas.image.view(), n = noise.view();
            if (a == null || b == null || n == null) { return; }
            this.roomGroup = this.sceneGroup(a, b, n);
            this.dustGroup = new GPUBindGroup(this.dust!.getBindGroupLayout(0), [new GPUBindGroupUBO(0, this.dustUbo!)]);
            this.sparkGroup = new GPUBindGroup(this.spark!.getBindGroupLayout(0), [new GPUBindGroupUBO(0, this.sparkUbo!)]);
            if (this.readyFlag != null) { this.readyFlag!.value = true; }
        }
        this.roomUbo!.update(0, this.roomData.data);
        this.dustUbo!.update(0, this.dustData.data);
        this.sparkUbo!.update(0, this.sparkData.data);
        if (this.sparksNew) { this.sparkBuf!.update(0, this.sparks.data); this.sparksNew = false; }

        let d = new GPUPassDesc();
        let c = new GPUColorAttachment();
        c.view = this.msaaView; c.resolveTarget = this.hdrView; c.storeOp = StoreOp.discard;
        d.color = [c]; d.depthView = this.depthView; d.label = "room";
        let pass = out.beginRenderPass(d);
        pass.setPipeline(this.room!);
        pass.setBindGroup(0, this.roomGroup!);
        pass.setVertexBuffer(0, this.vbuf!);
        pass.setIndexBuffer(this.ibuf!, <u32>IndexFormat.uint32);
        pass.drawIndexed(this.indexCount);
        pass.setPipeline(this.decal!);
        pass.setBindGroup(0, this.roomGroup!);
        pass.setVertexBuffer(0, this.dvbuf!);
        pass.setIndexBuffer(this.dibuf!, <u32>IndexFormat.uint32);
        pass.drawIndexed(this.decalCount);
        pass.setPipeline(this.dust!);
        pass.setBindGroup(0, this.dustGroup!);
        pass.setVertexBuffer(0, this.dustBuf!);
        pass.draw(6, <u32>DUST);
        pass.setPipeline(this.spark!);
        pass.setBindGroup(0, this.sparkGroup!);
        pass.setVertexBuffer(0, this.sparkBuf!);
        pass.draw(6, <u32>SPARKS);
        pass.finish();

        for (let i = 0; i < LEVELS; i++) {
            let sw = i == 0 ? this.pxW : this.mips[i - 1].width, sh = i == 0 ? this.pxH : this.mips[i - 1].height;
            this.post(i, 1 / <f32>sw, 1 / <f32>sh, i == 0 ? 1 : 0, 0);
            this.fullscreen(this.mipViews[i], this.down!, this.groups[i], false, "bloom down");
        }
        for (let i = 0; i < LEVELS - 1; i++) {
            let src = this.mips[LEVELS - 1 - i];
            this.post(LEVELS + i, 1 / <f32>src.width, 1 / <f32>src.height, 0.85, 0);
            this.fullscreen(this.mipViews[LEVELS - 2 - i], this.up!, this.groups[LEVELS + i], true, "bloom up");
        }
        let last = LEVELS * 2 - 1;
        this.post(last, 1 / <f32>this.pxW, 1 / <f32>this.pxH, 0.055, this.time, 0.55, this.v[L.chill], 1 - clamp01(this.v[L.fade]), 0.022, this.tear);
        this.fullscreen(out.colorView(), this.grade!, this.groups[last], false, "grade");

        renderer.save();
        renderer.transform(Mat2D(this.width / <f32>this.pxW, 0, 0, this.height / <f32>this.pxH, 0, 0));
        renderer.drawImage(out.image, ImageSampler(), BlendMode.srcOver, 1);
        renderer.restore();
        this.drawCard(renderer, context);
    }
}
