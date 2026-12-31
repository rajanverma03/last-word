// Bloom down and up samples, and the final grade.
struct P { a: vec4f, b: vec4f, c: vec4f }; // a: texel size xy, strength, time; b: vignette, chill, darkness, grain; c: x how badly the picture tears
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var glow: texture_2d<f32>;
@group(0) @binding(3) var smp: sampler;
struct O { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex
fn vs(@builtin(vertex_index) i: u32) -> O {
    let p = vec2f(select(-1.0, 3.0, i == 1u), select(-1.0, 3.0, i == 2u));
    var o: O; o.clip = vec4f(p, 0.0, 1.0); o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); return o;
}
fn s(uv: vec2f) -> vec3f { return textureSampleLevel(src, smp, uv, 0.0).rgb; }
fn open(c: vec3f) -> vec3f { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.03); }
@fragment
fn fs_down(i: O) -> @location(0) vec4f {
    let t = u.a.xy;
    let c = s(i.uv) * 0.25 + (s(i.uv + t * vec2f(-1.5, -0.5)) + s(i.uv + t * vec2f(0.5, -1.5)) + s(i.uv + t * vec2f(1.5, 0.5)) + s(i.uv + t * vec2f(-0.5, 1.5))) * 0.1875;
    // The first step reads the compressed scene, which also tames single bright pixels.
    return vec4f(mix(c, open(c), u.a.z), 1.0);
}
@fragment
fn fs_up(i: O) -> @location(0) vec4f {
    let t = u.a.xy;
    let c = (s(i.uv + t * vec2f(-1.0, 0.0)) + s(i.uv + t * vec2f(1.0, 0.0)) + s(i.uv + t * vec2f(0.0, -1.0)) + s(i.uv + t * vec2f(0.0, 1.0))) * 0.17
        + (s(i.uv + t * vec2f(-1.0, -1.0)) + s(i.uv + t * vec2f(1.0, -1.0)) + s(i.uv + t * vec2f(-1.0, 1.0)) + s(i.uv + t * vec2f(1.0, 1.0))) * 0.08;
    return vec4f(c * u.a.z, 1.0);
}
fn tone(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }
@fragment
fn fs_grade(i: O) -> @location(0) vec4f {
    // A fault pulls the colours apart toward the edges for a few frames.
    let pull = (i.uv - 0.5) * 0.010 * u.c.x;
    var c = open(s(i.uv));
    if (u.c.x > 0.02) { c = vec3f(open(s(i.uv + pull)).r, c.g, open(s(i.uv - pull)).b); }
    c += textureSampleLevel(glow, smp, i.uv, 0.0).rgb * u.a.z;
    let q = i.uv * 2.0 - 1.0; let r = dot(q * vec2f(0.82, 0.92), q * vec2f(0.82, 0.92));
    c *= 1.0 - u.b.x * smoothstep(0.35, 1.7, r);
    c = tone(c * 0.86 * (1.0 - u.b.z) * (1.0 - u.b.z));
    let l = dot(c, vec3f(0.25, 0.62, 0.13));
    c = mix(vec3f(l), c, 1.06 - 0.35 * u.b.y);
    c += vec3f(-0.004, 0.003, 0.007) * (1.0 - l);
    c = pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2));
    let g = fract(sin(dot(floor(i.clip.xy) + fract(u.a.w * 7.0) * 61.0, vec2f(12.9898, 78.233))) * 43758.5453);
    c += (g - 0.5) * u.b.w;
    return vec4f(c, 1.0);
}
