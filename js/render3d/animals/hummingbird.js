// Rufous hummingbird, both sexes: one body, two coats, for the shared bird builder (sculpted-bird.js). Built by tools/hummingbird-studio.
import levels from './hummingbird-data.js';

const K = 0.0105, SOLE = 34, at = (x, h) => [(x - 700) * K, (h - SOLE) * K]; // game units per reference pixel; SOLE: the ground's height in the picture
const EYE = [847.7, 485.7, 69.8], FEATHER_ID = 0.4, TILT = 42 * Math.PI / 180;
// a line through points, as shader code
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(1)}) / ${(b - pts[i][0]).toFixed(1)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
const rig = {
  tilt: TILT, pivot: at(690, 290), hip: at(662, 130), neck: at(792, 404), mouth: [...at(1130, 482), 0], cocked: true,
  eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(663, 42), tip: 0.62, legTuck: 0.3, legLift: 44 * K, wingSpan: 590 * K, flap: 2, tail: 0.08,
  thighFlat: { from: at(560, 0)[0], to: at(760, 0)[0], x: at(610, 0)[0], y: at(0, 126)[1], along: 0.0016 / K, across: 0.0050 / K },
  facing: true,
  // At a flower: the body hangs at pitch with the bill level, and the wings sweep forward and back in a level plane (sweep each way),
  // turning over at each end (attack: the blade's angle to the air), with a small rise and fall twice a stroke (eight) that draws the
  // figure of eight; straight: how far the swept-back wing opens out. beat: radians of stroke a second, in real time; most: in one frame.
  hover: { pitch: 0.80, sweep: 1.05, attack: 0.62, eight: 0.10, straight: 0.38, beat: 138, most: 2.35, blur: 0.5, billLength: 215 * K },
};
const coat = hen => (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdFace, birdBlur, birdTick;
vec3 hummerWing(vec3 base) {
  if (abs(birdF.z) > 2.5 && birdF.z > 0.0) base = mix(${ink(hen ? '#566a48' : '#9a5b38')}, ${ink(hen ? '#5f6546' : '#7d5f40')}, smoothstep(0.15, 0.75, birdF.y)) * (1.06 - 0.16 * birdF.y); // (each sex's own coverts, over the shared body's)
  ${feathers('#5b4e47', hen ? '#5d6b48' : '#8a6040')}
  return base;
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z);
  vec3 rust = ${ink(hen ? '#ab7650' : '#9a5b38')}, green = ${ink('#566a48')}, white = ${ink('#e6dfd2')};
  if (fine > 1.5) {
    float u = birdF.x, v = birdF.y; bool under = birdF.z < 0.0 && birdF.w > 0.5;
    // (beating at a flower, the blades thin to a haze toward their tips, its grain moving with the beat so that it never shows as a pattern)
    if (birdBlur > 0.01 && fine < 3.5) {
      float haze = birdBlur * (fine < 2.5 ? smoothstep(-0.1, 0.5, u) : 0.35 * smoothstep(0.35, 0.9, u));
      if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))) + birdTick) < haze) discard;
    }
    if (fine > 3.5) { // the tail: rust with a dark tip; hers is green above at the root, black, then white at the outer corners
      vec3 t = mix(rust, ${ink('#3c2f2a')}, ${hen ? 'smoothstep(0.42, 0.56, u)' : 'smoothstep(0.74, 0.92, u) * 0.85'});
      ${hen ? 't = mix(t, white, smoothstep(0.80, 0.86, u) * smoothstep(0.15, 0.21, abs(birdP.z))); t = birdF.z > 0.0 ? mix(green, t, smoothstep(0.10, 0.34, u)) : t;' : ''}
      return t * (birdF.z < 0.0 ? 1.7 : 1.0) * (1.0 - 0.18 * (1.0 - smoothstep(0.04, 0.12, abs(v))));
    }
    base = hummerWing(base);
    if (fine < 2.5) base = mix(base, ${hen ? 'green' : 'rust'}, (1.0 - birdF.w) * (1.0 - smoothstep(0.10, 0.42, u)) * (1.0 - smoothstep(0.10, 0.22, fine - 2.0))); // (folded, the inner feathers come out from under the back's)
    if (fine > 2.5) { // the coverts: the back's colour at the shoulder, a little green in the middle
      base = mix(base, ${hen ? 'green' : 'rust'}, (1.0 - smoothstep(0.20, 0.55, u)) * 0.75);
      ${hen ? '' : 'base = mix(base, green, 0.22 * smoothstep(0.35, 0.55, u) * (1.0 - smoothstep(0.62, 0.85, u)));'}
    }
    return under ? base * 1.5 : base;
  }
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K} + ${SOLE}.0, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), soft = max(2.0, px * 0.8);
  #define EDGE(d) smoothstep(-soft, soft, d)
  if (q.y < 90.0 && q.x > 600.0 && q.x < 740.0 && base.r < 0.12) return base; // (the bare legs)
  vec2 r = q.xy - vec2(760.0, 370.0); float ta = -(r.x * ${Math.cos(TILT).toFixed(4)} + r.y * ${Math.sin(TILT).toFixed(4)}), td = -r.x * ${Math.sin(TILT).toFixed(4)} + r.y * ${Math.cos(TILT).toFixed(4)};
  float fray = 5.0 * sin(ta * 0.11 + q.z * 0.05) + 3.0 * sin(ta * 0.23 + 1.7), row = td * 0.075 + 0.5 * sin(ta * 0.13), scale = clamp(9.0 / px, 0.0, 1.0);
  vec3 above = ${hen ? 'green * (0.94 + 0.10 * scale * sin(ta * 0.21 + row * 2.0) * sin(row * 3.0))' : 'mix(rust, green, 0.34 * smoothstep(52.0, 80.0, td) * (0.75 + 0.25 * scale * sin(ta * 0.21 + row * 2.0) * sin(row * 3.0)) * smoothstep(-60.0, 60.0, ta) * (1.0 - smoothstep(230.0, 330.0, ta)))'};
  vec3 c = rust;
  ${hen ? `c = mix(c, above, smoothstep(-12.0 - soft, 12.0 + soft, td - fray - (${line('ta', [[-120, 52], [0, 46], [120, 20], [260, 34], [400, 66]])})));` : 'c = above;'}
  // the white breast, narrowing under the belly, and the pale vent
  float pale = ${line('ta', [[-60, 60], [0, 52], [10, 45], [38, -5], [47, -50], [65, -108], [120, -130], [205, -134], [290, -118], [340, -45], [400, 14], [450, 24]])};
  c = mix(c, white, smoothstep(-11.0 - soft, 11.0 + soft, pale + fray - td));
  // the head: ${hen ? 'green crown, grey-buff cheek' : 'rust, its crown bronzed green'}
  float cheek = ${line('q.x', [[700, 400], [745, 399], [775, 405], [800, 415], [822, 430], [845, 443], [868, 451], [935, 463]])};
  // the throat, in rows of round scales: it lights up as it turns to the eye and goes dark turned away
  float low = ${line('q.x', [[738, 386], [760, 366], [800, 346], [840, 333], [870, 322]])} + 3.0 * sin(q.x * 0.22) * scale;
  float throat = EDGE(q.y - low) * EDGE(cheek + 2.0 * soft - q.y) * EDGE(q.x - 742.0);
  if (throat > 0.0) {
    float lines = q.y / 15.0, s = fract((q.x * 0.75 + q.z * 0.66) / 17.0 + 0.5 * floor(lines)) - 0.5, rim = fract(lines) - 1.6 * s * s, fineRow = clamp(5.0 / px - 0.3, 0.0, 1.0);
    ${hen ? `// (hers: whitish, with bronze flecks and a small red patch in the middle)
    float fleck = (1.0 - smoothstep(0.16, 0.30, length(vec2(s, fract(lines) - 0.5)))) * smoothstep(6.0, 20.0, q.z);
    vec3 t = mix(white, ${ink('#6d6a48')}, 0.62 * fleck * fineRow + 0.10 * (1.0 - fineRow));
    t = mix(t, ${ink('#b8472a')}, 0.8 * (1.0 - smoothstep(0.45, 1.0, length(vec2(q.z / 24.0, (q.y - 384.0) / 28.0)) + 0.5 * fineRow * (length(vec2(s, fract(lines) - 0.5)) - 0.3))));` : `float lit = smoothstep(0.10, 0.92, birdFace + 0.10 * (fract(lines) - 0.5) * fineRow);
    vec3 t = mix(${ink('#6e2219')}, ${ink('#c4331f')}, smoothstep(0.0, 0.62, lit)); t = mix(t, ${ink('#d8602c')}, smoothstep(0.74, 1.0, lit) * 0.6);
    t *= 1.0 - 0.26 * fineRow * smoothstep(0.62, 0.95, 1.0 - rim);`}
    c = mix(c, t, throat);
  }
  if (q.x > 690.0) {
    vec3 head = ${hen ? 'mix(mix(white, rust, 0.30) * (0.70 + 0.10 * scale * sin(q.x * 0.42 + q.y * 0.2) * sin(q.y * 0.36)), green, max(smoothstep(-16.0, 16.0, q.y - 474.0 - 0.10 * (848.0 - q.x)), smoothstep(-26.0, 14.0, 772.0 - q.x + 0.25 * (q.y - 430.0))))' : 'mix(rust, green * 1.05, 0.62 * smoothstep(505.0, 540.0, q.y + 0.05 * (q.x - 800.0)))'};
    c = mix(c, head, EDGE(q.y - cheek) * smoothstep(690.0, 712.0, q.x));
    c = mix(c, ${ink('#3a2a20')}, 0.55 * (1.0 - smoothstep(6.0, 16.0, abs(q.y - 480.0))) * smoothstep(862.0, 888.0, q.x)); // the dusky lores
  }
  c = mix(c, white, 0.85 * (1.0 - smoothstep(0.7, 1.05 + px * 0.05, length((q.xy - vec2(820.0, 490.0)) / vec2(10.0, 6.5)))) * step(30.0, q.z)); // the white fleck behind the eye
  // the bill and its closing line
  float bill = EDGE(q.x - 930.0 - 0.3 * abs(q.y - 481.0)) * step(455.0, q.y);
  c = mix(c, ${ink('#2c2927')}, bill);
  float gape = ${line('q.x', [[905, 474], [940, 478], [1000, 482], [1133, 482]])};
  c = mix(c, vec3(0.010, 0.008, 0.007), 0.6 * bill * (1.0 - smoothstep(0.6, 1.8 + px * 0.4, abs(q.y - gape))) * (1.0 - smoothstep(1110.0, 1125.0, q.x)));
  if (q.z > 32.0) { // the dark eye in a thin soft rim
    vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)}); float d = length(e);
    c = mix(c, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(17.6, 19.6, d));
    c = mix(c, vec3(0.045, 0.022, 0.012), smoothstep(9.0, 11.5, d) * (1.0 - smoothstep(13.5, 16.0, d)) * (1.0 - 0.6 * smoothstep(2.0, 12.0, e.y)));
    c = mix(c, vec3(0.85), 1.0 - smoothstep(2.8, 4.8, length(e - vec2(4.8, 6.6))));
  }
  return c;
}`;
export const hummingbird = { key: 'hummingbird', levels, rig, coat: coat(true) };
export const hummingbirdMale = { key: 'hummingbirdMale', levels, rig, coat: coat(false) };
