// Stages crows or jays mobbing a hawk, an owl or an eagle in the running PNW farm (sim/mobbing.js). For
// tools/mobbing-review/index.html and tools/mobbing-shots.mjs. Never saves.
export async function stageMob(S) {
  const g = S.game, w = g.world, wl = g.wildlife, r = S.renderer;
  const [{ LEVEL, DAYS_PER_YEAR }, { perchTile }, { treeHeight }] = await Promise.all([import('../../js/config.js'), import('../../js/sim/bird-behavior.js'), import('../../js/render3d/tree-stature.js')]);
  if (S.ui.modalOpen) S.ui.closeModal();
  g.autosave = false; g.saveReady = false; wl.agents.length = 0; wl.passageWait = 1e9; wl.mobs = null; g.flags.mobSeen = true;
  Object.defineProperty(g, 'weather', { configurable: true, get: () => 'clear', set() {} });
  // an old tree standing clear, with others for the mob to perch on round it
  let at = null, score = -1e9;
  const top = i => w.tree[i] ? treeHeight(g.catalog.plants[w.tree[i]]) * w.treeG[i] : 0;
  for (let y = 14; y < w.h - 14; y++) for (let x = 14; x < w.w - 14; x++) {
    const i = w.idx(x, y); if (!perchTile(w, i) || !w.tree[i]) continue;
    let round = 0, close = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const d = Math.hypot(dx, dy), j = w.idx(x + dx, y + dy); if (!d || d > 4.8 || !perchTile(w, j)) continue; if (d < 1.8) close++; else round++; }
    const s = Math.min(round, 8) * 0.6 - close * 1.5 - Math.max(0, round - 14) * 0.3 + Math.min(top(i), 2.6);
    if (s > score) { score = s; at = [x + 0.5, y + 0.5]; }
  }
  const put = (key, x, y, more) => { wl.spawn(g.catalog.animal[key], Math.floor(x), Math.floor(y), { silent: true, age: 5 * DAYS_PER_YEAR }); const a = wl.agents.at(-1); return Object.assign(a, { x, y, heading: Math.random() * 6.28, state: 'idle', path: null, wait: 1.5, juvenile: false, hunger: 0, flying: false, alt: 0, mobAfter: 1e9, ...more }); };
  const P = { at, raptor: null, birds: [],
    lay(kind = 'hawk', key = 'crow', n = 5, soaring = false) {
      wl.agents.length = 0; wl.mobs = null; r.actors.pose.clear(); r.followAgent = null;
      P.raptor = put(kind, ...at, soaring ? { x: at[0] + 3, state: 'bird', flying: true, alt: 1.6, bird: { kind: 'soar', t: 90, cx: at[0], cy: at[1], r: 3, dir: 1, ang: 0, ph: 0, beat: 1, vx: 0, vy: 0, ox: at[0], oy: at[1] } }
        : { state: 'bird', bird: { kind: 'perch', t: 90 }, treetop: w.idx(Math.floor(at[0]), Math.floor(at[1])) });
      P.birds = Array.from({ length: n }, (_, k) => put(key, at[0] + Math.cos(k * 1.3 + 0.4) * (5.5 + k % 2), at[1] + Math.sin(k * 1.3 + 0.4) * (5.5 + k % 2), { wait: 90 }));
      wl.recount();
    },
    look(zoom, az = Math.PI / 4) { const h = top(w.idx(Math.floor(at[0]), Math.floor(at[1]))); r.fly = null; r.zoomGoal = null; r.followGlide = null; r.followAgent = null; r.zoom = zoom; r.az = r.azTarget = az; r.target.set(at[0], w.heightAt(...at) * LEVEL + h * 0.8, at[1]); r.updateCamera(); },
    begin() { P.raptor.mobAfter = 0; for (const a of P.birds) a.mobAfter = 0; },
    phase: () => wl.mobs?.get(P.raptor.id)?.phase || null };
  P.lay();
  return P;
}
globalThis.mobStage = { stageMob }; // (index.html adds this file to the game's page as a script tag)
