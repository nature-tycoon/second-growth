// Stages turtles basking in the running game: the PNW farm's pond, a log put in it with the game's own Log tool and a
// fallen tree's log on its bank, with turtles beside each. For tools/turtle-studio/bask.html and
// tools/turtle-bask-shots.mjs. Never saves.
export async function stageBask(S) {
  const g = S.game, w = g.world, wl = g.wildlife, r = S.renderer;
  const [{ T, F, LEVEL, DAYS_PER_YEAR, isWater }, { swimDepth, groundAt }, { baskChoose }] = await Promise.all([import('../../js/config.js'), import('../../js/sim/waterline.js'), import('../../js/sim/turtle-bask.js')]);
  if (S.ui.modalOpen) S.ui.closeModal();
  g.autosave = false; g.saveReady = false; wl.agents.length = 0; wl.passageWait = 1e9; g.visitors.agents.length = 0;
  g.visitors.daily = () => {}; wl.daily = () => {}; wl.monthlyWork = function* () {}; // (nobody comes, goes or dies)
  Object.defineProperty(g, 'weather', { configurable: true, get: () => 'clear', set() {} });
  Object.defineProperty(g, 'todU', { configurable: true, get: () => 0.3, set() {} });
  const step = g.water.step; g.water.step = function (...a) { for (const b of this.basins) if (b.kind === 'pond') b.volume = b.capacity; return step.apply(this, a); }; // (endless sun would dry the pond out)
  if (r.dayCycleOn !== undefined) r.dayCycleOn = false;
  const pond = i => w.terrain[i] === T.POND, all = [...Array(w.n).keys()], xy = i => [i % w.w + 0.5, (i / w.w | 0) + 0.5];
  const round = (i, q) => { let n = 0; for (let dy = -q; dy <= q; dy++) for (let dx = -q; dx <= q; dx++) n += pond(i + dy * w.w + dx); return n; };
  const shore = i => Math.min(...all.filter(j => !isWater(w.terrain[j])).map(j => Math.hypot(xy(j)[0] - xy(i)[0], xy(j)[1] - xy(i)[1])));
  const inPond = all.filter(i => pond(i) && round(i, 1) === 9).sort((a, b) => shore(a) - shore(b))[0]; // (all round in water, the shore near)
  g.catalog.tools?.log?.apply?.(g, inPond);
  if (w.feature[inPond] !== F.LOG) { w.feature[inPond] = F.LOG; w.featureAge[inPond] = 0; w.marks[inPond] |= 1; }
  const put = (key, x, y) => { wl.spawn(g.catalog.animal[key], Math.floor(x), Math.floor(y), { silent: true, age: 9 * DAYS_PER_YEAR }); return Object.assign(wl.agents.at(-1), { x, y, state: 'idle', path: null, wait: 0, juvenile: false, baskAfter: 0 }); };
  // the bank tile with the most water beside it and the gentlest slope, of those a turtle would climb out on
  const lie = i => { const h = w.corners(i % w.w, i / w.w | 0); return Math.max(...h) - Math.min(...h); };
  const deep = (x, y) => w.inb(Math.floor(x), Math.floor(y)) && swimDepth(w, x, y) > 0.2;
  const lay = (i, there) => { w.feature[i] = there ? F.LOG : 0; w.featureAge[i] = there ? 300 : 0; w.dirty = w.hydroDirty = true; };
  const beside = i => { for (let q = 0.7; q < 1.6; q += 0.1) for (let k = 0; k < 16; k++) { const x = xy(i)[0] + Math.cos(k * 0.393) * q, y = xy(i)[1] + Math.sin(k * 0.393) * q; if (deep(x, y)) return [x, y]; } return null; };
  const takes = i => { const at = beside(i); if (!at) return false; lay(i, true); const a = put('turtle', ...at), ok = baskChoose(wl, a, g.catalog.animal.turtle) && a.bask.log === i; wl.agents.length = 0; if (!ok) lay(i, false); return ok; };
  const onBank = all.filter(i => !isWater(w.terrain[i]) && w.struct[i] < 0 && !w.feature[i] && !w.tree[i] && round(i, 1) >= 2 && Math.hypot(xy(i)[0] - xy(inPond)[0], xy(i)[1] - xy(inPond)[1]) > 3).sort((a, b) => lie(a) - round(a, 1) * 0.1 - lie(b) + round(b, 1) * 0.1).find(takes);
  w.shrub[onBank] = 0;
  const P = { inPond, onBank, turtles: [], scarer: null, spot: 'pond', log: () => P.spot === 'pond' ? inPond : onBank,
    // turtles in the water close to the log
    lay(spot = P.spot, n = spot === 'pond' ? 3 : 2) {
      P.spot = spot; P.scarer = null; lay(inPond, spot === 'pond'); if (spot === 'pond') w.featureAge[inPond] = 0; lay(onBank, spot === 'bank'); wl.agents.length = 0; r.actors.pose.clear(); if (r.trailFx) r.trailFx.length = 0; r.waterLife.rings.length = 0;
      const [lx, ly] = xy(P.log()); P.turtles = [];
      for (let q = 0.7; q < 2 && P.turtles.length < n; q += 0.2) for (let k = 0; k < 9 && P.turtles.length < n; k++) {
        const x = lx + Math.cos(k * 0.7 + 0.4) * q, y = ly + Math.sin(k * 0.7 + 0.4) * q;
        if (swimDepth(w, x, y) > 0.2 && P.turtles.every(t => Math.hypot(t.x - x, t.y - y) > 0.45)) P.turtles.push(put('turtle', x, y));
      }
      wl.recount();
    },
    hold() { if (g.month > 4) g.day -= 40; for (const a of P.turtles) if (a.bask?.phase === 'rest') a.bask.T = Math.max(a.bask.T, a.bask.t + 5); }, // (kept up there while it is looked at, and winter, when they sleep, kept off)
    // a deer walks up to the bank
    scare() {
      const [lx, ly] = xy(P.log()); let best = null, near = 9;
      for (let k = 0; k < 48; k++) for (let q = 1.2; q < 2.9; q += 0.2) { const x = lx + Math.cos(k * Math.PI / 24) * q, y = ly + Math.sin(k * Math.PI / 24) * q, i = w.idx(Math.floor(x), Math.floor(y)); if (!isWater(w.terrain[i]) && swimDepth(w, x, y) < -0.02 && !w.tree[i] && q < near) { near = q; best = [x, y]; } }
      best ||= [lx + 2, ly]; P.scarer = put('deer', ...best); P.scarer.wait = 1e6; P.scarer.heading = Math.atan2(ly - best[1], lx - best[0]); wl.recount(); return best;
    },
    clear() { if (P.scarer) { wl.agents.splice(wl.agents.indexOf(P.scarer), 1); P.scarer = null; wl.recount(); } },
    look(zoom, az = Math.PI / 4) { const [x, y] = xy(P.log()); r.fly = null; r.zoomGoal = null; r.followGlide = null; r.followAgent = null; r.zoom = zoom; r.az = r.azTarget = az; r.target.set(x, groundAt(w, x, y) * LEVEL + 0.15, y); r.updateCamera(); } };
  P.lay();
  return P;
}
globalThis.turtleStage = { stageBask }; // (bask.html adds this file to the game's page as a script tag)
