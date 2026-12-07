// How far grazing and drinking muzzles sit off what is under them, as the game draws them
// (render3d/animals/neck-dip.js): each map runs through game.update and Actors.update, and every
// drawn instance with a neck dip in its head slot has its head bent as the shader bends it, placed by
// its own instance matrix, and its lowest head point measured against the ground or water under it.
// Only frames with the head fully down to eat or drink (st.graze over 0.97) count.
//   node tools/muzzle-reach-probe.mjs [maps…] [--days=N]
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { populate } = await import('./animal-steering-check.mjs');
const { mulberry32 } = await import('../js/rng.js');
const { SPEEDS, LEVEL } = await import('../js/config.js');
const { Actors } = await import('../js/render3d/actors.js');
const { dipPoint, DIP_SLOT } = await import('../js/render3d/animals/neck-dip.js');
const { waterSurfaceY } = await import('../js/render3d/terrain.js');

const args = process.argv.slice(2), days = +(args.find(a => a.startsWith('--days='))?.slice(7) ?? 6);
const maps = args.filter(a => !a.startsWith('--')).length ? args.filter(a => !a.startsWith('--')) : ['weald', 'pnw', 'serengeti', 'chinandega'];
const FPS = 30, SPEED = 1;
for (const map of maps) {
  Math.random = mulberry32(7);
  const g = restoredGame(map, 7), rng = mulberry32(8);
  populate(g, rng); g.speed = SPEED;
  const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0), w = g.world;
  const frames = Math.round(days / (SPEEDS[SPEED] / FPS)), heads = new Map(), by = {};
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), o = [0, 0];
  for (let f = 0; f < frames; f++) {
    g.update(1 / FPS); actors.update(g, right, f / FPS);
    if (f % 6) continue;
    for (const a of g.wildlife.viewAgents) {
      const st = actors.pose.get(a.id), def = g.catalog.animals[a.sp];
      if (!st?.visible || !st.dip || st.dipMode !== 'reach' || !(st.graze > 0.97)) continue;
      // (this animal's instance: the one drawn at its place this frame, in whichever of the species' models)
      const near = actors.fauna.pool(def);
      let found = null;
      for (const p of [near, near.far, near.close]) if (p) for (let i = 0; i < p.count && !found; i++) {
        p.mesh.getMatrixAt(i, m); v.setFromMatrixPosition(m);
        if (Math.abs(v.x - st.x) < 1e-4 && Math.abs(v.z - st.z) < 1e-4 && p.anim.getW(i) > 1.5) found = { r: p.anim.getW(i) - DIP_SLOT, m: m.clone() };
      }
      if (!found || found.r <= 0) continue;
      let pts = heads.get(def);
      if (!pts) {
        const pos = near.geo.attributes.position, part = near.geo.attributes.aPart, piv = near.geo.attributes.aPivot; pts = [];
        for (let i = 0; i < pos.count; i += 3) if (part.getX(i) === 8) pts.push(pos.getX(i), pos.getY(i), pos.getZ(i), piv.getZ(i) > 0.5 ? 1 : 0); // (x, y, z, on the skull: neck-dip.js)
        heads.set(def, pts);
      }
      let gap = Infinity;
      for (let k = 0; k < pts.length; k += 4) {
        dipPoint(st.dip, pts[k], pts[k + 1], found.r, o, false, pts[k + 3] > 0);
        v.set(o[0], o[1], pts[k + 2]).applyMatrix4(found.m);
        let under = w.heightAt(Math.max(0, Math.min(w.w - 0.001, v.x)), Math.max(0, Math.min(w.h - 0.001, v.z))) * LEVEL;
        const water = waterSurfaceY(w, v.x, v.z), drawn = actors.terrain?.waterAt?.(v.x, v.z);
        if (water != null) under = Math.max(under, water);
        if (Number.isFinite(drawn)) under = Math.max(under, drawn);
        gap = Math.min(gap, (v.y - under) / st.sc);
      }
      const row = by[a.key] ||= { n: 0, sum: 0, abs: [], drink: 0 };
      row.n++; row.abs.push(gap); if (a.drinkT > 0) row.drink++;
    }
  }
  for (const [key, r] of Object.entries(by)) {
    const s = r.abs.sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))];
    console.log(`${map}:${key.padEnd(12)} frames ${String(r.n).padStart(4)} (drinking ${r.drink})  muzzle off ground, model units: median ${q(0.5).toFixed(2)}  5% ${q(0.05).toFixed(2)}  95% ${q(0.95).toFixed(2)}`);
  }
}
