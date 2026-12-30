// Stages the beaver's tail slap in the running game: a brimful beaver pond on the PNW farm, three beavers and a cougar
// on the bank. For tools/beaver-studio/slap.html and tools/tail-slap-shots.mjs. Never saves.
export async function stageSlap(S) {
  const g = S.game, w = g.world, wl = g.wildlife, r = S.renderer;
  const [{ T, LEVEL, DAYS_PER_YEAR, isWater }, { swimDepth }] = await Promise.all([import('../../js/config.js'), import('../../js/sim/waterline.js')]);
  if (S.ui.modalOpen) S.ui.closeModal();
  g.autosave = false; g.saveReady = false; wl.agents.length = 0; wl.passageWait = 1e9;
  (g.flags.moments ||= {}).dam = 0; // (no title card over the pond)
  const site = w.idx(60, 45); // (a slow stretch of the creek: beaver-dam-growth-check.mjs)
  wl.buildDam(site, 1); g.weather = 'rain'; for (let k = 0; k < 20; k++) g.water.step(g);
  Object.defineProperty(g, 'weather', { configurable: true, get: () => 'clear', set() {} });
  // the most open deep spot of the pond, clear of the dam
  let at = null, score = -1e9;
  for (let y = 36; y < 56; y++) for (let x = 50; x < 72; x++) {
    const deep = (dx, dy) => swimDepth(w, x + 0.5 + dx, y + 0.5 + dy) >= 0.32, d = Math.hypot(x - 60, y - 45);
    if (!deep(0, 0) || w.waterOwner[w.idx(x, y)] !== w.waterOwner[site]) continue;
    let n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) n += deep(dx, dy);
    const s = n - Math.max(0, 2.5 - d) * 6;
    if (s > score) { score = s; at = [x + 0.5, y + 0.5]; }
  }
  let bank = null;
  for (let q = 2; q < 6 && !bank; q += 0.25) for (let k = 0; k < 24 && !bank; k++) {
    const x = at[0] + Math.cos(k * Math.PI / 12) * q, y = at[1] + Math.sin(k * Math.PI / 12) * q, i = w.idx(Math.floor(x), Math.floor(y));
    if (!isWater(w.terrain[i]) && !w.tree[i] && !w.shrub[i] && !w.feature[i] && w.struct[i] < 0 && swimDepth(w, x, y) < -0.05) bank = [x, y];
  }
  const put = (key, x, y, heading) => { wl.spawn(g.catalog.animal[key], Math.floor(x), Math.floor(y), { silent: true, age: 5 * DAYS_PER_YEAR }); const a = wl.agents.at(-1); return Object.assign(a, { x, y, heading, state: 'idle', path: null, wait: 1e6, juvenile: false, slapAfter: 1e9 }); };
  const P = { at, bank, depth: swimDepth(w, ...at), beaver: null, others: [],
    lay() {
      wl.agents.length = 0; r.actors.pose.clear(); if (r.trailFx) r.trailFx.length = 0; r.waterLife.rings.length = 0;
      const away = Math.atan2(at[1] - bank[1], at[0] - bank[0]);
      P.beaver = put('beaver', ...at, away + 0.5); P.others = [];
      for (const [t, q] of [[1.3, 0.8], [-1.3, 0.8], [0, 1.1], [2.2, 1], [-2.2, 1]]) { const x = at[0] + Math.cos(away + t) * q, y = at[1] + Math.sin(away + t) * q; if (P.others.length < 2 && swimDepth(w, x, y) >= 0.3) P.others.push(put('beaver', x, y, away + t * 2)); }
      put('cougar', ...bank, away + Math.PI + Math.PI); wl.recount();
    },
    look(zoom, az = Math.PI / 4) { r.fly = null; r.zoomGoal = null; r.followGlide = null; r.followAgent = null; r.zoom = zoom; r.az = r.azTarget = az; r.target.set(at[0], w.heightAt(...at) * LEVEL + 0.1, at[1]); r.updateCamera(); },
    alarm() { P.beaver.slapAfter = 0; } }; // (it notices the cougar at its next look)
  P.lay();
  return P;
}
globalThis.beaverStage = { stageSlap }; // (slap.html adds this file to the game's page as a script tag)
