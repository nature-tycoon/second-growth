// Moves the fitted joints through full ranges at every detail level: edge stretch, planted soles, muzzle reach.
import { register } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs';
register('../three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../../js/render3d/animals/animal-model.js');
const { createAnimals } = await import('../../js/data/animals.js');
const def = createAnimals((await import('../../js/data/animals-pnw.js')).default, 'pnw').animals.find(d => d.sprite.meadowSculpt);
const report = {}, base = buildSpecies(def).motion;
for (const [lod, o] of Object.entries({ far: { far: true }, usual: {}, close: { close: true } })) {
  const { geo } = buildSpecies(def, o), A = geo.attributes, N = A.position.count, rest = [];
  for (let i = 0; i < N; i++) rest.push([A.position.getX(i), A.position.getY(i), A.position.getZ(i)]);
  const move = (clip, t) => rest.map(([x, y, z], i) => {
    const part = A.aPart.getX(i), px = A.aPivot.getX(i), py = A.aPivot.getY(i), pz = A.aPivot.getZ(i), ear = A.aExtN.getX(i) ** 2 + A.aExtN.getY(i) ** 2 + A.aExtN.getZ(i) ** 2 > 8, w = ear ? 1 : A.aExt.getX(i);
    let q = [x, y, z]; const c = Math.cos, s = Math.sin;
    if (part === 8 && clip === 'nod') { const a = -t * base.head; q = [px + (x - px) * c(a) - (y - py) * s(a), py + (x - px) * s(a) + (y - py) * c(a), z]; }
    if (part === 5 && clip === 'tail') { const a = .34 * Math.sin(t * 6.283); q = [px + (x - px) * c(a) + z * s(a), y, -(x - px) * s(a) + z * c(a)]; }
    if (part >= 1 && part <= 4 && clip === 'walk') {
      const off = part === 2 || part === 3 ? .5 : 0, lag = part > 2 ? .22 : 0, cy = (t + off + lag) % 1, st = .56, u = Math.max(0, (cy - st) / (1 - st)), back = u * u * (3 - 2 * u);
      const k = Math.min(1, Math.max(0, (py - y) / (.82 * py)));
      q = [x + k * (.5 * st - cy + back) * base.stride, y + k * 4 * back * (1 - back) * py * .2, z];
    }
    return q.map((v, j) => rest[i][j] + w * (v - rest[i][j]));
  });
  const edges = [], ix = geo.index, d = (p, i, j) => Math.hypot(...p[i].map((v, k) => v - p[j][k]));
  for (let t = 0; t < ix.count; t += 3) for (let k = 0; k < 3; k++) { const i = ix.getX(t + k), j = ix.getX(t + (k + 1) % 3); edges.push([i, j, d(rest, i, j)]); }
  const out = report[lod] = { vertices: N, soles: Math.min(...rest.map(p => p[1])) };
  for (const clip of ['nod', 'walk', 'tail']) {
    let hi = [0], lo = [9];
    for (let f = 0; f <= 24; f++) { const p = move(clip, f / 24); for (const [i, j, r] of edges) { const e = d(p, i, j) / r, info = [+e.toFixed(3), f, rest[i].map(v => +v.toFixed(2)).join(' ')]; if (e > hi[0]) hi = info; if (e < lo[0]) lo = info; } }
    out[clip] = { stretch: hi, squeeze: lo };
    if (!(lo[0] > 1 / 8 && hi[0] < 8)) process.exitCode = 1;
  }
  const down = move('nod', 1); out.muzzleDown = +Math.min(...down.filter((_, i) => A.aPart.getX(i) === 8).map(p => p[1])).toFixed(3);
}
mkdirSync('tools/release-output/vole-studio', { recursive: true });
writeFileSync('tools/release-output/vole-studio/neck.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report).replaceAll('},"', '},\n"'));
