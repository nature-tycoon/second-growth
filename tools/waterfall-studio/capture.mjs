// Pictures of the waterfall as the game draws it (decision 0050): the same views, light and season each time.
//   nice -n 15 node tools/waterfall-studio/capture.mjs <outDir> [shots...]
import { writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser } from '../browser-session.mjs';

const [outArg, ...only] = process.argv.slice(2);
if (!outArg) throw new Error('usage: node tools/waterfall-studio/capture.mjs <outDir> [shots...]');
const out = resolve(outArg); await mkdir(out, { recursive: true });
const base = { zoom: 5, turn: 0, hour: 0.4, month: 3, q: 0.95, quality: 'high', time: 8, snow: 0 };
const SHOTS = {
  close: {}, closer: { zoom: 9 }, left: { turn: 1 }, back: { turn: 2 }, right: { turn: 3 }, play: { zoom: 1.1 }, mid: { zoom: 2.4 },
  // (a fifth of a second apart, then minutes later: it must have moved, and still hang together)
  move1: { zoom: 7, time: 8.2 }, move2: { zoom: 7, time: 8.4 }, move3: { zoom: 7, time: 8.6 }, late1: { zoom: 7, time: 95 }, late2: { zoom: 7, time: 412 }, late3: { zoom: 7, time: 3605 },
  spill: { zoom: 6, spill: true }, murky: { q: 0.15 }, clearing: { q: 0.38 }, dusk: { hour: 0.855 }, night: { hour: 0.95 }, ice: { month: 10, snow: 1 },
  fast: { quality: 'fast' }, light: { quality: 'light' },
};
const names = Object.keys(SHOTS).filter(n => !only.length || only.includes(n));
const b = await openBrowser({ label: 'waterfall', width: 960, height: 600, software: false });
let at = '';
try {
  for (const name of names.sort((p, q) => (SHOTS[p].quality || 'high').localeCompare(SHOTS[q].quality || 'high'))) {
    const s = { ...base, ...SHOTS[name] };
    if (at !== s.quality) {
      await b.navigate('/tools/release-scenes.html?' + new URLSearchParams({ map: 'pnw', scene: 'start', quality: s.quality }));
      await b.waitFor(`!!window.releaseScene?.ready && window.releaseScene.map === 'pnw'`, 'scene ready');
      at = s.quality;
    }
    const png = await b.evaluate(`(async () => {
      const s = ${JSON.stringify(s)}, { game: g, renderer: r } = window.releaseScene, w = g.world, ui = { clean: true, overlay: 'none' };
      const { fallTiles } = await import('/js/maps/landform.js'), { snow } = await import('/js/render3d/snow.js');
      const i = fallTiles(w)[0], x = i % w.w, y = Math.floor(i / w.w);
      g.day = Math.floor(g.day / 120) * 120 + s.month * 10 + 2;
      // (a full beaver dam's spill, the same water: staged across the creek four tiles below the pool)
      if (s.spill) { const a = i + 5 * w.w; w.damSpills = [{ site: a, axis: [0, 1], edges: [[a, a + w.w]], crest: Math.min(...w.corners(x, y + 5)) + 0.75 }]; r.terrain.buildWater(true); }
      w.waterQ.fill(s.q); r.terrain.refreshWaterQuality();
      r.dayCycleOn = true; r.setTimeOfDay(s.hour); r.zoom = s.zoom; r.az = r.azTarget = Math.PI / 4 + s.turn * Math.PI / 2; r.centerOn(x + 0.5, y + (s.spill ? 6 : 0.9)); r.updateCamera();
      for (let k = 0; k < 12; k++) r.draw(g, ui, 0.5);
      snow.uSnow.value = g.snow = s.snow; r.time = s.time; r.draw(g, ui, 0);
      return r.capture(g, ui, false).toDataURL('image/png');
    })()`);
    await writeFile(join(out, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    console.log(name);
  }
  b.assertHealthy();
} finally { await b.close(); }
