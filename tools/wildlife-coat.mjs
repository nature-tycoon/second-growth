// Bake the recipes in tools/wildlife-coats.js into the sculpted animals' coat images and point colours.
//   node tools/wildlife-coat.mjs [animal ...]      (none: all of them)
// It always starts from the coats at BASE, never from its own output, so a recipe can be changed and rerun.
// After a studio exports a new model or coat, commit that export, point the animal's entry in BASE at it and rerun.
// Shapes, joints and motion are untouched: only colours are written.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openBrowser, projectRoot } from './browser-session.mjs';
import { paint, RECIPES } from './wildlife-coats.js';

const ORIGINAL = '1061bc04', BASE = {}; // (BASE.cougar = '<commit>' once the cougar is exported again)
const wanted = process.argv.slice(2), keys = wanted.length ? wanted : Object.keys(RECIPES);
for (const k of keys) if (!RECIPES[k]) throw Error('No recipe: ' + k);
const buf = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, srgb = c => Math.round(255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055));
const LEVELS = ['Far', 'Usual', 'Close'], DATA = { vole: 'townsend-data.js', rabbit: 'brush-rabbit-data.js' };
// How each model packs a point: [values per point, uv offset, [x, height, side] in its own units]
const PACK = {
  bear: [8, 6, d => [d[0] / 100, d[1] / 100, d[2] / 100]], beaver: [8, 6, d => [d[0] / 48, 257 - d[1] / 48, d[2] / 48]],
  coyote: [8, 6, d => [d[0] / 48, 284.4 - d[1] / 48, d[2] / 48]], bobcat: [14, 6, d => [d[0] / 500, d[1] / 500, d[2] / 500]],
  cougar: [0, 10, d => [d[0] / 30000, d[1] / 30000, d[2] / 30000]],
};

const dir = mkdtempSync(join(tmpdir(), 'coat-'));
const git = (...a) => execFileSync('git', a, { cwd: projectRoot, maxBuffer: 1 << 28 });
const load = async file => (await import(join(dir, file))).default;

// Every coat as { key, name, file, image, pos, uv, index, part, rgb, store(newRgb) → text edits }
async function coats(key) {
  const out = [];
  if (DATA[key]) {
    const file = 'js/render3d/animals/' + DATA[key];
    (await load(file)).forEach(([xyz, rgb], i) => {
      const pos = []; for (let j = 0; j < xyz.length; j += 3) pos.push([xyz[j] / 1000, xyz[j + 1] / 1000, xyz[j + 2] / 1000]);
      out.push({ key, name: LEVELS[i], file, pos, rgb, store: n => [JSON.stringify(rgb), JSON.stringify([...n])] });
    });
  } else if (key === 'elk' || key === 'deer') {
    const models = await load('assets/elk/models.js');
    const stages = ['cow', 'bare', 'hard', 'v1', 'v2', 'v3'].map(s => key === 'deer' ? 'bt' + s : s), files = new Set(git('ls-tree', '-r', '--name-only', base(key), 'assets/elk').toString().split('\n'));
    for (const stage of stages) for (const level of ['Far', 'Usual', 'Elk']) {
      const own = `assets/elk/${stage}-${level}.js`, file = files.has(own) ? own : 'assets/elk/models.js';
      const [text, tris] = files.has(own) ? await load(own) : models[stage][level];
      const raw = new Uint8Array(buf(text)), d = new DataView(raw.buffer), pos = [], uv = [], part = [], rgb = [], k = key === 'deer' ? 16.8 : 24;
      for (let j = 0; j < raw.length; j += 22) {
        pos.push([d.getInt16(j, true) / k, d.getInt16(j + 2, true) / k, d.getInt16(j + 4, true) / k]); part.push(raw[j + 16]);
        uv.push(d.getUint16(j + 12, true) / 65535, d.getUint16(j + 14, true) / 65535); rgb.push(raw[j + 9], raw[j + 10], raw[j + 11]);
      }
      out.push({ key, name: stage + '-' + level, file, image: `assets/elk/${stage}-${level}.webp`, pos, uv, part, rgb, bull: key === 'elk' && stage !== 'cow', index: [...new Uint16Array(buf(tris))],
        store: n => { const r = raw.slice(); n.forEach((v, i) => { r[Math.floor(i / 3) * 22 + 9 + i % 3] = v; }); return [text, Buffer.from(r).toString('base64')]; } });
    }
  } else for (const level of LEVELS) {
    const file = `assets/${key}/${level}.js`, r = await load(file), pos = []; let uv = [], field = 'rgb';
    if (key === 'otter') {
      field = 'color'; const p = new Float32Array(buf(r.position)); uv = [...new Float32Array(buf(r.uv))];
      for (let j = 0; j < p.length; j += 3) pos.push([p[j], p[j + 2], p[j + 1]]);
    } else {
      const d = new Int16Array(buf(r.data)), [size, at, place] = PACK[key], n = size || (level === 'Close' ? 12 : 10);
      for (let j = 0; j < d.length; j += n) { pos.push(place(d.subarray(j, j + 3))); uv.push(d[j + at] / 32767, d[j + at + 1] / 32767); }
    }
    const image = key === 'cougar' && level !== 'Close' ? null : `assets/${key}/${level}.${['bear', 'bobcat', 'cougar'].includes(key) ? 'webp' : 'png'}`;
    out.push({ key, name: level, file, image, pos, uv, index: [...new Uint16Array(buf(r.index))], rgb: [...Buffer.from(r[field], 'base64')], store: n => [r[field], Buffer.from(n).toString('base64')] });
  }
  return out;
}
const base = key => BASE[key] || ORIGINAL;

// In the page: repaint one image. Each texel finds its resting point through the triangle that covers it.
async function repaint({ key, image, pos, uv, index, part, box, bull }) {
  const { paint } = await import('/coats.js');
  const bmp = await createImageBitmap(await (await fetch('/' + image)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = bmp.width, H = bmp.height;
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const im = g.getImageData(0, 0, W, H), px = im.data, at = new Float32Array(W * H * 3), who = new Uint8Array(W * H);
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]], [a, b, c] = v.map(i => [uv[2 * i] * W - .5, uv[2 * i + 1] * H - .5]), id = 1 + (part ? Math.max(...v.map(i => part[i])) : 0);
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    const e = .001, ys = [a[1], b[1], c[1]], xs = [a[0], b[0], c[0]];
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(H - 1, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(W - 1, Math.ceil(Math.max(...xs))); x++) {
      const l = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, m = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, n = 1 - l - m;
      if (l < -e || m < -e || n < -e) continue;
      const k = y * W + x; who[k] = id; for (let j = 0; j < 3; j++) at[3 * k + j] = l * pos[v[0]][j] + m * pos[v[1]][j] + n * pos[v[2]][j];
    }
  }
  let edge = []; for (let k = 0; k < who.length; k++) if (who[k]) edge.push(k);
  const inside = edge.length;
  while (edge.length) { // (the padding round each island takes its nearest point, so no seam shows at a distance)
    const next = [];
    for (const k of edge) for (const n of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < who.length && !who[n]) {
      who[n] = who[k]; at.copyWithin(3 * n, 3 * k, 3 * k + 3); next.push(n);
    }
    edge = next;
  }
  const lin = Float64Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4), srgb = c => 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
  const [lo, hi, wide] = box;
  for (let k = 0; k < who.length; k++) {
    const X = at[3 * k], Y = at[3 * k + 1], Z = Math.abs(at[3 * k + 2]);
    const o = paint(key, { X, H: Y, Z, x: (X - lo[0]) / (hi[0] - lo[0]), h: (Y - lo[1]) / (hi[1] - lo[1]), z: Z / wide, part: who[k] - 1, bull }, [lin[px[4 * k]], lin[px[4 * k + 1]], lin[px[4 * k + 2]]]);
    for (let j = 0; j < 3; j++) px[4 * k + j] = Math.round(srgb(o[j]));
  }
  g.putImageData(im, 0, 0);
  const bytes = new Uint8Array(await (await cv.convertToBlob({ type: image.endsWith('png') ? 'image/png' : 'image/webp', quality: .92 })).arrayBuffer());
  let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { data: btoa(s), covered: inside / who.length };
}

const written = new Map();
try {
  for (const key of keys) {
    const folder = DATA[key] ? 'js/render3d/animals/' + DATA[key] : 'assets/' + (key === 'deer' ? 'elk' : key);
    execFileSync('tar', ['-x', '-C', dir], { input: git('archive', base(key), folder) });
  }
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}'); writeFileSync(join(dir, 'index.html'), '<!doctype html><title>coats</title>');
  cpSync(new URL('./wildlife-coats.js', import.meta.url), join(dir, 'coats.js'));
  const browser = await openBrowser({ root: dir });
  try {
    for (const key of keys) {
      const all = await coats(key), usual = all.find(c => c.name === 'Usual') || all.find(c => c.name.endsWith('Usual'));
      const lo = [1e9, 1e9], hi = [-1e9, -1e9]; let wide = 0;
      for (const p of usual.pos) { for (let j = 0; j < 2; j++) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); } wide = Math.max(wide, Math.abs(p[2])); }
      for (const c of all) {
        const rgb = []; c.pos.forEach(([X, H, z], i) => {
          const Z = Math.abs(z), p = { X, H, Z, x: (X - lo[0]) / (hi[0] - lo[0]), h: (H - lo[1]) / (hi[1] - lo[1]), z: Z / wide, part: c.part?.[i], bull: c.bull };
          rgb.push(...paint(key, p, c.rgb.slice(3 * i, 3 * i + 3).map(v => lin(v / 255))).map(srgb));
        });
        const [was, now] = c.store(rgb), text = written.get(c.file) ?? readFileSync(join(dir, c.file), 'utf8');
        if (text.split(was).length !== 2) throw Error(`${key} ${c.name}: point colours not found once in ${c.file}`);
        written.set(c.file, text.replace(was, () => now));
        let note = '';
        if (c.image) {
          const r = await browser.evaluate(`(${repaint})(${JSON.stringify({ key, image: c.image, pos: c.pos, uv: c.uv, index: c.index, part: c.part, box: [lo, hi, wide], bull: c.bull })})`);
          written.set(c.image, Buffer.from(r.data, 'base64')); note = `, image ${(r.data.length * .75 / 1024).toFixed(0)} KB, ${(r.covered * 100).toFixed(0)}% covered`;
        }
        console.log(`${key} ${c.name}: ${c.pos.length} points${note}`);
      }
    }
  } finally { await browser.close(); }
  for (const [f, data] of written) writeFileSync(join(projectRoot, f), data);
  console.log(`Wrote ${written.size} files`);
} finally { rmSync(dir, { recursive: true, force: true }); }
