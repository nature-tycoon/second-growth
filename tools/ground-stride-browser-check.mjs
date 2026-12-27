// Exercise the real gait clock and read the soles back from the production vertex shader.
// A level, straight track isolates the stride from turns and terrain (motion-sweep covers those).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, soles, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { maleLook } = await import('../js/data/animals.js');
const { Game } = await import('../js/game.js');

const browser = await openBrowser({ label: 'ground-stride' });
try {
  for (const [map, key, run, fps, bull] of [['pnw', 'raccoon', 1, 60], ['pnw', 'bear', .6, 30], ['pnw', 'bear', 1, 60], ['pnw', 'bear', 1.6, 60], ['pnw', 'raccoon', 1.33, 60], ['pnw', 'raccoon', 1.6, 60], ['pnw', 'coyote', .6, 30], ['pnw', 'coyote', 1, 60], ['pnw', 'coyote', 1.33, 60], ['pnw', 'cougar', 1, 60], ['pnw', 'coyote', 1.6, 60], ['serengeti', 'lion', .6, 30], ['pnw', 'elk', 1, 60], ['pnw', 'elk', 1.3, 60], ['pnw', 'elk', 1.9, 60], ['pnw', 'elk', 2.7, 60],
    ['pnw', 'bobcat', .6, 30], ['pnw', 'bobcat', 1, 60], ['pnw', 'bobcat', 1.33, 60], ['pnw', 'bobcat', 1.6, 60],
    ['pnw', 'elk', 1, 60, true], ['pnw', 'elk', 1.3, 60, true], ['pnw', 'elk', 1.9, 60, true], ['pnw', 'elk', 2.7, 60, true], ['serengeti', 'zebra', 2, 60], ['pnw', 'vole', 1, 60], ['pnw', 'vole', 1.6, 60], ['pnw', 'rabbit', 1, 60], ['pnw', 'rabbit', 2.2, 60]]) {
    const game = new Game();
    game.newGame(1987, 'free', 'standard', map);
    game.speed = 4; // (dt below is watch pace, which sets how far an elk's run opens out)
    const baseDef = game.catalog.animal[key], def = bull ? maleLook(baseDef) : baseDef;
    const { geo, motion: mo } = buildSpecies(def);
    const { mat, source, uniforms } = vertexProbe(faunaMaterial(mo)), { feet, skin } = soles(geo);
    const sc = adultAnimalScale(def.sprite), dt = .45 / fps, dx = def.speed * run * dt;
    const drop = run < 1 ? def.sprite.leg * .3 : 0;
    const a = { run, phase: 0, x: 0, y: 0 }, st = { gait: 0, fly: 0, legClock: 0, legPhase: 0 };
    const samples = [];
    for (let frame = 0; frame < fps * 5; frame++) {
      a.phase += dt * 6 * run * (def.sprite.beat ?? 1); a.x += dx;
      gait({ a, st, game, def, mo, sc, dx, dz: 0, moving: true, k: 6 / fps });
      if (frame >= fps * 2) for (const foot of feet) samples.push([...foot, st.legPhase, st.gait, drop ? -2 - drop : 0, 0, ...skin[foot[0]-1]]);
    }
    const xy = await browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source, uniforms, samples, frames:mo.elk && Array.from(mo.elk.texture.image.data) }) + ')');
    const planted = [0, 0, 0, 0], lifts = [0, 0, 0, 0];
    let slip = 0, sunk = 0, contacts = 0;
    for (let i = 0; i < samples.length; i++) {
      const leg = i % 4, base = feet[leg][5] + drop, h = (xy[2*i+1] - base) / mo.len;
      sunk = Math.max(sunk, -h);
      if (h > .02) lifts[leg]++;
      if (i < 4 || h > .001 || xy[2*i-7] - base > .001 * mo.len) continue;
      planted[leg]++; contacts++;
      slip += Math.abs(dx + (xy[2*i] - xy[2*i-8]) * sc) / dx;
    }
    console.log(def.key, run, { planted, lifts, slip: slip / contacts, sunk });
    assert.ok(planted.every(n => n > fps * .8) && lifts.every(n => n > fps * .4), 'each foot plants and lifts');
    assert.ok(sunk < .005 && slip / contacts < .04, 'level stance with less than 4% mean slip');
    geo.dispose(); mat.dispose();
  }
} finally { await browser.close(); }
