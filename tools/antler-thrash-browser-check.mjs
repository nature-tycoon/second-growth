// nice -n 15 node tools/antler-thrash-browser-check.mjs [skin|plants]   (one part alone)
// The parts of a stag's thrashing only the graphics card does (antler-thrash-check.mjs has the rest):
//   1. the production vertex shader puts his skull and rack where rakePoint says, on the usual, close and far models,
//      and leaves his body, legs and hooves exactly where they were;
//   2. on screen only the plant he is at moves, not the same kind of plant a tile away, and no plant buffer is written.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { maleLook } = await import('../js/data/animals.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { packTurn } = await import('../js/render3d/animals/turn-bend.js');
const { distantElk } = await import('../js/render3d/animals/elk.js');
const { rakeAt, rakePoint, rakeSlot } = await import('../js/render3d/animals/antler-thrash.js');
const { Game } = await import('../js/game.js');
const part = process.argv[2];
const g = new Game(); g.newGame(1987, 'free', 'standard', 'pnw');
const browser = await openBrowser({ label: 'antler-thrash' });
try {
  if (part !== 'plants') for (const key of ['elk', 'deer']) {
    const def = maleLook(g.catalog.animal[key]), sc = adultAnimalScale(def.sprite), usual = buildSpecies(def);
    for (const [name, geo, mo] of [['usual', usual.geo, usual.motion], ['close', buildSpecies(def, { close: true }).geo, usual.motion], ['far', distantElk(usual.geo, usual.motion.elk), usual.motion]]) {
      const { position: p, aSkin: k } = geo.attributes, frames = Array.from(mo.elk.texture.image.data), skull = [], body = [];
      for (let i = 0; i < p.count; i += name === 'close' ? 3 : 1) {
        let head = 0, neck = 0; for (const v of [k.getX(i), k.getY(i), k.getZ(i), k.getW(i)]) { const id = Math.floor(v / 256), w = v % 256 / 255; if (id === 2 || id === 15) head += w; else if (id === 1) neck += w; }
        if (head > 0.995) skull.push(i); else if (p.getY(i) < def.sprite.leg * 0.25) body.push(i);
      }
      const ids = [...skull, ...body], poses = [null, ...Array.from({ length: 10 }, (_, f) => rakeAt(f * 1.7, 1))];
      const samples = poses.flatMap(o => ids.map(i => [0, 0, 0, 0, p.getX(i), p.getY(i), p.getZ(i), 0, 0, 0, 0, 0, 0, o ? rakeSlot(o.down, o.twist) : 0, k.getX(i), k.getY(i), k.getZ(i), k.getW(i), 0, 0, 0, packTurn(0, o ? o.lead : 0)]));
      const read = async axes => { const { source, uniforms } = vertexProbe(faunaMaterial(mo, geo), axes); return browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples, frames }) + ')'); };
      const xy = await read('xy'), xz = await read('xz'), n = ids.length, at = (f, j) => [xy[2 * (f * n + j)], xy[2 * (f * n + j) + 1], xz[2 * (f * n + j) + 1]];
      let off = 0, slid = 0, moved = 0;
      poses.forEach((o, f) => { if (o) ids.forEach((i, j) => {
        const got = at(f, j), rest = at(0, j);
        if (j < skull.length) { const want = rakePoint(mo, ...rest, { ...o, lead: Math.round(o.lead * 200) / 200 }); off = Math.max(off, Math.hypot(got[0] - want[0], got[1] - want[1], got[2] - want[2])); moved = Math.max(moved, Math.abs(got[1] - rest[1])); }
        else slid = Math.max(slid, Math.hypot(got[0] - rest[0], got[1] - rest[1], got[2] - rest[2]));
      }); });
      console.log(`${key} ${name}: ${skull.length} skull and rack points within ${(off * sc).toFixed(4)} tiles of the sums (he lowers them up to ${(moved * sc).toFixed(2)}); ${body.length} hoof and shin points move ${(slid * sc).toFixed(5)}`);
      assert.ok(skull.length > 50 && body.length > 20, `${key} ${name}: points to read`);
      assert.ok(off * sc < 0.006, `${key} ${name}: drawn where rakePoint says`);
      assert.ok(slid * sc < 1e-4, `${key} ${name}: hooves and shins stay put`);
    }
  }
  if (part !== 'skin') for (const plant of ['fir', 'alder', 'willow']) {
    await browser.navigate(`/tools/elk-studio/thrash.html?animal=elk&plant=${plant}&near&t=0`);
    await browser.waitFor('document.body.dataset.ready || document.body.dataset.failed', 'the stag and his plant', 40000);
    const failed = await browser.evaluate('document.body.dataset.failed || ""'); assert.equal(failed, '');
    const out = await browser.evaluate(`(async () => {
      thrashAt(1.2, 'back');
      const c = document.getElementById('c'), s = stage, W = c.width, H = c.height, grab = () => { const o = new OffscreenCanvas(W, H).getContext('2d'); o.drawImage(c, 0, 0); return o.getImageData(0, 0, W, H).data; };
      const versions = () => s.plants.reduce((n, m) => n + m.instanceMatrix.version + (m.instanceColor?.version || 0), 0), v0 = versions();
      let best = null, most = 0;
      for (let k = 0; k < 40; k++) { s.step(1 / 60); const b = s.plantShake.uShakeBy.value[0], far = Math.hypot(b.x, b.y); if (far > most) most = far; if (far > 0.025) break; }
      s.draw(0); s.draw(0); const by = s.plantShake.uShakeBy.value[0].toArray(), on = grab(); // (0 seconds: the same moment, its bend held)
      const kept = s.plantShake.uShakeOn; const real = s.plantShake.uShakeBy.value[0].clone();
      const px = (x, z) => { const v = s.camera.position.clone().set(x, s.w.heightAt(x, z) * 0 + 0.0, z).project(s.camera); return (v.x + 1) / 2 * W; };
      Object.defineProperty(s.plantShake.uShakeOn, 'value', { get: () => 0, set() {}, configurable: true }); s.draw(0); const off = grab();
      const unit = W / (s.camera.right - s.camera.left), foot = px(s.stem[0], s.stem[1]); let changed = 0, near = 0, wide = 0;
      for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) { changed++; wide = Math.max(wide, Math.abs((i / 4) % W - foot) / unit); }
      return { changed, wide, wrote: versions() - v0, bend: Math.hypot(by[0], by[1]) };
    })()`);
    console.log(`${plant}: bent ${out.bend.toFixed(3)} tiles, ${out.changed} pixels differ, the furthest ${out.wide.toFixed(2)} tiles from its stem; ${out.wrote} plant buffers written`);
    assert.ok(out.bend > 0.01 && out.changed > 300, `${plant}: the plant is seen to move`);
    assert.ok(out.wide < 0.62, `${plant}: only the plant he is at moves`);
    assert.equal(out.wrote, 0, `${plant}: no plant buffer is written while it shakes`);
  }
  browser.assertHealthy();
} finally { await browser.close(); }
console.log('antler thrash browser check passed');
