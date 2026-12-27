// node tools/elk-studio/canter.mjs   (run again after pack.py, which writes models.js without it)
// The elk's canter: the approved gallop with its legs solved again for a shorter stride. The trunk, neck and
// head keep the gallop's own frames, and the feet land at the same moments, so the game can blend the two
// by speed with the hooves still planted. The leg solve is build.py's write_asset, and must first
// reproduce the gallop in models.js to within rounding.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const CANTER = 1.6, GALLOP = 2.6, STANCE = .30; // metres a stride, and the share of it each hoof is down
const file = new URL('../../assets/elk/models.js', import.meta.url);
const { default: models } = await import(file);
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const softplus = v => v > 30 ? v : Math.log1p(Math.exp(v));

function legRows(bind, stride) {
  const rows = [], P = bind.map(([x, y]) => [x / .002, y / .002]), swept = stride * STANCE / .002;
  for (let f = 0; f <= 80; f++) {
    const t = f / 80, phase = t * 2 * Math.PI, row = {};
    const bounce = -15 + 25 * Math.cos(phase + .36), pitch = .075 * Math.sin(phase + .55);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), root = [P[0][0], P[0][1] + bounce];
    for (const [k, front, side] of [[3, 0, 0], [6, 0, 1], [9, 1, 0], [12, 1, 1]]) {
      const u = (((t - .375 * front - .1375 * side) % 1) + 1) % 1, s = Math.max(0, Math.min(1, (u - STANCE) / (1 - STANCE)));
      const lift = Math.sin(Math.PI * s) ** 2;
      const reach = swept * (.5 + (smooth(s) - u) / STANCE) + (side ? 26 : -26) + (front ? 16 : -16);
      const toe = -lift * (1.45 - s) * .72;
      const a = [P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]], b = [P[k + 2][0] - P[k + 1][0], P[k + 2][1] - P[k + 1][1]];
      const la = Math.hypot(...a), lb = Math.hypot(...b), hx = P[k][0] - P[0][0], hy = P[k][1] - P[0][1];
      const px = hx + a[0] + b[0] + reach, py = hy + a[1] + b[1] - bounce + (front ? 85 : 69) * lift * (1.35 - .7 * s);
      let dx = cp * px + sp * py - hx;
      const dy = -sp * px + cp * py - hy, slide = (front ? .31 : .21) * reach;
      dx -= slide;
      const length = Math.hypot(dx, dy), stretch = 7 * softplus((-(la + lb - length) + 1.5) / 7);
      const sx = dx * stretch / length + slide, sy = dy * stretch / length;
      const bend = Math.acos(Math.max(-1, Math.min(1, ((length - stretch) ** 2 - la * la - lb * lb) / (2 * la * lb)))) * (front ? -1 : 1);
      const top = Math.atan2(dy, dx) - Math.atan2(lb * Math.sin(bend), la + lb * Math.cos(bend));
      const angles = [pitch + top - Math.atan2(a[1], a[0]), pitch + top + bend - Math.atan2(b[1], b[0]), toe];
      // Walk the chain in the world, then precompose each joint's inverse bind, as pack.py does.
      let at = [root[0] + cp * (hx + sx) - sp * (hy + sy), root[1] + sp * (hx + sx) + cp * (hy + sy)];
      for (let j = 0; j < 3; j++) {
        const c = Math.cos(angles[j]), n = Math.sin(angles[j]), [x, y] = P[k + j], next = P[k + j + 1];
        row[k + j] = [c, n, (at[0] - c * x + n * y) * .002, (at[1] - n * x - c * y) * .002];
        if (j < 2) { const ox = next[0] - x, oy = next[1] - y; at = [at[0] + c * ox - n * oy, at[1] + n * ox + c * oy]; }
      }
    }
    rows.push(row);
  }
  return rows;
}

for (const [name, look] of Object.entries(models)) {
  const rig = look.rig;
  if (!rig) continue;
  const raw = Buffer.from(rig.frames, 'base64');
  let frames = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const size = 81 * 64;
  if (rig.canter) frames = frames.slice(0, rig.canter.row * 64);
  const run = frames.slice(size, 2 * size);
  let off = 0;
  legRows(rig.bind, GALLOP).forEach((row, f) => Object.entries(row).forEach(([j, m]) => m.forEach((v, i) => { off = Math.max(off, Math.abs(v * 10000 - run[f * 64 + j * 4 + i])); })));
  console.log(name, 'gallop reproduced within', off.toFixed(2), 'of 10000');
  assert.ok(off < 3, 'the leg solve no longer matches the packed gallop');
  const canter = run.slice();
  legRows(rig.bind, CANTER).forEach((row, f) => Object.entries(row).forEach(([j, m]) => m.forEach((v, i) => { canter[f * 64 + j * 4 + i] = Math.round(v * 10000); })));
  const out = new Int16Array(frames.length + size);
  out.set(frames); out.set(canter, frames.length);
  rig.canter = { row: frames.length / 64, stride: CANTER };
  rig.frames = Buffer.from(out.buffer).toString('base64');
}
const head = readFileSync(file, 'utf8').split('\n')[0];
writeFileSync(file, head + '\nexport default ' + JSON.stringify(models) + ';\n');
