// Canada goose, a bird that only flies over (data/bird-passage.js): the numbers and coat the shared bird builder needs
// (sculpted-bird.js). Built by tools/canada_goose-studio.
import levels from './canada_goose-data.js';

const K = 0.052, at = (x, h) => [(x - 690) * K, h * K]; // game units per reference pixel
const EYE = [891, 628, 30.1], D = Math.PI / 180, deg = a => a.map(v => v * D);
export const canada_goose = {
  key: 'canada_goose', levels,
  rig: {
    tilt: 12 * D, pivot: at(690, 260), hip: at(668, 190), neck: at(806, 278), mouth: [...at(984, 584), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(657, 13), tip: 0.5, legTuck: 0.24, legLift: 76 * K, legIn: 0.35, wingSpan: 676 * K, flap: 2, tail: 0.03, skyward: true,
    footBack: 1.25, step: { lift: 26 * K, leg: 153 * K, swing: 0.5 },
    thighFlat: { from: at(578, 0)[0], to: at(770, 0)[0], x: at(668, 0)[0], y: 188 * K, along: 0.0012 / K, across: 0.0046 / K },
    // The neck: its middle line at rest (NECK_LINE in form.py, the same points), and which way each length of it points, in degrees up from
    // ahead as the world sees them: straight out in flight (fold), down to the ground (strike), stretched up on the alert.
    sneck: { line: [[806, 278], [822, 312], [838, 350], [849, 390], [847, 430], [841, 465], [836, 498], [836, 535], [842, 565], [858, 592]].map(p => at(...p)),
      fold: deg([48, 32, 20, 11, 5, 3, 2, 4, 9]), foldSkull: 0, strike: deg([40, 18, -4, -22, -36, -46, -54, -58, -56]), strikeSkull: -50 * D,
      alert: deg([65, 67, 78, 92, 98, 97, 93, 82, 68]), alertSkull: 0, toss: 0 },
  },
  // Adult: black neck and head with a white chinstrap; grey-brown back and wings with thin pale feather edges, darker flight feathers; pale
  // breast, softly barred flanks, white vent; a black rump and tail with a white U between. q is in side.png pixels, h above the soles.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
// rows of round-tipped feathers: x across, y along in feathers; the pale rim, 0 to 1, fading as a feather nears a pixel
float gooseRim(vec2 c, float px) {
  float row = floor(c.y), s = fract(c.x + row * 0.5) - 0.5, r = fract(c.y) - 0.80 + s * s * 1.8;
  return smoothstep(-0.16 - px, -0.02, r) * (1.0 - smoothstep(0.02, 0.10 + px, r)) * (1.0 - smoothstep(0.25, 0.7, px));
}
vec3 gooseWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w, folded = 1.0 - open;
  if (sheet > 3.5) { // the tail: black, the white U across its base
    float w = max(fwidth(along), 0.004), y = abs(birdP.z) / ${K};
    vec3 tail = ${ink('#1d1b1c')} * (1.0 - 0.25 * smoothstep(0.5, 1.0, abs(wide)));
    if (birdF.z < 0.0) tail *= mix(vec3(2.2, 1.8, 2.1), vec3(1.0), smoothstep(-0.9, 0.0, birdUp));
    return mix(tail, ${ink('#dedbd2')}, 1.0 - smoothstep(-w - 0.03, w + 0.03, along - 0.24 - 0.02 * sin(y * 0.55)));
  }
  if (birdF.z < 0.0 && open > 0.02) { // from below: grey-brown, the flight feathers a little darker
    if (sheet < 2.5) {
      float w = max(fwidth(wide), 0.001);
      base *= 1.0 - 0.25 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(wide))) * min(1.0, 0.25 / w);
    }
    base = mix(base * mix(vec3(3.4, 2.7, 3.2), vec3(2.4, 2.1, 2.1), smoothstep(-1.0, -0.5, birdUp)), base * 1.15, smoothstep(-0.55, 0.0, birdUp)); // (the underwing hangs in its own shade over green ground, as the eagle's)
    return mix(${ink('#5c5046')}, base, smoothstep(0.35, 0.95, open));
  }
  if (birdF.z < 0.0) return ${ink('#1f1a16')};
  if (sheet < 2.5) { // flight feathers: folded, the inner ones cover the rest and are as brown as the back
    float w = max(fwidth(wide), 0.001), id = (sheet - 2.0) / 0.4, inner = 1.0 - smoothstep(0.35, 0.65, id);
    base = mix(base, ${ink('#6a5d51')}, inner * mix(0.35, 0.85, folded));
    base *= 1.0 - 0.6 * folded * smoothstep(0.55, 0.8, id); // (folded, the long black tips: lit by open sky alone they shone grey)
    base *= 1.0 - 0.24 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(wide))) * min(1.0, 0.25 / w);
    return mix(base, base * 1.7, (0.30 + 0.35 * inner) * smoothstep(0.62, 0.95, wide) * min(1.0, 0.3 / w));
  }
  float many = 24.0, rows = wide * 7.0 + 0.2; // the coverts: neat rows, each feather thinly edged
  vec2 c = vec2(along * many, rows);
  float px = max(length(fwidth(vec2(along * many, wide * 7.0))), 0.001);
  base *= 1.0 - 0.10 * fract(rows) * (1.0 - smoothstep(0.3, 0.8, px)) + 0.05;
  return mix(base, ${ink('#a2937f')}, 0.20 * gooseRim(c, px) * smoothstep(0.06, 0.2, wide) * smoothstep(0.0, 0.06, along));
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return gooseWing(base);
  vec3 q = vec3(birdP.x / ${K} + 690.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), e = 0.8 + px * 0.6;
  if (q.y < 140.0 && base.r < 0.12) return base * mix(1.6, 1.0, smoothstep(-0.8, 0.0, birdUp)); // the feet
  if (q.y > 560.0) { // --- the head
    vec3 black = ${ink('#1b1a1c')};
    // the white chinstrap, from under the chin up behind the eye
    float back = q.x - 846.0 - 0.10 * abs(q.y - 606.0) - 0.6 * sin(q.y * 0.83) - 0.5 * sin(q.y * 0.37 + 1.0), front = 0.72 * (913.5 - q.x) - 0.69 * (q.y - 582.0) + 0.5 * sin((q.x + q.y) * 0.9), top = 634.5 - q.y - 0.12 * abs(q.x - 855.0), low = min(q.y - 566.0 - 0.20 * (878.0 - q.x), 0.85 * (q.x - 866.0) + 0.53 * (q.y - 570.0));
    float d = min(min(back, front), min(top, low)), corner = length(max(vec2(9.0) - vec2(back, top), 0.0)); // (its upper back corner is round)
    if (back < 9.0 && top < 9.0) d = min(d, 9.0 - corner);
    vec3 c = mix(black, ${ink('#ded9ce')}, smoothstep(-e, e, d));
    // the bill: black, its shape held by a soft sheen along the ridge
    float horn = smoothstep(-e, e, q.x - 920.0 - 0.32 * (q.y - 602.0) + 0.012 * (q.y - 602.0) * (q.y - 602.0));
    float gape = q.x < 940.0 ? mix(593.0, 589.5, clamp((q.x - 912.0) / 28.0, 0.0, 1.0)) : mix(589.5, 583.0, clamp((q.x - 940.0) / 46.0, 0.0, 1.0));
    vec3 bill = ${ink('#343337')} * (1.0 - 0.25 * smoothstep(1.0, -2.0, q.y - gape));
    bill = mix(bill, vec3(0.006), 0.85 * (1.0 - smoothstep(0.6, 1.5 + px * 0.4, abs(q.y - gape))));
    bill = mix(bill, vec3(0.004), 0.9 * step(2.0, q.z) * (1.0 - smoothstep(0.7, 1.15, length((mat2(0.94, 0.34, -0.34, 0.94) * (q.xy - vec2(946.0, 602.5))) / vec2(6.0, 2.3)))));
    c = mix(c, bill, horn);
    c = mix(c, vec3(0.006), 0.8 * (1.0 - horn) * step(q.x, 921.0) * smoothstep(909.0, 914.0, q.x) * (1.0 - smoothstep(0.6, 1.6, abs(q.y - 593.0)))); // the corner of the mouth
    vec2 o = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)}); float r = length(o);
    if (q.z > 14.0 && r < 14.0) {
      c = mix(c, ${ink('#4a443f')}, 0.7 * (1.0 - smoothstep(9.6, 10.8, r)));
      vec3 eye = mix(${ink('#1e130d')}, vec3(0.006, 0.005, 0.005), smoothstep(5.6, 4.6, r));
      c = mix(c, eye, 1.0 - smoothstep(8.2, 9.2, r));
      c = mix(c, vec3(0.75), 1.0 - smoothstep(1.3, 2.4, length(o - vec2(2.6, 3.6))));
    }
    return c;
  }
  // --- the body, by its own axis: tailward a, and toward the back d
  float a = -((q.x - 800.0) * 0.978 + (q.y - 304.0) * 0.208), d = -(q.x - 800.0) * 0.208 + (q.y - 304.0) * 0.978;
  float wave = sin(q.z * 0.13 + q.x * 0.05) + 0.6 * sin(q.z * 0.31 + 1.7);
  float around = atan(q.z, d + 30.0) * 90.0, high = smoothstep(10.0, 46.0, d - 0.18 * q.z); // (0 on the flank and belly, 1 on the back)
  // the back: brown, thinly edged rows
  vec2 lie = vec2(around / 15.0, a / 17.0 + 0.3 * sin(around * 0.05)); float lp = max(length(fwidth(vec2(around / 15.0, a / 17.0))), 0.001);
  vec3 brown = mix(${ink('#6b5e52')}, ${ink('#a2937f')}, 0.20 * gooseRim(lie, lp));
  // the flanks: soft upright bars, brown and buff, fainter toward the breast
  float t = (a + 0.10 * d + 2.2 * wave) / 15.0, tp = max(fwidth(a) / 15.0, 0.001), bar = mix(0.5 + 0.5 * cos(6.2832 * t), 0.5, smoothstep(0.25, 0.6, tp));
  float strong = smoothstep(-40.0, 150.0, a) * smoothstep(-92.0, -30.0, d);
  vec3 buff = mix(${ink('#cbc1b2')}, ${ink('#a19382')}, strong), side = mix(buff, ${ink('#6c5f52')}, bar * (0.07 + 0.62 * strong));
  vec3 c = mix(side, brown, high * smoothstep(-34.0, 14.0, a));
  // white behind the legs and under the tail
  float vent = smoothstep(-7.0, 7.0, a - 196.0 + 0.55 * (d + 60.0) + 4.0 * wave) * smoothstep(12.0, -4.0, d - 0.34 * max(a - 165.0, 0.0) - 2.0 * wave);
  c = mix(c, ${ink('#dbd8cf')}, vent);
  // the rump: black, ringed behind by white
  float rump = smoothstep(236.0, 290.0, a + 3.0 * wave) * smoothstep(6.0, 16.0, d);
  float u = length(vec2(max(a - 290.0, 0.0) / 72.0, q.z / 40.0)) + 0.02 * wave;
  c = mix(c, mix(${ink('#1f1c1c')}, ${ink('#dedbd2')}, smoothstep(0.94, 1.06, u)), rump * mix(1.0, smoothstep(250.0, 300.0, a), smoothstep(0.94, 1.06, u)));
  // the neck's black ends in a clean line above the breast
  if (q.x > 780.0) c = mix(c, ${ink('#1b1a1c')}, smoothstep(-e - 1.0, e + 1.0, q.y - 400.0 - 0.25 * (q.x - 812.0) + 1.3 * wave));
  return c;
}`,
};
