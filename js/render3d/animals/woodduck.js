// Wood duck, hen and drake: one body, two coats, for the shared bird builder (sculpted-bird.js). Built by tools/woodduck-studio.
import levels from './woodduck-data.js';

const K = 0.0225, at = (x, h) => [(x - 690) * K, h * K]; // game units per reference pixel
const EYE = [923.6, 541.9, 52.2];
const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(1)}) / ${(b - pts[i][0]).toFixed(1)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
// A stripe through points [x, h, half width], as the distance outside it.
const stripe = pts => pts.slice(1).reduce((s, b, i) => `min(${s}, strip(q.xy, ${[...pts[i], ...b].map(v => v.toFixed(1)).join(', ')}))`, '999.0');
const rig = {
  tilt: 12 * Math.PI / 180, pivot: at(690, 240), hip: at(664, 128), neck: at(866, 385), mouth: [...at(1052, 463), 0],
  eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(680, 13), tip: 0.52, legTuck: 0.24, legLift: 34 * K, wingSpan: 593 * K, flap: 2, cocked: 1,
  sink: 178 * K, step: { lift: 26 * K, leg: 153 * K, swing: 0.5 },
  stretch: { root: at(852, 360), nape: at(866, 480), neck: [-25 * K, 62 * K], head: [50 * K, 130 * K], turn: 1.05, reach: 52 * K, hang: { root: at(816, 450), slope: 0.75, above: 400 * K, soft: 10 * K, by: 130 * K } }, footBack: 1.25,
  thighFlat: { from: at(585, 0)[0], to: at(770, 0)[0], x: at(676, 0)[0], y: 124 * K, along: 0.0009 / K, across: 0.0040 / K },
};
// The hen's crest is short and bushy: the drake's long tip drawn in towards the nape.
const henCrest = ([x, y, z]) => {
  const px = x / K + 690, h = y / K, on = ramp(816 - px, 0, 16) * ramp(h - Math.max(450 - 0.75 * (816 - px), 400), 0, 8), s = (815 - px) * 0.72 + (480 - h) * 0.69, back = Math.max(0, s - 12) * 0.42 * on;
  return [x + back * 0.72 * K, y + back * 0.69 * K, z * (1 + 0.12 * on)];
};
// Shared by both: where a pixel lies on the resting bird, the blue wing patch, the bill's outline and the eye.
const common = ink => `
varying vec3 birdP; varying vec4 birdF;
vec3 duckAt() { return vec3(birdP.x / ${K} + 690.0, birdP.y / ${K}, abs(birdP.z) / ${K}); }
#define EDGE(d) smoothstep(-soft, soft, d)
float strip(vec2 p, float ax, float ay, float aw, float bx, float by, float bw) { // distance outside a tapering stripe
  vec2 a = vec2(ax, ay), d = vec2(bx, by) - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
  return length(p - a - d * t) - mix(aw, bw, t);
}
vec3 duckWing(vec3 wing, vec3 blue, vec3 teal, vec3 silver, float fine, bool under) {
  float open = smoothstep(0.25, 0.6, birdF.w), u = birdF.x, v = birdF.y, id = (fine - 2.0) / 0.4;
  if (under) return wing;
  vec3 sheen = mix(blue, teal, 0.5 + 0.35 * sin(id * 21.0 + u * 4.0)), white = ${ink('#cfccc2')};
  if (fine < 2.5) {
    float w = max(fwidth(u), 0.012), inner = step(0.10, id) * step(id, 0.50);
    vec3 spread = mix(wing, sheen, inner * smoothstep(0.30, 0.42, u) * step(id, 0.42));
    spread = mix(spread, ${ink('#1c1d22')}, inner * smoothstep(0.84 - w, 0.84 + w, u));
    spread = mix(spread, white, inner * smoothstep(0.915 - w, 0.915 + w, u)); // the white back edge
    spread = mix(spread, silver, 0.75 * step(0.50, id) * smoothstep(0.35, 0.75, v)); // the long outer feathers, silvery along one side
    wing = mix(wing, spread, open);
  } else wing = mix(wing, sheen, 0.55 * open * smoothstep(0.62, 0.86, v) * (1.0 - smoothstep(0.55, 0.75, u)));
  if (fine > 2.5) wing *= mix(1.0, mix(0.62, 1.0, smoothstep(0.0, 0.4, v)), 1.0 - open); // (its front edge turns in under the breast feathers)
  // folded, the patch shows low on the wing, closed off behind by a slanting white line; the tips past it are silvery
  vec3 q = duckAt(); float shut = 1.0 - open, soft = max(1.6, length(fwidth(q.xy)) * 0.6);
  float past = (478.0 - q.x) * 0.76 - (q.y - 288.0) * 0.65; // how far behind the white line
  float low = 1.0 - smoothstep(278.0, 306.0, q.y + 0.10 * (q.x - 560.0));
  wing = mix(wing, sheen, 0.85 * shut * low * (1.0 - smoothstep(650.0, 720.0, q.x)) * step(past, 0.0));
  wing = mix(wing, silver, (0.08 + 0.46 * smoothstep(0.55, 0.85, v)) * shut * EDGE(past) * (1.0 - smoothstep(292.0, 310.0, q.y)));
  return mix(wing, white, shut * (1.0 - EDGE(abs(past) - 3.6)) * (1.0 - smoothstep(300.0, 306.0, q.y)));
}
float billEdge(vec3 q) { return min(q.x - (${line('q.y', [[480, 961], [492, 968], [510, 972], [525, 970], [536, 963]])}), (536.0 - 0.71 * (q.x - 963.0) - q.y) * 0.82 + 3.0 * max(q.x - 992.0, 0.0)); }
float gapeAt(float x) { return ${line('x', [[961, 488], [985, 477], [1010, 471], [1040, 465], [1058, 460]])}; }
vec3 duckEye(vec3 coat, vec3 q, vec3 iris, vec3 lid) {
  if (q.z < 20.0) return coat;
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)}); float d = length(e);
  coat = mix(coat, lid, 1.0 - smoothstep(13.8, 15.2, d));
  coat = mix(coat, vec3(0.012, 0.009, 0.008), 1.0 - smoothstep(12.2, 13.4, d));
  coat = mix(coat, iris, (1.0 - smoothstep(10.8, 12.0, d)) * smoothstep(6.4, 7.6, d));
  return mix(coat, vec3(0.85), 1.0 - smoothstep(1.7, 3.1, length(e - vec2(3.2, 4.4))));
}`;
const CROWN = stripe([[965, 536, 4.4], [955, 550, 4.2], [942, 563, 3.0], [925, 573, 1.6], [903, 579, 0.7], [876, 580, 0.6], [850, 575, 0.7], [828, 563, 1.0], [810, 545, 1.5], [795, 522, 1.9], [783, 497, 1.6], [776, 478, 0.8]]);
const NAPE = stripe([[878, 536, 0.8], [850, 526, 2.8], [830, 508, 3.6], [805, 480, 3.4], [785, 457, 2.6], [770, 437, 1.4]]);
const PRONGS = `min(${stripe([[891, 519, 6.5], [890, 498, 7.0], [895, 474, 9.0], [905, 454, 14.0]])}, ${stripe([[826, 478, 2.6], [831, 464, 4.6], [841, 452, 6.2], [858, 443, 8.0], [882, 440, 10.5], [915, 446, 13.0]])})`;
const drake = (ink, feathers) => common(ink) + `
vec3 drakeWing(vec3 base) {
  ${feathers('#30353a', '#383a32')}
  return base;
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z); vec3 q = duckAt();
  if (fine > 3.5) return mix(${ink('#2b2f29')}, ${ink('#23333a')}, 0.5 * smoothstep(0.2, 0.9, birdF.x)) * (1.0 - 0.25 * smoothstep(0.5, 1.0, abs(birdF.y))); // the tail
  if (fine > 1.5) {
    bool under = birdF.z < 0.0 && birdF.w > 0.5;
    if (under) return base * 1.7;
    vec3 wing = mix(drakeWing(base), base, 0.15);
    if (fine > 2.5) wing = mix(wing, ${ink('#2e3a33')}, 0.45 * (0.5 + 0.5 * sin(birdF.x * 21.0 + 2.0 * sin(birdF.y * 6.0))));
    return duckWing(wing, ${ink('#2a3354')}, ${ink('#27505f')}, ${ink('#84868a')}, fine, under);
  }
  if (q.y < 108.0 && base.r > base.b * 2.2) return base; // the feet
  float px = max(length(fwidth(q)), 0.001), soft = max(1.6, px * 0.7);
  float rag = 1.8 * sin(q.z * 0.13 + q.y * 0.11 + 1.7 * sin(q.y * 0.05)) + 1.3 * sin(q.y * 0.27 + q.z * 0.21);
  vec3 white = ${ink('#cbc7bb')}, black = ${ink('#1a1a1b')};
  // the flank: buff with the finest of waves, white below, dark back above
  vec3 flank = ${ink('#a08254')} * (1.0 + 0.05 * sin(q.x * 0.55 + 2.0 * sin(q.y * 0.07)) * clamp(1.5 / px, 0.0, 1.0));
  vec3 coat = mix(white, flank, smoothstep(-9.0, 9.0, q.y - 146.0 - 0.21 * (q.x - 580.0) + 2.0 * rag));
  // behind it: wine-red, then dark under and over the tail
  vec2 g = (q.xy - vec2(740.0, 158.0)) / vec2(196.0, 124.0); float f = length(g), rim = f * (1.0 - f) / max(length(g / vec2(196.0, 124.0)), 1e-4);
  if (q.x > 740.0) rim = 282.0 - q.y;
  vec3 stern = mix(${ink('#46222a')}, ${ink('#272a24')}, EDGE(442.0 + 0.25 * (q.y - 180.0) - q.x + rag));
  stern = mix(white, stern, EDGE(q.y - 160.0 - 0.18 * (q.x - 470.0) + 60.0 * smoothstep(470.0, 440.0, q.x) + rag));
  stern = mix(stern, ${ink('#33352b')}, smoothstep(0.72, 1.0, length((q.xy - vec2(515.0, 196.0)) / vec2(92.0, 74.0)) + 0.03 * rag)); // (the wine-red is a patch, dark all round above: seen under a raised wing)
  coat = mix(coat, stern, EDGE(-rim) * step(q.x, 800.0));
  // the long flank feathers, edged black and white
  float along = step(q.x, 790.0) * step(152.0, q.y), bars = abs(rim - 10.0) - 10.0, slim = 20.0 * smoothstep(690.0, 780.0, q.x); // (they taper away under the wing)
  coat = mix(coat, black, along * (1.0 - EDGE(bars - 6.0 + slim)));
  coat = mix(coat, white, along * (1.0 - EDGE(abs(rim - 8.0) - 4.2 + 0.5 * slim)));
  coat = mix(coat, white, along * (1.0 - EDGE(abs(rim - 20.5) - 2.2)) * smoothstep(560.0, 590.0, q.x) * (1.0 - smoothstep(660.0, 700.0, q.x)));
  coat = mix(coat, ${ink('#3a3a2f')}, EDGE(q.y - 330.0) * step(q.x, 830.0)); // the back
  // the breast: chestnut, neat white flecks that grow and run together into the white belly
  float front = q.x - (${line('q.y', [[150, 884], [225, 866], [350, 814], [380, 806], [410, 790]])}); // ahead of the bar's front edge
  vec3 chest = mix(${ink('#56302a')}, ${ink('#45292a')}, smoothstep(330.0, 400.0, q.y - 0.3 * (q.x - 860.0)));
  float turn = atan(q.z, q.x - 780.0), row = floor(q.y / 17.0), s = fract(turn * 7.6 + 0.5 * mod(row, 2.0)) - 0.5, t = fract(q.y / 17.0);
  float grow = smoothstep(380.0, 215.0, q.y), own = fract(sin(row * 12.99 + floor(turn * 7.6 + 0.5 * mod(row, 2.0)) * 78.23) * 437.5), fleck = (0.05 + 0.33 * grow) * (0.75 + 0.5 * own) * (1.0 - t) - abs(s) - 0.02, fw = max(px / 17.0, 0.03);
  float facing = (1.0 - smoothstep(0.55, 0.85, turn - 0.30 * grow)) * smoothstep(395.0, 340.0, q.y) * smoothstep(850.0, 885.0, q.x);
  chest = mix(chest, white, facing * mix(0.10 + 0.22 * grow, 0.92 * smoothstep(-fw, fw, fleck) * step(0.10, t), clamp(1.6 - px / 6.0, 0.0, 1.0)));
  chest = mix(chest, white, smoothstep(248.0, 200.0, q.y + rag - 0.10 * q.z));
  coat = mix(coat, chest, EDGE(front));
  // the white bar, then the black one behind it
  float bar = smoothstep(205.0, 222.0, q.y + rag) * (1.0 - smoothstep(346.0, 352.0, q.y)), taper = 1.0 - 0.45 * smoothstep(290.0, 350.0, q.y);
  coat = mix(coat, black, bar * EDGE(front + 40.0 * taper + 0.6 * rag) * (1.0 - EDGE(front + 15.0 * taper)));
  coat = mix(coat, white, bar * EDGE(front + 16.0 * taper + 0.4 * rag) * (1.0 - EDGE(front)));
  float up = q.y - 404.0 - 0.36 * (min(q.x, 915.0) - 830.0) + 0.6 * rag;
  if (q.x < 790.0 && q.y < 400.0 || up < -6.0) return coat;
  // the head: black, glossed green over the crown and crest and purple through the eye
  vec3 green = ${ink('#26402f')}, plum = ${ink('#33294a')}, dark = ${ink('#19181c')};
  float crown = ${CROWN}, nape = ${NAPE};
  vec3 head = mix(green, plum, 0.9 * (1.0 - smoothstep(0.0, 1.0, length((q.xy - vec2(860.0, 550.0)) / vec2(70.0, 28.0)))));
  head = mix(head, ${ink('#22303f')}, 0.55 * smoothstep(826.0, 782.0, q.x));
  float below = ${line('q.x', [[770, 437], [805, 480], [830, 508], [850, 526], [878, 536], [896, 530], [915, 518], [950, 524]])} - q.y; // under the crest's lower line and the eye
  vec3 cheek = mix(dark, mix(${ink('#213f38')}, plum, 1.0 - smoothstep(0.2, 1.1, length((q.xy - vec2(913.0, 500.0)) / vec2(38.0, 30.0)))), smoothstep(888.0, 894.0, q.x));
  head = mix(head, cheek, EDGE(below));
  float thin = clamp(1.8 / px, 0.35, 1.0); // (fine lines fade out with distance instead of breaking up)
  head = mix(head, white, thin * (1.0 - EDGE(crown)));
  head = mix(head, white, thin * (1.0 - EDGE(nape)));
  float throat = min(q.x - 893.0, ${line('q.x', [[893, 472], [915, 471], [940, 476], [960, 484]])} - q.y);
  head = mix(head, white, max(EDGE(throat), 1.0 - EDGE(${PRONGS} + 0.3 * rag)));
  coat = mix(coat, head, EDGE(up));
  // the bill: red, a yellow line round its base, white along the side, black ridge, tip and underside
  float edge = billEdge(q), gape = gapeAt(q.x), ridge = ${line('q.x', [[985, 512], [1000, 501], [1025, 482], [1045, 470], [1060, 462]])};
  vec3 b = mix(${ink('#9a4038')}, white, smoothstep(986.0, 1000.0, q.x + 0.5 * (q.y - 490.0)) * smoothstep(gape + 4.0, gape + 8.0, q.y));
  b = mix(b, ${ink('#26272a')}, max(smoothstep(-1.5, 1.5, q.y - ridge + 5.0) * smoothstep(984.0, 992.0, q.x) * (1.0 - smoothstep(9.0, 13.0, q.z)), smoothstep(1035.0, 1040.0, q.x + 0.35 * (q.y - 470.0))));
  b = mix(b, ${ink('#26272a')}, 1.0 - smoothstep(gape - 3.0, gape - 0.5, q.y));
  b = mix(b, vec3(0.02), 0.85 * (1.0 - smoothstep(0.7, 1.1, length((q.xy - vec2(999.0, 494.0)) / vec2(6.0, 2.8)))) * step(4.0, q.z)); // the nostril
  b = mix(b, ${ink('#b98a34')}, (1.0 - EDGE(edge - 5.5)) * step(gape, q.y));
  if (q.x > 955.0) coat = mix(coat, b, EDGE(edge) * step(452.0, q.y));
  return duckEye(coat, q, ${ink('#96291f')}, ${ink('#8f4033')});
}`;
const hen = (ink, feathers) => common(ink) + `
vec3 henWing(vec3 base) {
  ${feathers('#463e36', '#56483a')}
  return base;
}
// soft pale spots in staggered rows; they melt into the brown once too fine to draw
float henSpot(vec2 at, float size, float px) {
  float row = floor(at.y); vec2 c = vec2(fract(at.x + 0.5 * mod(row, 2.0) + 0.13 * sin(row * 5.3)) - 0.5, fract(at.y) - 0.5);
  float own = fract(sin(row * 12.99 + floor(at.x + 0.5 * mod(row, 2.0) + 0.13 * sin(row * 5.3)) * 78.23) * 437.5); c += vec2(own - 0.5, fract(own * 7.0) - 0.5) * 0.22; size *= 0.72 + 0.6 * own;
  return mix(0.24, (1.0 - smoothstep(size * 0.35, size + 0.12 + px, length(c * vec2(0.95 - 0.5 * c.x, 1.15)))) * (0.7 + 0.4 * own), 1.0 - smoothstep(0.25, 0.6, px));
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z); vec3 q = duckAt(), brown = ${ink('#62533f')}, buff = ${ink('#ab9c80')}, white = ${ink('#cbc7bb')};
  if (fine > 3.5) return ${ink('#443b30')} * (1.0 - 0.22 * smoothstep(0.5, 1.0, abs(birdF.y))); // the tail
  if (fine > 1.5) {
    bool under = birdF.z < 0.0 && birdF.w > 0.5;
    if (under) return base * 1.7;
    vec3 wing = mix(henWing(base), base, 0.1);
    return duckWing(wing, ${ink('#2a3450')}, ${ink('#2c4d5e')}, ${ink('#7d7a76')}, fine, under);
  }
  if (q.y < 108.0 && base.r > base.b * 2.2) return base * vec3(0.72, 0.78, 0.95); // the feet, duller than his
  float px = max(length(fwidth(q)), 0.001), soft = max(2.0, px * 0.7);
  float rag = 1.8 * sin(q.z * 0.13 + q.y * 0.11 + 1.7 * sin(q.y * 0.05)) + 1.3 * sin(q.y * 0.27 + q.z * 0.21);
  // flanks and breast spotted in rows, the belly white, the back plain
  float chest = smoothstep(800.0, 850.0, q.x), around = atan(q.z, q.y - 240.0) * 110.0;
  float spot = henSpot(vec2((q.x + 0.3 * q.y) / 31.0, around / 27.0), 0.32, px / 28.0);
  spot = mix(spot, henSpot(vec2(atan(q.z, q.x - 780.0) * 6.2, q.y / 20.0), 0.27, px / 20.0), chest);
  vec3 coat = mix(brown, buff, 0.80 * spot * smoothstep(400.0, 330.0, q.y));
  coat = mix(coat, ${ink('#4c4236')}, max(smoothstep(300.0, 335.0, q.y) * (1.0 - chest), smoothstep(520.0, 440.0, q.x)));
  coat = mix(coat, white, smoothstep(12.0, -12.0, q.y - 160.0 - 0.24 * (q.x - 600.0) * step(600.0, q.x) - 0.12 * (q.x - 600.0) * step(q.x, 600.0) + 2.5 * rag) * smoothstep(425.0, 465.0, q.x));
  float up = q.y - 390.0 - 0.3 * (min(q.x, 915.0) - 830.0);
  if (q.x < 790.0 && q.y < 400.0 || up < -30.0) return coat;
  // the head: grey-brown, a faint gloss on the crown, white throat and a white teardrop round the eye
  float streak = sin(q.x * 0.34 - q.y * 0.42 + 1.6 * sin(q.y * 0.07)) * clamp(1.4 / px, 0.0, 1.0);
  vec3 head = ${ink('#665c51')} * (1.0 + 0.07 * streak);
  head = mix(head, ${ink('#3d443a')}, 0.85 * smoothstep(-8.0, 12.0, q.y - (${line('q.x', [[780, 520], [830, 556], [880, 572], [930, 568], [975, 540]])})));
  head = mix(head, ${ink('#544a40')}, 0.7 * smoothstep(825.0, 785.0, q.x));
  float throat = min(min(q.x - 868.0 - 0.5 * (q.y - 440.0), ${line('q.x', [[868, 446], [890, 470], [925, 479], [960, 488]])} - q.y), q.y - 424.0 - 0.30 * (q.x - 900.0));
  head = mix(head, white, EDGE(throat + 1.5 * rag));
  float tear = ${stripe([[925, 541.5, 23.5], [900, 541, 15], [878, 536, 7], [848, 526, 1.0]])};
  head = mix(head, white, 1.0 - EDGE(tear + 0.4 * rag));
  coat = mix(coat, head, smoothstep(-30.0, 25.0, up));
  float edge = billEdge(q), gape = gapeAt(q.x);
  vec3 b = mix(${ink('#5b5d61')}, ${ink('#2c2d30')}, max(smoothstep(1040.0, 1048.0, q.x), 1.0 - smoothstep(gape - 3.0, gape, q.y)));
  b = mix(b, vec3(0.02), 0.85 * (1.0 - smoothstep(0.7, 1.1, length((q.xy - vec2(999.0, 494.0)) / vec2(6.0, 2.8)))) * step(4.0, q.z)); // the nostril
  if (q.x > 948.0) { coat = mix(coat, white, 0.8 * EDGE(edge + 5.0) * step(462.0, q.y)); coat = mix(coat, b, EDGE(edge) * step(452.0, q.y)); }
  return duckEye(coat, q, ${ink('#4a2a1a')}, ${ink('#8f8876')});
}`;
export const woodduck = { key: 'woodduck', levels, rig: { ...rig, trim: henCrest }, coat: hen };
export const woodduckDrake = { key: 'woodduck-drake', levels, rig, coat: drake };
