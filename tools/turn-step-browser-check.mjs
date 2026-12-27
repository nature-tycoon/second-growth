// nice -n 15 node tools/turn-step-browser-check.mjs [--print] [--json=file]
// Do the feet stay put while an animal turns? Drives the real turn and leg clock (turnBody, gait) through a
// quarter turn on the spot and a turn at a walk, for one animal of every kind of leg, and reads the soles back
// from the production vertex shader. A foot on the ground should stay where it is in the world while the body
// comes round over it. Without steps every foot slides the whole way (slip 100%).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
import { readFeet, soles, vertexProbe } from './read-feet.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const { turnBody } = await import('../js/render3d/actors-common.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { maleLook } = await import('../js/data/animals.js');
const { packTurn } = await import('../js/render3d/animals/turn-bend.js');
const { travelSpeed } = await import('../js/sim/climb-pace.js');
const { turnRate } = await import('../js/sim/steering.js');
const { Game } = await import('../js/game.js');

const print = process.argv.includes('--print'), json = process.argv.find(a => a.startsWith('--json='))?.slice(7);
const FPS = 120, DAY = 0.72;
// The most a planted foot may slide, as a share of how far the body carried it (its turn and its walk). Legs that swing rather
// than plant (no mo.stride) and hops are looser.
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const KINDS = [['pnw', 'deer', .3, .25], ['pnw', 'elk', .35, .25], ['pnw', 'bear', .35, .25], ['pnw', 'cougar', .35, .25], ['pnw', 'coyote', .3, .25], ['pnw', 'bobcat', .3, .25],
  ['pnw', 'raccoon', .3, .25], ['pnw', 'vole', .3, .25], ['pnw', 'rabbit', .35, .3], ['pnw', 'newt', .35, .3], ['serengeti', 'zebra', .3, .25], ['serengeti', 'elephant', .3, .25],
  // (swinging legs have no flat stance: walking slides some with or without a turn, 72% for a crow before any of this. A turtle's
  // and an ostrich's feet stand almost under the turning point, so a small drift is a large share)
  ['pnw', 'turtle', .75, .65], ['pnw', 'crow', .4, .85], ['pnw', 'heron', .45, .6], ['amazon', 'tapir', .35, null], ['serengeti', 'ostrich', .8, null]].filter(k => !only || only.includes(k[1]));
const browser = await openBrowser({ label: 'turn-step' }), games = {}, rows = [];
const read = (probe, samples) => browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ ...probe, samples }) + ')');
try {
  for (const [map, key, ...limits] of KINDS) {
    const game = games[map] ||= (() => { const g = new Game(); g.newGame(1987, 'free', 'standard', map); g.speed = 1; return g; })();
    const def = game.catalog.animal[key], { geo, motion: mo } = buildSpecies(def), sc = adultAnimalScale(def.sprite);
    const mats = ['xz', 'xy'].map(axes => vertexProbe(faunaMaterial(mo), axes)), frames = mo.elk && Array.from(mo.elk.texture.image.data);
    const parts = new Set(geo.attributes.aPart.array), found = soles(geo), feet = found.feet.filter((_, i) => parts.has(i + 1)), skin = found.skin;
    for (const [h, how] of ['spot', 'walk'].entries()) {
      const most = limits[h];
      if (most == null) continue; // (its legs swing the whole stride at a walk: nothing planted to read)
      const a = { id: 1, state: how === 'walk' ? 'walk' : 'idle', move: 'ground', run: 0, phase: 0, x: 0, y: 0, heading: 0 }, st = { yaw: 0, gait: how === 'walk' ? 1 : 0, fly: 0, px: 0, py: 0 };
      const samples = [], poses = [], cell = { game, a, def, st, mo, sc, k: 6 / FPS, frameDt: 1 / FPS, time: 0, flying: false, swimming: false, afloat: false, cling: null, perchSite: null, snagTop: null, returning: false, munch: -1 };
      const pace = travelSpeed(def) * DAY / FPS;
      if (how === 'spot') a.heading = Math.PI / 2;
      for (let f = 0; f < 3 * FPS; f++) {
        a.phase += DAY / FPS * 6 * (def.sprite.beat ?? 1);
        if (how === 'walk') { a.heading += (f > FPS / 2 ? 0.6 : 0) * turnRate(def) * DAY / FPS; a.x += Math.cos(a.heading) * pace; a.y += Math.sin(a.heading) * pace; }
        turnBody(cell); gait(cell);
        st.wing = def.move === 'fly' ? a.phase * Math.PI : undefined;
        const phase = def.move === 'fly' ? st.wing + (st.stepOff || 0) + (st.turnOff || 0) : (st.legPhase ?? a.phase * Math.PI);
        poses.push({ x: a.x, z: a.y, yaw: st.yaw, gait: st.gait, turning: st.turning });
        for (const foot of feet) samples.push([...foot, phase, st.gait, 0, 0, ...(skin[foot[0] - 1].length ? skin[foot[0] - 1] : [0, 0, 0, 0]), 0, 0, 0, packTurn(st.turnQ || 0, st.lead || 0)]);
      }
      const [xz, xy] = [await read({ ...mats[0], mat: 0, frames }, samples), await read({ ...mats[1], mat: 0, frames }, samples)];
      const n = feet.length, at = (f, i) => { const o = 2 * (f * n + i), p = poses[f], x = xz[o] * sc, z = xz[o + 1] * sc, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + c * x + s * z, p.z - s * x + c * z, xy[o + 1]]; };
      if (process.env.TRACE) for (let f = 0; f < 160; f += 4) console.log(f, poses[f].yaw.toFixed(2), poses[f].gait.toFixed(2), samples[f * n].at(-1).toFixed(2), feet.map((_, i) => at(f, i).map((v, j) => (j < 2 ? v / sc : v).toFixed(1)).join(',')).join('  '));
      // (planted: down, and for two frames either side, so neither end of a quick swing counts. A leg that only
      // swings has no flat stance: the low part of its arc, while it goes back)
      let slid = 0, dragged = 0, lifts = 0, still = 0, all = 0;
      const pos = poses.map((_, f) => feet.map((_, i) => at(f, i)));
      const range = feet.map((_, i) => { const h = pos.map(p => p[i][2]); return [[...h].sort((a, b) => a - b)[h.length >> 1], Math.max(...h) - Math.min(...h)]; }); // (it stands most of the time: the ground is its middle height. A heron's toes hang below it)
      const down = (f, i) => Math.abs(pos[f]?.[i][2] - range[i][0]) <= (mo.stride ? Math.max(0.004 * mo.len, 0.03 * range[i][1]) : 0.12 * range[i][1]);
      for (let f = 3; f < poses.length - 2; f++) {
        const turn = Math.abs(poses[f].yaw - poses[f - 1].yaw), walk = Math.hypot(poses[f].x - poses[f - 1].x, poses[f].z - poses[f - 1].z); if (turn * FPS < 0.1) continue;
        all += turn; if (poses[f].gait < 0.12) still += turn;
        for (let i = 0; i < n; i++) {
          if (![-3, -2, -1, 0, 1, 2].every(d => down(f + d, i))) { lifts++; continue; }
          const p = pos[f - 1][i], q = pos[f][i];
          slid += Math.hypot(q[0] - p[0], q[1] - p[1]); dragged += Math.hypot(walk, turn * sc * Math.max(0.12 * mo.len, Math.hypot(feet[i][4], feet[i][6])));
        }
      }
      rows.push({ map, key, how, most, slip: slid / dragged, lifts, still: still / all, seconds: poses.findIndex((p, f) => f > 5 && how === 'spot' && !p.turning) / FPS, turned: poses.at(-1).yaw });
      if (print) console.log(key.padEnd(10), how, `slip ${(100 * slid / dragged).toFixed(0)}%`, `lifted ${lifts}`, `still ${(100 * still / all).toFixed(0)}%`, how === 'spot' ? `quarter turn ${rows.at(-1).seconds.toFixed(2)} s` : `turned ${rows.at(-1).turned.toFixed(1)}`);
    }
    geo.dispose();
  }
  // The drawn head points into the turn, clockwise and anticlockwise alike, on every Pacific Northwest animal that bends.
  for (const def of only ? [] : Object.values(games.pnw.catalog.animal)) {
    if (def.move === 'fly' || def.move === 'swim') continue;
    const { geo, motion: mo } = buildSpecies(def), P = geo.attributes, xyz = (at, i) => at ? [at.getX(i), at.getY(i), at.getZ(i)] : [0, 0, 0];
    if (!mo.turnRig) { geo.dispose(); continue; }
    let nose = -1; for (let i = 0; i < P.position.count; i++) if (!(P.aPart.getX(i) > 0.5 && P.aPart.getX(i) < 4.5) && (nose < 0 || P.position.getX(i) > P.position.getX(nose))) nose = i;
    for (const way of [1, -1]) {
      const a = { id: 1, state: 'idle', move: 'ground', run: 0, phase: 0, x: 0, y: 0, heading: way * Math.PI / 2 }, st = { yaw: 0, gait: 0, fly: 0, px: 0, py: 0 }, samples = [];
      const cell = { game: games.pnw, a, def, st, mo, sc: adultAnimalScale(def.sprite), k: 0.1, frameDt: 1 / 60, time: 0, flying: false, swimming: false, afloat: false, cling: null, perchSite: null, snagTop: null, returning: false, munch: -1 };
      for (let f = 0; f < 150; f++) {
        a.phase += DAY / 10 * (def.sprite.beat ?? 1); turnBody(cell); gait(cell);
        samples.push([P.aPart.getX(nose), ...xyz(P.aPivot, nose), ...xyz(P.position, nose), ...xyz(P.aExt, nose), st.legPhase ?? 0, st.gait, 0, 0, ...(P.aSkin ? P.aSkin.array.subarray(nose * 4, nose * 4 + 4) : [0, 0, 0, 0]), 0, 0, 0, packTurn(st.turnQ || 0, st.lead || 0)]);
      }
      const at = await read({ ...vertexProbe(faunaMaterial(mo), 'xz'), mat: 0, frames: mo.elk && Array.from(mo.elk.texture.image.data) }, samples);
      const into = samples.map((_, f) => way * Math.atan2(at[2 * f + 1], at[2 * f] - mo.turnRig.neck[0]) * 180 / Math.PI), most = Math.max(...into), least = Math.min(...into);
      if (print) console.log(def.key, way > 0 ? 'clockwise' : 'anticlockwise', 'head', most.toFixed(0), 'degrees into the turn, at worst', least.toFixed(0));
      assert.ok(most > 15 && least > -8, `${def.key}: its head points into the turn ${way > 0 ? 'clockwise' : 'anticlockwise'} (${least.toFixed(0)} to ${most.toFixed(0)} degrees)`);
    }
    geo.dispose();
  }
  // The head leading, antlers and skull turn as one stiff piece about the neck's base (animals/turn-bend.js).
  for (const [key, stage] of only ? [] : [['elk', {}], ['elk', { antlerGrow: 1, velvet: true }], ['deer', {}]]) {
    const hard = maleLook(games.pnw.catalog.animal[key]), def = { ...hard, key: hard.key + (stage.velvet ? ':v3' : ''), sprite: { ...hard.sprite, ...stage } };
    const { geo, motion: mo } = buildSpecies(def), { aPart, aPivot, position, aSkin } = geo.attributes, LEAD = 0.55, samples = [];
    for (let i = 0; i < position.count; i++) if (position.getY(i) > mo.eye[1]) for (const lead of [0, LEAD])
      samples.push([aPart.getX(i), aPivot.getX(i), aPivot.getY(i), aPivot.getZ(i), position.getX(i), position.getY(i), position.getZ(i), 0, 0, 0, 0, 0, 0, 0, ...aSkin.array.subarray(i * 4, i * 4 + 4), 0, 0, 0, packTurn(0, lead)]);
    const at = await read({ ...vertexProbe(faunaMaterial(mo), 'xz'), mat: 0, frames: Array.from(mo.elk.texture.image.data) }, samples), nx = mo.turnRig.neck[0], c = Math.cos(LEAD), s = Math.sin(LEAD);
    let off = 0;
    for (let i = 0; i < at.length; i += 4) { const x = at[i] - nx, z = at[i + 1]; off = Math.max(off, Math.hypot(nx + c * x + s * z - at[i + 2], c * z - s * x - at[i + 3]) / mo.len); }
    if (print) console.log(def.key, 'antlers bent by', (100 * off).toFixed(1) + '% of its length');
    assert.ok(samples.length > 400 && off < 0.02, `${def.key}: its antlers turn stiffly with its skull (bent ${(100 * off).toFixed(1)}% of its length)`);
    geo.dispose();
  }
} finally { await browser.close(); }
if (json) fs.writeFileSync(json, JSON.stringify(rows));
const bad = rows.filter(r => !(r.slip < r.most) || !r.lifts);
for (const r of bad) console.log(`FAIL ${r.key} ${r.how}: slip ${(100 * r.slip).toFixed(0)}% (limit ${100 * r.most}%), feet lifted in ${r.lifts} frames`);
if (!print) assert.equal(bad.length, 0, 'planted feet stay put while the body turns');
console.log(`${rows.length - bad.length} of ${rows.length} turns stepped round with the feet planted`);
