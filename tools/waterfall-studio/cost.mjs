// What the waterfall costs to draw close up, with it shown and hidden by turns:  nice -n 15 node tools/waterfall-studio/cost.mjs
import { openBrowser } from '../browser-session.mjs';
const b = await openBrowser({ label: 'waterfall-cost', width: 1200, height: 750, pixelRatio: 2, software: false });
try {
  for (const quality of ['high', 'light']) {
    await b.navigate('/tools/release-scenes.html?' + new URLSearchParams({ map: 'pnw', scene: 'start', quality }));
    await b.waitFor(`!!window.releaseScene?.ready`, 'scene ready');
    for (const zoom of [1.1, 4.5]) console.log(quality, 'zoom', zoom, await b.evaluate(`(async () => {
      const { game: g, renderer: r } = window.releaseScene, w = g.world, ui = { clean: true, overlay: 'none' }, { fallTiles } = await import('/js/maps/landform.js');
      const i = fallTiles(w)[0], gl = r.gl.getContext(), px = new Uint8Array(4), t = r.terrain, parts = [t.falls, t.fallRock];
      r.zoom = ${zoom}; r.centerOn(i % w.w + 0.5, Math.floor(i / w.w) + 0.9); r.updateCamera();
      const draw = on => { for (const m of parts) m.visible = on; const s = performance.now(); r.draw(g, ui, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - s; };
      for (let k = 0; k < 30; k++) draw(true);
      const on = [], off = []; for (let k = 0; k < 160; k++) (k % 2 ? on : off).push(draw(k % 2 === 1));
      const mid = a => a.sort((p, q) => p - q)[a.length >> 1];
      return 'with ' + mid(on).toFixed(2) + ' ms, without ' + mid(off).toFixed(2) + ' ms, ' + parts.reduce((n, m) => n + m.geometry.index.count / 3, 0) + ' triangles';
    })()`));
  }
} finally { await b.close(); }
