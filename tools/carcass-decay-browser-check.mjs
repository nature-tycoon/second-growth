// A connected skin can still span the joints when every vertex has reached a bone.
// Count the actual body pixels without bones covering them, right up to removal.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

async function measure() {
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: { three: '/vendor/three/three.module.js', 'three/addons/': '/vendor/three/addons/' } });
  document.head.append(map);
  const THREE = await import('three');
  const { createAnimals, maleLook } = await import('/js/data/animals.js');
  const { leavesCarcass } = await import('/js/sim/animal-life.js');
  const { Fauna } = await import('/js/render3d/fauna.js');
  const { carcassDecay, fitCarcass } = await import('/js/render3d/carcass-decay.js');
  const defs = createAnimals((await import('/js/data/animals-pnw.js')).default, 'pnw').animals.filter(leavesCarcass);
  const renderer = new THREE.WebGLRenderer({ alpha: true }), scene = new THREE.Scene(), fauna = new Fauna(scene);
  renderer.setSize(192, 192);
  const gl = renderer.getContext(), pixels = new Uint8Array(192 * 192 * 4);
  const rows = [];
  for (const base of defs) for (const def of new Set([base, maleLook(base)])) {
    const pool = fauna.pool(def);
    fitCarcass(pool);
    pool.geo.computeBoundingBox();
    const box = pool.geo.boundingBox, center = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length() * 0.55;
    const camera = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 400);
    camera.position.copy(center).add(new THREE.Vector3(45, 20, 100));
    camera.lookAt(center);
    function coverage(age) {
      const d = age == null ? null : carcassDecay({ t: 100 - age, max: 100, by: null });
      fauna.begin();
      if (!d || d.body) fauna.add(def, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, null, true, d);
      fauna.end();
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 192, 192, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) count++;
      return count;
    }
    rows.push([def.key, ...[0, 49, 55, 64.99, null].map(coverage)]);
  }
  return rows;
}

const browser = await openBrowser({ label: 'carcass-decay' });
try {
  const rows = await browser.evaluate('(' + measure.toString() + ')()', 90000);
  assert.ok(rows.length >= 11);
  for (const [key, fresh, middle, late, last, live] of rows) {
    const detail = key + ' pixels ' + [fresh, middle, late, last, live].join('/');
    assert.ok(fresh > 100 && fresh === live, detail);
    assert.ok(fresh > middle && middle > late && last === 0, detail);
  }
  assert.deepEqual(browser.errors, []);
  console.log('Carcass skin recedes before removal and live slots recover for ' + rows.length + ' PNW looks.');
} finally { await browser.close(); }
