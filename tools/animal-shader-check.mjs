// node tools/animal-shader-check.mjs
// Every animal's shader, for every look on every map, calls only functions it contains. The shaders are put
// together from parts by trait, and a part left out for one kind (the turning functions, for canopy climbers) but
// still called draws that animal not at all: the canopy monkeys vanished on three maps that way, 2026-12-26.
// Only the graphics chip compiles GLSL, so this reads the finished source instead.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readdirSync } from 'node:fs';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { ANIMALS, loadAnimals, drawLooks } = await import('../js/data/animals.js');

const BUILT_IN = new Set(`radians degrees sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh pow exp log exp2 log2 sqrt inversesqrt abs sign
floor trunc round roundEven ceil fract mod modf min max clamp mix step smoothstep isnan isinf floatBitsToInt floatBitsToUint intBitsToFloat uintBitsToFloat
length distance dot cross normalize faceforward reflect refract matrixCompMult outerProduct transpose determinant inverse lessThan lessThanEqual greaterThan
greaterThanEqual equal notEqual any all not texture textureSize textureLod textureProj textureGrad texelFetch textureOffset texture2D texture2DLodEXT textureCube
texture2DProj texture2DLod texture2DGradEXT textureCubeLodEXT dFdx dFdy fwidth packUnorm2x16 unpackUnorm2x16 packHalf2x16 unpackHalf2x16
if for while switch return defined void float int uint bool vec2 vec3 vec4 ivec2 ivec3 ivec4 uvec2 uvec3 uvec4 bvec2 bvec3 bvec4 mat2 mat3 mat4 layout`.split(/\s+/));
// (what three.js adds in front of every built-in material's shader: WebGLProgram)
const PREFIX = new Set([...THREE.ShaderChunk.colorspace_pars_fragment.matchAll(/\b\w+\s+(\w+)\s*\(/g)].map(m => m[1]).concat('linearToOutputTexel', 'toneMapping', 'luminance'));
const include = s => { while (/^[ \t]*#include +<[\w\d./]+>/m.test(s)) s = s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, n) => THREE.ShaderChunk[n] ?? ''); return s; };
export function missing(source) {
  const s = include(source).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const own = new Set([...s.matchAll(/\b(?:void|bool|u?int|float|[iub]?vec[234]|mat[234]|[A-Z]\w+)\s+(\w+)\s*\(/g)].map(m => m[1]));
  for (const m of s.matchAll(/#define\s+(\w+)/g)) own.add(m[1]);
  for (const m of s.matchAll(/\bstruct\s+(\w+)/g)) own.add(m[1]);
  return [...new Set([...s.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].map(m => m[1]))].filter(n => !own.has(n) && !BUILT_IN.has(n) && !PREFIX.has(n));
}
assert.deepEqual(missing('float a() { return 1.0; }\nvoid main() { float x = a() + sin(b()); }'), ['b'], 'the reader finds a missing function');

// (three.js's own shader names functions in parts an animal's material never switches on)
const OPTIONAL = new Set(['vertexShader', 'fragmentShader'].flatMap(p => missing(THREE.ShaderLib.lambert[p])));
assert.ok(!OPTIONAL.has('walkShare'));

const bad = new Map(), maps = readdirSync(new URL('../js/data/', import.meta.url)).map(f => f.match(/^animals-(\w+)\.js$/)?.[1]).filter(Boolean);
let shaders = 0;
const read = (map, def, level, { geo, motion }) => {
  const mat = faunaMaterial(motion, geo), shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  mat.onBeforeCompile(shader);
  for (const part of ['vertexShader', 'fragmentShader']) for (const name of missing(shader[part])) {
    if (OPTIONAL.has(name)) continue;
    const k = `${name}() in the ${part === 'vertexShader' ? 'vertex' : 'fragment'} shader`; if (!bad.has(k)) bad.set(k, new Set()); bad.get(k).add(`${map}/${def.key}${level}`);
  }
  shaders++; geo.dispose(); mat.dispose();
};
for (const map of maps) {
  const data = (await import(`../js/data/animals-${map}.js`)).default;
  if (typeof data !== 'function' && !data) continue;
  loadAnimals(data);
  for (const def of ANIMALS.values()) if (def?.sprite) for (const look of drawLooks(def)) read(map, look, '', buildSpecies(look));
}
for (const [k, who] of bad) console.log(`FAIL ${k}: ${[...who].join(', ')}`);
assert.equal(bad.size, 0, 'a shader calls a function it doesn\'t have');
assert.ok(shaders > 150 && maps.length >= 7, `${shaders} shaders on ${maps.length} maps`);
console.log(`PASS ${shaders} animal shaders on ${maps.length} maps call only functions they contain`);
