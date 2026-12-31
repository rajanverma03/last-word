// Dust in the air: small additive sprites lit by the nearest lamps.
struct D { vp: mat4x4f, eye: vec4f, right: vec4f, up: vec4f, warm: vec4f, cool: vec4f, lamp: vec4f, scr: vec4f };
@group(0) @binding(0) var<uniform> u: D;
struct O { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) c: vec3f };
fn h(n: f32) -> f32 { return fract(sin(n * 91.345) * 47453.5453); }
@vertex
fn vs(@location(0) seed: vec4f, @builtin(vertex_index) vi: u32) -> O {
    let q = vec2f(select(-1.0, 1.0, vi == 1u || vi == 2u || vi == 4u), select(-1.0, 1.0, vi == 2u || vi == 4u || vi == 5u));
    let t = u.eye.w;
    var p = vec3f(seed.x * 1.5, 0.85 + seed.y * 0.65, -0.55 - seed.z * 1.7);
    p += vec3f(sin(t * 0.11 + seed.w * 40.0) * 0.09, sin(t * 0.07 + seed.w * 77.0) * 0.07, cos(t * 0.09 + seed.w * 23.0) * 0.09);
    let size = 0.0009 + 0.0013 * h(seed.w * 9.0);
    var o: O;
    o.clip = u.vp * vec4f(p + (u.right.xyz * q.x + u.up.xyz * q.y) * size, 1.0);
    o.uv = q;
    let a = p - u.lamp.xyz; let b = p - u.scr.xyz;
    let tw = 0.5 + 0.5 * sin(t * 0.8 + seed.w * 120.0);
    o.c = (u.warm.rgb / (0.5 + dot(a, a)) * 0.5 + u.cool.rgb / (0.15 + dot(b, b)) * 0.06) * (0.4 + tw);
    // Nothing drifts across the words: hide dust seen in front of the screen.
    let hit = u.eye.xyz + (p - u.eye.xyz) * (u.scr.z - u.eye.z) / min(p.z - u.eye.z, -0.01);
    let off = max(abs(hit.x - u.scr.x) - u.scr.w, abs(hit.y - u.scr.y) - u.scr.w * 0.56);
    o.c *= smoothstep(0.0, 0.03, off);
    return o;
}
@fragment
fn fs(i: O) -> @location(0) vec4f {
    let r = dot(i.uv, i.uv);
    return vec4f(i.c * exp(-r * 3.5) * step(r, 1.0), 0.0);
}
