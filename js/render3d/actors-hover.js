// A hummingbird at a flower (sculpted or procedural): how it hangs in the air with its bill in a bloom, and its wing
// clock. Drawing only: the simulation has it feeding somewhere on a flowering tile (animal-foraging.js, food 'nectar'); this
// brings it down to a bloom flora.js drew there (Flora.blooms) and stands it off by the length of its bill.
import { LEVEL, ANIMAL_SPEEDS, clamp } from '../config.js';
import { billAt, hoverSlot } from './animals/sculpted-bird.js';
import * as THREE from 'three';

const VISIT = 1.4;       // seconds at one bloom before it backs off and shifts to the next
const BACK_OFF = 0.35;   // how far it draws back between blooms, in lengths of its bill
const IN = 2.6, OUT = 2.2; // how fast it settles to a flower and leaves it, per second (up to HURRY times that at the fast game speeds, where a visit is over in a moment)
const HURRY = 4;
const bill = new THREE.Vector3(), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// Its wings beat on a clock of their own, in real time: driven by the simulation's, a beat this quick froze or ran backwards at some
// game speeds (a whole beat a frame). Never more than `most` of a beat's circle in one frame, at any frame rate; still while paused.
export function whir(c) {
  const h = c.mo.birdSkin?.rig.hover ?? c.mo.hover, { st, frameDt } = c;
  if (!h || !(frameDt > 0)) return;
  const on = st.whirSrc !== c.a.phase; st.whirSrc = c.a.phase;
  if (on) st.whirIdle = 0; else if ((st.whirIdle = (st.whirIdle || 0) + frameDt) > 0.1) return; // (paused; a slow game steps less often than it is drawn)
  st.whir = ((st.whir ?? c.a.id * 1.7) + Math.min(h.beat * frameDt, h.most) / c.mo.flap) % (Math.PI * 2);
}

export function sipPose(A, c) {
  const h = c.mo.birdSkin?.rig.hover ?? c.mo.hover, { a, st, frameDt, game, w } = c;
  if (!h) return;
  whir(c);
  if (st.whir != null) st.wing = st.whir;
  const sipping = c.flying && a.state === 'forage' && a.forage?.food === 'nectar', tile = sipping ? a.forage.i : -1;
  if (sipping) {
    // The ordinary meal nod would rotate the bill below the flower after we place it.
    st.graze = 0;
    if (st.sipTile !== tile) { st.sipTile = tile; st.sipT = 0; st.sipAt = null; }
    const was = Math.floor((st.sipT || 0) / VISIT); st.sipT = (st.sipT || 0) + frameDt;
    if (!st.sipAt || Math.floor(st.sipT / VISIT) !== was) st.sipTo = bloomOn(A, game, w, tile, a.id + Math.floor(st.sipT / VISIT), a);
  } else st.sipTile = -1;
  if (c.returning) st.sip = sipping ? 1 : 0;
  st.sip = clamp((st.sip || 0) + (sipping ? IN : -OUT) * clamp((ANIMAL_SPEEDS[game.speed] || 0) / ANIMAL_SPEEDS[1], 1, HURRY) * frameDt, 0, 1);
  // Braking to land, or staying where it is in the air for any other reason, it hovers too.
  if (frameDt > 0) st.hoverV = (st.hoverV ?? 9) + (Math.hypot(c.dx, c.dz) / frameDt - (st.hoverV ?? 9)) * (1 - Math.exp(-6 * frameDt));
  const still = c.flying && st.fly > 0.9 ? 1 - smooth((st.hoverV - 0.25) / 0.6) : 0;
  st.hang = (st.hang || 0) + ((c.flying ? Math.min(1, Math.max(still, (st.flare || 0) * 1.2)) : 0) - (st.hang || 0)) * Math.min(1, c.k * 1.5);
  const s = smooth(st.sip), hang = Math.max(s, st.hang);
  if (hang < 0.002) { st.sipAt = null; return; }
  if (!h.tip) c.gaitSlot = hoverSlot(hang); // only the sculpt has a separate wing pose
  c.posePitch = c.posePitch * (1 - hang) + h.pitch * hang;
  if (s > 0.002 && st.sipTo) {
    const to = st.sipTo, at = st.sipAt ||= [...to], ease = 1 - Math.exp(-7 * frameDt);
    for (let i = 0; i < 3; i++) at[i] += (to[i] - at[i]) * ease;
    // face into the bush from outside it; at a flower in the grass, keep its own heading
    const face = to[3] || to[4] ? Math.atan2(to[4], -to[3]) : st.yaw;
    st.sipYaw = st.sipYaw == null || st.sip < 0.05 ? st.yaw : st.sipYaw + wrap(face - st.sipYaw) * ease;
    const u = (st.sipT || 0) % VISIT / VISIT, off = BACK_OFF * (1 - smooth(u / 0.2) * smooth((1 - u) / 0.16));
    if (h.tip) bill.fromArray(h.tip);
    else billAt(c.mo.birdSkin.rig, 1, bill, 0, 0, 0, 1);
    const P = h.pitch, bx = (bill.x * Math.cos(P) - bill.y * Math.sin(P)) * c.sc, by = (bill.x * Math.sin(P) + bill.y * Math.cos(P)) * c.sc;
    const reach = bx + off * h.billLength * c.sc, yaw = st.sipYaw;
    const x = at[0] - Math.cos(yaw) * reach, z = at[2] + Math.sin(yaw) * reach, y = at[1] - by;
    c.ax += (x - c.ax) * s; c.az += (z - c.az) * s; c.y += (y - c.y) * s;
    c.branchYaw += wrap(yaw - st.yaw) * s;
  } else st.sipYaw = null;
}

// The bloom it goes to from tile i, [x, y, z, out x, out z]: one flora.js drew there, or the nearest on the tiles around it (a thin
// patch may have none of its own), or, with none kept near (a sparse patch), a spot low over the ground.
function bloomOn(A, game, w, i, n, a) {
  const blooms = A.flora?.blooms, list = blooms?.get(i);
  if (list?.length) return list[n % list.length];
  let best = null, d = Infinity;
  for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) for (const b of w.inb(i % w.w + dx, (i / w.w | 0) + dy) && blooms?.get(i + dy * w.w + dx) || []) {
    const q = Math.hypot(b[0] - a.x, b[2] - a.y); if (q < d) { d = q; best = b; }
  }
  return best || [a.x, w.heightAt(a.x, a.y) * LEVEL + 0.16, a.y, 0, 0];
}
