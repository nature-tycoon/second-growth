// Belted kingfisher, a female: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/kingfisher-studio.
import levels from './kingfisher-data.js';

const K = 0.0225, SOLE = 26, at = (x, h) => [(x - 700) * K, (h - SOLE) * K]; // game units per reference pixel; the ground's height in the reference
const EYE = [879.8, 463.4, 66.7];
// a line through points, as shader code: how high an edge runs at each x
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(1)}) / ${(b - pts[i][0]).toFixed(1)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
export const kingfisher = {
  key: 'kingfisher', levels,
  rig: {
    tilt: 32 * Math.PI / 180, pivot: at(690, 235), hip: at(670, 95), neck: at(815, 392), mouth: [...at(1092, 428), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(706, 39), tip: 0.74, legTuck: 0.38, legLift: 46 * K, wingSpan: 749 * K, flap: 2,
    crest: { root: at(850, 492), from: 492 * K, to: 600 * K, back: 0.42 },
  },
  // The cap, collar and bands with crisp feathered edges (the same lines as tools/kingfisher-studio/coat.py), white spots and
  // wing patch, the barred tail, the crest's feathers, the eye, the white spot before it and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 fisherWing(vec3 base) {
  ${feathers('#4a5866', '#5a6874')}
  return base;
}
// round white dots, one every whole number of 'along'; they melt into a faint shade once too fine to draw
float fisherDot(float along, float across, float size, float stretch) {
  float px = max(fwidth(along), 0.001), d = length(vec2(fract(along) - 0.5, across * stretch));
  return (1.0 - smoothstep(size - 0.06, size + 0.06 + px * 0.5, d)) * (1.0 - smoothstep(0.30, 0.60, px));
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z);
  vec3 white = ${ink('#d3d3ce')};
  if (fine > 1.5) {
    float u = birdF.x, v = birdF.y; bool under = birdF.z < 0.0 && birdF.w > 0.5;
    float flight = 1.0 - step(2.5, fine), tail = step(3.5, fine), id = (fine - 2.0) / 0.4;
    base = mix(fisherWing(base), base, 0.35);
    float shade = under ? 1.0 + 1.8 * step(fine, 3.5) : 1.0; // (the underwing is white; it hangs in its own shade)
    base *= shade;
    if (flight > 0.5) {
      // the white patch across the bases of the outer feathers, and small dots along the edges of the rest
      float flash = smoothstep(0.46, 0.56, id) * smoothstep(0.10, 0.16, u) * (1.0 - smoothstep(0.30, 0.38, u + 0.05 * sin(v * 9.0)));
      float dots = fisherDot(u * 7.0 + id * 2.0, v - 0.66, 0.15, 1.1) * smoothstep(0.30, 0.42, u) * (1.0 - smoothstep(0.80, 0.90, u));
      return mix(base, white * shade, max(flash * 0.92, dots * (under ? 0.3 : 0.55)));
    }
    if (tail > 0.5) { // fine white bars, broken by each feather's shaft, and a pale tip
      float bar = fisherDot(u * 7.0, abs(v) - 0.58, 0.13, 0.45) * smoothstep(0.16, 0.30, u);
      base *= 1.0 - 0.28 * smoothstep(0.2, 0.8, abs(v));
      return mix(base, white, max(0.58 * bar, 0.5 * smoothstep(0.95, 1.0, u)));
    }
    float row = floor(u * 7.0);
    return mix(base, white, 0.42 * fisherDot(u * 7.0, (v - 0.80 - 0.05 * sin(row * 2.4)) * 5.0, 0.11, 1.0) * (under ? 0.0 : 1.0));
  }
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K} + ${SOLE}.0, abs(birdP.z) / ${K});
  if (q.y < 84.0 && base.g < 0.18) return base; // the feet
  float px = max(length(fwidth(q)), 0.001), soft = max(3.0, px);
  #define EDGE(d) smoothstep(-soft, soft, d)
  float along0 = q.z * 0.8 + q.x * 0.6, rag = 2.2 * sin(along0 * 0.11 + 1.7 * sin(along0 * 0.047)) + 1.3 * sin(along0 * 0.29 + 2.1 * sin(along0 * 0.083)); // (feathered, never a regular saw)
  vec3 slate = ${ink('#5b6975')}, rust = ${ink('#885a42')};
  float td = (q.x - 800.0) * -0.5299 + (q.y - 385.0) * 0.8480; // up from the body's axis
  float down = (q.x - 800.0) * 0.8480 + (q.y - 385.0) * 0.5299; // along it, negative towards the tail
  vec3 coat = white * (1.0 - 0.06 * smoothstep(170.0, 90.0, q.y));
  // the rusty band, deep on the flank, narrow across the front
  float low = ${line('q.x', [[590, 172], [630, 116], [690, 118], [740, 150], [815, 176], [880, 180]])};
  float top = 208.0 + 92.0 * smoothstep(0.0, 1.0, (q.z - 34.0) / 66.0) + 200.0 * smoothstep(800.0, 750.0, q.x);
  coat = mix(coat, rust * (1.0 + 0.06 * sin(td * 0.07 + 1.6 * sin(q.x * 0.05))), EDGE(q.y - low + rag) * EDGE(top - q.y + rag) * smoothstep(-16.0, 16.0, down + 290.0 - 1.9 * max(td + 118.0, 0.0) - 0.6 * max(-118.0 - td, 0.0) + 5.0 * rag)); // (its rear end frays to a point)
  // the slate back, and the breast band that joins it, lowest in the middle
  float side = min(q.z / 96.0, 1.2), bib = EDGE(q.y - 238.0 - 70.0 * side * side + rag) * smoothstep(770.0, 790.0, q.x);
  float back = max(bib, EDGE(td + 44.0 + rag));
  coat = mix(coat, slate * (1.0 + 0.07 * sin(q.x * 0.09 + 1.9 * sin(q.y * 0.06)) * sin(q.y * 0.11 + q.z * 0.07)), back);
  // the white collar, then the slate cap above it with a short dark stroke down from the gape
  coat = mix(coat, white, EDGE(q.y - (${line('q.x', [[690, 380], [738, 365], [785, 353], [833, 348], [880, 334], [914, 322]])}) + 0.8 * rag));
  float cap = ${line('q.x', [[690, 404], [740, 414], [800, 408], [846, 398], [872, 388], [890, 400], [910, 414], [935, 422], [960, 430]])};
  float head = EDGE(q.y - cap + 0.7 * rag);
  coat = mix(coat, ${ink('#54626f')}, head);
  if (q.y < 380.0) return coat;
  // darker streaks along the crown and the crest's long feathers, running up and back
  float along = q.x + 0.62 * (q.y - 560.0), lane = along / 17.0 + 0.3 * sin(q.z * 0.11), up = smoothstep(486.0, 540.0, q.y), rear = smoothstep(790.0, 730.0, q.x) * smoothstep(425.0, 445.0, q.y) * (1.0 - up);
  float crest = max(up * (1.0 - smoothstep(0.12, 0.34, abs(fract(lane) - 0.5))), rear * (1.0 - smoothstep(0.12, 0.34, abs(fract((q.y + 0.35 * (q.x - 740.0)) / 15.0) - 0.5))));
  coat = mix(coat, coat * 0.55, 0.62 * crest * clamp(6.0 / px, 0.0, 1.0) * head);
  // a dusky line from the bill through the eye, and the small white spot in front of it
  float lore = (1.0 - smoothstep(0.45, 1.0, length((q.xy - vec2(912.0, 456.0)) / vec2(44.0, 17.0)))) * head;
  coat = mix(coat, ${ink('#242b35')}, 0.72 * lore);
  float spot = length((q.xy - vec2(926.0, 470.0) - vec2(0.0, 0.8) * sin(q.x * 0.35)) / vec2(11.0, 8.5));
  coat = mix(coat, white, (1.0 - smoothstep(0.80, 1.0 + px * 0.05, spot)) * smoothstep(14.0, 20.0, q.z));
  // the bill: near black, horn grey at its base below, with its closing line, nostril and a dull shine along the ridge
  float gape = ${line('q.x', [[894, 430], [1000, 429.5], [1080, 427.5], [1142, 425.5]])};
  float beak = max(smoothstep(954.0, 960.0, q.x - 0.35 * (q.y - 438.0)), smoothstep(996.0, 1002.0, q.x)) * step(395.0, q.y);
  vec3 horn = mix(${ink('#35373b')}, ${ink('#86878a')}, (1.0 - smoothstep(975.0, 1050.0, q.x)) * smoothstep(gape + 4.0, gape - 4.0, q.y));
  coat = mix(coat, horn * (1.0 + 0.45 * smoothstep(gape + 6.0, gape + 20.0, q.y)), beak);
  coat = mix(coat, vec3(0.006), 0.75 * smoothstep(894.0, 912.0, q.x) * (1.0 - smoothstep(0.8, 2.2 + px * 0.5, abs(q.y - gape))));
  coat = mix(coat, vec3(0.008), 0.8 * (1.0 - smoothstep(0.6, 1.0, length((q.xy - vec2(980.0, 455.0)) / vec2(9.0, 3.2)))));
  // the dark brown eye in a thin worn rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 40.0) {
    float d = length(e);
    coat = mix(coat, ${ink('#2a313b')}, 0.65 * (1.0 - smoothstep(18.0, 23.0, d)));
    float ball = 1.0 - smoothstep(14.4, 16.0, d);
    coat = mix(coat, vec3(0.010, 0.008, 0.007), 1.0 - smoothstep(15.2, 16.8, d));
    coat = mix(coat, vec3(0.046, 0.022, 0.012), ball * smoothstep(8.0, 10.2, d) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(12.2, 14.6, d)));
    coat = mix(coat, vec3(0.85), 1.0 - smoothstep(2.3, 4.2, length(e - vec2(4.4, 5.8))));
  }
  return coat;
}`,
};
