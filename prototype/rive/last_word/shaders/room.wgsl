// The spacecraft corner. One opaque draw: light is baked per vertex in eleven
// groups, and this shader mixes the groups with live colours, then adds
// reflections, surface wear, haze and the emissive parts.
struct U {
    vp: mat4x4f,
    eye: vec4f,        // xyz, w = time in seconds
    cEmergency: vec4f, cWindow: vec4f, cScreen: vec4f, cOverhead: vec4f, cBeacon: vec4f, cDoor: vec4f,
    cCorridor: vec4f,  // rgb, w = haze
    corridor: vec4f,   // brightness of the four corridor lights
    cFan: vec4f,       // rgb, w = fan angle
    gauge: vec4f,      // x level, y danger, z alarm pulse, w frost
    keys: vec4f,       // x next key, y next glow, z backlight, w success
    needles: vec4f,    // x, y dial angles
    scrC: vec4f, scrU: vec4f, scrV: vec4f,
    winC: vec4f, winU: vec4f, winV: vec4f,
    lampP: vec4f, beaconP: vec4f, overP: vec4f, corP: vec4f,
    dialA: vec4f, dialB: vec4f, dialN: vec4f, fanP: vec4f, keyN: vec4f,
    press: array<vec4f, 16>, // how far each key is down, 0 to 1
    good: array<vec4f, 16>,  // fading light on a key typed correctly
    bad: array<vec4f, 16>,   // fading light on a wrong key
};
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var termTex: texture_2d<f32>;
@group(0) @binding(2) var atlasTex: texture_2d<f32>;
@group(0) @binding(3) var noiseTex: texture_2d<f32>;
@group(0) @binding(4) var clampSmp: sampler;
@group(0) @binding(5) var repeatSmp: sampler;

struct VIn {
    @location(0) pos: vec3f,
    @location(1) nrm: vec4f,
    @location(2) b0: vec4f,
    @location(3) b1: vec4f,
    @location(4) b2: vec4f,
    @location(5) alb: vec4f,
    @location(6) par: vec4<u32>,
    @location(7) uv: vec2f,
};
struct VOut {
    @builtin(position) clip: vec4f,
    @location(0) @interpolate(perspective, centroid) wp: vec3f,
    @location(1) @interpolate(perspective, centroid) nrm: vec4f,
    @location(2) @interpolate(perspective, centroid) b0: vec4f,
    @location(3) @interpolate(perspective, centroid) b1: vec4f,
    @location(4) @interpolate(perspective, centroid) b2: vec4f,
    @location(5) @interpolate(perspective, centroid) alb: vec4f,
    @location(6) uv: vec2f,
    @location(7) @interpolate(flat) par: vec4<u32>,
    @location(8) @interpolate(flat) key: vec3f,
    @location(9) op: vec3f,
};

fn turn(p: vec3f, axis: vec3f, a: f32) -> vec3f {
    let c = cos(a); let s = sin(a);
    return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}

@vertex
fn vs(i: VIn) -> VOut {
    var o: VOut;
    var p = i.pos; var n = i.nrm.xyz;
    let part = i.par.z;
    o.key = vec3f(0.0);
    if (part > 0u && part < 64u) {
        let q = part / 4u; let r = part % 4u;
        let down = u.press[q][r];
        p = p - u.keyN.xyz * down * 0.0062;
        o.key = vec3f(down, u.good[q][r], u.bad[q][r]);
    } else if (part == 100u) {
        p = u.fanP.xyz + turn(p - u.fanP.xyz, vec3f(0.0, 0.0, 1.0), u.cFan.w);
        n = turn(n, vec3f(0.0, 0.0, 1.0), u.cFan.w);
    } else if (part == 101u) {
        p = u.dialA.xyz + turn(p - u.dialA.xyz, u.dialN.xyz, u.needles.x);
    } else if (part == 102u) {
        p = u.dialB.xyz + turn(p - u.dialB.xyz, u.dialN.xyz, u.needles.y);
    }
    o.clip = u.vp * vec4f(p, 1.0);
    o.wp = p; o.op = i.pos; o.nrm = vec4f(n, i.nrm.w);
    o.b0 = i.b0; o.b1 = i.b1; o.b2 = i.b2; o.alb = i.alb; o.uv = i.uv; o.par = i.par;
    return o;
}

// Light scattered toward the eye by thin haze around a point light.
fn scatter(rd: vec3f, d: f32, p: vec3f) -> f32 {
    let q = u.eye.xyz - p; let b = dot(rd, q); let c = dot(q, q);
    let s = 1.0 / sqrt(max(c - b * b, 0.0016));
    return s * (atan((d + b) * s) - atan(b * s));
}

// A soft-edged reflection of a glowing rectangle.
fn rectGlow(p: vec3f, r: vec3f, c: vec4f, ax: vec4f, ay: vec4f, rough: f32) -> f32 {
    let n = cross(ax.xyz, ay.xyz);
    let dn = dot(r, n);
    let t = dot(c.xyz - p, n) / select(dn, -1e-4, abs(dn) < 1e-4);
    if (t <= 0.0 || dn >= 0.0) { return 0.0; }
    let q = p + r * t - c.xyz;
    let s = rough * rough * t * 1.5 + 0.012;
    let x = abs(dot(q, ax.xyz)); let y = abs(dot(q, ay.xyz));
    let m = (1.0 - smoothstep(c.w - s, c.w + s, x)) * (1.0 - smoothstep(ay.w - s, ay.w + s, y));
    return m * (c.w * ay.w) / (c.w * ay.w + s * s);
}
fn pointSpec(p: vec3f, n: vec3f, v: vec3f, l0: vec3f, rough: f32) -> f32 {
    let l1 = l0 - p; let d2 = dot(l1, l1) + 0.01; let l = l1 / sqrt(d2);
    let h = normalize(l + v); let nh = max(dot(n, h), 0.0); let a = max(rough * rough, 0.02); let a2 = a * a;
    let k = nh * nh * (a2 - 1.0) + 1.0;
    return a2 / (3.14159 * k * k + 1e-4) * max(dot(n, l), 0.0) / d2 * 0.25;
}
fn hash2(p: vec2f) -> vec2f {
    let q = vec2f(dot(p, vec2f(127.1, 311.7)), dot(p, vec2f(269.5, 183.3)));
    return fract(sin(q) * 43758.5453);
}

// The view outside: stars and the lit edge of a nearby planet.
fn space(rd: vec3f, uv: vec2f) -> vec3f {
    let nx = cross(u.winU.xyz, u.winV.xyz);
    let f = max(-dot(rd, nx), 0.05);
    let q = vec2f(dot(rd, u.winU.xyz), dot(rd, u.winV.xyz)) / f;
    let t = u.eye.w * 0.0016;
    var col = vec3f(0.004, 0.007, 0.012);
    let neb = textureSampleLevel(noiseTex, repeatSmp, q * 0.35 + vec2f(t * 0.2, 0.3), 2.0).x;
    col += vec3f(0.010, 0.022, 0.030) * smoothstep(0.45, 0.8, neb);
    for (var k = 0; k < 2; k++) {
        let sc = 26.0 + f32(k) * 30.0;
        let g = (q + vec2f(t, 0.0)) * sc; let id = floor(g); let h = hash2(id + f32(k) * 17.0);
        let d = length(fract(g) - 0.2 - 0.6 * h);
        let b = pow(hash2(id + 7.3).x, 9.0);
        col += vec3f(0.85, 0.93, 1.0) * b * smoothstep(0.075, 0.0, d) * 2.6;
    }
    // planet
    let c = vec2f(-0.18 + t * 0.7, -0.74); let R = 0.80;
    let e = (q - c) / R; let r2 = dot(e, e);
    let sun = normalize(vec3f(0.62, 0.62, 0.30));
    let r = sqrt(r2);
    if (r2 < 1.0) {
        let n = vec3f(e, sqrt(1.0 - r2));
        let day = smoothstep(-0.08, 0.55, dot(n, sun));
        let band = textureSampleLevel(noiseTex, repeatSmp, vec2f(n.x * 0.35 + t, n.y * 1.5 + n.x * 0.25), 0.0).x;
        let swirl = textureSampleLevel(noiseTex, repeatSmp, n.xy * 0.9 + band * 0.22, 0.0).y;
        let ground = mix(vec3f(0.035, 0.11, 0.13), vec3f(0.36, 0.50, 0.50), smoothstep(0.42, 0.72, band * 0.55 + swirl * 0.45));
        col = ground * day * 1.25 + vec3f(0.10, 0.34, 0.42) * pow(1.0 - n.z, 3.0) * (day + 0.06) * 1.6;
    }
    let lit = smoothstep(-0.4, 0.9, dot(normalize(vec3f(e, 0.0)), sun));
    col += vec3f(0.16, 0.50, 0.62) * exp(-max(r - 1.0, 0.0) * 26.0) * step(1.0, r) * lit * 1.1;
    // ice closes in from the frame as the cabin cools
    let w = uv * 2.0 - 1.0; let edge = max(abs(w.x), abs(w.y));
    let nz = textureSampleLevel(noiseTex, repeatSmp, uv * vec2f(2.4, 1.7), 0.0).xy;
    let ice = smoothstep(0.0, 0.34, edge + (nz.x - 0.5) * 0.7 + (nz.y - 0.5) * 0.35 - (1.12 - u.gauge.w * 0.80));
    return mix(col, vec3f(0.20, 0.29, 0.32) * (0.4 + nz.y * 0.9) * (0.5 + u.cWindow.x), ice * 0.85);
}

fn shade(i: VOut) -> vec4f {
    let toEye = u.eye.xyz - i.wp; let dist = length(toEye); let v = toEye / dist; let rd = -v;
    let em = i.par.y; let part = i.par.z;
    var n = normalize(i.nrm.xyz);

    // tiling detail on the dominant plane
    let an = abs(i.nrm.xyz);
    let px = dpdx(i.op); let py = dpdy(i.op);
    var duv = i.op.xy; var gx = px.xy; var gy = py.xy;
    if (an.x > an.y && an.x > an.z) { duv = i.op.zy; gx = px.zy; gy = py.zy; } else if (an.y > an.z) { duv = i.op.xz; gx = px.xz; gy = py.xz; }
    // Explicit gradients: the plane can change inside a pixel quad, and an
    // implicit one would drop to the smallest mip along every bevel.
    let nA = textureSampleGrad(noiseTex, repeatSmp, duv * 0.83, gx * 0.83, gy * 0.83).xyz;
    let nB = textureSampleGrad(noiseTex, repeatSmp, duv * 5.1, gx * 5.1, gy * 5.1).xyz;
    let sC = vec2f(9.0, 0.9);
    let nC = textureSampleGrad(noiseTex, repeatSmp, duv * sC, gx * sC, gy * sC).z;

    let b0 = i.b0 * i.b0 * 2.0; let b1 = i.b1 * i.b1 * 2.0; let b2 = i.b2 * i.b2 * 2.0;
    let ao = i.b0.x;
    var alb = i.alb.rgb * i.alb.rgb; var rough = i.alb.w; var metal = f32(i.par.x) / 255.0;
    let solid = select(0.0, 1.0, em == 0u);
    let wear = smoothstep(0.50, 0.95, i.nrm.w + (nB.x - 0.5) * 1.1 + (nA.y - 0.5) * 0.7) * solid;
    alb = mix(alb, vec3f(0.42, 0.42, 0.41), wear * 0.55);
    metal = mix(metal, 0.7, wear * 0.6);
    let grime = smoothstep(0.15, 0.95, ao + (nA.x - 0.5) * 0.9 + (nB.y - 0.5) * 0.25);
    alb *= mix(vec3f(0.42, 0.39, 0.35), vec3f(1.0), grime * solid + (1.0 - solid));
    alb *= 0.86 + nB.z * 0.28;
    rough = clamp(rough + (nB.x - 0.5) * 0.30 + (nC - 0.5) * 0.18 - wear * 0.12 + (1.0 - grime) * 0.15, 0.10, 1.0);
    n = normalize(n + vec3f(nB.x - 0.5, nB.y - 0.5, nB.z - 0.5) * 0.055 * solid);

    let lCor = (b1.w * u.corridor.x + b2.x * u.corridor.y + b2.y * u.corridor.z + b2.z * u.corridor.w) * u.cCorridor.rgb;
    let light = b0.y * u.cEmergency.rgb + b0.z * u.cWindow.rgb + b0.w * u.cScreen.rgb + b1.x * u.cOverhead.rgb
        + b1.y * u.cBeacon.rgb + b1.z * u.cDoor.rgb + b2.w * u.cFan.rgb + lCor + vec3f(0.0035, 0.0052, 0.0062) * ao;

    let nv = max(dot(n, v), 0.0); let r = reflect(rd, n);
    let f0 = mix(vec3f(0.04), alb, metal);
    let fr = f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
    var spec = u.cScreen.rgb * rectGlow(i.wp, r, u.scrC, u.scrU, u.scrV, rough) * smoothstep(0.0, 0.02, b0.w) * 1.5;
    spec += u.cWindow.rgb * rectGlow(i.wp, r, u.winC, u.winU, u.winV, rough) * smoothstep(0.0, 0.03, b0.z) * 1.4;
    spec += u.cEmergency.rgb * pointSpec(i.wp, n, v, u.lampP.xyz, rough) * smoothstep(0.0, 0.01, b0.y) * 0.5;
    spec += u.cOverhead.rgb * pointSpec(i.wp, n, v, u.overP.xyz, max(rough, 0.35)) * smoothstep(0.0, 0.03, b1.x) * 0.35;
    spec += u.cBeacon.rgb * pointSpec(i.wp, n, v, u.beaconP.xyz, rough) * smoothstep(0.0, 0.01, b1.y) * 0.25;
    var col = alb * (1.0 - metal) * light + fr * (spec + light * (0.35 + 0.45 * metal) * ao);

    // ---- glowing parts -------------------------------------------------------
    let amber = vec3f(1.0, 0.44, 0.06);
    if (em == 1u) {
        let d = 0.0022;
        let s = textureSampleLevel(atlasTex, clampSmp, i.uv, 0.0).r * 0.4 + (textureSampleLevel(atlasTex, clampSmp, i.uv + vec2f(d, d) * 0.4, 0.0).r
            + textureSampleLevel(atlasTex, clampSmp, i.uv + vec2f(-d, d) * 0.4, 0.0).r + textureSampleLevel(atlasTex, clampSmp, i.uv - vec2f(0.0, d) * 0.4, 0.0).r) * 0.2;
        let top = smoothstep(0.75, 0.95, dot(i.nrm.xyz, u.keyN.xyz));
        let leg = s * top;
        let isNext = select(0.0, 1.0, abs(f32(part) - u.keys.x) < 0.5) * u.keys.y;
        col = mix(col, vec3f(0.55, 0.57, 0.54) * light, leg * 0.9);
        col += vec3f(0.30, 0.52, 0.52) * leg * u.keys.z;
        // The next key: lit cap, bright legend and a bright rim, so the cue is
        // shape and brightness as well as colour.
        let rim = smoothstep(0.2, 0.9, i.nrm.w);
        // Dark letter on a lit cap, the same mark the terminal uses.
        col += amber * isNext * (0.85 * top + rim * 0.6 + 0.05);
        col = mix(col, vec3f(0.0), leg * smoothstep(0.0, 0.5, isNext)); // solid at every point of the pulse
        col += vec3f(0.50, 0.95, 0.85) * i.key.y * (0.22 * top + rim * 0.55 + leg * 1.4);
        col += vec3f(1.0, 0.10, 0.05) * i.key.z * (0.40 * top + rim * 1.2 + leg * 2.0);
    } else if (em == 2u) {
        col += u.cCorridor.rgb * u.corridor[i.par.w] * 2.6;
    } else if (em == 3u) { col += u.cEmergency.rgb * 1.15;
    } else if (em == 4u) { col += u.cOverhead.rgb * 2.6;
    } else if (em == 5u) {
        // the reserve column: lit gas below the level, dark glass above
        let y = i.uv.y; let lvl = u.gauge.x;
        let fill = smoothstep(lvl + 0.006, lvl - 0.006, y);
        let g = mix(vec3f(0.16, 0.85, 0.80), vec3f(1.0, 0.13, 0.05), smoothstep(0.42, 0.85, u.gauge.y));
        let swirl = textureSampleLevel(noiseTex, repeatSmp, vec2f(i.uv.x * 0.5, y * 1.1 - u.eye.w * 0.10), 1.0).x;
        let line = smoothstep(0.018, 0.0, abs(y - lvl));
        col = col * 0.25 + g * (fill * (0.35 + swirl * 1.0) * (0.35 + 0.65 * nv) + line * 2.2);
        col += pow(1.0 - nv, 4.0) * light * 0.4;
    } else if (em == 6u) {
        let k = i.par.w; let ph = u.eye.w * 0.9 + f32(k) * 1.7;
        var c = vec3f(0.10, 0.75, 0.55) * (0.6 + 0.4 * step(0.0, sin(ph)));
        if (k == 0u) { c = mix(vec3f(1.0, 0.1, 0.04) * (0.25 + u.gauge.z), vec3f(0.1, 0.8, 0.5), u.keys.w); }
        if (k == 1u || k == 6u) { c = amber * (0.35 + 0.65 * step(f32(k) * 0.05 + 0.2, u.gauge.y)); }
        if (k == 3u || k == 5u) { c = vec3f(0.03); }
        if (k == 9u) { c = mix(vec3f(0.9, 0.10, 0.04), vec3f(0.12, 0.8, 0.5), u.keys.w) * 0.6; }
        col += c * 1.6;
    } else if (em == 7u) { col += u.cDoor.rgb * 1.6;
    } else if (em == 8u) {
        let uv = i.uv;
        var t = textureSampleLevel(termTex, clampSmp, uv, 0.0).rgb;
        let dp = 0.0009;
        t = t * 0.6 + (textureSampleLevel(termTex, clampSmp, uv + vec2f(dp, 0.0), 0.0).rgb + textureSampleLevel(termTex, clampSmp, uv - vec2f(dp, 0.0), 0.0).rgb) * 0.2;
        t = t * t;
        let inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        let c2 = uv * 2.0 - 1.0;
        let fall = 1.0 - 0.22 * dot(c2 * c2, c2 * c2);
        let scan = 0.95 + 0.05 * sin(uv.y * 711.0 * 1.5708);
        col = col * 0.12 + t * inside * fall * scan * u.scrU.w;
        let gl = 0.04 + 0.5 * pow(1.0 - nv, 5.0);
        col += u.cOverhead.rgb * gl * smoothstep(0.35, 0.0, abs(r.y - 0.62)) * smoothstep(0.5, 0.1, abs(r.x)) * 0.10;
    } else if (em == 9u) { col = space(rd, i.uv);
    } else if (em == 10u) {
        let q = (i.wp.xy - u.fanP.xy); let rr = length(q) / 0.255;
        let g = 0.75 + 0.25 * textureSampleLevel(noiseTex, repeatSmp, q * 1.4, 1.0).x;
        col = u.cFan.rgb * (1.0 - 0.55 * rr * rr) * g * 1.3;
    } else if (em == 11u) { col += u.cBeacon.rgb * 1.3 + vec3f(0.05, 0.006, 0.003);
    } else if (em == 12u) { col = vec3f(1.0, 0.24, 0.07) * (0.25 + light * 0.8);
    }

    // ---- haze ------------------------------------------------------------------
    if (em != 9u) {
        let depth = max(dist - 2.3, 0.0);
        let f = 1.0 - exp(-depth * u.cCorridor.w);
        let hz = (u.corridor.x * 0.40 + u.corridor.y * 0.30 + u.corridor.z * 0.2 + u.corridor.w * 0.1) * u.cCorridor.rgb * 0.055 + u.cDoor.rgb * 0.02 + vec3f(0.002, 0.004, 0.005);
        let inCor = smoothstep(0.0, 0.4, dot(i.wp.xz, vec2f(0.5, -0.8660254)) - 2.45) * step(0.0, i.wp.x);
        col = mix(col, hz, f * inCor);
    }
    col += u.cEmergency.rgb * scatter(rd, dist, u.lampP.xyz) * 0.0075;
    col += u.cOverhead.rgb * scatter(rd, dist, u.overP.xyz) * 0.0018;
    col += u.cBeacon.rgb * scatter(rd, dist, u.beaconP.xyz) * 0.0022;
    col += u.cCorridor.rgb * u.corridor.x * scatter(rd, dist, u.corP.xyz) * 0.010;
    // Compressed so that the MSAA resolve averages edges evenly; post.wgsl undoes it.
    col = max(col, vec3f(0.0));
    return vec4f(col / (1.0 + max(col.r, max(col.g, col.b))), 1.0);
}

@fragment
fn fs(i: VOut) -> @location(0) vec4f { return shade(i); }

// Printed labels, blended just over the panels they are painted on.
@fragment
fn fs_decal(i: VOut) -> @location(0) vec4f {
    let a = textureSampleLevel(atlasTex, clampSmp, i.uv, 0.0).r;
    let nB = textureSampleLevel(noiseTex, repeatSmp, i.op.xy * 4.0 + i.op.z, 0.0).x;
    let b0 = i.b0 * i.b0 * 2.0; let b1 = i.b1 * i.b1 * 2.0; let b2 = i.b2 * i.b2 * 2.0;
    let light = b0.y * u.cEmergency.rgb + b0.z * u.cWindow.rgb + b0.w * u.cScreen.rgb + b1.x * u.cOverhead.rgb + b1.y * u.cBeacon.rgb + b1.z * u.cDoor.rgb
        + (b1.w * u.corridor.x + b2.x * u.corridor.y + b2.y * u.corridor.z + b2.z * u.corridor.w) * u.cCorridor.rgb + b2.w * u.cFan.rgb;
    let k = a * (0.45 + 0.55 * smoothstep(0.08, 0.32, nB)) * 0.92;
    return vec4f(i.alb.rgb * i.alb.rgb * light * k, k);
}
