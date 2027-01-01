import { COAT_LIGHT, COAT_MAP } from './coat.js';
import { douglasCoat } from './douglas-coat.js';
import { applyCoyoteCoat } from './coyote-sculpt.js';
import { COYOTE_STEP, COYOTE_BODY, COYOTE_TAIL } from './coyote-gait.js';
// GPU animal animation; consumes geometry attributes and movement metadata.
import * as THREE from 'three';
import { SIAMANG_SWING_GLSL } from '../siamang-swing.js';
import { TOWNSEND_BLEND, TOWNSEND_COAT } from './townsend.js';
import { SETTLE, birdFeathers, birdLeg, birdBlend, birdFold, birdHover, birdNod, birdPose, ink } from './sculpted-bird.js';
import { FROG_VERTEX } from './sculpted-frog.js';
import { POND_TURTLE_BLEND, POND_TURTLE_COAT, POND_TURTLE_PADDLE } from './pond-turtle.js';
import { FISH_FINS } from './cutthroat.js';
import { RABBIT_MOTION, RABBIT_VERTEX, RABBIT_COAT } from './brush-rabbit.js';
import { HOWLER_JOINT_GLSL } from '../howler-motion.js';
import { ROAR_TILT } from '../howler-roar.js';
import { BEND as NECK_BEND, HEAD_IN, SPLAY, DIP_STRIDE } from './neck-dip.js';
import { LIE, COCK, FOLD_UP, FOLD_BACK } from './lie-pose.js';
import { rippleMap } from './ripple.js';
import { applyRaccoonCoat, RACCOON } from './raccoon-sculpt.js';
import { applyBeaverCoat } from './beaver-sculpt.js';
import { applyBearCoat } from './bear-sculpt.js';
import { BEAR_WALK } from './bear-gait.js';
import { BEAR_RUB, REAR } from './bear-rub.js';
import { BEAVER_SLAP, SLAP } from './tail-slap-pose.js';
import { TURTLE_BASK, BASK } from './bask-pose.js';
import { shakeFit, shakeGLSL, SHAKE_SLOT } from './water-shake.js';
import { OTTER_SLIDE, SLIDE } from './otter-slide.js';
import { cougarMaterial, COUGAR_SKIN } from './cougar.js';
import { applyBobcatCoat, BOBCAT_DIP } from './bobcat-sculpt.js';
import { ELK_SKIN, elkUniforms } from './elk.js';
import { EAR_FLAG } from './model-core.js';
import { turnGLSL } from '../stride.js';
import { bendGLSL } from './turn-bend.js';
import { EAR_BACK, EAR_FWD } from './ear-mood.js';
import { SHADE_VERTEX, SHADE_COAT } from './individual.js';
import { RACK_GLSL } from './rack-shape.js';
import { rakeTurns } from './antler-thrash.js';

// How the sun and sky light an animal (in place of three's plain Lambert): fur and feathers let
// the light wrap a little past the edge of the lit side and catch it as a soft rim where they turn
// away from the eye (uFur: 1 for fur and feathers, less for scales and skin); creases see less
// of the sky and a little less of the sun (vLight); eyes, and more faintly horns, hooves and noses,
// catch a highlight of the sun and a glint of the sky above (vShine 2 and 1); iridescent butterfly
// wings a violet-blue sheen (vShine 3).
const FAUNA_LIGHT = `
  varying vec3 vViewPosition;
  struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
  void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
    float dotNL = dot( geometryNormal, directLight.direction ), wrap = 0.3 * uFur;
    vec3 light = directLight.color * mix( 1.0, vLight, 0.6 );
    // (the rim is partly the hairs' own sheen, so even a black coat shows its outline against the light)
    float rim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.5 ) * saturate( dotNL + 0.5 ) * 0.55 * uFur;
    reflectedLight.directDiffuse += saturate( ( dotNL + wrap ) / ( 1.0 + wrap ) ) * light * BRDF_Lambert( material.diffuseColor );
    reflectedLight.directDiffuse += rim * light * BRDF_Lambert( mix( material.diffuseColor, vec3( 0.4 ), 0.3 ) );
    // On the side turned from the sun, a faint rim of the sky's own colour (the sky lights the
    // edge the eye looks across), so a brown body in green grass shows its outline at a glance.
    // It needs no sunlight (it shows in shade too); fainter at eye level and close up (uSkyRim).
    #if NUM_HEMI_LIGHTS > 0
      // (from above: an edge turned to the sky catches it, a belly turned to the ground doesn't)
      float skyUp = saturate( 0.25 + 0.75 * dot( geometryNormal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
      float skyEdge = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.5 ) * ( 1.0 - saturate( dotNL + 0.35 ) ) * skyUp;
      reflectedLight.directDiffuse += skyEdge * uSkyRim * hemisphereLights[ 0 ].skyColor * BRDF_Lambert( mix( material.diffuseColor, vec3( 0.55 ), 0.5 ) );
    #endif
    if ( vShine > 2.5 ) {
      // Iridescent scales (vShine 3: a purple emperor's upperside): structural colour, so a broad
      // violet-blue sheen near the mirror angle rather than a white glint; at other angles the wing
      // shows its own dark ground.
      vec3 halfway = normalize( directLight.direction + geometryViewDir );
      reflectedLight.directDiffuse += light * vec3( 0.2, 0.11, 0.5 ) * pow( saturate( dot( geometryNormal, halfway ) ), 12.0 ) * saturate( dotNL * 3.0 );
    } else if ( vShine > 0.5 ) {
      float eye = step( 1.5, vShine );
      vec3 halfway = normalize( directLight.direction + geometryViewDir );
      reflectedLight.directDiffuse += light * mix( 0.12, 0.7, eye ) * pow( saturate( dot( geometryNormal, halfway ) ), mix( 18.0, 70.0, eye ) ) * saturate( dotNL * 4.0 );
    }
  }
  void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
    reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ) * vLight;
    if ( vShine > 1.5 && vShine < 2.5 ) {
      vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
      reflectedLight.indirectDiffuse += irradiance * 0.12 * smoothstep( 0.55, 0.9, dot( reflect( -geometryViewDir, geometryNormal ), up ) );
    }
  }
  #define RE_Direct RE_Direct_Lambert
  #define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;

// Coat markings drawn per pixel (pixelCoat in model-core.js): each takes the paint coordinate u
// (along and round the body part), the model-space point p, the unmarked coat, and its coat's
// numbers (A, B) and colours. Edges are smoothed over about a pixel, and markings too fine for the
// screen fade to the coat's average tone rather than shimmer.
const COAT_GLSL = `
  float coatHash(vec3 v) { return fract(sin(dot(v, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  // 1 inside (d below r), 0 outside, over about a pixel
  float coatIn(float d, float r) { float w = fwidth(d) * 0.7 + 1e-5; return 1.0 - smoothstep(r - w, r + w, d); }
  // 1 while a cell of the grid g spans a few pixels, 0 once it shrinks below one
  float coatDetail(float g) { return 1.0 - smoothstep(0.25, 0.6, fwidth(g)); }
  // a jittered grid's nearest point in the cell grid: its offset, and the cell
  vec2 coatJitter(vec2 g, float jitter, out vec2 cell) { cell = floor(g); return g - cell - 0.5 - (vec2(coatHash(vec3(cell, 1.0)), coatHash(vec3(cell, 2.0))) - 0.5) * jitter; }
  // cellular pattern in 3D (cells in model-core.js): the gap between the two nearest cell points, and the nearest's hash
  vec2 coatCells(vec3 p, float size) {
    vec3 q = p / size, i = floor(q);
    float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
      vec3 k = i + vec3(float(a), float(b), float(c));
      float d = length(k + vec3(coatHash(k), coatHash(k.yzx), coatHash(k.zxy)) - q);
      if (d < d1) { d2 = d1; d1 = d; id = coatHash(k * vec3(1.3, 1.7, 2.1)); } else if (d < d2) d2 = d;
    }
    return vec2(d2 - d1, id);
  }
  // the cell grid round a body's axis: along it (cells of A.z) and round it (A.w per radian)
  vec2 coatAround(vec3 p, vec4 A) { return vec2(p.x / A.z, atan(p.z, p.y - A.x) * A.w); }
  // leopard and ocelot: rings broken into a few blotches round a warmer centre, under the belly line
  // (A: axis height, body depth, cell, cells per radian; B.x: ring width; B.y 1: the ocelot's chains)
  vec3 coatRosettes(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 g = coatAround(p, A), cell, dv;
    if (B.y > 0.5) {
      // ocelot: rows of long open links along the flanks, black-rimmed round a darker tawny middle and
      // joined end to end into chains (a missing link breaks one), pale lanes between the rows; two broken
      // dark lines along the spine; solid spots on the pale belly. Soft edges: fur, not paint.
      float y = (p.y - A.x) / A.y, a = atan(p.z, p.y - A.x), flank = smoothstep(-0.66, -0.5, y);
      // (each link kept inside its own cell, so no neighbour's edge cuts it; ends: none round the end caps,
      // where the rows all meet)
      vec2 h = vec2(g.x + floor(g.y) * 0.5, g.y);
      cell = floor(h); dv = h - cell - 0.5; dv.y -= (coatHash(vec3(cell, 2.0)) - 0.5) * 0.14; // (jittered up and down only: each link spans its cell's length)
      float id = coatHash(vec3(cell, 3.0)), ang = atan(dv.y, dv.x), ends = smoothstep(0.9, 0.78, u.x) * smoothstep(-0.97, -0.86, u.x);
      float link = step(0.14, id) * smoothstep(0.24, 0.4, abs(a)) * ends;
      float d = length(vec2(dv.x * 0.6, dv.y * 0.9)) / (1.0 + sin(ang * 4.0 + id * 9.0) * 0.07 + sin(ang * 7.0 + id * 3.0) * 0.04);
      float outer = 0.25 + id * 0.04, inner = outer - B.x * (0.85 + id * 0.3), w = fwidth(d) + 0.025;
      float open = step(0.55, coatHash(vec3(cell, 8.0))) * (1.0 - smoothstep(-0.5, -0.2, sin(ang * 2.0 + id * 11.0)));
      float body = smoothstep(outer + w, outer - w, d) * (1.0 - open), core = smoothstep(inner + w, inner - w, d);
      float spine = (1.0 - smoothstep(0.05, 0.09, abs(abs(a) - 0.17))) * smoothstep(-0.5, -0.2, sin(g.x * 2.4 + step(0.0, a) * 1.9));
      vec2 bc, bg = vec2(p.x, p.z) / (A.y * 0.36);
      float bd = length(coatJitter(bg, 0.5, bc)), spot = smoothstep(0.24, 0.16, bd) * step(0.2, coatHash(vec3(bc, 7.0))) * (1.0 - flank) * smoothstep(-1.3, -0.95, y);
      float detail = coatDetail(g.x);
      float ring = mix(0.26, max(max(max(body - core, 0.0) * link * flank, spine * flank * ends), spot * ends), detail), fill = mix(0.12, core * link * flank, detail);
      return mix(mix(base, mid, fill), dark, ring);
    }
    dv = coatJitter(g, 0.3, cell);
    float id = coatHash(vec3(cell, 3.0)), angle = atan(dv.y, dv.x), d = length(dv) / (1.0 + sin(angle * 5.0 + id * 8.0) * 0.16);
    float outer = 0.3 + id * 0.06, inner = outer - B.x, broken = smoothstep(-0.35, -0.15, sin(angle * 4.0 + id * 11.0));
    float detail = coatDetail(g.x), body = smoothstep(-0.6, -0.5, (p.y - A.x) / A.y);
    float ring = mix(0.25, (coatIn(d, outer) - coatIn(d, inner)) * broken, detail) * body, core = mix(0.1, coatIn(d, inner), detail) * body;
    return mix(mix(base, mid, core), dark, ring);
  }
  // jaguar: bigger, wavier rosettes, many with a central dot (A: axis height, body depth, cell, cells per radian)
  vec3 coatJaguar(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 g = coatAround(p, A), cell, dv = coatJitter(g, 0.35, cell);
    float id = coatHash(vec3(cell, 3.0)), angle = atan(dv.y, dv.x), d = length(dv) / (1.0 + sin(angle * 5.0 + id * 8.0) * 0.14);
    float broken = smoothstep(-0.9, -0.8, sin(angle * 3.0 + id * 8.0)), spot = coatIn(d, 0.075) * step(0.25, id);
    float detail = coatDetail(g.x), body = smoothstep(-0.53, -0.47, (p.y - A.x) / A.y);
    float ring = mix(0.33, max((coatIn(d, 0.39) - coatIn(d, 0.2)) * broken, spot), detail) * body;
    float core = mix(0.1, coatIn(d, 0.2) * (1.0 - spot), detail) * body;
    return mix(mix(base, mid, core), dark, ring);
  }
  // cheetah and leopard cat: solid round spots under the belly line (A as for rosettes; B.x: spot radius;
  // B.y: how low the spots reach, a share of the depth below the axis, 0 for the belly line; a fallow
  // deer's stop higher. B.z, B.w: a line along the flank at that height, that half width, in the spots'
  // colour along the middle of the body, the fallow's; B.w 0 for none)
  vec3 coatDots(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 g = coatAround(p, A), cell;
    float y = (p.y - A.x) / A.y, lo = B.y == 0.0 ? -0.55 : B.y;
    float d = length(coatJitter(g, 0.55, cell)), body = smoothstep(lo - 0.05, lo + 0.05, y);
    float spot = mix(3.14 * B.x * B.x, coatIn(d, B.x * (0.85 + coatHash(vec3(cell, 3.0)) * 0.3)), coatDetail(g.x)) * body;
    float line = B.w > 0.0 ? coatIn(abs(y - B.z), B.w) * smoothstep(0.55, 0.3, abs(u.x + 0.05)) * smoothstep(0.0, 0.3, abs(p.z) / A.y) : 0.0;
    return mix(base, dark, max(spot, line));
  }
  // a soft stroke from a to b (x, y side on), w half wide at a thinning to 0.55 w at b, fading out at b
  float coatStroke(vec2 q, vec2 a, vec2 b, float w) {
    vec2 ab = b - a; float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0), d = length(q - a - ab * t), ww = w * (1.0 - 0.45 * t), e = fwidth(d) + w * 0.35;
    return (1.0 - smoothstep(ww - e, ww + e, d)) * (1.0 - smoothstep(0.8, 1.0, t)) * smoothstep(0.0, 0.08, t);
  }
  // small solid spots scattered in 3D (heads and legs): the surface cuts spheres of varied depth (A: cell size)
  // (B.x 1: an ocelot's head, A.yzw its centre x, y and the body depth H: spots on the crown and the back
  // of the cheeks only, two black stripes back across each cheek from the eye, lines from the inner
  // corners of the eyes up over the forehead and the crown, a pair outside them from above the eyes;
  // places in H, feline's head and eyes for a spotted cat; B.yz the eye's place in H ahead of and above the centre,
  // B.w how much narrower the head is than the one the marks were placed on, model-pass-2 s4's OCELOT_HEAD)
  vec3 coatSpots(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec3 g = p / A.x, cell = floor(g);
    float d = length(g - cell - 0.5 - (vec3(coatHash(cell), coatHash(cell.yzx + 4.0), coatHash(cell.zxy + 9.0)) - 0.5) * 0.3);
    float spot = mix(0.12, coatIn(d, 0.36), coatDetail(g.x));
    if (B.x > 0.5) {
      vec3 q = vec3(p.x - A.y, p.y - A.z, abs(p.z) * max(B.w, 1.0)) / A.w;
      vec2 e = B.y > 0.0 ? B.yz : vec2(0.151, 0.092); float er = 0.045;
      float side = smoothstep(0.12, 0.17, q.z), f = smoothstep(e.x + 1.6 * er, -0.29, q.x), up = smoothstep(e.y - 0.4 * er, e.y + 0.6 * er, q.y);
      float m = side * max(coatStroke(q.xy, e + vec2(-1.1, -0.1) * er, vec2(-0.2, -0.04), 0.55 * er), coatStroke(q.xy, e + vec2(-0.4, -1.9) * er, vec2(-0.165, -0.22), 0.52 * er));
      float lw = 0.034, zIn = 0.13 - 0.062 * f, zOut = 0.218 - 0.062 * f;
      m = max(m, up * smoothstep(e.x + 3.8 * er, e.x + 2.8 * er, q.x) * (1.0 - smoothstep(lw * 0.35, lw * 0.6, abs(q.z - zIn))));
      m = max(m, up * smoothstep(e.y + 0.6 * er, e.y + 1.4 * er, q.y) * smoothstep(e.x, e.x - 0.8 * er, q.x) * (1.0 - smoothstep(lw * 0.35, lw * 0.6, abs(q.z - zOut))));
      spot *= smoothstep(e.x - 0.6 * er, e.x - 1.6 * er, q.x) * smoothstep(-0.3, -0.22, q.x) * 0.9;
      return mix(base, dark, max(spot, m * 0.9));
    }
    return mix(base, dark, spot);
  }
  // clouded leopard: black-rimmed blotches with darker fills between pale lanes, a few spots on the belly (A: cell size)
  vec3 coatClouds(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 c = coatCells(p, A.x);
    float gap = c.x, id = c.y, detail = coatDetail(p.x / A.x * 4.0);
    float on = step(0.12, id) * (1.0 - coatIn(gap, 0.08)), rim = on * coatIn(gap, 0.2 + id * 0.08), fill = on - rim;
    vec3 flank = mix(mix(base, base * (0.6 + id * 0.15), fill), dark, rim);
    vec3 under = mix(base, dark, (1.0 - coatIn(gap, 0.42)) * step(0.4, id));
    return mix(mix(base, dark * 0.5 + base * 0.4, 0.5), mix(under, flank, smoothstep(-0.63, -0.57, u.y)), detail);
  }
  // zebra: bands round the body, bending into chevrons over the rump; mid is the belly (A: belly line)
  vec3 coatZebra(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float a = abs(atan(u.z, u.y)), rump = min(u.x + 0.35, 0.0) * a * 6.0;
    float band = sin(u.x * 24.0 + rump + a * 1.2 + sin(a * 4.0 + u.x * 7.0) * 0.35);
    float stripe = mix(0.45, 1.0 - coatIn(band, 0.15), coatDetail(u.x * 24.0 / 6.283));
    return mix(mid, mix(base, dark, stripe), smoothstep(A.x - 0.02, A.x + 0.02, u.y));
  }
  // giraffe: patches warm to dark between pale lanes, above pale lower legs; mid is the warm patch (A: leg length, body depth)
  vec3 coatGiraffe(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 c = coatCells(p, A.y * 0.3);
    float marked = mix(0.75, 1.0 - coatIn(c.x, 0.12 + sin(p.y / A.y * 8.0) * 0.025), coatDetail(p.y / (A.y * 0.3) * 3.0));
    return mix(base, mix(mid, dark, c.y * 0.7), marked * smoothstep(A.x * 0.69, A.x * 0.71, p.y));
  }
  // 1 where v is above t, over about a pixel
  float coatOver(float v, float t) { return 1.0 - coatIn(v, t); }
  // tiger: narrow wavy stripes running down from the spine, many doubled into loops, tapering out
  // toward the belly, and a dark line along the spine (A: scale, axis height, stripe spacing, in the
  // builder's units)
  vec3 coatTiger(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float x = p.x / A.x, a = atan(abs(p.z / A.x) * 1.12, p.y / A.x - A.y); // (0 along the spine, pi under the belly)
    float ph = x / A.z + 0.45 * sin(a * 1.7 + x * 0.19) + 0.1 * sin(a * 5.1 + x * 0.7);
    float i = floor(ph), f = ph - i - 0.5, g = coatHash(vec3(i, 7.0, 1.0));
    float taper = 1.0 - smoothstep(1.2 + g * 0.6, 2.45 + g * 0.3, a), w = 0.19 * (0.75 + g * 0.5) * (0.4 + 0.6 * taper);
    float run = a * 1.3 + g * 5.0, cut = fract(run); // (a few broken off, tapering to the break)
    float whole = 1.0 - step(0.7, a) * step(coatHash(vec3(i, floor(run), 4.0)), 0.1) * smoothstep(0.0, 0.2, cut) * (1.0 - smoothstep(0.8, 1.0, cut));
    float gap = step(0.58, g) * 0.15 * smoothstep(0.45, 0.9, a) * (1.0 - smoothstep(1.5, 2.1, a)); // doubled: splitting into a loop below the spine
    float stripe = coatIn(abs(abs(f) - gap), w * mix(1.0, 0.55, smoothstep(0.03, 0.07, gap))) * smoothstep(0.0, 0.12, taper) * whole;
    stripe = mix(0.4 * w * taper, stripe, coatDetail(ph));
    return mix(mix(base, dark, coatIn(a, 0.14) * 0.35), dark, stripe);
  }
  // a tiger's legs: bars across the outside, none on the pale inside (A: scale, the leg's distance from the midline)
  vec3 coatTigerLegs(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float y = p.y / A.x, x = p.x / A.x, inner = (1.0 - smoothstep(-1.8, -0.6, abs(p.z / A.x) - A.y)) * smoothstep(3.0, 9.0, y);
    float ph = y / 2.1 + sin(x * 0.9) * 0.3 + x * 0.12, i = floor(ph);
    float bar = coatIn(abs(ph - i - 0.5), 0.14 * (0.7 + coatHash(vec3(i, A.y, 3.0)) * 0.6) * smoothstep(4.5, 8.0, y)) * step(0.2, coatHash(vec3(i, floor(x * 0.5), 5.0)));
    return mix(base, dark, mix(0.1, bar, coatDetail(ph)) * (1.0 - smoothstep(0.35, 0.55, inner)) * step(4.5, y));
  }
  // a tiger's face: bold stripes on the cheeks, marks on the forehead and down the nape (A: scale,
  // the head's enlargement, the skull's centre)
  vec3 coatTigerHead(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float qx = (p.x / A.x - 22.0) / A.y + 22.0 - A.z, qy = (p.y / A.x - 21.4) / A.y, az = abs(p.z / A.x) / A.y;
    if (qy < -2.3 && qx > -2.2) return base; // (the white chin and throat)
    float on = az > 2.4 && qy < 0.3 && qx > -2.6 ? coatOver(sin((qx * 0.75 - qy * 1.1) * 1.9 + 0.6), 0.42) * step(qx, 2.6) * step(-2.2, qy)
      : qy > 1.0 && qx > -1.6 && qy < 4.4 && az > 0.3 ? coatOver(sin(qy * 3.4 + az * 1.3 - qx * 0.45), 0.72)
      : qx < -1.2 ? coatOver(sin(qx * 2.9 + az * 0.9 + sin(qy) * 0.6), 0.78) : 0.0;
    return mix(base, dark, on);
  }
  // rings along a tail (or a tube, or across a sphere: u.x runs -1..1 along it) (A: rings along it,
  // their half width, its growth along it, where they start; B: where they end, where a solid
  // tip starts, and up to where along it they skip the underside below u.y = B.z)
  // (A.x below 0: a spotted cat's tail, -A.x rows of spots round it that join into rings by A.w along it,
  // a jaguar's, leopard's or ocelot's: four spots a row, each row turned its own way, a few missing near the root)
  vec3 coatRings(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float t = u.x * 0.5 + 0.5, q = t * abs(A.x), w = A.y + t * A.z;
    if (A.x < 0.0) {
      float row = floor(q), ar = (atan(u.z, u.y) / 6.2832 + 0.5) * 4.0 + coatHash(vec3(row, 3.0, 7.0));
      float join = smoothstep(A.w - 0.25, A.w, t), arc = mix(0.26, 0.95, join);
      vec2 d = vec2(abs(fract(q) - 0.5) / w, abs(fract(ar) - 0.5) / arc);
      float spot = coatIn(max(d.x, d.y) * 0.5 + length(d) * 0.5, 1.0) * max(join, step(0.2, coatHash(vec3(row, floor(ar), 5.0))));
      spot = mix(w * (0.4 + 0.6 * join), spot, coatDetail(q)) * coatIn(t, B.x) * max(coatOver(u.y, B.z), step(B.w, t));
      return mix(base, dark, max(spot, coatOver(t, B.y)));
    }
    float ring = mix(2.0 * w, coatIn(abs(fract(q) - 0.5), w), coatDetail(q)) * coatOver(t, A.w) * coatIn(t, B.x);
    ring *= max(coatOver(u.y, B.z), step(B.w, t));
    return mix(base, dark, max(ring, coatOver(t, B.y)));
  }
  // dark stripes along the back, at angles round the body from the spine (u from a body ellipsoid or
  // loft): a chipmunk (A, B.xy: three dark stripes, centre and half width; B.zw: one pale one, in mid)
  vec3 coatLines(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float a = abs(atan(u.z, u.y)), back = coatOver(u.x, -0.85) * coatIn(u.x, 0.7) * coatOver(u.y, -0.1);
    float d = max(max(coatIn(abs(a - A.x), A.y), coatIn(abs(a - A.z), A.w)), coatIn(abs(a - B.x), B.y));
    return mix(mix(base, mid, coatIn(abs(a - B.z), B.w) * back), dark, d * back);
  }
  // a band along the flank, with the pale belly below it, laid out in model space round the body
  // (gazelle, impala) (A: axis height, body depth, half the body's length, how far below the belly
  // line the legs start; B: the band's lower and upper edge, as a fraction of the depth, and its
  // ends along the body)
  vec3 coatFlank(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float y = (p.y - A.x) / A.y, x = p.x / A.z, body = coatOver(y, A.w);
    float band = coatOver(y, B.x) * coatIn(y, B.y) * coatOver(x, B.z) * coatIn(x, B.w);
    return mix(mix(base, mid, coatIn(y, B.x) * body), dark, band);
  }
  // a lizard (model-pass s7), in model space so the marks run on from body to neck, tail and legs, over a
  // pale belly (u.y, each part's own up). A: band spacing, spot cell, 1 on the legs (spots only, no
  // bands round them), where the head's fine specks begin. B.x the pattern: 0 rows of pale spots across the back with a few scattered (the
  // Nile monitor), 1 rows of pale eye-rings (the water monitor), each with solid pale bands on the tail
  // (behind B.y); 2 soft dark bands behind B.y (the spiny-tailed iguana's from the shoulders, the green iguana's on its tail), B.z how dark. dark: the marks, mid: the belly.
  vec3 coatMonitor(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float q = p.x / A.x + sin(p.z / A.x * 2.0) * 0.12, row = abs(fract(q) - 0.5), legs = A.z;
    float tail = smoothstep(B.y + A.x * 0.3, B.y - A.x * 0.3, p.x), back = coatOver(u.y, -0.3), mark;
    if (B.x > 1.5) {
      float band = 1.0 - smoothstep(0.12, 0.24, row);
      mark = mix(0.3, band, coatDetail(q)) * coatOver(u.y, -0.45) * (1.0 - legs) * tail * B.z;
    } else {
      vec3 g = p / A.y, cell = floor(g);
      float d = length(g - cell - 0.5 - (vec3(coatHash(cell), coatHash(cell.yzx + 4.0), coatHash(cell.zxy + 9.0)) - 0.5) * 0.3), h = coatHash(cell * 1.7);
      float spot = coatIn(d, 0.32), ring = spot - coatIn(d, 0.17);
      float rows = coatIn(row, 0.26) * (B.x > 0.5 ? ring : spot) * step(0.2, h) + spot * step(0.72, h) * (1.0 - B.x);
      float body = mix(rows, coatIn(row, 0.1), tail) * (1.0 - legs) + spot * step(0.5, h) * legs;
      body = mix(body, coatIn(d, 0.16) * step(0.35, h), smoothstep(A.w - A.x * 0.15, A.w + A.x * 0.15, p.x)); // (the head ahead of A.w: fine pale specks)
      mark = mix(0.15, body, coatDetail(g.x)) * back;
    }
    return mix(mix(base, dark, mark), mid, coatIn(u.y, -0.5));
  }
  // snakes (A.x: which; A.yzw: the belly; B.xyz: the back; mid: the light markings): the garter
  // snake's stripes and red checks (0), the python's net (1), the boa's saddles (2), the rat snake's
  // blotches (3), the anaconda's spots and eyespots (4). Drawn from u (along the body, round it), so
  // the markings follow the curve; they fade to the vertex colours (the same markings, coarser) when
  // too small to see.
  float snakeBlotch(float t, float angle, float count, float center, float spread, float offset) {
    float q = t * count + offset, cell = floor(q), jitter = (coatHash(vec3(cell, count, 3.0)) - 0.5) * 0.14;
    float dx = (q - cell - 0.5 - jitter) / (0.32 + coatHash(vec3(cell, 5.0, count)) * 0.08);
    return dx * dx + pow((angle - center) / spread, 2.0);
  }
  vec3 coatSnake(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float t = u.x * 0.5 + 0.5, angle = atan(u.z, u.y), a = abs(angle), kind = A.x;
    vec3 belly = A.yzw, back = B.xyz, c = back;
    if (t < 0.092) { // the head: a stripe down the middle, a dark line back from the eye
      if (kind < 0.5) c = mix(c, mid, coatIn(a, 0.18));
      else if (kind < 2.5) c = mix(c, dark, coatIn(a, 0.13) * step(0.018, t));
      c = mix(c, dark, coatOver(a, 1.0) * coatIn(a, 1.4) * step(0.034, t));
      c = mix(c, belly, (1.0 - smoothstep(-0.58, -0.15, u.y)) * 0.45);
    } else {
      if (kind < 0.5) { // three unbroken yellow stripes over red flank checks
        float q = floor(t * 40.0 + floor(a * 4.0) * 0.5);
        c = mix(c, dark, step(0.55, a) * step(a, 1.65) * step(mod(q, 2.0), 0.5));
        c = mix(c, mid, max(coatIn(a, 0.17), coatIn(abs(a - 1.82), 0.13)));
      } else if (kind < 1.5) {
        float q = t * 15.0 + sin(t * 31.0) * 0.13;
        float net = min(abs(sin(3.14159 * (q + angle * 1.65))), abs(sin(3.14159 * (q - angle * 1.65))));
        c = mix(mix(mix(back, belly, step(1.1, a) * coatOver(net, 0.67)), mid, coatIn(net, 0.39)), dark, coatIn(net, 0.19));
      } else if (kind < 2.5) { // (the saddles turn rust toward the tail)
        float dx = abs(fract(t * 12.0) - 0.5), saddle = dx / (0.20 + 0.17 * smoothstep(0.15, 1.2, a)) + pow(a / 1.65, 4.0), side = snakeBlotch(t, a, 12.0, 1.78, 0.34, 0.5);
        c = mix(mix(back, dark, max(coatIn(saddle, 1.22), coatIn(side, 1.0))), t > 0.77 ? vec3(0.191, 0.07, 0.036) : mid, coatIn(saddle, 1.0));
      } else if (kind < 3.5) { // (dark is also the ground colour)
        float saddle = snakeBlotch(t, angle, 14.0, 0.0, 1.05, 0.0), side = snakeBlotch(t, a, 14.0, 1.55, 0.35, 0.5);
        c = mix(dark, mid, max(coatIn(saddle, 1.0), coatIn(side, 1.0)));
      } else {
        float spot = min(snakeBlotch(t, angle, 13.0, 0.72, 0.48, 0.0), snakeBlotch(t, angle, 13.0, -0.72, 0.48, 0.42));
        float eye = snakeBlotch(t, a, 13.0, 1.75, 0.27, 0.35);
        c = mix(mix(mix(back, mid, coatIn(eye, 1.3)), belly, coatIn(eye, 0.48)), mid, coatIn(spot, 1.0));
      }
      c = mix(c, belly, (1.0 - smoothstep(-0.58, -0.2, u.y)) * 0.45) * (0.97 + 0.03 * cos(t * 260.0 + floor(angle * 9.0) * 3.14159));
    }
    c = mix(c, belly * (0.95 + 0.05 * abs(sin(t * 220.0))), coatIn(u.y, -0.58)); // (pale belly scutes)
    return mix(base, c, coatDetail(t * 13.0));
  }
  // stripes across one coordinate, where a sine of it rises over a threshold: a barred owl's wings, a
  // hawk's tail bars, a bluegill's flank bars (A.x: which, 0 u.x, 1 u.y, 2 |u.z|; A.y: times 2 pi per
  // unit; A.z: phase; A.w: the threshold; B.x: how strongly they mark; B.y: none below this u.y)
  vec3 coatBars(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float q = (A.x < 0.5 ? u.x : A.x < 1.5 ? u.y : abs(u.z)) * A.y + A.z;
    float bar = mix(acos(A.w) / 3.14159, coatOver(sin(q), A.w), coatDetail(q / 6.283));
    return mix(base, dark, bar * B.x * coatOver(u.y, B.y));
  }
  // a barred owl's front: bars across the upper breast, streaks down the belly (A.x 0: a level
  // songbird's, a cuckoo's bars; A.x 1: an upright owl's body, whose u.x runs up it and u.y < 0 is
  // its breast: a collar of brown bars round the neck and upper breast, long broken brown streaks
  // spaced down the pale belly, and pale bars across the brown back, in mid)
  vec3 coatBarred(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    if (A.x > 0.5) {
      float qc = u.x * 56.0, collar = smoothstep(0.22, 0.34, u.x);
      float bars = collar * mix(0.36, smoothstep(0.15, 0.6, sin(qc)), coatDetail(qc / 6.283));
      float qs = u.z * 8.0, lane = floor(qs + 0.5), off = coatHash(vec3(lane, 2.0, 5.0));
      float run = fract(u.x * 1.6 + off), taper = sin(run * 3.14159) * step(run, 0.999);
      float streak = mix(0.25, 1.0 - smoothstep(0.1, 0.19, abs(qs - lane) / max(taper, 0.05)), coatDetail(qs / 6.283)) * step(0.25, off);
      float belly = (1.0 - collar) * smoothstep(0.2, -0.1, u.y) * smoothstep(-0.85, -0.6, u.x);
      // (the back: rows of soft pale spots, each row offset half a spot from the next)
      vec2 gb = vec2(u.x * 7.0, 0.0); gb.y = u.z * 4.5 + floor(gb.x) * 0.5;
      vec2 fb = (fract(gb) - 0.5) * vec2(1.5, 0.8); float db = length(fb), eb = fwidth(db) + 0.04;
      float back = smoothstep(-0.05, 0.3, u.y) * (1.0 - collar * 0.6);
      float pale = back * mix(0.15, 1.0 - smoothstep(0.24 - eb, 0.24 + eb, db), coatDetail(gb.x));
      return mix(mix(base, dark, max(bars, streak * belly)), mid, pale * 0.55);
    }
    float q = u.y > -0.12 ? u.y * 24.0 : u.z * 25.0;
    float bar = mix(0.39, coatOver(sin(q), 0.35), coatDetail(q / 6.283));
    return mix(base, dark, bar * coatOver(u.x, 0.05) * coatIn(u.y, 0.35));
  }
  // a hen's plumage: offset rows of feathers, each a little lighter or darker than the next, with a
  // dark centre and a pale tip toward the tail (A.x: 1 on a wing, where only the coverts are
  // mottled, not the flight feathers)
  vec3 coatMottled(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 g = vec2(u.x * 12.0, atan(u.z, u.y) * 4.5);
    g.x += floor(g.y) * 0.5;
    vec2 cell = floor(g), f = g - cell - 0.5 - (vec2(coatHash(vec3(cell, 3.0)), coatHash(vec3(cell, 5.0))) - 0.5) * 0.2;
    float centre = coatIn(length(vec2(f.x * 0.8 - 0.06, f.y * 1.5)), 0.24), tip = coatOver(length(vec2(f.x - 0.1, f.y * 0.9)), 0.48) * coatIn(f.x, -0.1);
    float tone = mix(0.92, (0.93 + coatHash(vec3(cell, 4.0)) * 0.1) * mix(1.0, 0.62, centre) + 0.16 * tip, coatDetail(g.x) * coatDetail(g.y));
    // (on a body, fading out toward the breast's and the tail's points, where the rows all meet)
    float zone = A.x > 0.5 ? coatOver(u.x, -0.08 + abs(u.z) * 0.12) * coatIn(abs(u.z), 0.72) : 1.0 - smoothstep(0.82, 0.97, abs(u.x));
    return base * mix(1.0, tone, zone);
  }
  // a drake's body in blocks: the breast ahead of u.x = A.x in mid, freckled in dark unless A.z is 1
  // (cells of 1 / A.y, a fraction A.z of them plain), and the stern behind u.x = A.w in B.rgb
  vec3 coatDuck(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec3 g = u * A.y, cell = floor(g);
    float d = length(g - cell - 0.5 - (vec3(coatHash(cell), coatHash(cell.yzx + 4.0), coatHash(cell.zxy + 9.0)) - 0.5) * 0.4);
    float fleck = mix(0.12 * (1.0 - A.z), coatIn(d, 0.33) * step(A.z, coatHash(cell * 1.7)), coatDetail(g.x));
    return mix(mix(base, mix(mid, dark, fleck), coatOver(u.x, A.x)), B.rgb, coatIn(u.x, A.w));
  }
  // a cellular pattern in 2D (cells of 1): the gap between the two nearest cell points, and the
  // nearest's hash; a third the work of coatCells
  vec2 coatCells2(vec2 q) {
    vec2 i = floor(q), nearest = i;
    float d1 = 9.0, d2 = 9.0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
      vec2 k = i + vec2(float(a), float(b)), h = fract(sin(dot(k, vec2(127.1, 311.7))) * vec2(43758.5453, 22578.1459)); // (one sine for both)
      float d = length(k + h - q);
      if (d < d1) { d2 = d1; d1 = d; nearest = k; } else if (d < d2) d2 = d;
    }
    return vec2(d2 - d1, coatHash(vec3(nearest, 5.0)));
  }
  // plates: a tortoise's or turtle's shell, a sea turtle's scaly skin, cells A.x across in model
  // space with seams A.w wide in dark. A shell (A.y: its radius) lays them out flat over the dome, seen
  // from above (a stereographic projection of u, which keeps their shapes; as big as the 3D cells look
  // cut by a surface), skin in 3D (A.y 0). Each
  // plate's tone runs B.z + B.x * (its hash) toward mid; B.y: 1 streaks radiating from the shell's
  // middle (a sea turtle), 2 dark flecks near the seams (a leopard tortoise)
  vec3 coatScutes(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    vec2 c = A.y > 0.0 ? coatCells2(normalize(u).xz / (1.0 + normalize(u).y) * 1.2 * A.y / A.x) : coatCells(p, A.x);
    float detail = coatDetail(p.x / A.x * 3.0);
    vec3 plate = mix(base, mid, B.z + c.y * B.x);
    if (B.y > 1.5) {
      vec3 g = p / (A.x * 0.1), cell = floor(g);
      float d = length(g - cell - 0.5 - (vec3(coatHash(cell), coatHash(cell.yzx + 4.0), coatHash(cell.zxy + 9.0)) - 0.5) * 0.3);
      plate = mix(plate, mix(dark, base, 0.35), mix(0.1, coatIn(d, 0.35) * step(0.45, coatHash(cell * 1.3)), coatDetail(g.x)) * coatIn(c.x, 0.3));
    } else if (B.y > 0.5) {
      float r = atan(p.z, p.x) * 18.0, ray = step(0.62, coatHash(vec3(floor(r + 0.5), c.y * 7.0, 2.0)));
      plate = mix(plate, mix(base, mid, 0.5), mix(0.38, ray, coatDetail(r)));
    }
    return mix(mix(mix(base, mid, B.z + 0.5 * B.x), dark, A.w * 1.5), mix(plate, dark, coatIn(c.x, A.w)), detail); // (too small to draw: the plates' average tone)
  }
  // fish, by u (u.x -1 tail .. 1 nose, u.yz round the body; A.x: which): 0 spots in dark (A.y: 1 for a
  // coho's, evenly spread; 2 a sea trout's round dots, most above the lateral line), 2 a clownfish's bands (mid, edged in dark), 3 the humphead's squiggles on
  // its face (mid), 4 the blue tang's palette (dark), 5 a stripe along the flank (dark; A.y: 0 a bass's
  // ragged band, 1 a thin line, 2 widening toward the tail), 6 the hawkfish's checks (mid), 7 the
  // parrotfish's scales edged in mid, 8 a blacktip's pale flank band (mid), 9 a pangolin's armour (below). (Flank bars: coatBars.)
  vec3 coatFish(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float t = (1.0 - u.x) * 0.5, ang = atan(u.z, u.y), a = abs(ang), kind = A.x;
    if (kind > 8.5) {
      // a pangolin's scales (model-pass-2 s6): staggered rows of broad plates, each row's free rear
      // edges lying over the row behind. u.x counts rows back from the nose (tube's along), A.y plates
      // per radian round (a whole number round the body, so the rows meet underneath). The top plate is
      // the frontmost one covering the point; it brightens toward its free edge, which is pale (mid), and
      // the plate ahead casts a dark line just behind its edge (dark). Too small to draw: their average.
      float sx = u.x, sa = ang * A.y, f = floor(sx), lx = 0.5, d = 1.0, id = 0.5, r = f;
      for (int k = 0; k < 2; k++) {
        float q = f + float(k), off = mod(q, 2.0) * 0.5, j = floor(sa - off + 0.5);
        float dd = length(vec2((sx - q) / 0.85, (sa - off - j) / 0.6));
        if (dd < 1.0) { r = q; d = dd; lx = (sx - q) / 0.85; id = coatHash(vec3(q, j, 5.0)); break; }
      }
      float po = mod(r - 1.0, 2.0) * 0.5, pj = floor(sa - po + 0.5), dp = length(vec2((sx - r + 1.0) / 0.85, (sa - po - pj) / 0.6));
      vec3 plate = base * (0.74 + 0.36 * smoothstep(-0.7, 0.85, lx)) * (0.88 + 0.24 * id);
      plate = mix(plate, mid, 0.32 * smoothstep(0.72, 0.97, d) * smoothstep(0.05, 0.45, lx));
      plate = mix(plate, dark, 0.6 * (1.0 - smoothstep(1.0, 1.16, dp)));
      return mix(base * 0.86, plate, coatDetail(sx) * coatDetail(sa));
    }
    if (kind < 0.5) {
      vec2 g = vec2(u.x * 13.0, ang * 3.2), cell = floor(g);
      float dens = A.y > 0.5 ? 0.95 : 0.96 - t * 0.1, on = step((dens - 0.86) * 7.0, coatHash(vec3(cell, 7.0)));
      vec2 d = g - cell - 0.5 - (vec2(coatHash(vec3(cell, 1.0)), coatHash(vec3(cell, 2.0))) - 0.5) * 0.5;
      if (A.y > 1.5) { // a sea trout's (model-pass-3 s5, Cole: "no X's at all; real sea trout have dots"): round
        // black dots, many over the back and upper flank, thinning out just below the lateral line, none on the belly
        float many = mix(0.1, 0.55, smoothstep(-0.3, 0.15, u.y)), spot = step(1.0 - many, coatHash(vec3(cell, 7.0)));
        return mix(base, dark, mix(0.07, coatIn(length(vec2(d.x, d.y * 0.85)), 0.19) * spot, coatDetail(g.x)) * coatOver(u.y, -0.42));
      }
      return mix(base, dark, mix(0.08, coatIn(length(vec2(d.x, d.y * 0.8)), 0.2) * on, coatDetail(g.x)) * coatOver(u.y, -0.35));
    }
    if (kind < 2.5) {
      float e = min(min(abs(t - 0.2), abs(t - 0.5)) - 0.055, abs(t - 0.86) - 0.035);
      return mix(mix(base, dark, coatIn(e, 0.02)), mid, coatIn(e, 0.0));
    }
    if (kind < 3.5) {
      float q = u.x * 30.0 + ang * 2.0;
      return mix(base, mid, mix(0.26, coatOver(abs(sin(q)), 0.92), coatDetail(q / 3.1416)) * coatOver(u.y, -0.3) * coatIn(t, 0.35));
    }
    if (kind < 4.5) {
      float band = coatOver(t, 0.16) * coatIn(t, 0.92) * coatOver(a, 0.55) * coatIn(a, 1.6 - (t - 0.16) * 0.7);
      return mix(base, dark, band * (1.0 - coatOver(t, 0.38) * coatIn(t, 0.7) * coatIn(a, 1.05)));
    }
    if (kind < 5.5) {
      float w = A.y < 0.5 ? 0.12 + 0.06 * sin(u.x * 19.0) * sin(u.x * 7.0 + 1.0) : A.y < 1.5 ? 0.045 : 0.04 + t * 0.17;
      return mix(base, dark, coatIn(abs(u.y - 0.04), w) * coatOver(t, 0.12));
    }
    if (kind < 6.5) {
      vec2 g = vec2(u.x * 9.0, ang * 2.6), d = abs(fract(g + 0.4) - 0.5); // (distance from each line's middle)
      return mix(base, mid, mix(0.36, max(coatIn(d.x, 0.1), coatIn(d.y, 0.1)), coatDetail(g.x)) * coatOver(u.y, -0.75));
    }
    if (kind < 7.5) {
      float sx = u.x * 16.0, sa = ang * 7.0 + floor(sx) * 0.5; // (offset rows, like real scales)
      float d = length(vec2(fract(sx) - 0.5, (fract(sa) - 0.5) * 0.9));
      return mix(base, mid, 0.55 * mix(0.45, coatOver(d, 0.42), coatDetail(sx)) * coatOver(u.y, -0.6));
    }
    return mix(base, mid, 0.6 * coatIn(abs(u.y + 0.02 - u.x * 0.12), 0.07) * coatOver(u.x, -0.45) * coatIn(u.x, 0.1));
  }
  // the threadfin butterflyfish, in model space (A: size, body axis height, white.rg; B: white.b,
  // yellow): a black bar through the eye, chevrons of fine lines (mid) over the white flank, a yellow rear
  vec3 coatButterfly(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float bx = p.x / A.x, by = (p.y - A.y) / A.x;
    float q = (by > 0.02 - bx * 0.3 ? bx + by * 1.1 : bx - by * 1.1) * 32.0;
    vec3 c = mix(vec3(A.zw, B.x), mid, mix(0.29, coatOver(abs(sin(q)), 0.9), coatDetail(q / 3.1416)) * coatIn(bx, 0.19));
    c = mix(c, B.yzw, coatIn(bx - by * 0.25, -0.19));
    return mix(c, dark, coatOver(bx, 0.19) * coatIn(bx, 0.255) * coatOver(by, -0.2));
  }
  // the Moorish idol, in model space (A: size, body axis height, white.rg; B: white.b, orange): two
  // broad black bands (dark), yellow (mid) on the tail stock and low behind the first band, an orange
  // saddle over the snout
  vec3 coatIdol(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float bx = p.x / A.x, by = (p.y - A.y) / A.x;
    vec3 c = mix(vec3(A.zw, B.x), mid, max(coatIn(bx, -0.27), coatIn(by, -0.06 - (bx + 0.12) * 0.5) * coatIn(bx, 0.07)));
    c = mix(c, dark, max(coatOver(bx, 0.07) * coatIn(bx, 0.21), coatOver(bx, -0.27) * coatIn(bx, -0.12)));
    return mix(c, B.yzw, coatOver(bx, 0.25) * coatIn(bx, 0.32) * coatOver(by, -0.01 + (bx - 0.25) * 0.6));
  }
  // a crocodilian's armour: rows of scutes (dark) across and along the back, over a pale belly (B.rgb)
  // (A: length, body axis height, 1 for a gharial's dark crossbands (mid), 1 on the tail, ringed by
  // the model's x and its angle round the tail, where the body uses u)
  vec3 coatCaiman(vec3 u, vec3 p, vec3 base, vec4 A, vec4 B, vec3 dark, vec3 mid) {
    float along = p.x / (A.x * 0.27) * 30.0, ring = (A.w > 0.5 ? atan(p.z, p.y - A.y) : atan(u.z, u.y)) * 6.0;
    float belly = A.w > 0.5 ? 0.0 : coatIn(u.y, -0.35);
    float scute = mix(0.32, max(coatIn(abs(sin(along)), 0.3), coatIn(abs(sin(ring)), 0.25)), coatDetail(along / 3.1416)) * (1.0 - belly);
    float q = p.x * 6.2832 / (A.x * 0.075), band = mix(0.35, coatOver(sin(q), 0.45), coatDetail(q / 6.2832));
    vec3 c = mix(mix(base, dark, scute), B.rgb, belly);
    return mix(c, mid, 0.75 * A.z * band * coatIn(p.x, A.x * 0.2) * coatOver(p.y, A.y - A.x * 0.02));
  }
`;
const COAT_FN = {
  rosettes: 'coatRosettes', jaguar: 'coatJaguar', spots: 'coatSpots', dots: 'coatDots', clouds: 'coatClouds', zebra: 'coatZebra', giraffe: 'coatGiraffe',
  tiger: 'coatTiger', tigerLegs: 'coatTigerLegs', tigerHead: 'coatTigerHead', rings: 'coatRings', lines: 'coatLines', flank: 'coatFlank', snake: 'coatSnake', monitor: 'coatMonitor',
  bars: 'coatBars', barred: 'coatBarred', mottled: 'coatMottled', duck: 'coatDuck', scutes: 'coatScutes', fish: 'coatFish', butterfly: 'coatButterfly', idol: 'coatIdol', caiman: 'coatCaiman',
};

// The sky rim's strength, one value for every animal (scene.js sets it by the view: full at play
// zoom, fainter zoomed in and at eye level, where an animal is big enough to read without it).
export const skyRim = { value: 2.4 };

// ---------------------------------------------------------------- material with the animation shader
export function faunaMaterial(motion, geo, sharedCarcass) {
  // A continuous hide bridges the torso and limbs even after each has shrunk to a line.
  // Only these rigs need a cutout. Keep discard out of the other animal programs.
  const shake = shakeFit(motion);
  const hide = motion.elk || motion.cougarSkin || motion.bearReady || motion.otterReady ||
    motion.coyoteSkin || motion.beaverSkin || motion.raccoonSkin || motion.bobcatSkin;
  const skinEdge = hide ? 'varying float vSkinLeft;\n' : '';
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (geo?.userData.coyoteLevel) applyCoyoteCoat(mat,geo);
  if (geo?.userData.otterLevel) rippleMap(mat, geo);
  if (geo?.userData.raccoonLevel) applyRaccoonCoat(mat, geo);
  if (geo?.userData.beaverLevel) applyBeaverCoat(mat, geo);
  if (geo?.userData.bearLevel) applyBearCoat(mat, geo);
  if (geo?.userData.bobcatLevel) applyBobcatCoat(mat, geo);
  mat.defaultAttributeValues = { aSwing: [0, 0, 0], aSwingN: [0, 1, 0], aEar: [0, 0, 0, 0] }; // (aEar: a pool without ears, or a portrait, holds them still)
  const u = {
    uPrimate: { value: motion.primate ?? 0 }, uLength: { value: motion.len || 1 },
    uBird: { value: motion.bird ?? 0 }, uWingSpan: { value: motion.wingSpan ?? 1 }, uWingRoot: { value: motion.wingRoot ?? 0 },
    uStride: { value: motion.stride ?? 0 }, uLeg: { value: motion.leg }, uBob: { value: motion.bob }, uTail: { value: motion.tail }, uTailFlag: { value: motion.tailFlag ?? 0 }, uFlap: { value: motion.flap },
    uHead: { value: motion.head ?? 0.9 },
    uTurnTrunk: { value: new THREE.Vector4(...(motion.turnRig?.trunk || [0, 0, 0, 0])) }, uTurnNeck: { value: new THREE.Vector4(...(motion.turnRig?.neck || [0, 0, 0, 0])) },
    uDipA: { value: new THREE.Vector4(...(motion.dip ? [...motion.dip.base, ...motion.dip.poll] : [0, 0, 0, 0])) },
    uDipB: { value: new THREE.Vector4(...(motion.dip ? [motion.dip.turn, motion.dip.tuck, motion.dip.stretch, motion.dip.band] : [0, 0, 0, 0])) },
    uDipC: { value: new THREE.Vector4(...(motion.dip ? [...motion.dip.split, motion.dip.top, motion.dip.pitch] : [0, 0, 0, 0])) },
    uDipD: { value: new THREE.Vector4(...(motion.dip ? [...motion.dip.hip, SPLAY, DIP_STRIDE] : [0, 0, 0, 0])) }, uWave: { value: motion.wave }, uWaveK: { value: motion.waveK }, uWaveHead: { value: motion.waveHead }, uWaveLen: { value: motion.waveLen },
    uVerticalWave: { value: motion.verticalWave ?? 0 }, uWaveMin: { value: motion.waveMin ?? 0.25 }, uWavePow: { value: motion.wavePow ?? 1 }, uWaveRest: { value: motion.waveRest ?? .35 }, uTongue: { value: motion.tongue ?? 0 }, uTongueNod: { value: new THREE.Vector4(...(motion.tongueNod ? [...motion.tongueNod, 1] : [0, 0, 0, 0])) }, uBend: { value: motion.bend ?? 0 },
    uSlither: { value: motion.slither?.amp ?? 0 }, uSlitherLen: { value: motion.slither?.len ?? 1 }, uSlitherNose: { value: motion.slither?.nose ?? 0 }, uSlitherBody: { value: motion.slither?.body ?? 1 },
    uFur: { value: motion.fur ?? 1 }, uSkyRim: skyRim,
    // (a bird afloat: the point on its waterline it turns about, actors-fly.js dabblePose)
    uFloatAt: { value: new THREE.Vector3(motion.center?.x ?? 0, motion.sink ?? 0, 0) },
  };
  const coats = motion.coats?.length ? motion.coats : null;
  if (coats) Object.assign(u, {
    uCoatA: { value: coats.map(c => new THREE.Vector4(...[0, 1, 2, 3].map(i => c.params[i] ?? 0))) },
    uCoatB: { value: coats.map(c => new THREE.Vector4(...[4, 5, 6, 7].map(i => c.params[i] ?? 0))) },
    uCoatDark: { value: coats.map(c => new THREE.Vector3(c.dark.r, c.dark.g, c.dark.b)) },
    uCoatMid: { value: coats.map(c => new THREE.Vector3(c.mid.r, c.mid.g, c.mid.b)) },
  });
  // A kill's anatomy (render3d/carcass-decay.js carcassAnatomy), filled in the first time one of
  // this kind is drawn as a carcass: torso (spine height, belly height), each leg's hip and foot,
  // and the neck to the snout tip, so the flesh can be drawn pulling back onto the bones.
  const carcass = mat.userData.carcass = sharedCarcass || {
    uTorso: { value: new THREE.Vector2() }, uNeck: { value: new THREE.Vector3() }, uSnout: { value: new THREE.Vector3() },
    uHips: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, uFeet: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
  };
  Object.assign(u, carcass);
  if (motion.cougarSkin) u.uCougar = cougarMaterial(mat, geo);
  if (motion.elk) { const { coatReady, ...elk } = elkUniforms(motion.elk, geo); Object.assign(u, elk); u.uRake = { value: new THREE.Vector4(motion.faceMarks.nose[0], motion.faceMarks.nose[1], ...rakeTurns(motion)) }; mat.userData.coatReady = coatReady; }
  if (motion.canopyWalkerMotion) Object.assign(u, {
    uHowlerRoots: { value: motion.howlerRoots }, uHowlerBends: { value: motion.howlerBends }, uHowlerTips: { value: motion.howlerTips },
  });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = `
      ${skinEdge}
      uniform vec3 uFloatAt; varying float vUnder;
      attribute float aPart; attribute vec3 aPivot; attribute vec3 aExt; attribute vec3 aExtN; attribute vec4 aAnim; varying float vMeat; varying float vDry; varying float vLight; varying float vShine;
      ${motion.douglasSkin ? 'varying vec4 douglasP;' : ''}
      ${motion.townsendSkin ? 'varying vec3 townsendP;' : ''}
      ${motion.rabbitSkin ? 'varying vec3 rabbitP;' : ''}
      ${motion.pondSkin ? 'varying vec4 pondP;' : ''}
      ${motion.birdSkin ? 'attribute vec4 aBird; varying vec3 birdP; varying vec4 birdF;' + (motion.birdSkin.rig.skyward ? ' varying float birdUp;' : '') + (motion.birdSkin.rig.hover ? ' varying float birdFace, birdBlur, birdTick;' : '') : ''}
      ${motion.troutSkin ? 'varying vec4 troutP; varying vec2 troutF;' : ''}
      ${motion.frogSkin ? 'varying vec3 frogP; varying vec3 frogW; varying float frogN;' : ''}
      ${coats ? 'attribute vec4 aCoat; varying vec4 vCoat; varying vec3 vCoatP;' : ''}
      vec3 faunaNormal; // (the unit normal: the attribute's length carries crease shading and shine, see animal-surface.js)
      uniform vec2 uTorso; uniform vec3 uNeck, uSnout, uHips[4], uFeet[4];
      ${motion.primate === 3 ? 'attribute vec3 aSwing; attribute vec3 aSwingN;' : ''}
      ${motion.canopyFeet ? 'attribute vec4 aGripA; attribute vec4 aGripB; attribute vec4 aGripC;' : ''}
      ${motion.canopyFeet ? '' : 'attribute vec4 aEar;'}
      ${motion.canopyWalkerMotion ? 'uniform vec3 uHowlerRoots[4], uHowlerBends[4], uHowlerTips[4];' : ''}
      uniform vec4 uDipA, uDipB, uDipC, uDipD; // (a grazer's neck dip: base and poll; turn, tuck, stretch, band; the head's side of the poll, the withers' height, the forehand's pitch; the hind hips, the forelegs' splay. neck-dip.js)
      uniform vec4 uTongueNod;
      uniform float uPrimate, uLength, uStride, uLeg, uBob, uTail, uTailFlag, uFlap, uHead, uWave, uWaveK, uWaveHead, uWaveLen, uWaveMin, uWavePow, uWaveRest, uTongue, uVerticalWave, uBend, uBird, uWingSpan, uWingRoot, uSlither, uSlitherLen, uSlitherNose, uSlitherBody;
      vec3 rotX(vec3 p, vec3 o, float a) { vec3 q = p - o; float c = cos(a), s = sin(a); return o + vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c); }
      vec3 rotY(vec3 p, vec3 o, float a) { vec3 q = p - o; float c = cos(a), s = sin(a); return o + vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c); }
      vec3 rotZ(vec3 p, vec3 o, float a) { vec3 q = p - o; float c = cos(a), s = sin(a); return o + vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z); }
      ${motion.canopyFeet ? '' : turnGLSL + bendGLSL(motion.elk)}
      ${SIAMANG_SWING_GLSL}
      ${motion.canopyWalkerMotion ? HOWLER_JOINT_GLSL : ''}
      // Serpentine crawl: the model's resting S travels tailward as fast as the snake moves forward
      // (the actor advances the phase by distance, in the fly slot), so each bend stays put on the
      // ground while the body flows through it. A stopped snake holds its shape. Each slice of the
      // body turns with the curve, so steep bends keep their girth.
      float slitherRest(float x) { float t = (uSlitherNose - x) / uSlitherLen; return uSlither * smoothstep(.09, .22, t) * sin(t * 6.283185); }
      // (the neck eases into the bends over a longer stretch than the resting pose, so the head leads smoothly)
      float slitherCrawl(float x, float ph) { float t = (uSlitherNose - x) / uSlitherLen; return uSlither * smoothstep(-.02, .32, t) * sin(t * 6.283185 - ph); }
      void slither(inout vec3 p, inout vec3 n, float ph) {
        if (aPart < 10.5) { p.z += slitherCrawl(p.x, ph) - slitherRest(p.x); return; } // (eyes, jaw, tongue: carried along with the head)
        // a meal swallowed whole (actors-common.js gulpBulge, in the last anim slot): the body swells
        // round its spine "at" of the way down, "amp" thicker, the flat belly sinking a little only
        if (aAnim.w > 0.5) {
          float at = floor(aAnim.w) / 1000.0, amp = fract(aAnim.w) * 2.0, t = (uSlitherNose - aPivot.x) / uSlitherBody;
          float d = (t - at) / .055, f = 1.0 + amp * exp(-d * d); // (not pow: undefined below zero)
          vec3 o = p - aPivot; p = aPivot + vec3(o.x, o.y * (o.y > 0.0 ? f : mix(1.0, f, .3)), o.z * f);
        }
        float x = aPivot.x, e = uSlitherLen * .01;
        float turn = atan((slitherCrawl(x + e, ph) - slitherCrawl(x - e, ph)) / (2.0 * e)) - atan((slitherRest(x + e) - slitherRest(x - e)) / (2.0 * e));
        vec3 q = rotY(p, aPivot, -turn);
        p = vec3(q.x, q.y, q.z - aPivot.z + slitherCrawl(x, ph));
        n = rotY(n, vec3(0.0), -turn);
      }
      // A kill being eaten and rotting. It never moves, so its animation phase carries its decay
      // instead (see carcassPhase in animal-pools.js): below -100000, strip, wither and dry in
      // 64 steps each, and its phase reads as 0. (No attribute of its own: canopy climbers already
      // use every vertex attribute some GPUs allow.) The torso's flesh draws back onto the spine,
      // from the belly up, baring the ribs (drawn separately, see carcass-decay.js), and shows as
      // meat (vMeat) where it has; then the legs, head and neck and tail wither onto their bones.
      float animPhase() { return aAnim.x < -99999.0 ? 0.0 : aAnim.x; }
      vec3 carcassDecay() { float c = -aAnim.x - 100000.0; return vec3(mod(c, 64.0), mod(floor(c / 64.0), 64.0), floor(c / 4096.0)) / 63.0; }
      vec3 toSegment(vec3 p, vec3 a, vec3 b) { vec3 d = b - a; return a + d * clamp(dot(p - a, d) / max(1e-4, dot(d, d)), 0.0, 1.0); }
      void decay(inout vec3 p, float strip, float wither) {
        ${hide ? `
        // Work in the resting skin so the edge stays put as the camera moves. Open
        // the belly first, then break up the last strips over the shoulders and hips.
        float depth = max(uTorso.x - uTorso.y, 0.001);
        vec3 q = p / depth;
        float height = (p.y - uTorso.y) / depth;
        float high = clamp(height, 0.0, 1.0);
        float mottling = sin(15.0*q.x + 6.0*q.y) * sin(11.0*q.y - 8.0*q.z) + 0.5*sin(27.0*q.z + 23.0*q.x);
        float torso = 1.0 - smoothstep(0.2, 0.6, abs(p.x / uLength));
        float opened = strip * torso * (1.0 - high) * smoothstep(-0.4, 0.1, height);
        vSkinLeft = 0.53 + 0.18*high + 0.16*mottling - wither - 0.48*opened;
        // Thin the whole surface together. Pulling adjacent vertices to different
        // bones would stretch the triangles at the leg and neck seams.
        // Keep the rack aligned with the identical one emerging on the skull.
        p.z *= 1.0 - 0.75 * max(wither, strip * torso) * (1.0 - smoothstep(0.85, 1.15, height));
        vMeat = max(0.7 * wither, strip * torso);
        ` : `
        if (aPart < 0.5) {
          float below = clamp((uTorso.x - p.y) / max(1e-3, uTorso.x - uTorso.y), 0.0, 1.0);
          float f = max(clamp(strip * 1.6 - (1.0 - below) * 0.6, 0.0, 1.0) * 0.9, wither);
          p = mix(p, vec3(p.x, uTorso.x, 0.0), f);
          vMeat = smoothstep(0.0, 0.35, f);
        } else if (aPart < 4.5) {
          int k = int(aPart + 0.5) - 1;
          vec3 h = k == 0 ? uHips[0] : k == 1 ? uHips[1] : k == 2 ? uHips[2] : uHips[3];
          vec3 f = k == 0 ? uFeet[0] : k == 1 ? uFeet[1] : k == 2 ? uFeet[2] : uFeet[3];
          p = mix(p, toSegment(p, h, f), wither); vMeat = wither * 0.7;
        } else if (aPart < 5.5) p = mix(p, aPivot, wither);
        else if (aPart > 7.5 && aPart < 10.5) { p = mix(p, toSegment(p, uNeck, uSnout), wither); vMeat = wither * 0.7; }
        `}
      }
      // A crouching walker's leg folds at the knee, halfway down from the hip (feet stand at y 0):
      // the thigh turns by t and the shin back past it to s, the paw raised by exactly drop, which the
      // body is lowered by (headPose). Elbows go back, knees forward.
      // The paw turns back level about the ankle (lifted by what that turn would sink it), the knee bends
      // over a broad band so it rounds instead of creasing, and the leg's top, up inside the body, stays
      // with the body instead of swinging out of the rump (the cougar's stalk, Cole 2026-11-27).
      void foldLeg(inout vec3 p, inout vec3 n, float drop) {
        // (The upper leg turns less than the shin, t then s, so elbows and knees stay apart under the
        // body instead of meeting, and the paws plant wider, the fore ones forward and the hind back, as
        // a stalking cat's do: cos t + cos s = 2(1 - drop/H) keeps the paw on the ground.)
        float H = max(aPivot.y, 1e-3), c0 = clamp(1.0 - drop / H, 0.4, 1.0), sg = aPart < 2.5 ? -1.0 : 1.0;
        float t = sg * 0.55 * acos(c0), cosS = clamp(2.0 * c0 - cos(t), -1.0, 1.0);
        float s = sg * acos(cosS);
        float top = 1.0 - smoothstep(H * 0.8, H * 1.1, p.y); // (the thigh or shoulder: none of the turn up inside the body)
        float w = 1.0 - smoothstep(H * 0.36, H * 0.64, p.y); // (the shin)
        float wp = 1.0 - smoothstep(H * 0.1, H * 0.2, p.y); // (the paw)
        vec3 knee = rotZ(vec3(aPivot.x, H * 0.5, aPivot.z), aPivot, t);
        // From knee to ankle the thigh turn cancels. Use the shin direction directly.
        vec3 ankle = knee - vec3(sin(s), cosS, 0.0) * (0.35 * H);
        p = rotZ(rotZ(p, aPivot, t * top), knee, -(t + s) * w);
        p = rotZ(p, ankle, s * wp); p.y += wp * H * 0.15 * (1.0 - cosS);
        n = rotZ(n, vec3(0.0), t * top - (t + s) * w + s * wp);
      }
      // A resting grazer's leg folded under it by L (lie-pose.js, lieLegPoint mirrors it: change both
      // together): the shin folds back under it first (down on its knees), then the upper leg swings
      // forward toward level, a cow's knees forward with its forelegs tucked under the chest. A narrow
      // knee band, the fold is deep.
      void lieLeg(inout vec3 p, inout vec3 n, float L) {
        float H = max(aPivot.y, 1e-3), t = ${FOLD_UP.toFixed(3)} * clamp(2.0 * L - 1.0, 0.0, 1.0), s = ${FOLD_BACK.toFixed(3)} * min(1.0, 2.0 * L); // (lie-pose.js folds: the knee first, then the upper leg)
        float top = 1.0 - smoothstep(H * 0.8, H * 1.1, p.y), w = 1.0 - smoothstep(H * 0.44, H * 0.56, p.y);
        vec3 knee = rotZ(vec3(aPivot.x, H * 0.5, aPivot.z), aPivot, t);
        p = rotZ(rotZ(p, aPivot, t * top), knee, -(t + s) * w);
        n = rotZ(n, vec3(0.0), t * top - (t + s) * w);
      }
      // A horse dozing on three legs rests one hind hoof on its toe: the hock flexed, the hoof tipped.
      void cockLeg(inout vec3 p, inout vec3 n, float c) {
        float H = max(aPivot.y, 1e-3), t = 0.18 * c, s = 0.5 * c;
        float top = 1.0 - smoothstep(H * 0.8, H * 1.1, p.y), w = 1.0 - smoothstep(H * 0.4, H * 0.6, p.y), wp = 1.0 - smoothstep(H * 0.1, H * 0.2, p.y);
        vec3 knee = rotZ(vec3(aPivot.x, H * 0.5, aPivot.z), aPivot, t);
        vec3 ankle = rotZ(rotZ(vec3(aPivot.x, H * 0.15, aPivot.z), aPivot, t), knee, -(t + s));
        p = rotZ(rotZ(p, aPivot, t * top), knee, -(t + s) * w);
        p = rotZ(p, ankle, (s + 0.35 * c) * wp);
        n = rotZ(n, vec3(0.0), t * top - (t + s) * w + (s + 0.35 * c) * wp);
      }
      // A grazer's foreleg flexed in its dip (neck-dip.js, dipFold mirrors it): the knee forward, the cannon
      // back, the hoof turned level again, its sole kept straight under the hip and raised by drop (the
      // stalking fold above plants a paw forward, which here crept the hooves on every chew). Upper leg a,
      // cannon b from 0.5 H x sin a = 0.35 H x sin b; a from the small-angle drop (within 4%).
      void dipFold(inout vec3 p, inout vec3 n, float drop) {
        float H = max(aPivot.y, 1e-3), a = ${motion.coyoteSkin ? '-' : ''}sqrt(max(0.0, drop / H) / 0.607), b = asin(clamp(1.4286 * sin(a), -1.0, 1.0));
        float top = 1.0 - smoothstep(H * 0.8, H * 1.1, p.y); // (none of the turn up inside the body)
        float w = 1.0 - smoothstep(H * 0.4, H * 0.6, p.y), wp = 1.0 - smoothstep(H * 0.1, H * 0.2, p.y); // (the cannon; the hoof)
        vec3 knee = rotZ(vec3(aPivot.x, H * 0.5, aPivot.z), aPivot, a);
        vec3 ankle = rotZ(rotZ(vec3(aPivot.x, H * 0.15, aPivot.z), aPivot, a), knee, -(a + b));
        p = rotZ(rotZ(p, aPivot, a * top), knee, -(a + b) * w);
        p = rotZ(p, ankle, b * wp);
        n = rotZ(n, vec3(0.0), a * top - (a + b) * w + b * wp);
      }
      // Rotate lighting normals alongside each rigid part. Birds also flex the outer wing and
      // interpolate a compact resting tail into a modest flight fan; other fauna keep their poses.
      // A grazer's neck dip (animals/neck-dip.js, dipPoint is this same bend: change both together).
      // The neck curves down along an arc from its base (a bend, not a hinge: the mane stays on the
      // outside of the curve), the body's front-top over the base goes down with it, and the head turns
      // back at the carried poll, blended in over the neck's upper part so the whole jaw turns with it.
      // the neck's bend alone (neck-dip.js bendAt): s along the neck from the base, stretched, v off its
      // line; the line curves down by turn * g over BEND of the neck, then runs straight. Returns the angle.
      float neckBend(inout vec2 q, float g, float h) {
        vec2 B = uDipA.xy, u = uDipA.zw - B; float len = length(u); u /= len; vec2 nn = vec2(-u.y, u.x);
        float s = dot(q - B, u), v = dot(q - B, nn);
        if (s > 0.0) s += uDipB.z * len * g * max(h, min(1.0, s / len));
        float lb = ${NECK_BEND.toFixed(3)} * len, k = uDipB.x * g / lb, sb = clamp(s, 0.0, lb), a = k * sb;
        float along = abs(k) > 1e-6 ? sin(a) / k : sb, down = abs(k) > 1e-6 ? (1.0 - cos(a)) / k : 0.0;
        vec2 t = u * cos(a) - nn * sin(a), m = nn * cos(a) + u * sin(a);
        q = B + u * along - nn * down + t * (s - sb) + m * v;
        return a;
      }
      // A grazer's neck dip (neck-dip.js dipPoint, the same bend): uDipA base and poll; uDipB turn, tuck,
      // stretch, band; uDipC the head's side of the poll and the withers' height.
      void dipBend(inout vec3 p, inout vec3 n, float g, bool body) {
        vec2 B = uDipA.xy, u = uDipA.zw - B; float len = length(u);
        ${motion.coyoteSkin ? `
        // Same shoulder slide and downward reach as dipPoint.
        vec2 uv = (p.xy - B) / len, dq = p.xy - uDipA.zw;
        bool skull = !body && aPivot.z > 0.5;
        float w = skull ? 1.0 : smoothstep(-.417, .176, uv.x) * smoothstep(-.201, .27, uv.y - .059 * uv.x);
        float a = (uDipB.x - uDipB.y) * g, c = cos(a), sn = sin(a);
        float slide = skull ? .06 : .06 + .128 * (uv.y + .067) * (1.0 - smoothstep(.283, .46, uv.x));
        // Carry the crest into the occiput, fading to zero at the ear roots.
        float crest = skull ? 0.0 : smoothstep(.09, .566, uv.y) * smoothstep(-.235, .202, uv.x) * (1.0 - smoothstep(.202, .393, uv.x));
        float lift = 4.0 * g * max(0.0, 1.0 - g); // (passing over the back of the skull, not through it)
        p.x += (.244 * g - .061 * lift) * len * crest;
        p.x += w * (slide * len * g + (c - 1.0) * dq.x + sn * dq.y);
        float down = skull ? 1.0 : smoothstep(-.175, .522, uv.x - .606 * (1.0 - smoothstep(-.157, .517, uv.y)) + .242 * smoothstep(.416, .654, uv.y));
        p.y += (.188 * g + .084 * lift) * len * crest;
        p.y += down * (-.82 * len * uDipB.x * g - sn * dq.x + (c - 1.0) * dq.y);
        n = rotZ(n, vec3(0.0), -a * down);` : `
        if (!body && aPivot.z > 0.5) {
          vec2 o = uDipA.zw; neckBend(o, g, 1.0);
          float a = (uDipB.y - uDipB.x) * g, c = cos(a), sn = sin(a); vec2 dq = p.xy - uDipA.zw;
          p.xy = o + vec2(dq.x * c - dq.y * sn, dq.x * sn + dq.y * c); n = rotZ(n, vec3(0.0), a);
          return;
        }
        float h = body ? 0.0 : smoothstep(${HEAD_IN[0].toFixed(3)}, ${HEAD_IN[1].toFixed(3)}, dot(p.xy - uDipA.zw, uDipC.xy) / len);
        float w = body ? smoothstep(B.x - uDipB.w * 0.3, B.x + uDipB.w * 0.5, p.x) * smoothstep(B.y, B.y + (uDipC.z - B.y) * 0.6, p.y)
          : smoothstep(B.x - uDipB.w, B.x + uDipB.w * 0.2, p.x);
        if (w <= 0.0) return;
        vec2 q = p.xy; float a = neckBend(q, g, h);
        if (h > 0.0) {
          vec2 o = uDipA.zw; neckBend(o, g, 1.0);
          float tuck = uDipB.y * g * h, c = cos(tuck), sn = sin(tuck); vec2 dq = q - o;
          q = o + vec2(dq.x * c - dq.y * sn, dq.x * sn + dq.y * c); a -= tuck;
        }
        p.xy = mix(p.xy, q, w); n = rotZ(n, vec3(0.0), -a * w);`}
      }
      // How far this instance dips its neck (the head slot over 1.5 carries 3 + r: neck-dip.js), 0 when it doesn't.
      float dipR() { return aAnim.w > 1.5 && uDipB.w > 0.0 ? max(0.0, aAnim.w - 3.0) : 0.0; }
      void animateRest(inout vec3 p, inout vec3 n);
      ${motion.canopyFeet ? '' : `// An ear by mood (ear-mood.js), turned about its own root before the head's nod or dip carries it, so it
      // rides the skull whatever it does. Only ears (model-core pinna: aExt the root, aExtN the axis root to tip,
      // EAR_FLAG long). aEar.x lays it back (+) or pricks it up and forward (-), its tip kept between EAR_FWD
      // ahead of upright and EAR_BACK behind; aEar.y turns its hollow forward (+) or out and back (-); aEar.z
      // swivels one ear back on its own (+ the right ear, z > 0; - the left).
      float earOnly(float v) { return v - 4.0 * floor(v * 0.25 + 0.5); } // (in fours on x and y: its coat shade and its rack, individual.js, rack-shape.js)
      vec3 earSpin(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
      void earTurn(inout vec3 p, inout vec3 n) {
        if (dot(aExtN, aExtN) < ${(EAR_FLAG * EAR_FLAG / 2).toFixed(1)} || dot(aEar.xyz, aEar.xyz) < 1e-6) return;
        vec3 R = ${motion.otterReady ? 'vec3(366.0, 515.0, sign(position.z) * 88.0) * (uLength / 960.0)' : motion.raccoonSkin ? RACCOON.earRoot : 'aExt'}, Y = normalize(aExtN); float side = R.z < 0.0 ? -1.0 : 1.0;
        float sw = aEar.z * side > 0.0 ? abs(aEar.z) : 0.0, t = (earOnly(aEar.y) - sw) * side;
        p = R + earSpin(p - R, Y, t); n = earSpin(n, Y, t);
        float pl = length(Y.yz); if (pl < 1e-3) return;
        vec3 A = vec3(0.0, -Y.z, Y.y) / pl; float phi = atan(-Y.x, pl), want = earOnly(aEar.x) + sw * 0.3;
        float b = want > 0.0 ? min(want, max(0.0, ${EAR_BACK.toFixed(2)} - phi)) : max(want, min(0.0, -${EAR_FWD.toFixed(2)} - phi));
        p = R + earSpin(p - R, A, b); n = earSpin(n, A, b);
      }`}
      // In a grazer's dip the forehand goes down (neck-dip.js forehand): the body, neck, head and tail
      // turn nose down about the hind hips, and the forelegs fold so their hooves stay put (dipFold).
      // A hind leg's lead over the fore leg diagonally opposite, in turns of the cycle (negative: it lands
      // later). At a walk that lands it 0.18 before the fore paw on its own side, as real mammals walk; by a
      // trot the diagonal pair lands together. Any longer before (0.2 up) and a long-legged grazer's hind hoof
      // swings into the fore hoof still lifting out of its way. Checked by footfall-order-browser-check.
      float hindLag(float gait) { return -0.32 * (1.0 - smoothstep(1.0, 1.3, gait)); }
      ${motion.felineWalk ? FELINE_WALK : ''}
      ${motion.cougarSkin ? COUGAR_SKIN : ''}
      ${motion.elk ? ELK_SKIN + SHADE_VERTEX + RACK_GLSL : ''}
      ${motion.bobcatSkin ? BOBCAT_DIP : ''}
      ${shake ? shakeGLSL(shake) : ''}
      ${motion.otterReady ? OTTER_SLIDE : ''}
      ${motion.bearReady ? BEAR_WALK + BEAR_RUB : motion.prowlWalk || ''}
      ${motion.beaverSkin ? BEAVER_SLAP : ''}
      ${motion.pondSkin ? TURTLE_BASK : ''}
      ${motion.rabbitSkin ? RABBIT_MOTION : ''}
      ${motion.frogMotion || ''}
      ${motion.birdSkin ? birdPose(motion.birdSkin.rig) : ''}
      void animatePart(inout vec3 p, inout vec3 n) {
        ${motion.bobcatSkin ? 'if (dipR() > 0.0) { springDip(p, n, dipR()); return; }' : ''}
        ${motion.cougarSkin ? 'if (aAnim.z > 0.0) { earTurn(p,n); cougarMove(p,n); return; }' : ''}
        ${motion.elk ? `elkUV=uv; coatShade=shadeOf(aEar.x); rackShape(p,n);
        if (aAnim.z == 0.) { elkMove(p,n); return; }` : ''}
        animateRest(p, n);
        ${motion.bobcatSkin || motion.bearReady ? `
        // Fade joint motion into the continuous shoulder and haunch.
        if (aPart > 0.5 && aPart < 4.5) {
          float w = 1.0 - smoothstep(0.52,1.0,position.y/aPivot.y);
          p = mix(position,p,w); n = normalize(mix(faunaNormal,n,w));
        }` : ''}
        ${motion.raccoonSkin ? RACCOON.leg : ''}
        float r = dipR();
        if (r > 0.0 && uDipC.w > 0.0 && (aPart < 0.5 || (aPart > 4.5 && aPart < 5.5) || (aPart > 7.5 && aPart < 9.5))) {
          float a = -uDipC.w * r; p = rotZ(p, vec3(uDipD.xy, 0.0), a); n = rotZ(n, vec3(0.0), a);
        }
      }
      void animateRest(inout vec3 p, inout vec3 n) {
        if (aPart > 10.5) return; // (a snake's spine: see slither)
        if (aPart < 0.5 && aAnim.w > 1.5 && aAnim.w - 3.0 > 0.0 && uDipB.w > 0.0) dipBend(p, n, aAnim.w - 3.0, true); // (the body: a grazer's shoulders, in its dip)
        float ph = animPhase(), gait = ${motion.birdSkin?.rig.cling || motion.birdSkin?.rig.hover ? 'max(aAnim.y, 0.0)' : 'aAnim.y'}, fly = aAnim.z;
        // (below -1.5 the fly slot carries a crouching walker's drop instead, + 2: actors-ground.js headPose)
        // (further below, a resting grazer: lying, each end folded by its own amount, or dozing on three legs: lie-pose.js)
        float lieF = 0.0, lieH = 0.0, cock = 0.0, cockSide = 0.0;
        ${motion.otterReady ? `if (fly <= -${SLIDE}.0 && fly > -${SLIDE + 256}.0) fly = 0.0; // (sliding on its belly: otter-slide.js, after everything else)` : ''}
        ${shake ? `if (fly < -${SHAKE_SLOT}.0) fly = 0.0; // (shaking off water: water-shake.js, after everything else)` : ''}
        ${motion.bearReady ? `if (fly < -${REAR}.0) fly = 0.0; // (up on its hind legs: bear-rub.js, after everything else)` : ''}
        ${motion.beaverSkin ? `if (fly < -${SLAP}.0) fly = 0.0; // (its tail slap: tail-slap-pose.js)` : ''}
        ${motion.pondSkin ? `if (fly < -${BASK}.0) fly = 0.0; // (basking on a log: bask-pose.js)` : ''}
        if (fly < -${(COCK - 0.5).toFixed(1)}) { float q = -fly - ${COCK}.0; cockSide = q > 63.5 ? 1.0 : -1.0; cock = (q - step(63.5, q) * 64.0) / 63.0; fly = 0.0; }
        else if (fly < -${(LIE - 0.5).toFixed(1)}) { float q = -fly - ${LIE}.0, f = floor(q / 64.0 + 0.001); lieF = f / 63.0; lieH = (q - f * 64.0) / 63.0; fly = 0.0; }
        ${motion.bobcatSkin ? 'lieH = 0.0; // the seated hindquarters use the planted rig in prowl.js' : ''}
        float crouch = fly < -1.5 ? -fly - 2.0 : 0.0; if (crouch > 0.0) fly = 0.0;
        // (a negative fly on a bird is a bird afloat, its legs tucked up under it: actors-fly.js dabblePose)
        float tuck = uBird * max(-fly, 0.0); fly = max(fly, -1.0 + uBird);
        // (above 1 on a bird: wings fully out and its legs reaching forward to land, by fly - 1:
        // actors-fly.js flightPose; nothing else puts a fly over 1)
        // (from 2.5 up on a bird: in the air with its wings part shut, by fly - 3, and its legs still
        // tucked: a bounding dip, a stoop, a plunge. actors-fly.js AIR. Before, folding the wings let
        // the legs drop straight down, Cole 2026-12-06. From 4.5 up: standing on its legs with its
        // wings part open by fly - 5, mantling over a catch, actors-fly.js STAND)
        ${motion.birdSkin?.rig.laden ? `if (fly >= ${SETTLE}.0) fly = birdLevel(fly);` : ''}
        float stand = uBird * step(4.5, fly), air = uBird * step(2.5, fly) - stand; fly -= 3.0 * air + 5.0 * stand;
        float reach = uBird * clamp(fly - 1.0, 0.0, 1.0); fly = min(fly, 1.0);
        vec3 zero = vec3(0.0);
        bool wing = aPart > 5.5 && aPart < 7.5;
        bool tail = aPart > 4.5 && aPart < 5.5;
        if (uPrimate > 0.5 && aPart > 9.5) {
          float bite = smoothstep(0.0, 1.0, fly);
          p = mix(position, aExt, bite); n = normalize(mix(faunaNormal, aExtN, bite));
          p = mix(mix(aPivot, aExt, bite), p, step(0.01, fly));
          return;
        }
        if (wing || (tail && uBird > 0.5)) {
          ${motion.birdSkin?.rig.laden ? 'fly = birdOpen(aAnim.z);' : ''}
          p = mix(position, aExt, fly);
          n = normalize(mix(faunaNormal, aExtN, fly));
          ${motion.birdSkin ? birdFold(motion.birdSkin.rig) : ''}
        }
        if (wing) {
          float side = aPart < 6.5 ? 1.0 : -1.0;
          float tip = smoothstep(0.58, 1.0, abs(aExt.z - aPivot.z) / uWingSpan);
          float flex = -side * uBird * fly * tip * sin(ph * uFlap - 0.65) * 0.22;
          vec3 wrist = aPivot + vec3(0.0, 0.0, side * uWingSpan * 0.58);
          p = rotX(p, wrist, flex); n = rotX(n, zero, flex);
          float beat = -side * fly * sin(ph * uFlap) * 0.75${motion.birdSkin ? ' * aBird.w' : ''};
          if (uWingRoot > 0.0) {
            // (a ray: the fin bends progressively from where it leaves the body, the angle growing
            // with distance; a point r out turns by a, the surface there by a + atan(a))
            float a = beat * max(0.0, side * (p.z - aPivot.z) - uWingRoot) / (uWingSpan - uWingRoot);
            p = rotX(p, aPivot + vec3(0.0, 0.0, side * uWingRoot), a); n = rotX(n, zero, a + atan(a));
          } else { p = rotX(p, aPivot, beat); n = rotX(n, zero, beat); }${motion.birdSkin?.rig.hover ? birdHover(motion.birdSkin.rig) : ''}
        } else if (aPart > 0.5 && aPart < 4.5) {
          if (uPrimate > 0.5) {
            ${motion.primate === 3 ? `if (uPrimate > 2.5) {
              if (aPart < 2.5) {
                vec3 catches = siamangWeights(ph, gait, fly);
                float catchPose = aPart < 1.5 ? catches.x : catches.y;
                p = mix(position, aSwing, catchPose); n = normalize(mix(faunaNormal, aSwingN, catchPose));
              } else {
                float swing = sin(ph + aPart) * .12 * gait;
                p = rotZ(p, aPivot, swing); n = rotZ(n, zero, swing);
              }
            } else` : ''} {
              // Long stance, short placement: one hand or foot advances at a time.
              float offset = aPart < 1.5 ? 0.0 : aPart < 2.5 ? .5 : aPart < 3.5 ? .25 : .75;
              float cycle = fract(ph / 6.283185 + offset);
              float stepT = clamp((cycle - .75) * 4.0, 0.0, 1.0);
              float stride = cycle < .75 ? .5 - cycle / .75 : -.5 + stepT;
              float weight = 1.0 - smoothstep(.04 * uLength, aPivot.y, p.y);
              p.x += stride * uLength * (uPrimate > 1.5 ? .13 : .2) * gait * weight;
              p.y += sin(stepT * 3.14159) * uLength * .06 * gait * weight;
              ${motion.canopyFeet ? `
              vec3 grip = aPart < 1.5 ? aGripA.xyz : aPart < 2.5 ? vec3(aGripA.w, aGripB.xy) : aPart < 3.5 ? vec3(aGripB.zw, aGripC.x) : aGripC.yzw;
              if (aAnim.w < -.5) {
                ${motion.canopyWalkerMotion ? 'howlerLimb(p,n,grip);' : `
                p = position + grip * weight;
                float t = clamp((position.y - .04 * uLength) / (aPivot.y - .04 * uLength), 0.0, 1.0);
                float derivative = -6.0 * t * (1.0 - t) / (aPivot.y - .04 * uLength);
                n.y -= derivative * dot(grip, n) / max(.2, 1.0 + grip.y * derivative);
                n = normalize(n);
                `}
              }` : ''}
            }
            if (aPart < 1.5) { float bite = smoothstep(0.0, 1.0, fly); p = mix(p, aExt, bite); n = normalize(mix(n, aExtN, bite)); }

          } else {
          ${motion.canopyHanging ? `if (aAnim.w < -.5) {
            vec3 grip = aPart < 1.5 ? aGripA.xyz : aPart < 2.5 ? vec3(aGripA.w, aGripB.xy) : aPart < 3.5 ? vec3(aGripB.zw, aGripC.x) : aGripC.yzw;
            float span = .94 * uLength - aPivot.y;
            float t = clamp((position.y - aPivot.y) / span, 0.0, 1.0);
            float weight = t * t * (3.0 - 2.0 * t);
            p = position + grip * weight;
            float derivative = 6.0 * t * (1.0 - t) / span;
            n.y -= derivative * dot(grip, n) / max(.2, 1.0 + grip.y * derivative);
            n = normalize(n);
          } else` : ''} {
          // (a grazer's foreleg in its dip, neck-dip.js: its hip goes down with the forehand by hipTo, so
          // the leg flexes by that much, keeping the hoof put, splays a touch, and is carried along)
          ${motion.coyoteSkin ? 'vec3 shoulder = p, shoulderN = n;' : ''}
          float dr = aPart < 2.5 ? dipR() : 0.0; vec2 hipTo = vec2(0.0);
          if (dr > 0.0) hipTo = rotZ(vec3(aPivot.xy, 0.0), vec3(uDipD.xy, 0.0), -uDipC.w * dr).xy - aPivot.xy;
          if (crouch > 0.0) {
            ${motion.felineWalk ? 'if (aAnim.w <= 1.5) stalkLeg(p, n, crouch); else' : ''}
            foldLeg(p, n, crouch);
          }
          float lie = aPart < 2.5 ? lieF : lieH;
          if (lie > 0.0) lieLeg(p, n, lie);
          if (cock > 0.0 && aPart > 2.5 && (aPivot.z < 0.0 ? -1.0 : 1.0) == cockSide) cockLeg(p, n, cock);
          if (-hipTo.y > 0.0) dipFold(p, n, -hipTo.y);
          float off = (aPart < 1.5 || aPart > 3.5) ? 0.0 : 3.14159;
          ${motion.sprawl ? `
          // A sprawler (caiman, monitor): the upper leg runs out sideways, so the stride turns it fore
          // and aft about the hip's upright, the foot lifted only on the forward stroke; swung about the
          // side axis like a mammal's, the forefoot rose toward the sky (Cole, 2026-11-27). Swimming
          // (a positive fly: actors-ground.js sprawlSwim) the legs lie back along the flanks.
          float side = aPivot.z < 0.0 ? -1.0 : 1.0, swimT = clamp(fly, 0.0, 1.0);
          float stroke = ph + off, walkG = gait * (1.0 - swimT);
          float yaw = side * (sin(stroke) * uLeg * walkG * walkShare() - swimT * 1.2);
          float lift = max(0.0, cos(stroke)) * 0.18 * walkG + swimT * 0.35;
          ${motion.paddles ? POND_TURTLE_PADDLE : ''}
          p = rotX(p, aPivot, -side * lift); n = rotX(n, zero, -side * lift);
          p = rotY(p, aPivot, yaw); n = rotY(n, zero, yaw);
          stepRound(p, n, 0.1592 * asin(0.97 * sin(stroke)) * (1.0 - swimT) * clamp(1.0 - position.y / (1.6 * aPivot.y), 0.0, 1.0));
          ` : `
          // (a negative fly is a leaping cat or fox, stretched out: forelegs reach forward, hind legs trail)
          // (head down grazing on the move, short steps: a full stride swung the forelegs up into the dipped face)
          float fl = max(max(fly, 0.0), air) * (1.0 - stand), lp = max(-fly, 0.0);
          if (uStride > 0.0 && fly == 0.0 && gait > 0.0) {
            // Four beats at a walk, each hind paw then the fore paw on its own side (hindLag),
            // diagonal pairs at a trot. The paw stays level through
            // stance, even on a folded leg. Only lift on the return, easing both ends.
            float trot = smoothstep(0.85, 1.3, gait);
            float lag = aPart > 2.5 ? hindLag(gait) : 0.0;
            float cycle = fract((ph + off) * 0.159154943 + lag);
            float stance = 0.56 - 0.14 * trot;
            float back = smoothstep(stance, 1.0, cycle);
            float stepD = 0.5 * stance - cycle + back, reachX = uStride * gait * (1.0 - uDipD.w * min(1.0, dipR()));
            float stepX = stepD * reachX;
            float stepY = 4.0 * back * (1.0 - back) * aPivot.y * 0.2 * gait - abs(sin(ph)) * uBob * gait;
            ${motion.coyoteSkin ? COYOTE_STEP : motion.raccoonSkin ? RACCOON.step : motion.bearReady ? 'stepX = stepY = 0.0; // (rollingWalk moves the whole bear at once)' : ''}
            ${motion.prowlWalk ? `${motion.coyoteSkin ? '' : 'stepX *= strideScale(gait); '}stepX *= 1.0 - prowlShare(gait); stepY *= 1.0 - prowlShare(gait); // (walking, rollingWalk moves the legs: prowl.js)` : ''}
            ${motion.coyoteSkin ? 'reachX = uStride * gait * strideScale(gait); stepD = stepX / reachX;' : ''}
            ${motion.coyoteSkin ? '' : motion.prowlWalk ? 'stepD *= 1.0 - prowlShare(gait); reachX *= strideScale(gait);' : motion.bearReady ? 'stepD = 0.0;' : ''}
            ${motion.canopyFeet ? '' : 'stepX -= (1.0 - walkShare()) * stepD * reachX; // (turning, the feet step round instead: stride.js)'}
            // Keep the shoulder in the trunk and the whole paw together below the ankle.
            float span = 0.82 * aPivot.y;
            float weight = clamp((aPivot.y - position.y) / span, 0.0, 1.0);
            p.xy += weight * vec2(stepX, stepY);
            // Inverse transpose of the shear between hip and ankle.
            if (weight > 0.0 && weight < 1.0) n.y += dot(n.xy, vec2(stepX, stepY)) / (span - stepY);
            ${motion.canopyFeet ? '' : 'stepRound(p, n, stepD * weight);'}
          } else {
            float swing = sin(ph + off) * ${motion.canopyFeet ? '1.0' : 'walkShare()'} * uLeg * gait * (1.0 - uDipD.w * min(1.0, dipR())) * (1.0 - fl) - fl * 1.35 * (1.0 - reach) + reach * 0.6 + lp * (aPart < 2.5 ? 1.1 : -0.95) - tuck * 1.1;
            ${motion.coyoteSkin ? `
            // Spring with the paws below the chest. Release the swing through
            // the shoulder and haunch before it can pull the belly into a point.
            if (lp > 0.0) swing = lp * (aPart < 2.5 ? 0.36 : -0.54)
              * (1.0 - smoothstep(0.48, 0.87, position.y / aPivot.y));` : ''}
            ${motion.douglasSkin ? `
            // Folded hocks extend behind the hip. Fade the walking swing out in flight.
            float launch = clamp(lp,0.0,1.0);
            swing = (swing - lp*(aPart<2.5 ? 1.1 : -.95))*(1.0-launch);
            swing += launch*(aPart<2.5 ? .54 : -.54);` : ''}
            ${motion.birdSkin ? birdLeg(motion.birdSkin.rig, motion.hops) : ''}
            p = rotZ(p, aPivot, swing); n = rotZ(n, zero, swing);
            ${motion.canopyFeet ? '' : `// (a leg that only swings steps round too, picked up on its way: stride.js)
            float grounded = (1.0 - fl) * step(lp, 0.0) * (1.0 - tuck), low = clamp(1.0 - position.y / aPivot.y, 0.0, 1.0);
            ${motion.hops ? 'float stepD = -0.125 * sin(2.0 * ph);' : motion.birdSkin?.rig.step ? 'float stepD = 0.1592 * asin(0.97 * sin(ph + off));' : `float stepD = 0.1592 * asin(0.97 * sin(ph + off));
            p.y += low * aPivot.y * 0.16 * max(0.0, cos(ph + off)) * min(gait, 1.0) * (1.0 - walkShare()) * grounded;`}
            stepRound(p, n, stepD * low * grounded);`}
          }
          `}
          if (dr > 0.0) { float sp = -sign(aPivot.z) * uDipD.z * dr; p = rotX(p, aPivot, sp); n = rotX(n, zero, sp); p.xy += hipTo;
            ${motion.coyoteSkin ? `
            // The shoulder follows the trunk. Keep that horizontal travel out of the paw.
            p.x -= hipTo.x;
            float blend = smoothstep(.46, .80, shoulder.y/aPivot.y);
            dipBend(shoulder, shoulderN, dr, true);
            shoulder = rotZ(shoulder, vec3(uDipD.xy,0.0), -uDipC.w*dr);
            p = mix(p, shoulder, blend);
            n = normalize(mix(n, rotZ(shoulderN,vec3(0.0),-uDipC.w*dr), blend));` : ''}
          }
          }
          }
        } else if (tail) {
          // (lying down, the tail laid back along the ground rather than hanging into it: lie-pose.js)
          if (lieH > 0.0) { float lay = -0.35 * lieH, side = 0.5 * lieH; p = aPivot + (p - aPivot) * (1.0 - 0.4 * lieH); p = rotZ(p, aPivot, lay); n = rotZ(n, zero, lay); p = rotY(p, aPivot, side); n = rotY(n, zero, side); } // (shortened: the rest of it curled on the ground)
          // (a warthog's tail: hanging at rest and walking, up as a flag at a run, gait over a walk's 1:
          // bent at its root, where it leaves the rump, the root inside the body staying put. uTailFlag the
          // angle; 0 for every other animal, so no new program)
          if (uTailFlag > 0.0) { float up = uTailFlag * smoothstep(1.08, 1.3, gait) * smoothstep(-0.01 * uLength, 0.03 * uLength, aPivot.y - p.y); p = rotZ(p, aPivot, -up); n = rotZ(n, zero, -up); }
          ${motion.coyoteSkin ? COYOTE_TAIL : ''}
          float sway = sin(ph * 0.5 + 1.3) * uTail * (0.35 + gait);
          if (uWave > 0.0) {
            // A swimmer's tail rides the body's wave (begin_vertex): it turns with the body's slope at
            // its root, uTail times as much again, so every beat of the fin is in step with the body.
            // (It swayed on a clock of its own, at a third of the wave's rate, drifting in and out of step.)
            float t = clamp((uWaveHead - aPivot.x) / uWaveLen, 0.0, 1.0);
            float slope = cos(aPivot.x * uWaveK - ph * 1.4) * uWaveK * uWave * mix(uWaveMin, 1.0, pow(t, uWavePow)) * (uWaveRest + gait);
            sway = atan(slope) * uTail * 2.0 * (uVerticalWave > 0.5 ? 1.0 : -1.0);
          }
          ${motion.coyoteSkin ? 'sway *= smoothstep(0.0, .20*uLength, aPivot.y-position.y);' : ''}
          ${motion.raccoonSkin ? RACCOON.tail : `if (uVerticalWave > 0.5) { p = rotZ(p, aPivot, sway); n = rotZ(n, zero, sway); }
          else { p = rotY(p, aPivot, sway); n = rotY(n, zero, sway); }`}
          float pitch = uBird * fly * sin(ph * uFlap - 0.4) * 0.045;
          p = rotZ(p, aPivot, pitch); n = rotZ(n, zero, pitch);
          ${motion.leapTail ? '// (a squirrel leaping between crowns, the fly slot negative: its plume swings back off the shoulders and streams out behind: actors-climb.js leapPose)\n          float stream = max(-fly, 0.0) * 1.2; p = rotZ(p, aPivot, stream); n = rotZ(n, zero, stream);' : ''}
        } else if (aPart > 8.5 && uTongue > 0.5) {
          float flick = smoothstep(0.91, 0.99, sin(ph * 0.31));
          p = aPivot + (p - aPivot) * flick;
          // (a lizard's tongue rides the head's nod about the neck, uTongueNod.xyz; a snake's, w 0, doesn't nod)
          if (uTongueNod.w > 0.5) { float tg = aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, tn = -min(tg, 1.0) * uHead; p = rotZ(p, uTongueNod.xyz, tn); n = rotZ(n, zero, tn); }
        } else if (aPart > 7.5) {
          ${motion.canopyFeet ? '' : 'earTurn(p, n);'}
          ${motion.raccoonSkin ? RACCOON.ear : ''}
          ${motion.billSweep ? 'float sweep = sin(ph * 1.6) * max(0.0, aAnim.w) * .45; p = rotY(p, aPivot, sweep); n = rotY(n, zero, sweep);' : ''}
          // (the turn fades out behind the pivot, so the neck's root, back in the shoulders, stays put
          // instead of rising through the back when the head dips: the cougar's stalk, Cole 2026-11-27)
          // (a grazer's dip, the slot over 1.5 carrying 3 + r: the neck swings down from its base, stretched a
          // little where it must be, and the head turns back at the poll so the muzzle meets the grass:
          // animals/neck-dip.js, whose dipPoint is this same bend. Head up, or any other slot, the old nod.)
          float g = aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w;
          ${motion.otterReady ? 'g = min(g, 0.0);' : motion.raccoonSkin ? RACCOON.head : ''}
          if (aAnim.w > 1.5 && g > 0.0 && uDipB.w > 0.0) {
            dipBend(p, n, g, false);
          } else { // (head up, alert or bugling: the dip slot below 0 nods up too)
            // (the skull, model-core SKULL_Z: ears, antlers, horns, the whole head turn as one; only the neck fades.
            // Faded, a rabbit's ears laid back behind the pivot stayed up while its face went down: Cole 2026-12-06)
            ${motion.coyoteSkin ? `
            float neck = smoothstep(aPivot.x, aPivot.x + uLength * (52.0 / 184.0), p.x);
            float listen = smoothstep(0.32, 0.65, -g);
            float tilt = 0.34 * listen * neck;
            p = rotX(p, vec3(0.0, aPivot.y + uLength * 0.20, 0.0), tilt);
            n = rotX(n, zero, tilt);
            float nod = -mix(min(g, 1.0), -0.12, listen) * uHead * neck;` : motion.beaverSkin ? 'float nod = -min(g, 1.0) * uHead * aPivot.z;' : motion.raccoonSkin ? RACCOON.nod : motion.birdSkin ? birdNod(motion.birdSkin.rig) : `
            float nod = -${motion.canopyFeet ? 'max(0.0, g)' : 'min(g, 1.0)'} * uHead * (aPivot.z > 0.5 ? 1.0 : smoothstep(aPivot.x - uLength * 0.12, aPivot.x + uLength * 0.02, p.x));`}
            ${motion.canopyFeet ? `// (a howler's dawn roar, howler-roar.js: on a branch the slot below -1 carries -(1 + r); the head goes back
            // and the open mouth, the tongue slot, grows from its centre (aExt), shrunk to nothing the rest of the time)
            float roar = clamp(-g - 1.0, 0.0, 1.0);
            if (aPart > 8.5) p = aExt + (p - aExt) * roar;
            nod += ${ROAR_TILT.toFixed(2)} * roar * smoothstep(aPivot.x - uLength * 0.12, aPivot.x + uLength * 0.02, p.x);` : ''}
            p = rotZ(p, ${motion.coyoteSkin ? 'aPivot + vec3(uLength * (29.0 / 184.0), 0.0, 0.0)' : 'aPivot'}, nod); n = rotZ(n, zero, nod);
          }
        }
      }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        float faunaTag = length(normal);
        vShine = floor(faunaTag * 0.5); vLight = faunaTag - 2.0 * vShine;
        ${motion.bobcatSkin || motion.bakedEyes || motion.cougarSkin || motion.bearReady || motion.elk ? 'if (vShine == 2.0) vShine = 0.0; // (sculpted eyes take no highlight: 0018)' : ''}
        faunaNormal = normal / faunaTag;
        vec3 objectNormal = faunaNormal;
        vec3 faunaPosition = position;
        vMeat = 0.0; vDry = 0.0;
        ${hide ? 'vSkinLeft = 1.0;' : ''}
        ${coats ? 'vCoat = aCoat; vCoatP = position; // (the resting pose, so the markings move with the skin)' : ''}
        if (aAnim.x < -99999.0) { vec3 d = carcassDecay(); vDry = d.z; decay(faunaPosition, d.x, d.y); }
        ${motion.douglasSkin ? 'douglasP = vec4(position, abs(aPart - 5.0) < 0.5 ? aExt.x : 0.0); vec3 restDouglas = faunaPosition;' : ''}
        animatePart(faunaPosition, objectNormal);
        ${motion.townsendSkin ? 'townsendP = position;' + TOWNSEND_BLEND : ''}
        ${motion.rabbitSkin ? 'rabbitP = position;' + RABBIT_VERTEX : ''}
        ${motion.pondSkin ? POND_TURTLE_BLEND : ''}
        ${motion.birdSkin ? birdBlend(motion.birdSkin.rig) : ''}
        ${motion.troutSkin ? FISH_FINS : ''}
        ${motion.frogSkin ? 'frogN = faunaNormal.y;' + FROG_VERTEX : ''}
        ${motion.douglasSkin ? `
        if (dot(aExtN,aExtN)<8.0 && aPart>0.5) {
          faunaPosition=mix(restDouglas,faunaPosition,aExt.x);
          objectNormal=normalize(mix(faunaNormal,objectNormal,aExt.x));
        }` : ''}
        ${motion.otterReady ? `
        float reach = clamp(aAnim.w > 1.5 ? aAnim.w - 3.0 : aAnim.w, 0.0, 1.0);
        if (reach > 0.0) {
          faunaPosition = mix(faunaPosition, aExt, reach);
          if (dot(aExtN, aExtN) < 2.0) objectNormal = normalize(mix(objectNormal, aExtN, reach));
        }` : ''}
        ${motion.raccoonSkin ? RACCOON.lower : ''}
        ${motion.coyoteSkin ? COYOTE_BODY : ''}
        ${motion.felineWalk ? 'felineWalk(faunaPosition, objectNormal);' : ''}
        ${motion.bearReady || motion.prowlWalk ? 'rollingWalk(faunaPosition, objectNormal);' : ''}
        ${motion.canopyFeet ? '' : 'turnBend(faunaPosition, objectNormal);'}
        ${motion.bearReady ? 'bearRub(faunaPosition, objectNormal);' : ''}
        ${motion.beaverSkin ? 'beaverSlap(faunaPosition, objectNormal);' : ''}
        ${motion.pondSkin ? 'turtleBask(faunaPosition, objectNormal);' : ''}
        ${shake ? 'waterShake(faunaPosition, objectNormal);' : ''}
        ${motion.otterReady ? 'bankSlide(faunaPosition, objectNormal);' : ''}
        if (uSlither > 0.0) slither(faunaPosition, objectNormal, aAnim.z);
        if (uPrimate > 2.5) objectNormal = rotZ(objectNormal, vec3(0.0), sin(animPhase()) * .12 * aAnim.y * (1.0 - aAnim.z));
      `)
      .replace('#include <begin_vertex>', `
        float ph = animPhase(), gait = ${motion.birdSkin?.rig.cling || motion.birdSkin?.rig.hover ? 'max(aAnim.y, 0.0)' : 'aAnim.y'}, fly = min(aAnim.z, 1.0), graze = aAnim.w; // (over 1: a landing bird's legs, animatePart)
        vec3 transformed = faunaPosition;
        if (uPrimate > 2.5) {
          transformed -= (siamangHold(siamangWeights(ph, gait, fly)) - vec3(.14, 1.38, .02)) * uLength;
          transformed = rotZ(transformed, vec3(.14, 1.38, .02) * uLength, sin(ph) * .12 * gait * (1.0 - fly));
        }
        ${motion.rabbitSkin || motion.frogSkin ? '' : 'transformed.y += abs(sin(ph)) * uBob * gait * (1.0 - max(fly, 0.0));'} // (a hop's rise is in rabbitMove and frogMove)
        if (uWave > 0.0) {
          float t = clamp((uWaveHead - transformed.x) / uWaveLen, 0.0, 1.0);
          float wave = sin(transformed.x * uWaveK - ph * 1.4) * uWave * mix(uWaveMin, 1.0, pow(t, uWavePow)) * (uWaveRest + gait);
          transformed.y += wave * uVerticalWave;
          transformed.z += wave * (1.0 - uVerticalWave);
          // a swimmer turning curves its body into the turn (the anim's last slot carries how hard)
          if (uBend > 0.0) transformed.z += graze * uBend * t * t;
        }
      `);
    // A bird afloat (a negative fly: dabblePose) is seen through the water below its waterline:
    // how far under each point is, in body lengths, for the tint in the fragment shader. Its
    // waterline is where uFloatAt lands, which stays on the surface however it tips.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vUnder = 0.0;
      if (uBird > 0.5 && aAnim.z < 0.0) {
        mat4 place = modelMatrix * instanceMatrix;
        vUnder = ((place * vec4(uFloatAt, 1.0)).y - (place * vec4(transformed, 1.0)).y) / (length(place[0].xyz) * uLength);
      }`);
    // (red meat where a kill has been opened, drying to dark brown)
    const coatHead = coats ? `varying vec4 vCoat; varying vec3 vCoatP;
      uniform vec4 uCoatA[${coats.length}], uCoatB[${coats.length}]; uniform vec3 uCoatDark[${coats.length}], uCoatMid[${coats.length}];
      ${COAT_GLSL}
      vec3 faunaCoat(vec3 base) {
        int k = int(vCoat.w + 0.5) - 1;
        ${coats.map((c, k) => `if (k == ${k}) return ${COAT_FN[c.kind]}(vCoat.xyz, vCoatP, base, uCoatA[${k}], uCoatB[${k}], uCoatDark[${k}], uCoatMid[${k}]);`).join('\n        ')}
        return base;
      }\n` : '';
    shader.fragmentShader = skinEdge + (motion.birdSkin ? motion.birdSkin.coat(ink, birdFeathers) : '') + (motion.pondSkin ? POND_TURTLE_COAT : '') + (motion.troutCoat || '') + (motion.frogSkin ? 'varying vec3 frogP; varying vec3 frogW; varying float frogN;' + motion.frogCoat : '') + (motion.rabbitSkin ? 'varying vec3 rabbitP;' + RABBIT_COAT : '') + (motion.townsendSkin ? 'varying vec3 townsendP;' + TOWNSEND_COAT : '') + (motion.douglasSkin ? "varying vec4 douglasP;"+douglasCoat : "") + (motion.elk ? 'varying vec2 elkUV; varying vec2 coatShade; uniform sampler2D elkCoat; uniform bool elkReady;\n' : '') + 'varying float vMeat; varying float vDry; varying float vLight; varying float vShine; varying float vUnder; uniform float uFur, uSkyRim;\n' + coatHead + shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', FAUNA_LIGHT)
      .replace('#include <map_fragment>', COAT_MAP)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${hide ? 'if (vSkinLeft < 0.0) discard;' : ''}
      ${motion.townsendSkin ? 'diffuseColor.rgb = townsendCoat(townsendP, diffuseColor.rgb);' : ''}
      ${motion.rabbitSkin ? 'diffuseColor.rgb = rabbitCoat(rabbitP, diffuseColor.rgb);' : ''}
      ${motion.pondSkin ? 'diffuseColor.rgb = pondTurtleCoat(diffuseColor.rgb);' : ''}
      ${motion.birdSkin ? 'diffuseColor.rgb = birdCoat(diffuseColor.rgb);' : ''}
      ${motion.frogSkin ? `diffuseColor.rgb = ${motion.frogSkin}Coat(diffuseColor.rgb);` : ''}
      ${motion.troutSkin ? `diffuseColor.rgb = ${motion.troutSkin}Coat(diffuseColor.rgb);` : ''}
      ${motion.elk ? `if (elkReady) diffuseColor.rgb = ${COAT_LIGHT}(texture2D(elkCoat,elkUV)).rgb; ${SHADE_COAT}` : ''}
      ${coats ? 'if (vCoat.w > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, faunaCoat(diffuseColor.rgb), clamp((vCoat.w - floor(vCoat.w + 0.5)) * 2.2 + 1.0, 0.0, 1.0)); // (a slot a little under its number fades the markings out: Model.add, coatFade)' : ''}
      ${motion.douglasSkin ? 'diffuseColor.rgb = douglasCoat(douglasP);' : ''}
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.268, 0.218, 0.164), vDry); // (the coat dulls as it dries: 0.55, 0.5, 0.44 on screen)
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.3, 0.035, 0.03), vec3(0.07, 0.04, 0.025), vDry), vMeat);
      // (under the water: dimmed into the creek's green-grey, more the deeper it goes)
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.27, 0.24), smoothstep(0.0, 0.008, vUnder) * (0.62 + 0.3 * smoothstep(0.01, 0.2, vUnder)));`);
  };
  mat.customProgramCacheKey = () => `fauna:${motion.birdSkin ? motion.birdSkin.key + (motion.hops ? '-hops:' : ':') : ''}${motion.pondSkin ? 'pond-turtle:' : ''}${motion.troutSkin ? motion.troutSkin + ':' : ''}${motion.frogSkin ? motion.frogSkin + ':' : ''}${motion.rabbitSkin ? 'rabbit:' : ''}${motion.townsendSkin ? 'townsend:' : ''}${motion.douglasSkin ? "douglas:" : ""}${motion.otterReady ? 'otter:' : ''}${motion.cougarSkin ? 'puma:' : ''}${motion.bearReady ? 'bear:' : ''}${motion.prowl ? 'prowl-' + motion.prowl + ':' : ''}${motion.beaverSkin ? 'beaver:' : ''}${motion.raccoonSkin ? 'raccoon:' : ''}${motion.coyoteSkin ? 'gallop:' : ''}${motion.bobcatSkin ? 'spring:' : ''}${motion.elk ? 'elk:' : ''}${motion.canopyWalkerMotion ? 'canopy-walker-joints' : motion.canopyHanging ? 'hanging-grips' : motion.canopyFeet ? 'grips' : motion.primate === 3 ? 'swing' : motion.primate === 2 ? 'clamber' : 'base'}${motion.billSweep ? ':bill-sweep' : ''}${motion.leapTail ? ':leap-tail' : ''}${motion.felineWalk ? ':feline-walk' : ''}${motion.sprawl ? ':sprawl' : ''}${coats ? ':coat=' + coats.map(c => c.kind).join(',') : ''}`;
  return mat;
}

// Layer weight transfer on the ground stride. Rest coordinates keep the bend
// bands on the same rings of the leg even at full reach.
const FELINE_WALK = `
  // The long-legged cat sinks between its shoulders. Spread the shortening
  // over the limb instead of hinging the forearm out parallel to the ground.
  // Translate the paw as a unit, then let the usual stride plant it.
  void stalkLeg(inout vec3 p, inout vec3 n, float drop) {
    bool fore = aPart < 2.5;
    float span = 0.84 * aPivot.y;
    float t = clamp((position.y / aPivot.y - 0.16) / 0.84, 0.0, 1.0);
    float w = 1.0 - t;
    // A little reach in front, with a tucked elbow. Behind, bring the
    // stifle forward above a trailing hock.
    float reach = fore ? 0.45 : -0.42;
    float bend = fore ? -1.65 : 2.6;
    p.xy += drop * w * vec2(reach + bend * t, 1.0);
    if (t > 0.0 && t < 1.0) {
      float slope = bend * (1.0 - 2.0 * t) - reach;
      n.y += drop * (n.y - slope * n.x) / (span - drop);
    }
  }
  void felineWalk(inout vec3 p, inout vec3 n) {
    float gait = aAnim.y;
    bool stalk = aAnim.z < -1.5 && aAnim.w <= 1.5;
    if ((!stalk && aAnim.z != 0.0) || gait <= 0.0 || gait >= 1.3) return;
    float scale = uLength * gait * (1.0 - smoothstep(1.0, 1.3, gait));
    if (stalk) scale *= 0.68;
    float ph = animPhase();
    float x = position.x / uLength;
    bool leg = aPart > 0.5 && aPart < 4.5;
    float h = leg ? position.y / aPivot.y : 1.0;
    // The chest passes over the supporting forepaw. The pelvis follows
    // the hind beat, with less travel. Fade into the neck and tail roots.
    float front = smoothstep(-0.18, 0.18, x);
    float trunk = leg ? 1.0 : 1.0 - smoothstep(0.29, 0.48, abs(x));
    float load = sin(ph - 0.15);
    float sway = mix(-0.016 * sin(ph - 0.15 + 6.283185 * hindLag(gait)), 0.026 * load, front);
    p.z += scale * trunk * sway * smoothstep(0.18, 0.86, h);
    // Carry the blade back and up under load, then forward under the skin.
    float side = leg ? sign(aPivot.z) : clamp(position.z * 11.0 / uLength, -1.0, 1.0);
    float blade = trunk * front * side * smoothstep(0.4, 0.93, h);
    p.xy += scale * blade * vec2(0.045 * cos(ph), 0.035 * load);
    if (!leg) return;

    // Flex on recovery. Elbow folds back, stifle forward and hock back.
    // A smooth bump at each joint keeps the paw rigid below 0.14 hip height.
    bool fore = aPart < 2.5;
    float beat = ph + (fore ? 0.0 : 6.283185 * hindLag(gait) + 3.141593);
    float fold = smoothstep(0.08, 1.0, -side * sin(beat - 0.15));
    vec2 t = clamp((h - vec2(fore ? 0.56 : 0.50, 0.25)) / vec2(0.36, 0.11), -1.0, 1.0);
    vec2 arc = 1.0 - t * t;
    vec2 bend = scale * fold * (fore ? vec2(-0.046, 0.012) : vec2(0.051, -0.019));
    p.x += dot(bend, arc * arc);
    // Inverse transpose of the additional bend along the leg.
    n.y += n.x * dot(bend, 4.0 * t * arc / vec2(0.36, 0.11)) / aPivot.y;
    n = normalize(n);
  }
`;
