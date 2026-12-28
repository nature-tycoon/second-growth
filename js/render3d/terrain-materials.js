// Ground texture blending, floodwater and falling water.
import { RAIN_RIPPLES } from './rain-ripples.js';
import * as THREE from 'three';
import { snow, SNOW_GLSL, SNOW_RGB } from './snow.js';
import { hash2 } from '../rng.js';
import { ATLAS_LAYOUT } from './terrain-atlas.js';
import { TRAIL_THRESHOLD, TRAIL_FULL } from '../data/animal-trails.js';

// Soft, tileable noise used to vary the ground's color across the valley. Red is what everything
// reads; green is a second, unrelated field of the same size and blue a field four times finer, so
// the close-up soil gets three patterns from one lookup.
export function noiseTexture() {
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
  const field = (G, seed) => {
    const grid = [];
    for (let k = 0; k < G * G; k++) grid.push(hash2(k % G, Math.floor(k / G), seed));
    const at = (x, y) => grid[((y + G) % G) * G + ((x + G) % G)];
    return (x, y) => {
      const fx = x / N * G, fy = y / N * G, x0 = Math.floor(fx), y0 = Math.floor(fy);
      let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a = at(x0, y0), b = at(x0 + 1, y0), cc = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return (a + (b - a) * tx) * (1 - ty) + (cc + (d - cc) * tx) * ty;
    };
  };
  const fields = [field(8, 77), field(8, 78), field(32, 79)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    for (let ch = 0; ch < 3; ch++) img.data[o + ch] = Math.round(fields[ch](x, y) * 255);
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Bare earth up close, painted per pixel like the animals' coats (0018): small rounded clods, the
// odd pebble and fine grit, raised a little in the light. Each layer fades to its average tone once
// it's finer than a pixel, so the usual view (where a tile's texture already shows every pixel)
// never pays for it and nothing shimmers. p: world position; fp: the pixel's width in world units;
// mud: bigger, flatter clods and fewer stones; wet: rain softening it (flatter clods, no pale specks,
// but the same size: resizing them as the rain comes and goes slid the whole pattern across the
// ground); stony: mostly stones (gravel); sand: grit only.
// h is the height of the surface there, for the bump in the lighting.
const SOIL_GLSL = `
// three hashes of a cell at once (no sine: cheap on any graphics chip)
vec3 soilHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
// 1 while features of this size span a few pixels, 0 once they shrink below one
float soilDetail(float fp, float size) { return 1.0 - smoothstep(0.2, 0.5, fp / size); }
vec3 bareEarth(vec3 col, vec2 p, float fp, float mud, float wet, float stony, float sand, out float h) {
  float soft = max(mud, wet);
  // crumbs: small rounded clods, each its own shade, darker down between them
  float size = mix(0.052, 0.082, mud), detail = soilDetail(fp, size);
  vec3 c = col;
  h = 0.0;
  // (the Fast setting keeps just the grit below: no clods, stones or bump)
  #ifndef GROUND_FAST
  if (detail > 0.0) { // (only near enough to see them)
    // (pushed around by noise, so their edges wander instead of tiling like paving)
    vec2 warp = texture2D(uNoise, p * 2.1 + 0.4).rg - 0.5;
    // (each cell's point stays near its middle, so the four nearest cells are enough)
    vec2 q = p / size + warp * 0.9, i = floor(q - 0.5);
    float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int a = 0; a <= 1; a++) for (int b = 0; b <= 1; b++) {
      vec2 k = i + vec2(float(a), float(b));
      vec3 hk = soilHash(k);
      float d = length(k + 0.25 + hk.xy * 0.5 - q);
      if (d < d1) { d2 = d1; d1 = d; id = hk.z; } else if (d < d2) d2 = d;
    }
    float aa = fp / size * 0.7 + 1e-4;
    float lump = smoothstep(0.0, 0.7, d2 - d1) * (1.0 - sand);
    c *= (1.0 + (fract(id * 3.1) - 0.5) * 0.14 * (1.0 - sand)) * (0.93 + 0.11 * lump + 0.07 * sand);
    h = lump * size * (0.04 + 0.05 * fract(id * 5.3)) * (1.0 - 0.6 * soft);
    // one clod in many is a pebble (about half, on gravel; none in sand): a rounded stone, greyer
    // and paler than the soil, darker round its rim
    float pebOn = step(mix(0.95 + mud * 0.03, 0.52, stony) + sand, id), r = 0.16 + 0.19 * fract(id * 13.7) + 0.075 * stony;
    float peb = pebOn * (1.0 - smoothstep(r - aa, r + aa, d1));
    float dome = max(0.0, 1.0 - d1 * d1 / (r * r));
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    vec3 stone = mix(col, vec3(lum), 0.24 + 0.28 * fract(id * 2.9)) * (1.04 + 0.32 * fract(id * 7.3)) * (0.7 + 0.35 * sqrt(dome));
    c = mix(c, stone, peb);
    h += peb * size * 0.065 * dome;
    h *= detail;
    c = mix(col, c, detail);
  }
  #endif
  // fine grit: crumbs and pale specks of sand far smaller than the clods
  vec3 grit = texture2D(uNoise, p * 7.5 + 0.31).rgb;
  float g1 = grit.r, g2 = grit.b;
  c *= 1.0 + (g1 - 0.5) * 0.16 * soilDetail(fp, 0.014);
  c = mix(c, col * 1.4, smoothstep(0.72 - sand * 0.12, 0.8, g2) * 0.45 * soilDetail(fp, 0.006) * (1.0 - soft));
  h += (g1 - 0.5) * 0.00085 * soilDetail(fp, 0.014);
  return c;
}
`;

// What lies on a game trail up close: hoof prints pressed along it, fallen leaves and the odd root
// under trees, and the hollow it has worn. on: how much earth shows; use: gameTrail; site: uTrailSite.
const TRAIL_GLSL = `
vec3 trailFloor(vec3 col, vec2 p, float fp, float on, float use, float deep, vec4 site, inout float h) {
  // it dips toward the middle (snow lies in the hollow too, but fills the marks in it)
  h -= 0.014 * smoothstep(0.2, 2.0, use) * on;
  float marks = on * (1.0 - smoothstep(0.25, 0.7, uSnow));
  // one print to a cell, jittered but never over its edge, so a pixel looks at a single cell
  const float CELL = 0.105;
  vec2 q = p / CELL, i = floor(q);
  vec3 r = soilHash(i + 17.0);
  float clear = soilDetail(fp, 0.03) * marks;
  if (clear > 0.0 && r.z < 0.16 + 0.26 * deep) {
    // (the way the trail runs at the cell's middle, so a print is never bent; either way along it)
    vec2 a = textureLod(uTrailSite, ((i + 0.5) * CELL - uTileOrigin) / uTileSize, 0.0).ba - 0.5;
    float t = 0.5 * atan(a.y, a.x) + (r.x - 0.5) * 0.8;
    vec2 f = vec2(cos(t), sin(t)) * (r.y < 0.5 ? 1.0 : -1.0);
    vec2 d = (q - i - 0.5 - (r.xy - 0.5) * 0.36) * CELL / (0.85 + 0.35 * fract(r.z * 17.3));
    // two toes side by side, closing toward the tip
    float u = dot(d, f), v = abs(dot(d, vec2(-f.y, f.x)));
    float toe = length(vec2(u / 0.026, (v - 0.0095 + u * 0.16) / (0.0088 - u * 0.12)));
    clear *= 0.35 + 0.65 * fract(r.z * 29.7); // (some fresh, most scuffed over)
    float aa = clamp(fp / 0.012, 0.3, 0.7), pit = (1.0 - smoothstep(1.0 - aa, 1.0 + aa, toe)) * clear;
    float rim = (1.0 - smoothstep(0.0, 0.5, abs(toe - 1.4))) * clear;
    col *= 1.0 - 0.26 * pit * (1.0 + 0.3 * site.r) + 0.07 * rim;
    h += (0.0022 * rim - 0.0055 * pit) * (0.6 + 0.4 * site.r);
  }
  if (site.g > 0.02) {
    // roots: worn bare, wandering across the trail
    vec2 w = texture2D(uNoise, p * 0.31 + 0.13).rg;
    float root = (1.0 - smoothstep(0.004, 0.015, abs(w.g - 0.5))) * smoothstep(0.5, 0.62, w.r) * site.g * marks * smoothstep(0.9, 1.6, use) * soilDetail(fp, 0.02);
    col = mix(col, dot(col, vec3(0.3, 0.59, 0.11)) * vec3(1.45, 1.22, 0.98), root * 0.8);
    h += root * 0.003;
    // leaves: fewer down the beaten middle
    vec2 lq = p / 0.062 + 0.5, li = floor(lq);
    vec3 lr = soilHash(li + 91.0);
    vec2 ld = lq - li - 0.5 - (lr.xy - 0.5) * 0.4;
    float lt = lr.z * 41.0, lc = cos(lt), ls = sin(lt);
    ld = vec2(lc * ld.x + ls * ld.y, lc * ld.y - ls * ld.x);
    float leaf = (1.0 - smoothstep(0.8, 1.05, length(vec2(ld.x / 0.33, ld.y / (0.15 + 0.1 * lr.x)))))
      * step(lr.z, site.g * mix(0.75, 0.35, deep)) * marks * soilDetail(fp, 0.045);
    col = mix(col, mix(vec3(0.26, 0.13, 0.045), vec3(0.4, 0.25, 0.09), lr.y) * (0.8 + 0.5 * ld.x), leaf * 0.8);
    h += leaf * 0.0015;
  }
  return col;
}
`;

// Break up the tile grid: modulate the ground by large, soft world-space noise.
// The ground texture isn't chosen per tile: each pixel looks up the tile at a position pushed
// around by noise, so the edge between grass and hardpan, or soil and mud, wanders in soft
// organic curves instead of following the grid (roads, trails and fields keep straighter edges).
// Two differently warped picks are averaged, which feathers the seam.
export function groundDetail(mat, noise, tiles, layout = ATLAS_LAYOUT) {
  const { CELL, GUT, SLOT, COLS, ATLAS_W, ATLAS_H } = layout;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uNoise = { value: noise };
    Object.assign(shader.uniforms, snow);
    shader.uniforms.uTrailDensity = tiles.density;
    shader.uniforms.uTrailSite = tiles.trailSite;
    shader.uniforms.uTrailVisible = tiles.trailVisible;
    shader.uniforms.uTrailSoil = tiles.soil;
    shader.uniforms.uTiles = tiles.tex;
    shader.uniforms.uTint = tiles.tint;
    shader.uniforms.uTileOrigin = tiles.origin;
    shader.uniforms.uTileSize = tiles.size;
    shader.uniforms.uWet = tiles.wet;
    shader.uniforms.uHRange = tiles.hRange;
    shader.vertexShader = 'attribute float aDugBank;\nvarying float vDugBank;\nattribute vec2 aShore;\nvarying vec2 vShore;\nattribute float aSnow;\nvarying float vSnowAff;\nvarying vec2 vWorldXZ;\nvarying float vWorldY;\nvarying float vSlopeY;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDugBank = aDugBank;\n  vShore = aShore;\n  vWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n  vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;\n  vSlopeY = objectNormal.y;\n  vSnowAff = aSnow;');
    shader.fragmentShader = `uniform sampler2D uNoise;
${SNOW_GLSL}
uniform float uWet;
uniform sampler2D uTiles;
uniform sampler2D uTint;
uniform sampler2D uTrailDensity;
uniform sampler2D uTrailSite;
uniform float uTrailVisible;
uniform vec3 uTrailSoil;
uniform vec2 uTileOrigin;
uniform vec2 uTileSize;
varying float vSnowAff;
varying vec2 vWorldXZ;
varying float vWorldY;
varying float vSlopeY;
uniform vec2 uHRange;
varying float vDugBank;
varying vec2 vShore;
vec4 tileAt(vec2 p) {
  ivec2 c = ivec2(clamp(floor(p) - uTileOrigin, vec2(0.0), uTileSize - 1.0));
  return texelFetch(uTiles, c, 0);
}
// Actual continuous foot traffic, sampled across tile boundaries. No tile-center
// arms or reconstructed right-angle junctions are drawn. 0 where a trail starts to show,
// 1 where it is fully worn (${TRAIL_FULL}), on past 2 where years of use have cut it in.
float gameTrail(vec2 p) {
  vec2 uv = (p - uTileOrigin) / uTileSize;
  float raw = texture2D(uTrailDensity, uv).r * uTrailVisible;
  if (raw < 0.03) return 0.0; // (nearly all ground: one read)
  // the line wanders a little within its own wear, which also breaks up the beads of a field kept
  // four samples to a tile, and two sizes of noise nibble at the rim so it frays into the grass
  vec3 n = texture2D(uNoise, p * 0.45 + 0.61).rgb - 0.5;
  raw = texture2D(uTrailDensity, uv + n.rg * 0.12 / uTileSize).r * uTrailVisible;
  vec2 fray = texture2D(uNoise, p * 2.3 + 0.61).rb - 0.5;
  // (gently where wear is low, or specks would show before a trail does)
  raw -= (n.b * 0.05 + fray.x * 0.07 + fray.y * 0.04) * smoothstep(0.04, 0.14, raw);
  return clamp((raw - ${TRAIL_THRESHOLD}) / (${TRAIL_FULL - TRAIL_THRESHOLD}), 0.0, 2.4);
}
// Let the filtered tint cross even a dark forest edge. Where the footprint
// touches a road, field or trail, retain the original contrast-sensitive edge.
vec3 tintAt(vec2 p) {
  vec4 s = texture2D(uTint, (p - uTileOrigin) / uTileSize);
  // Across a continuous natural surface (including the pond bed), the nearest
  // tile has zero weight. Only fetch it where the filter touches a hard edge.
  if (s.a == 1.0) return s.rgb * s.rgb * 1.5;
  vec3 n = texelFetch(uTint, ivec2(clamp(floor(p) - uTileOrigin, vec2(0.0), uTileSize - 1.0)), 0).rgb;
  float contrast = smoothstep(0.03, 0.1, length(s.rgb - n));
  vec3 c = mix(s.rgb, n, min(contrast, 4.0 * (1.0 - s.a)));
  return c * c * 1.5; // stored as sqrt(v / 1.5)
}
// how much bare earth a tile shows (the low bits of its green channel), and whether it's mud
float tileBare(vec4 t) { return mod(floor(t.g * 255.0 + 0.5), 32.0) / 31.0; }
float tileMud(vec4 t) { return step(32.0, mod(floor(t.g * 255.0 + 0.5), 64.0)); }
// what kind of bare ground a soft-edged tile is (its blue channel): stones, or sand
float tileStony(vec4 t) { return 1.0 - step(25.0, abs(t.b * 255.0 - 200.0)); }
float tileSand(vec4 t) { return 1.0 - step(25.0, abs(t.b * 255.0 - 150.0)); }
${SOIL_GLSL}
${TRAIL_GLSL}
// a tile texture's average colour: a coarse mip read at the cell's middle, clear of its neighbours
vec3 tileMean(sampler2D atlas, vec4 t) {
  float slot = floor(t.r * 255.0 + 0.5);
  vec2 px = vec2(mod(slot, ${COLS}.0), floor(slot / ${COLS}.0)) * ${SLOT}.0 + ${GUT + CELL / 2}.0;
  return textureLod(atlas, vec2(px.x / ${ATLAS_W}.0, 1.0 - px.y / ${ATLAS_H}.0), 4.0).rgb;
}
vec4 tileTex(sampler2D atlas, vec4 t, vec2 p, vec2 gx, vec2 gy) {
  float slot = floor(t.r * 255.0 + 0.5), rot = floor(floor(t.g * 255.0 + 0.5) / 64.0);
  vec2 f = fract(p);
  if (rot > 2.5) f = vec2(f.y, 1.0 - f.x); else if (rot > 1.5) f = 1.0 - f; else if (rot > 0.5) f = vec2(1.0 - f.y, f.x);
  vec2 cell = vec2(mod(slot, ${COLS}.0), floor(slot / ${COLS}.0));
  vec2 px = cell * ${SLOT}.0 + ${GUT}.0 + 0.5 + f * ${CELL - 1}.0;
  vec2 k = vec2(${CELL - 1}.0 / ${ATLAS_W}.0, -${CELL - 1}.0 / ${ATLAS_H}.0);
  return textureGrad(atlas, vec2(px.x / ${ATLAS_W}.0, 1.0 - px.y / ${ATLAS_H}.0), gx * k, gy * k);
}
` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 gp = vWorldXZ, gdx = dFdx(gp), gdy = dFdy(gp);
      vec4 own = tileAt(gp);
      vec2 wv;
      // the ground close enough that a tile's texture (64 texels a tile) is stretched over more pixels
      // than it has (eye level, or zoomed right in); farther off the texture itself is sharp enough
      float soilFp = max(length(gdx), length(gdy));
      float soilNear = 1.0 - smoothstep(0.006, 0.016, soilFp);
      float soilBare = 0.0, soilMud = 0.0, soilStony = 0.0, soilSand = 0.0, soilH = 0.0;
      float wk = 1.0; // how far colour wanders across tile edges (barely, on roads and trails)
      #ifdef USE_MAP
        // Independent fields of the same scale share a texel. One read per scale.
        wv = texture2D(uNoise, gp * 0.17).rg - 0.5;
        #ifndef LIGHT_DETAIL
        wv += (texture2D(uNoise, gp * 0.47 + 0.2).rg - 0.5) * 0.38;
        #endif
        vec4 ta = tileAt(gp + wv * 1.25), tb = tileAt(gp + wv.yx * vec2(-0.9, 0.9) + 0.12);
        // crisp surfaces (roads, trails, plowed fields) keep near-straight edges
        if (own.b < 0.5 || ta.b < 0.5 || tb.b < 0.5) { ta = tileAt(gp + wv * 0.14); tb = tileAt(gp + wv.yx * 0.1); wk = 0.11; }
        #ifdef GROUND_FAST
          vec4 sampledDiffuseColor = tileTex(map, ta, gp, gdx, gdy); // one pick: crisper seams, half the work
        #else
          vec4 sampledDiffuseColor = tb == ta ? tileTex(map, ta, gp, gdx, gdy) : (tileTex(map, ta, gp, gdx, gdy) + tileTex(map, tb, gp, gdx, gdy)) * 0.5;
        #endif
        #ifdef GROUND_FAST
          soilBare = tileBare(ta); soilMud = tileMud(ta); soilStony = tileStony(ta); soilSand = tileSand(ta);
        #else
          soilBare = (tileBare(ta) + tileBare(tb)) * 0.5; soilMud = (tileMud(ta) + tileMud(tb)) * 0.5;
          soilStony = (tileStony(ta) + tileStony(tb)) * 0.5; soilSand = (tileSand(ta) + tileSand(tb)) * 0.5;
        #endif
        // up close, bare ground trades its texture, stretched into blurry blades and blobs, for its
        // average colour, retaining a little of the wash beneath the clods and stones;
        // plowed furrows (crisp tiles) are real shapes and stay
        float soilFlat = soilBare * soilNear * step(0.5, own.b);
        if (soilFlat > 0.004) sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, tileMean(map, ta), 0.72 * soilFlat);
        diffuseColor *= sampledDiffuseColor;
      #endif
      // the tile's colour (what grows there, the season), read smoothly at the same wandering
      // position, so colour follows the organic edges too instead of the tile grid
      {
        #ifdef GROUND_FAST
          diffuseColor.rgb *= tintAt(gp + wv * 1.25 * wk);
        #else
          diffuseColor.rgb *= (tintAt(gp + wv * 1.25 * wk) + tintAt(gp + (wv.yx * vec2(-0.9, 0.9) + 0.12) * wk)) * 0.5;
        #endif
      }
      // Broad, cool pockets and warmer open patches. Blue is four times finer
      // than red, so the smaller flecks and patchy drying ride the same read.
      vec2 patchNoise = texture2D(uNoise, gp * 0.035).rb;
      float gn2 = patchNoise.y;
      diffuseColor.rgb *= mix(vec3(0.56, 0.70, 0.94), vec3(1.38, 1.21, 0.99), patchNoise.x)
        + 0.16 * (gn2 - 0.5);
      // A game trail: grass pressed flat first, then earth showing through in patches, then a bare,
      // slightly sunken line. Its earth is dark where the land is damp, dusty where it's dry and
      // strewn with litter under trees. Quieter from far off, so a network never rules the map in lines.
      float traffic = gameTrail(gp) * step(0.5, own.a);
      float trodden = 0.0, trailDeep = 0.0;
      vec4 trailAt = vec4(0.5, 0.0, 0.5, 0.5);
      if (traffic > 0.0) {
        trailAt = texture2D(uTrailSite, (gp - uTileOrigin) / uTileSize);
        vec3 tn = texture2D(uNoise, gp * 1.3 + 0.37).rgb;
        float quiet = mix(1.0, 0.62, smoothstep(0.015, 0.07, soilFp));
        trailDeep = smoothstep(1.0, 2.0, traffic);
        trodden = smoothstep(0.4, 1.0, traffic + (tn.r - 0.5) * 0.55 + (tn.b - 0.5) * 0.35);
        vec3 grass = diffuseColor.rgb;
        // (flattened blades lie in strands, seen once they span a pixel)
        float strand = (texture2D(uNoise, vec2(gp.x + gp.y * 0.6, gp.y - gp.x * 0.6) * vec2(3.6, 0.8)).b - 0.5) * soilDetail(soilFp, 0.03);
        vec3 pressed = mix(grass, dot(grass, vec3(0.3, 0.59, 0.11)) * vec3(1.42, 1.14, 0.5), 0.6) * (0.9 + 0.12 * tn.b + 0.38 * strand);
        float damp = clamp(trailAt.r + uWet * 0.55, 0.0, 1.0), dry = 1.0 - smoothstep(0.1, 0.55, damp);
        vec3 earth = uTrailSoil * mix(vec3(1.0), vec3(0.46, 0.43, 0.42), smoothstep(0.3, 1.0, damp));
        earth = mix(earth, dot(earth, vec3(0.3, 0.59, 0.11)) * vec3(1.36, 1.1, 0.74), 0.22 + 0.25 * dry * (0.3 + 0.7 * trailDeep));
        earth = mix(earth, earth * vec3(0.66, 0.58, 0.5), trailAt.g * 0.6);
        // (packed smooth and paler down the middle, dark and crumbly at the worn rim)
        earth *= (0.72 + 0.22 * smoothstep(0.7, 1.7, traffic)) * (0.86 + 0.28 * tn.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, pressed, smoothstep(0.0, 0.35, traffic) * 0.85 * quiet);
        diffuseColor.rgb = mix(diffuseColor.rgb, earth, trodden * 0.94 * quiet);
      }
      // bare earth (and worn trails) up close; after rain it softens toward mud
      float soilK = max(soilBare, trodden * 0.85) * soilNear;
      if (soilK > 0.004) {
        diffuseColor.rgb = mix(diffuseColor.rgb, bareEarth(diffuseColor.rgb, gp, soilFp, soilMud, max(uWet * 0.4, trodden * trailAt.r * 0.6), max(soilStony, trodden * 0.12), soilSand, soilH), soilK);
        soilH *= soilK;
      }
      #ifndef GROUND_FAST
      if (trodden * soilNear > 0.01) diffuseColor.rgb = trailFloor(diffuseColor.rgb, gp, soilFp, trodden * soilNear, traffic, trailDeep, trailAt, soilH);
      #endif
      // A waterline fringe: dark damp silt and pale gravel pockets, then grass. It is one strip
      // along the water, wider in some stretches than others, never islands of mud standing apart
      // from it (Cole: "pieces of pond separated from the main pond"): how far up the bank it reaches
      // varies slowly along the shore, and only its strength is patchy.
      // Heights interpolate on the same triangles as the water, so the fringe hugs its contours.
      if (vShore.y > 0.01) {
        float rise = vWorldY - vShore.x / max(vShore.y, 0.001);
        float bars = texture2D(uNoise, gp * 0.36 + 0.63).r;
        float grit = texture2D(uNoise, gp * 5.5).r;
        float reach = texture2D(uNoise, gp * 0.11 + 0.21).r;
        float top = 0.035 + 0.06 * smoothstep(0.25, 0.75, reach);
        float fringe = smoothstep(-0.16, -0.06, rise) * (1.0 - smoothstep(top * 0.45, top, rise))
          * smoothstep(0.05, 0.6, vShore.y);
        fringe *= mix(0.55, 1.0, smoothstep(0.3, 0.62, reach)) * (1.0 - 0.35 * smoothstep(0.0, 0.08, rise));
        float gravel = smoothstep(0.43, 0.72, bars) * smoothstep(-0.02, 0.07, rise);
        vec3 mud = vec3(0.25, 0.205, 0.145) * (0.85 + grit * 0.25);
        vec3 stones = vec3(0.4, 0.375, 0.32) * (0.82 + grit * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(mud, stones, gravel), fringe * 0.62);
      }
      // Feather the exposed bed into the bank where digging cut through the ground texture.
      if (vDugBank > 0.0) {
        float rim = smoothstep(0.02, 0.27, vDugBank + (gn2 - 0.5) * 0.05);
        vec3 silt = vec3(0.22, 0.155, 0.094) * (0.78 + 0.44 * gn2);
        diffuseColor.rgb = mix(diffuseColor.rgb, silt, rim * 0.92);
      }
      // the lie of the land: steep slopes a little darker, hollows cooler, rises warmer
      diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.06, 0.45, 1.0 - vSlopeY);
      diffuseColor.rgb *= mix(vec3(0.93, 0.955, 0.99), vec3(1.035, 1.02, 0.965), clamp((vWorldY - uHRange.x) / max(0.01, uHRange.y - uHRange.x), 0.0, 1.0));
      // after rain the ground is darker and a little richer, drying out patchily
      float wetK = uWet * smoothstep(0.25, 0.75, gn2 + uWet * 0.5);
      diffuseColor.rgb *= 1.0 - 0.1 * wetK;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifndef GROUND_FAST
      {
        // the soil's clods and pebbles tilt the light (a bump from the height's change across the pixel;
        // derivatives taken outside any branch)
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        vec2 dh = vec2(dFdx(soilH), dFdy(soilH));
        if (max(soilK, trodden * soilNear) > 0.004) {
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }
      }
      #endif`).replace('#include <color_fragment>', `
      if (uSnow > 0.01) {
        vec2 site = snowSiteAt(vWorldXZ);
        float cover = smoothstep(0.0, 0.35, uSnow) * site.x * site.y * vSnowAff;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_RGB}, cover * 0.96);
      }`);
  };
  mat.customProgramCacheKey = () => 'ground-splat-trodden-trails-soil';
  return mat;
}

// Gentle waves: the surface bobs and its normals ripple so highlights move. Each wave is
// [speed, kx, kz, height]: its phase is uTime * speed + k . wp, so it travels along -k. On still water
// wp is the map position (the waves drift one way, like wind); floodLook lays wp out along the current
// on moving water (WAVE_DOWNSTREAM), so every wave there travels downstream.
export const WAVES = [[1.3, 2.1, 1.7, 0.012], [0.9, 1.0, 2.73, 0.008], [1.7, 3.58, 1.3, 0.004]];
// (the waves' mean travel direction in wp: each travels within 25 degrees of it, so even where the
// drawn current turns into a creek it joins every wave still runs downstream; one ran 71 off)
export const WAVE_DOWNSTREAM = [-Math.SQRT1_2, -Math.SQRT1_2];
const glf = v => { const r = +v.toFixed(5); return Number.isInteger(r) ? r.toFixed(1) : String(r); };
export function waves(mat, time, amp) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    const ph = WAVES.map(([s, kx, kz], i) => `float w${i} = uTime * ${glf(s)} + wp.x * ${glf(kx)} + wp.y * ${glf(kz)};`).join('\n      ');
    const sum = f => WAVES.map((w, i) => f(w, i)).join(' + ');
    const wave = `
      vec2 wp = position.xz; mat2 wj = mat2(1.0); // (wave coordinates, and their slope turned back onto the map: see floodLook)
      ${ph}`;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `${wave}
      vec2 wg = wj * vec2(${sum(([, kx, , a], i) => `cos(w${i}) * ${glf(kx * a)}`)}, ${sum(([, , kz, a], i) => `cos(w${i}) * ${glf(kz * a)}`)}) * ${amp.toFixed(2)};
      vec3 objectNormal = normalize(vec3(-wg.x * 6.0, 1.0, -wg.y * 6.0));
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(tangent.xyz);
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += (${sum(([, , , a], i) => `sin(w${i}) * ${glf(a)}`)}) * ${amp.toFixed(2)};`)
  };
  mat.customProgramCacheKey = () => 'waves' + amp;
  return mat;
}

// Floodwater: one even, silty sheet with a soft edge, drifting ripples that catch the light, faint streaks
// running downhill and rain rings. (Creeks, rivers, ponds and marshes: living-water.js.)
export function floodLook(mat, time, noise, rain, sky) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    prev(shader);
    Object.assign(shader.uniforms, { uNoiseW: { value: noise }, uRain: rain, uSky: sky });
    shader.vertexShader = 'attribute float aDepth;\nattribute vec2 aFlow;\nattribute vec2 aCurrent;\nvarying vec2 vCurrent;\nattribute float aBend;\nattribute float aQual;\nattribute float aRound;\nattribute float aWhite;\nattribute float aRibbon;\nvarying float vRibbon;\nvarying float vWhite;\nvarying float vRound;\nvarying float vQual;\nvarying float vBend;\nvarying float vDepth;\nvarying vec2 vFlow;\nvarying vec2 vWXZ;\n' + shader.vertexShader
      // Fade wave displacement at the bank, while retaining signed bed depth for shading.
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vDepth = aDepth; vFlow = aFlow; vCurrent = aCurrent; vBend = aBend; vQual = aQual; vRound = aRound; vRibbon = aRibbon; vWhite = aWhite; vWXZ = position.xz;`).replace('transformed.y +=', 'transformed.y += smoothstep(0.0, 0.16, aDepth) *')
      // On moving water the waves are laid out along the current (aCurrent: downstream, across), turned
      // so their mean travel (WAVE_DOWNSTREAM) points downstream; they drifted one way over the whole
      // map, so on a creek running the other way the shading ran upstream (Cole, 2026-11-23).
      .replace('vec2 wp = position.xz; mat2 wj = mat2(1.0);', `vec2 wp = position.xz; mat2 wj = mat2(1.0);
      if (dot(aFlow, aFlow) > 0.0001) {
        vec2 wd = normalize(aFlow), m1 = vec2(${WAVE_DOWNSTREAM[0].toFixed(6)}, ${WAVE_DOWNSTREAM[1].toFixed(6)}), m2 = vec2(-m1.y, m1.x);
        wp = mat2(m1, m2) * aCurrent;
        wj = mat2(wd, vec2(-wd.y, wd.x)) * mat2(m1.x, m2.x, m1.y, m2.y);
      }`);
    shader.fragmentShader = RAIN_RIPPLES + 'uniform float uTime;\nuniform sampler2D uNoiseW;\nuniform float uRain;\nuniform vec3 uSky;\nvarying float vRibbon;\nvarying float vWhite;\nvarying float vRound;\nvarying float vQual;\nvarying float vBend;\nvarying float vDepth;\nvarying vec2 vFlow;\nvarying vec2 vCurrent;\nvarying vec2 vWXZ;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      {
        // drifting ripples: two layers of noise sliding past each other tilt the normal; on moving
        // water they slide downstream (noise read at p - v t moves along +v: it read p + v t, upstream)
        vec2 r1 = vWXZ * 0.9 + vec2(uTime * 0.016, uTime * 0.01) - vFlow * uTime * 0.12;
        vec2 r2 = vWXZ * 1.7 - vec2(uTime * 0.012, -uTime * 0.018) - vFlow * uTime * 0.18;
        float n1 = texture2D(uNoiseW, r1).r, n2 = texture2D(uNoiseW, r2).r;
        float n1x = texture2D(uNoiseW, r1 + vec2(0.02, 0.0)).r, n1z = texture2D(uNoiseW, r1 + vec2(0.0, 0.02)).r;
        vec3 tilt = vec3(n1x - n1 + (n2 - 0.5) * 0.05, 0.0, n1z - n1 - (n2 - 0.5) * 0.05) * 0.9;
        if (uRain > 0.01) tilt.xz -= rainSlope(vWXZ, uTime) * uRain;
        normal = normalize(normal + (viewMatrix * vec4(tilt, 0.0)).xyz);
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
        float facing = 1.0 - abs(dot(normal, eye));
        // Keep the broad, faint sky patches on muddy floodwater.
        float tiltAway = viewMatrix[1].z - normal.z;
        float reflection = texture2D(uNoiseW, vWXZ * 0.02 + vec2(uTime * 0.001, -uTime * 0.0007)).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, uSky, (0.035 + facing * facing * 0.12)
          * smoothstep(0.28, 0.72, reflection) + smoothstep(0.02, 0.18, tiltAway) * 0.08);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // Floodwater (terrain.js buildFlood): one even sheet of muddy water, its vertex colour with only
        // a broad, slow drift of silt; no depth tint or plume, which broke it into tan and olive blobs a
        // tile or two across (Cole, 2026-11-27: "flooding looks blotchy"). It thins to nothing at its
        // waterline, so its edge is soft and follows the land, not tile lines.
        diffuseColor.rgb *= 0.95 + 0.1 * texture2D(uNoiseW, vWXZ * 0.025 - vFlow * uTime * 0.004).r;
        diffuseColor.a *= smoothstep(0.0, 0.07, vDepth);
        // downstream streaks on moving water
        float fl = length(vFlow);
        if (fl > 0.01) {
          vec2 d = vFlow / fl, p = vCurrent; // (downstream and across, laid along the channel: see flowCoords)
          float st = texture2D(uNoiseW, vec2(p.x * 0.18 - uTime * 0.025, p.y * 1.1)).r;
          diffuseColor.rgb += vec3(0.035, 0.04, 0.04) * smoothstep(0.5, 0.85, st) * fl;
          // Short, bowed wavelets collect at bends; quieter stretches keep faint streaks.
          float phase = p.x * 13.0 + sin(p.y * 3.2 + uTime * 0.45) * 1.3 - uTime * 1.6;
          float width = max(fwidth(phase) * 0.65, 0.16);
          float ripple = 1.0 - smoothstep(0.12, 0.12 + width, abs(sin(phase)));
          float broken = smoothstep(0.45, 0.7, texture2D(uNoiseW, vWXZ * 0.7 - d * uTime * 0.015).r);
          diffuseColor.rgb += vec3(0.085, 0.11, 0.115) * ripple * broken
            * (0.15 + vBend * 0.85) * fl * smoothstep(0.008, 0.09, vDepth);
        }
        // A rounded waterline. The ground is a grid of tiles, so on its own the water steps round
        // a pond in tile-sized stairs. vRound is the depth over the ground smoothed a little, which
        // is shallower at the outer corner of each step, so the water draws back there and the
        // stairs round off (it can only draw back: the ground hides anything beyond the real
        // waterline). It draws back at most 0.07 of depth, so only the shallows round off: past a
        // steep dug bank the smoothed ground would otherwise hide deep water and leave dry bites.
        // (a soft fade, so the rounded corners don't read as sharp straight cuts)
        float shoreD = max(min(vDepth, vRound), vDepth - 0.07);
        // a one-tile creek ends at its ribbon's smooth edge, not the tiles' (creek-ribbon.js, 0055)
        shoreD = min(shoreD, vRibbon);
        if (shoreD < vDepth - 0.001) diffuseColor.a *= smoothstep(-0.005, 0.035, shoreD);
        // foam where the water laps the bank
        // Signed depth crosses zero at the actual ground/water intersection.
        float edge = (1.0 - smoothstep(0.0, 0.075, abs(shoreD)));
        float fn = texture2D(uNoiseW, vWXZ * 1.4 + vec2(uTime * 0.012, -uTime * 0.008)).r;
        float foam = edge * (0.35 + 0.65 * smoothstep(0.32, 0.7, fn + 0.08 * sin(uTime * 0.5 + vWXZ.x * 3.0 + vWXZ.y * 2.0)));
        foam *= 0.35; // (a flood creeps over the grass: only a faint scum line; lapping lines striped its shallow edge)
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.65, 0.79, 0.76), foam * 0.5);
        diffuseColor.a = max(diffuseColor.a, foam * 0.45 * step(0.001, diffuseColor.a));
        // falling water (a waterfall, a steep cascade): white streaks racing down over the lip and
        // foam boiling out across the pool at its foot
        if (vWhite > 0.01) {
          vec2 p = vCurrent;
          float s1 = texture2D(uNoiseW, vec2(p.x * 0.5 - uTime * 0.8, p.y * 2.2)).r;
          float s2 = texture2D(uNoiseW, vec2(p.x * 1.1 - uTime * 1.3, p.y * 4.6 + 0.37)).r;
          float boil = texture2D(uNoiseW, vWXZ * 1.6 + vec2(uTime * 0.05, -uTime * 0.04)).r;
          float wh = vWhite * (0.55 + 0.45 * smoothstep(0.35, 0.75, (s1 + s2) * 0.5 + (boil - 0.5) * 0.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.9, 0.9), wh * 0.85);
          diffuseColor.a = max(diffuseColor.a, wh * 0.92 * step(0.001, diffuseColor.a));
        }
      }`);
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-floodwater';
  return mat;
}
