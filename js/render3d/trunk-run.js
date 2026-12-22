// A tree squirrel's feet travel along the tapered trunk between ground and crown.
// Keep the actual support until the crossing ends, even if the sim moves ahead.
import * as THREE from 'three';
import { LEVEL, BORDER, clamp } from '../config.js';
import { turnToward, TURN } from './actors-common.js';

const floorAt = (w, x, z) => w.heightAt(clamp(x, -BORDER, w.w + BORDER - .001),
  clamp(z, -BORDER, w.h + BORDER - .001)) * LEVEL;

function crossing(c, anchor, up) {
  const { st, a, w } = c, { site, point } = anchor;
  const trunk = site.trunks[0];
  if (!trunk || trunk.dir.y < .7) return null;
  const { from, to, r0, r1 } = trunk;
  const ground = floorAt(w, from.x, from.z);
  const limb = site.branches[anchor.index];
  const top = clamp(limb?.from.y ?? point.y, ground, to.y);
  if (top <= ground + .04) return null;
  const angle = Math.atan2((up ? st.z : a.y) - from.z, (up ? st.x : a.x) - from.x);
  const end = Math.atan2(point.z - to.z, point.x - to.x);
  const twist = Math.atan2(Math.sin(end - angle), Math.cos(end - angle));
  const path = [];
  const n = Math.ceil((top - ground + Math.abs(twist) * r0) / .025);
  for (let i = 0; i <= n; i++) {
    const u = i / n, y = ground + (top - ground) * u;
    const t = clamp((y - from.y) / (to.y - from.y), 0, 1);
    // trees.js expands trunk radii for collision. Sink the soles slightly
    // into the visible bark to take up the leg swing and faceted surface.
    const r = Math.max(.001, (r0 + (r1 - r0) * t) / 1.25 - c.mo.len * c.sc * .035), theta = angle + twist * u;
    const p = from.clone().lerp(to, t);
    p.set(p.x + r * Math.cos(theta), y, p.z + r * Math.sin(theta));
    if (!i) p.y = floorAt(w, p.x, p.z);
    path.push({ p, theta });
  }
  const last = path[n].p;
  const fork = { site, index: -1, trunk: 0, point: last, reach: anchor.reach };
  if (limb) for (const p of site.route(fork, anchor)) path.push({ p });
  path.push({ p: point });
  return { anchor, path, index: up ? 0 : path.length - 1, up, pitch: up ? 0 : st.branchPitch || 0 };
}

export function trunkRun(A, c, anchor, down) {
  const { st, game, a, sc, mo, frameDt, w } = c;
  let run = st.trunkRun;
  if (c.returning || (run && A.flora.treeSites.get(run.anchor.site.tile) !== run.anchor.site)) {
    st.trunkRun = null;
    return false;
  }
  // A hunt that starts part way: once level, climbSupport closes the gap instead, as it does for
  // a hunt that starts in the crown (it sees the hold change and eases from where the body is).
  if (run && a.state === 'hunt' && Math.abs(run.pitch) < .15) {
    st.trunkRun = null; st.onBranch = down; st.crossing = true;
    return false;
  }
  if (!run) {
    // (already off the wood, or part way through climbSupport's own climb: that one finishes)
    if (down && st.branchAt && st.onBranch !== false && !st.canopyLeap) {
      run = crossing(c, { ...st.branchAt, point: st.branchPoint.clone() }, false);
    } else if (anchor && st.onBranch === false && st.crossing && !st.shiftOffset) run = crossing(c, anchor, true);
    if (!run) return false;
    st.trunkRun = run;
    st.branchPoint = st.branchAt = st.branchRoute = st.branch = st.shiftOffset = null;
    st.leapIn = 0;
  }
  const { path } = run, size = mo.len * sc;
  c.canopySites.add(run.anchor.site);
  if (run.up === down && game.speed) {
    run.up = !down;
    run.index = clamp(run.index + (down ? -1 : 1), -1, path.length - 1);
  }
  const dt = game.speed ? frameDt : 0;
  const pos = new THREE.Vector3(st.x, st.y, st.z);
  const lag = Math.hypot(a.x - st.x, a.y - st.z);
  let budget = dt * size * (3 + clamp((lag - 1) * 3, 0, 6)), travelled = 0;
  // Down on the ground, keep the animal's own pace as well: a hunting marten outran a fixed
  // speed and was drawn tiles behind itself.
  if (dt && down && run.index < 0 && run.sim) budget += Math.hypot(a.x - run.sim[0], a.y - run.sim[1]);
  if (dt) run.sim = [a.x, a.y];
  const dir = down ? -1 : 1;
  // Approach and leave along the terrain. Only the last ground target moves.
  const groundTarget = down ? new THREE.Vector3(a.x, c.ground, a.y) : path[0].p;
  let yaw = c.yaw0, pitch = run.pitch, done = false;
  while (budget > 0) {
    const step = path[run.index], target = step?.p ?? groundTarget;
    const floor = !step || (!down && run.index === 0);
    const delta = target.clone().sub(pos);
    if (floor) delta.y = 0;
    const distance = delta.length();
    const move = Math.min(distance, budget);
    if (distance > 1e-7) {
      pos.addScaledVector(delta, move / distance);
      if (floor) pos.y = floorAt(w, pos.x, pos.z);
      const bark = !floor && step.theta != null;
      yaw = bark ? (down ? 0 : Math.PI) - step.theta : Math.atan2(-delta.z, delta.x);
      pitch = bark ? dir * Math.PI / 2 : Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
      travelled += move;
      budget -= move;
    }
    if (move < distance) break;
    if (floor) pos.y = target.y;
    if (!step || (!down && run.index === path.length - 1)) { done = true; break; }
    run.index += dir;
  }
  st.yaw = c.yaw0;
  turnToward(st, yaw, TURN.cling, dt * 6, dt * 12);
  run.pitch += clamp((done ? 0 : pitch) - run.pitch, -dt * 12, dt * 12);
  c.branchPitch = run.pitch;
  c.ax = pos.x; c.az = pos.z; c.y = st.canopyY = pos.y;
  st.onBranch = !down;
  st.crossing = down;
  // Bring the chin toward the bark as the shoulders turn upright.
  st.graze = .58 * Math.abs(Math.sin(run.pitch));
  if (dt) st.gait = Math.min(1, travelled / (dt * size * 2));
  c.trunkPhase = (st.drawPhase ?? 0) + travelled * Math.PI * 2 / (.65 * size);
  // Finish rolling onto the branch or ground before releasing the pose.
  if (done && Math.abs(run.pitch) < .15) {
    st.trunkRun = null;
    if (!down) {
      st.branch = st.branchAt = run.anchor;
      st.branchPoint = pos;
      st.branchPitch = st.branchSlope = run.pitch;
      st.branchYaw = st.branchRoll = 0;
      st.branchTime = c.time;
    }
  }
  return true;
}
