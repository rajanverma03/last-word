// What flies off when something happens: sparks from a key, embers in a long
// chain, steam from the terminal's valves. Each one is thrown once by room.as
// and then follows its own path here, so the script has nothing to move.
struct S { vp: mat4x4f, eye: vec4f, right: vec4f, up: vec4f, scr: vec4f }; // eye.w = time, scr = the middle of the screen and half its width
@group(0) @binding(0) var<uniform> u: S;
struct O { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) c: vec3f, @location(2) soft: f32 };
const FLOOR: f32 = 0.815; // the keyboard plate, where sparks bounce
@vertex
fn vs(@location(0) start: vec4f, @location(1) go: vec4f, @builtin(vertex_index) vi: u32) -> O {
    let q = vec2f(select(-1.0, 1.0, vi == 1u || vi == 2u || vi == 4u), select(-1.0, 1.0, vi == 2u || vi == 4u || vi == 5u));
    let kind = floor(go.w); let seed = fract(go.w); let t = u.eye.w - start.w;
    var o: O; o.uv = q; o.soft = 0.0; o.c = vec3f(0.0); o.clip = vec4f(2.0, 2.0, 2.0, 1.0);
    let life = select(select(0.42 + 0.50 * seed, 1.0 + 1.0 * seed, kind == 3.0), 1.1 + 0.9 * seed, kind == 2.0);
    if (t < 0.0 || t >= life || start.w <= 0.0) { return o; }
    let k = t / life;
    if (kind == 2.0) { // steam: slows down, spreads and thins out
        let p = start.xyz + go.xyz * (1.0 - exp(-t * 3.2)) / 3.2 + vec3f(sin(seed * 40.0 + t * 2.0) * 0.02 * t, 0.05 * t * t, 0.0);
        let size = 0.018 + 0.120 * sqrt(k);
        o.clip = u.vp * vec4f(p + (u.right.xyz * q.x + u.up.xyz * q.y) * size, 1.0);
        o.c = vec3f(0.42, 0.58, 0.58) * 0.13 * (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.16, k); o.soft = 1.0;
        return o;
    }
    let g = select(-3.4, -0.35, kind == 3.0);
    var p = start.xyz + go.xyz * t + vec3f(0.0, 0.5 * g * t * t, 0.0);
    var v = go.xyz + vec3f(0.0, g * t, 0.0);
    if (kind == 3.0) { p += vec3f(sin(t * 5.0 + seed * 50.0), 0.0, cos(t * 4.0 + seed * 30.0)) * 0.012 * t; }
    else if (p.y < FLOOR) { p.y = FLOOR + (FLOOR - p.y) * 0.45; v.y = -v.y * 0.45; }
    // Drawn as a short streak along its path, as the eye sees something fast.
    let toEye = normalize(u.eye.xyz - p); let along = normalize(v + vec3f(0.0, 0.0001, 0.0));
    let side = normalize(cross(along, toEye)); let wide = select(0.0017, 0.0022, kind == 3.0);
    let long = wide + length(v) * select(0.020, 0.006, kind == 3.0);
    o.clip = u.vp * vec4f(p + along * q.y * long + side * q.x * wide, 1.0);
    let hot = (1.0 - k) * (1.0 - k);
    var c = mix(vec3f(0.10, 0.75, 0.65), vec3f(0.85, 1.0, 0.95), hot);
    if (kind == 1.0) { c = mix(vec3f(0.9, 0.05, 0.02), vec3f(1.0, 0.55, 0.30), hot); }
    if (kind == 3.0) { c = mix(vec3f(0.8, 0.22, 0.03), vec3f(1.0, 0.70, 0.30), hot); }
    // The command comes first: in front of the screen a spark is only a glint.
    let hit = u.eye.xyz + (p - u.eye.xyz) * (u.scr.z - u.eye.z) / min(p.z - u.eye.z, -0.01);
    let off = max(abs(hit.x - u.scr.x) - u.scr.w, abs(hit.y - u.scr.y) - u.scr.w * 0.56);
    o.c = c * (0.9 + 4.6 * hot) * smoothstep(0.0, 0.085, t) * mix(0.16, 1.0, smoothstep(-0.02, 0.03, off));
    return o;
}
@fragment
fn fs(i: O) -> @location(0) vec4f {
    let r = dot(i.uv, i.uv);
    let a = select(exp(-r * 2.6), (1.0 - r) * (1.0 - r), i.soft > 0.5) * step(r, 1.0);
    return vec4f(i.c * a, 0.0);
}
