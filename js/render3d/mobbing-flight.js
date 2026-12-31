// How a mobbing bird is drawn diving past a hawk or owl (sim/mobbing.js, decision 0089): it holds its height, drops to
// just above the raptor as it passes, and climbs out, on one curve set by where it is along its line (data/mobbing.js),
// so it is lowest right beside it at any speed of play. The lowest point is worked out once, as the dive begins, to
// clear every crown on the way. Drawing only.
import * as THREE from 'three';
import { LEVEL } from '../config.js';
import { DIVE_IN, DIVE_OUT, diveDepth } from '../data/mobbing.js';
import { canopyTop, easeBirdHeight, holdCruise } from './flight-clearance.js';

const SINK = 0.02; // (its feet a little into the topmost leaves)
const ABOVE = 0.3, CLEAR = 0.14, GROUND = 0.3; // over the raptor's feet, a crown and the ground

// The drawn height of a bird in its dive, toward y in ordinary flight; false when it isn't in one.
export function mobDive(A, c, y, rate, speed) {
  const { a, st, w, game, frameDt } = c, b = a.mob;
  if (b?.phase !== 'dive' || !b.q) { st.mobDive = null; return false; }
  let s = st.mobDive;
  if (s?.q !== b.q) {
    s = st.mobDive = { q: b.q, birdY: st.birdY, birdVy: st.birdVy || 0, cruise: st.cruise, cruiseHold: st.cruiseHold };
    const top = Math.max(st.birdY, y), it = A.pose.get(b.to), plants = game.catalog.plants;
    s.low = it?.y != null ? it.y + ABOVE : c.ground + GROUND;
    for (let d = -DIVE_IN; d <= DIVE_OUT; d += 0.3) {
      const k = diveDepth(d), x = b.q[0] + b.u[0] * d, z = b.q[1] + b.u[1] * d;
      if (k < 0.05) continue;
      const over = Math.max(canopyTop(w, plants, x, z, 0, 0, 0) + CLEAR, w.heightAt(x, z) * LEVEL + GROUND);
      s.low = Math.max(s.low, top - (top - over) / k);
    }
  }
  if (!(frameDt > 0)) return true;
  // (its ordinary flight goes on underneath, and the dip comes off that)
  s.birdY = easeBirdHeight(s, holdCruise(s, y, true, frameDt), rate, speed, frameDt);
  const to = s.birdY - Math.max(0, s.birdY - s.low) * (b.dip || 0);
  st.birdVy = (to - st.birdY) / Math.max(1 / 120, frameDt); st.birdY = to; st.cruise = s.cruise; st.cruiseHold = s.cruiseHold;
  return true;
}
// How far shut its wings are on the way down (they open again as it pulls out).
export const mobFold = a => a.mob?.phase === 'dive' && a.mob.s < 0 ? (a.mob.dip || 0) * 0.45 : 0;

// Birds usually perch part way up a crown; a mob and the raptor it is round sit on the tops (a.treetop, the tile).
export const perchShare = (a, i) => a.treetop === i ? 0.97 : 0.55;
// The highest leaf (or, bare, the highest wood) of the tree as drawn, in the scene; false where the tree has no shape
// to look at. Worked out once per shape.
const tops = new WeakMap(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function treetopPoint(site, out) {
  const geo = site.crown?.geo || site.geo;
  if (!geo?.attributes?.position) return false;
  let top = tops.get(geo);
  if (!top) {
    const p = geo.attributes.position; let k = 0;
    for (let n = 1; n < p.count; n++) if (p.getY(n) > p.getY(k)) k = n;
    tops.set(geo, top = [p.getX(k), p.getY(k), p.getZ(k)]);
  }
  const [x, y, z, sx, sy, sz, turn, leanX = 0, leanZ = 0] = site.crown?.transform || site.transform;
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(leanX, turn, leanZ)), S.set(sx, sy, sz));
  out.set(...top).applyMatrix4(M); out.y -= SINK;
  return true;
}
