
import { PASSAGE_SPECIES, PASSAGE_ROUTES } from '../data/bird-passage.js';
import { LEVEL, clamp } from '../config.js';
import { facePoint } from './animal-positioning.js';
import { treeStature } from '../render3d/tree-stature.js';
import { simRandom } from './sim-random.js';
import { trait } from '../data/animal-kinds.js';

const WEAVE = 2.6; // (a weave's rate, radians a day)

// Each bird's own wingbeat rate, 95 to 105% of its kind's, so birds that start a crossing in step
// drift apart. From its id, not a random draw: seeded runs stay the same. Wings only, never speed.
export const beatRate = a => 0.95 + ((a.id * 0.618) % 1) * 0.1;

const rand = (lo, hi) => lo + simRandom() * (hi - lo);
export function passageChoices(game) {
  const routes = PASSAGE_ROUTES[game.map] || {};
  return (game.catalog.definition.look.ambience?.flocks?.[game.season] || []).flatMap(kind =>
    (routes[kind] || []).map(key => game.catalog.animal[key] || PASSAGE_SPECIES[key]).filter(d => d?.move === 'fly'));
}

// The field guide's passing birds: species that only fly over this map (residents seen in
// passage flocks already have their own entry), with the seasons their flocks come through.
export function passageGuide(game) {
  const routes = PASSAGE_ROUTES[game.map] || {}, seasons = new Map();
  (game.catalog.definition.look.ambience?.flocks || []).forEach((kinds, season) => {
    for (const kind of kinds) for (const key of routes[kind] || []) {
      if (game.catalog.animal[key] || !PASSAGE_SPECIES[key]) continue;
      if (!seasons.has(key)) seasons.set(key, new Set());
      seasons.get(key).add(season);
    }
  });
  return [...seasons].map(([key, s]) => ({ def: PASSAGE_SPECIES[key], seasons: [...s].sort() }));
}

export function spawnPassage(wl, def, opts = {}) {
  if (!def || def.move !== 'fly' || wl.flyovers.length >= 28) return [];
  const w = wl.game.world, goose = !!def.sprite.goose, swoop = trait(def, 'flightStyle') === 'swoop';
  const ang = opts.angle ?? (goose && [0, 2].includes(wl.game.season) ? (wl.game.season === 2 ? Math.PI / 2 : -Math.PI / 2) + rand(-0.35, 0.35) : rand(0, Math.PI * 2));
  const ux = Math.cos(ang), uy = Math.sin(ang), cx = opts.x ?? rand(w.w * 0.25, w.w * 0.75), cy = opts.y ?? rand(w.h * 0.25, w.h * 0.75);
  const radius = Math.min(Math.abs(ux) > 0.001 ? (ux > 0 ? cx : w.w - cx) / Math.abs(ux) : Infinity,
    Math.abs(uy) > 0.001 ? (uy > 0 ? cy : w.h - cy) / Math.abs(uy) : Infinity) + 6;
  const distance = radius + Math.min(Math.abs(ux) > 0.001 ? (ux > 0 ? w.w - cx : cx) / Math.abs(ux) : Infinity,
    Math.abs(uy) > 0.001 ? (uy > 0 ? w.h - cy : cy) / Math.abs(uy) : Infinity) + 10;
  const x = cx - ux * radius, y = cy - uy * radius;
  // One altitude for the whole route, above both terrain and mature crowns.
  // This avoids terrain-following flocks diving into hills or tall forest.
  let flightY = wl.game.catalog.definition.look.underwater ? wl.game.catalog.definition.look.underwater.level * LEVEL + 2 : 2;
  for (let t = 0; t <= distance; t += 1) {
    const xx = clamp(x + ux * t, 0, w.w - 0.01), yy = clamp(y + uy * t, 0, w.h - 0.01), i = w.idx(Math.floor(xx), Math.floor(yy));
    const tree = w.tree[i] && wl.game.catalog.plants[w.tree[i]];
    flightY = Math.max(flightY, w.heightAt(xx, yy) * LEVEL + (tree ? 5 * (tree.look.scale ?? 1) * treeStature(tree) * w.treeG[i] : 0) + 2.2);
  }
  // (tiles a second: unhurried enough to watch a flock cross the view)
  const flock = wl.nextId, speed = opts.speed ?? (goose ? 3.2 : swoop ? 4.8 : def.sprite.kind === 'vulture' ? 2.4 : 3.6);
  const n = Math.min(opts.n ?? (goose ? 7 + Math.floor(simRandom() * 4) : ['macaw', 'hornbill', 'vulture', 'heron'].includes(def.sprite.kind) ? 2 + Math.floor(simRandom() * 3) : 5 + Math.floor(simRandom() * 5)), 28 - wl.flyovers.length);
  const out = [];
  for (let k = 0; k < n; k++) {
    const rank = Math.ceil(k / 2), arm = k ? (k % 2 ? 1 : -1) : 0;
    const back = goose ? rank * 0.85 : rand(0, 2.8), side = goose ? arm * rank * 0.7 : rand(-1.6, 1.6);
    const a = { id: wl.nextId++, sp: def.index ?? -1, key: def.key, passageDef: def, passing: true,
      flock, move: 'fly', state: 'passage', flying: true, alt: 1, age: 360, phase: rand(0, 10),
      x: x - ux * back - uy * side, y: y - uy * back + ux * side, heading: ang,
      flightY: flightY + (goose ? 0 : rand(-0.12, 0.12)), passage: { ux, uy, speed, left: distance + back, t: 0, swoop,
        glide: def.sprite.kind === 'vulture' || def.sprite.stork, phase: rand(0, 6.3) } };
    wl.flyovers.push(a); out.push(a);
  }
  return out;
}

export function updatePassage(wl, dt) {
  wl.passageWait -= dt;
  if (wl.passageWait <= 0) {
    wl.passageWait = rand(18, 40) * (wl.game.weather === 'rain' ? 2 : 1);
    if (wl.game.weather !== 'snow' && wl.flyovers.length < 14) {
      const choices = passageChoices(wl.game);
      if (choices.length) spawnPassage(wl, choices[Math.floor(simRandom() * choices.length)]);
    }
  }
  for (let k = wl.flyovers.length - 1; k >= 0; k--) {
    const a = wl.flyovers[k], p = a.passage, step = p.speed * dt;
    p.t += dt; p.left -= step; a.age += dt;
    a.soaring = p.glide && Math.sin(p.t * 0.65 + p.phase) < 0.65;
    if (a.soaring) {
      // Ease to the neutral, spread-wing pose between short bouts of flapping.
      const neutral = Math.round(a.phase * 0.9) / 0.9;
      a.phase += (neutral - a.phase) * Math.min(1, dt * 5);
    } else a.phase += dt * 6 * (a.passageDef.sprite.beat ?? 1) * beatRate(a);
    // (swallows weave from side to side, about ±20° off their line: decision 0012, flightStyle 'swoop')
    const bend = p.swoop ? (Math.sin(p.t * WEAVE + p.phase) - Math.sin((p.t - dt) * WEAVE + p.phase)) * 0.5 : 0;
    const nx = a.x + p.ux * step - p.uy * bend, ny = a.y + p.uy * step + p.ux * bend;
    facePoint(a, nx, ny); a.x = nx; a.y = ny;
    if (p.left <= 0) {
      if (wl.game.selectedAgent === a) wl.game.selectedAgent = null;
      wl.flyovers.splice(k, 1);
    }
  }
}
