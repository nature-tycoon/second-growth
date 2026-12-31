// Drawing birds (part of Actors.update, actors.js): over the sea and into it, perched in a crown,
// on a snag's top or clinging to a trunk, over the treetops with an eased height, a seabird's
// plunge, the swoop on and off bark, and the tracked bird on a real limb (bird-perch.js).
import * as THREE from 'three';
import { SETTLE, MANTLE_OPEN } from './animals/sculpted-bird.js';
import { visibleLevel } from '../sim/waterline.js';
import { LEVEL, isWater, clamp } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { landingGoal, clearCanopy, easeBirdHeight, holdCruise, CLIMB_ACCEL } from './flight-clearance.js';
import { seaPlunge, dabbleTip } from './eating-pose.js';
import { treeHeight, treeLevel } from './tree-stature.js';
import { treeTrunk, snagSpot, snagTop as snagTopAt } from '../sim/ground-obstacles.js';
import { perchPoint } from './bird-perch.js';
import { mobDive, mobFold, perchShare, treetopPoint } from './mobbing-flight.js';
import { crownTile, playPace } from './actors-common.js';
import { HOLE_H } from '../sim/bird-nests.js';
import { leanShift } from '../sim/tree-lean.js';
import { clingSlot } from './animals/sculpted-bird.js';

const PLUNGE_DEPTH = 0.12, PLUNGE_RISE = 1.6; // (a kingfisher's dive: how far under it goes, tiles, and how fast it comes up)
const CLEAR = { floor: -Infinity, clearing: false }; // (clearCanopy's crown under a flier, reused each frame)
// a snag on a bank tile stands on the dry side, as flora.js draws it
export const snagBank = (w, x, y, i) => !isWater(w.terrain[i]) && w.distWater[i] <= 2 && visibleLevel(w, x, y) != null;

// Where a bird working a trunk clings (sim/bird-behavior.js 'trunk'): the trunk as drawn
// (treeTrunk, shared with flora.js), on the side it came in from, at a height read on the tree as
// built (treeLevel, decision 0024) so it stays on the bark below the crown however tall the trunk.
// grip: a sculpted bird's own clinging pose (its rig's cling, animals/sculpted-bird.js), with st to remember the bark it holds.
export function trunkCling(flora, game, w, i, a, def, sc, grip = null, st = null) {
  const t = treeTrunk(w, i % w.w, i / w.w | 0);
  if (!t) return null;
  const site = flora?.treeSites.get(i), b = a.bird, p = game.catalog.plants[w.tree[i]];
  let y;
  if (site?.geo) {
    if (!site.geo.boundingBox) site.geo.computeBoundingBox();
    y = site.transform[1] + treeLevel(site.geo, b.h) * site.transform[4];
  } else y = w.heightAt(t[0], t[1]) * LEVEL + treeHeight(p) * w.treeG[i] * b.h * 0.8;
  const off = t[2] * 0.8 + (def.sprite.size || 10) * sc * 0.012, side = b.side ?? 0;
  const [lx, lz] = leanShift(w, i, y - w.heightAt(t[0], t[1]) * LEVEL); // (up a leaning trunk, the bark stands off its foot: sim/tree-lean.js)
  if (grip && site?.geo && b !== st.rest) st.rest = { site, h: b.h, side }; // (where it stays if it rests here next)
  if (grip && site?.geo) return barkHold(site, st, grip, sc, side, t, y, t[0] + lx, t[1] + lz, w.heightAt(t[0], t[1]) * LEVEL);
  return { x: t[0] + lx + Math.cos(side) * off, z: t[1] + lz + Math.sin(side) * off, y, yaw: Math.atan2(Math.sin(side), -Math.cos(side)), trunk: t };
}

// Resting in a tree, a sculpted climber clings to its trunk too, where it was working or on the side it came in from: stood
// level at the crown's height, it hung in the air beside a bare trunk. (Drawing only: the simulation has it perched.)
const REST_H = 0.3;
export function restCling(A, c) {
  const { game, w, a, def, sc, st } = c, grip = c.mo.birdSkin?.rig.cling;
  if (!grip) return false;
  const i = crownTile(A, c), site = A.flora?.treeSites.get(i), t = site?.geo && w.treeG[i] > 0.6 && treeTrunk(w, i % w.w, i / w.w | 0);
  if (!t) return false;
  if (st.rest?.site !== site) st.rest = { site, h: REST_H, side: Math.atan2((st.z ?? a.y) - t[1], (st.x ?? a.x) - t[0]) };
  const hole = a.bird?.kind === 'nest' && a.nest?.type === 'hole' && a.nest.i === i; // (come to its nest hole)
  if (hole) { st.rest.h = HOLE_H; st.rest.side = a.nest.side; }
  c.cling = trunkCling(A.flora, game, w, i, { bird: st.rest }, def, sc, grip, st);
  c.y = c.cling.y;
  return true;
}

// Feet and tail on the bark as drawn: a ray in to it at each, once for every place it holds, since the
// drawn trunk is up to half as thick as the simulation's, uneven, and wider at the foot.
const barkMesh = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), barkRay = new THREE.Raycaster(), barkFrom = new THREE.Vector3(), barkIn = new THREE.Vector3();
barkMesh.matrixAutoUpdate = false;
function barkOut(site, x, y, z, side, r) {
  const [tx, ty, tz, sx, sy, sz, turn, leanX = 0, leanZ = 0] = site.transform, far = r + 0.3;
  barkMesh.geometry = site.geo;
  barkMesh.matrixWorld.compose(barkFrom.set(tx, ty, tz), new THREE.Quaternion().setFromEuler(new THREE.Euler(leanX, turn, leanZ)), new THREE.Vector3(sx, sy, sz));
  barkIn.set(-Math.cos(side), 0, -Math.sin(side));
  barkRay.set(barkFrom.set(x - barkIn.x * far, y, z - barkIn.z * far), barkIn); barkRay.far = far;
  const hit = barkRay.intersectObject(barkMesh)[0];
  return hit ? far - hit.distance : -1; // (no bark there)
}
function barkHold(site, st, grip, sc, side, trunk, y, x, z, ground) {
  y = Math.max(y, ground + grip.clear * sc); // (its tail clear of the ground)
  const b = st.bark ||= {};
  if (b.site !== site || b.y !== y || b.side !== side) {
    const asked = y, reach = (grip.foot[0] + grip.brace) * sc, out = up => barkOut(site, x, y + up * sc, z, side, trunk[2]);
    let low, top; // (above a fork the limbs stand away from where the trunk was: it stays below)
    for (let n = 0; ; n++) {
      b.r = out(grip.foot[0]); low = out(-grip.brace); top = out(grip.foot[0] + grip.brace * 0.5);
      if (n > 11 || y - 0.05 < ground + grip.clear * sc || b.r > 0 && top > 0 && low - b.r < reach * 0.25 && b.r - top < reach * 0.25 && b.r - low < reach * 0.05 && top - b.r < reach * 0.05) break;
      y -= 0.05;
    }
    if (b.r < 0) b.r = trunk[2] * 0.85;
    if (low < 0) low = b.r;
    b.lean = clamp(Math.atan((low - b.r) / reach), -0.12, 0.2); // (the trunk narrows upward)
    b.shown = b.site === site && b.side === side && st.cling > 0.5 ? b.shown : y;
    b.site = site; b.side = side; b.y = asked; b.hold = y;
  }
  const off = b.r + grip.bark * sc;
  return { x: x + Math.cos(side) * off, z: z + Math.sin(side) * off, y: b.shown, yaw: Math.atan2(Math.sin(side), -Math.cos(side)), trunk, grip, bark: b };
}

// (seabirds fly over the water, not the seabed; a booby's plunge drops faster the further it
// falls, into the sea and a little way under it, and a noddy's swoop just touches the surface)
export function seaFlightHeight(c) {
  const { a, def, mo, sc, ground, seaY } = c;
  const dive = seaPlunge(a, def);
  c.y = a.fishing?.phase === 'under' ? seaY - mo.len * sc * 1.1 : Math.max(ground, seaY) + (0.7 + a.alt * 1.2) * (1 - dive * dive);
}

// up in its crown
export function crownPerch(A, c) {
  const { game, w } = c;
  const ci = crownTile(A, c); c.perchSite = A.flora?.treeSites.get(ci); c.y += treeHeight(game.catalog.plants[w.tree[ci]]) * w.treeG[ci] * perchShare(c.a, ci);
}

// on the snag's broken top (flora.js draws it where its tree stood, 1.68 tall at full height,
// leaning a little: ground-obstacles.js): at its own place in the tile 0.9 up, it hung in the air beside the trunk
export function snagPerch(A, c) {
  const { w } = c;
  const ci = crownTile(A, c), sx = ci % w.w, sy = (ci / w.w) | 0, bank = snagBank(w, sx, sy, ci);
  const [bx, bz] = snagSpot(w, sx, sy, bank), [tx, tz, th] = snagTopAt(w, sx, sy, ci, bank);
  c.snagTop = [tx, tz];
  c.y = w.heightAt(bx, bz) * LEVEL - 0.02 + th;
}

// An intermediate waypoint on a long flight never calls for a descent or flare.
function landingDistance(a) {
  const to = landingGoal(a);
  return !to || a.state === 'fly' && a.bout && a.bout.k < a.bout.legs.length - 1 ? Infinity : Math.hypot(to[0] - a.x, to[1] - a.y);
}

// The dive of a hunt (sim/raptor-swoop.js): one curve from the height it broke off at down to its
// prey as drawn, levelling out as it strikes, by how far down the simulation has it (a.stoop). So it
// is down when it strikes, at any speed of play. (The eased height never got there: an owl took a vole
// from three tiles up, then sank straight down onto the spot.)
function swoopHeight(A, c) {
  const { a, st, frameDt } = c, prey = A.pose.get(a.target), s = st.swoop ||= { from: st.birdY, vy: st.birdVy || 0 };
  if (!(frameDt > 0)) return;
  s.to = Math.max(prey?.y ?? s.to ?? c.ground, c.surf ?? -Infinity);
  // (what climb or sink it had fades out, rather than stopping as the dive begins)
  s.from += s.vy * frameDt; s.vy *= Math.exp(-8 * frameDt);
  const y = s.from + (s.to - s.from) * smooth(0, 1, a.stoop || 0);
  st.birdVy = (y - st.birdY) / Math.max(1 / 120, frameDt); st.birdY = holdCruise(st, y, false, 0);
}

// A flyover passing, flight clearance over the crowns, a hop on the ground, and the eased height
// of a bird between flight, the treetops and its perch.
export function birdHeight(A, c) {
  const { game, w, a, def, st, frameDt, time, flying, returning } = c;
  let { y } = c;
  if (a.passing) y = a.flightY + (a.passage.swoop ? Math.sin(a.passage.t * 1.8 + a.passage.phase) * 0.12 : 0);
  // The sim keeps full lift right up to arrival, then winds down alt in place. Spend
  // that height while still travelling. Only the last leg leads to a landing.
  const bird = flying && c.mo.bird && !a.passing && c.lift > 0;
  const goal = bird ? landingDistance(a) : Infinity, to = landingGoal(a);
  if (c.mo.bird) st.airTime = bird && !returning ? (st.airTime || 0) + frameDt : 0;
  const settling = bird && !a.flying && (a.state === 'idle' || a.state === 'feed');
  const approach = settling || goal < 3.2 && (to[0] - a.x) * (a.x - st.px) + (to[1] - a.y) * (a.y - st.py) >= 0;
  if (approach) {
    const x = Math.floor(settling ? a.x : to[0]), z = Math.floor(settling ? a.y : to[1]);
    const i = w.inb(x, z) ? w.idx(x, z) : -1;
    const perch = w.tree[i] && w.treeG[i] > 0.5 && !a.birdGround && trait(def, 'sitsInCrowns') !== false
      ? treeHeight(game.catalog.plants[w.tree[i]]) * w.treeG[i] * perchShare(a, i) : 0;
    y -= c.lift;
    c.lift = settling ? 0 : Math.min(Math.max(0, c.lift - perch), goal * 0.6);
    y += perch + c.lift;
  }
  st.restY = y - c.lift; // (clearance over a tree isn't the ground it will land on)
  // over the treetops: the crowns under it and just ahead, unless it's on its way down (flight-clearance.js)
  // (looking about a second and a half of its flight ahead, 1.4 to 6 tiles, so it starts a
  // climb early enough to make it a gentle one)
  const beforeClearance = y;
  if (flying && def.move === 'fly') y = clearCanopy(w, game.catalog.plants, a, def, y, CLEAR, a.x - st.px, a.y - st.py,
    Math.min(goal, clamp(1.5 * Math.hypot(a.x - st.px, a.y - st.py) / Math.max(1 / 120, time - (st.t ?? time - 0.016)), 1.4, 6)));
  else { CLEAR.floor = -Infinity; CLEAR.clearing = false; }
  if (a.birdGround && a.state === 'walk' && trait(def, 'hops')) y += Math.abs(Math.sin(a.phase * Math.PI)) * 0.045;
  // A bird's height eases between flight, the treetops it clears and its perch, rather than
  // jumping a tile's tree height when it takes off, lands, or crosses from open ground to trees.
  if (def.move === 'fly' && !def.reef && !a.passing) {
    // (in level flight it holds its height: a climb when the way ahead needs one, then only a
    // long shallow glide back down, so a forest or a dip in the ground isn't a bob: holdCruise)
    // (a sculpted hunter that snatches fish from the surface drops lower while it looks, then sweeps down so that its feet meet
    // the water just as the strike lands: the eased height never got there in so short a dive, and it caught its fish in mid-air)
    const snatching = c.mo.birdSkin?.rig.laden && a.state === 'fish' && c.surf != null ? a.fishing?.phase : null;
    if (snatching === 'watch') y = Math.max(CLEAR.floor, y - (c.lift || 0) * SNATCH_LOW);
    if (snatching !== 'dive') st.snatchFrom = null;
    const swooping = a.state === 'hunt' && a.hunt?.phase === 'rush' && !trait(def, 'billFisher');
    if (!swooping) st.swoop = null;
    const level = CLEAR.clearing && st.fly > 0.9 && !snatching;
    // Allow a short launch to level out before releasing the cruise hold. Over
    // trees keep the hold until the way clears or we enter the last tile.
    const hold = level && (!approach || y > beforeClearance || st.airTime < 1.6);
    if (st.birdY == null || returning || st.sc == null) { st.birdY = holdCruise(st, y, false, 0); st.birdVy = 0; }
    // (a seabird's plunge is a fall, not a glide: the drawn height keeps to it, and carries its speed on under the water)
    else if (a.fishing?.phase === 'dive' && seaPlunge(a, def) > 0) { st.birdVy = (y - st.birdY) / Math.max(1 / 120, frameDt); st.birdY = holdCruise(st, y, false, 0); }
    else if (snatching === 'dive') {
      st.snatchFrom ??= st.birdY;
      const to = st.snatchFrom + (c.surf - st.snatchFrom) * smooth(0, 0.95, a.stoop || 0);
      st.birdVy = (to - st.birdY) / Math.max(1 / 120, frameDt); st.birdY = holdCruise(st, to, false, 0);
    }
    else if (swooping) swoopHeight(A, c);
    else if (mobDive(A, c, y, 6, Math.hypot(a.x - st.px, a.y - st.py) / Math.max(1 / 120, frameDt))) { /* (past a hawk: mobbing-flight.js) */ }
    // (every change of height is a slant capped by its speed: easeBirdHeight; breaking off a dive low
    // down, it pulls out over the ground rather than sinking through it)
    else {
      // (as hard as the dive itself would have braked, so it always has the room)
      const fast = playPace(game) ** 2, out = a.state === 'hunt';
      if (out && st.birdVy < 0) st.birdVy = Math.max(st.birdVy, -Math.sqrt(100 * fast * Math.max(0, st.birdY - Math.max(c.ground, c.surf ?? -Infinity) - 0.1)));
      st.birdY = easeBirdHeight(st, holdCruise(st, y, hold, frameDt), 6 * (level ? 1 : 1.2),
        Math.hypot(a.x - st.px, a.y - st.py) / Math.max(1 / 120, frameDt), frameDt, out ? 25 * fast : 0);
    }
    // (a bird in full flight that finds itself in a crown, a new heading pointing straight into
    // a tall tree, climbs out of it hard, up to 4 tiles a second, but by its climb rate, not a
    // jump in height; taking off, it climbs out of its own tree at the usual ease)
    if (st.fly > 0.9 && st.birdY < CLEAR.floor) st.birdVy = Math.max(st.birdVy, Math.min(4, st.birdVy + 2 * CLIMB_ACCEL * frameDt,
      Math.sqrt(2 * CLIMB_ACCEL * 0.8 * Math.max(0, st.cruise - st.birdY)))); // (braking in time to level off over it)
    // (a kingfisher's dive takes it just under the water, trait billFisher, and it springs out again: without this
    // the fall's speed carried it on down, through the bed and under the bank with its fish)
    if (trait(def, 'billFisher') && st.plunge > 0.001) {
      const low = Math.max(c.ground, c.surf ?? c.ground) - (c.surf == null ? 0 : PLUNGE_DEPTH);
      if (st.birdY < low) { st.birdY = low; st.birdVy = Math.max(st.birdVy, PLUNGE_RISE); }
    }
    y = st.birdY;
  }
  // (a sculpted hunter, even empty-footed, landed in the sim but still sinking to its perch: its wings stay out and the prey in
  // its feet until it is down, or it folded, flared open and folded again)
  // (and a sculpted climber come to a trunk high up flutters down beside it, and takes hold once it is level with its hold; from
  // one hold to another far along the trunk it flutters too)
  const climber = !!c.mo.birdSkin?.rig.cling;
  st.sinking = (!!c.mo.birdSkin?.rig.laden && (a.prey || st.fly > 0.9 || st.sinking) || climber && (st.sinking || !(c.cling && st.cling > 0.5) || Math.abs(st.birdY - st.restY) > 0.2)) && !flying && (climber ? Math.abs(st.birdY - st.restY) : st.birdY - st.restY) > (st.sinking ? 0.02 : 0.08);
  // standing, a dipper (bobs) dips on its legs about once a second; feeding in the creek (its head
  // down: a.drinkT) it goes right under the water, easing in and out (fastWater)
  // (both ease in and out, so taking off mid-dunk or walking off mid-bob is a rise, not a jump)
  if (def.move === 'fly' && trait(def, 'bobs')) {
    const size = def.sprite.size * c.sc, ease = Math.min(1, frameDt * 4);
    const under = !flying && trait(def, 'fastWater') && a.drinkT > 0 && c.surf != null ? 1 : 0;
    st.dunk = (st.dunk || 0) + (under - (st.dunk || 0)) * ease;
    st.bobA = (st.bobA || 0) + ((!flying && a.state !== 'walk' ? 1 : 0) - (st.bobA || 0)) * ease;
    y -= size * (0.07 * st.bobA * Math.max(0, Math.sin(time * 6.5 + a.id * 1.7)) ** 4 + 0.4 * st.dunk);
  }
  c.y = y;
}

// a plunging booby points its bill at the sea and sweeps its wings back; a noddy tips down into
// its swoop (it follows the plunge in, and eases out of it once it is up)
export function plungePose(c) {
  const { a, def, st, k } = c;
  const plunge = seaPlunge(a, def);
  st.plunge = plunge >= (st.plunge || 0) ? plunge : st.plunge + (plunge - st.plunge) * Math.min(1, k * 0.8);
  if (st.plunge > 0.001) {
    const f = st.plunge * st.plunge * (3 - 2 * st.plunge), dives = def.behavior.fishing?.style === 'dive' || trait(def, 'billFisher');
    c.posePitch -= (dives ? 1.25 : 0.4) * f;
    if (dives) c.poseFly = AIR + st.fly * (1 - 0.85 * f); // (wings swept back, legs still tucked)
  }
}

// A bird afloat tucks its legs up under it, paddling, rather than hanging them down as if it
// stood on the bed (seen through a clear creek). The shader takes a negative fly on a bird for the
// tuck (animal-material.js), so it needs no slot of its own. A dabbler (trait dabbles) tips up
// now and then (eating-pose.js dabbleTip): nose down about its middle at the waterline, so the
// head and front go under and the tail comes up, and back.
export function dabblePose(c) {
  const { a, def, st, mo, sc, k, time, flying, afloat, bathing, preening } = c;
  if (def.move !== 'fly' || !mo.bird) return;
  const on = afloat && !flying;
  st.tuck = (st.tuck || 0) + ((on ? 1 : 0) - (st.tuck || 0)) * Math.min(1, k * 2);
  if (st.tuck > 0.01 && st.fly < st.tuck && c.poseFly == null) c.poseFly = -st.tuck;
  const tip = on && !bathing && !preening && st.gait < 0.5 ? dabbleTip(def, a, time) : 0;
  st.dabble = (st.dabble || 0) + (tip - (st.dabble || 0)) * Math.min(1, k * 1.5);
  if (st.dabble < 0.002) return;
  const f = st.dabble * st.dabble * (3 - 2 * st.dabble), pitch = -1.25 * f;
  // (turned about its middle at the waterline, not about its feet: offset the model by what that
  // pivot would move)
  const px = mo.center.x, py = mo.sink, cs = Math.cos(pitch), sn = Math.sin(pitch);
  const ox = (px - (px * cs - py * sn)) * sc, oy = (py - (px * sn + py * cs)) * sc;
  // (its feet paddle down at the surface behind it, not tucked up into the air)
  if (c.poseFly === -st.tuck) c.poseFly = -st.tuck * (1 - 0.85 * f);
  c.posePitch += pitch;
  c.ax += Math.cos(st.yaw) * ox; c.az -= Math.sin(st.yaw) * ox; c.y += oy;
  st.graze = Math.max(st.graze, f);
}

// On the bark or a snag's top, and the swoop between there and flight.
export function anchorPose(c) {
  const { a, def, st, k, frameDt, time, returning, cling, snagTop } = c;
  let { ax, az } = c;
  st.trunk = cling?.trunk ?? null; // (the trunk it clings to, which the tracking lens keeps: focus.js)
  if (cling) {
    // upright against the bark, facing it, the head hammering in bursts
    ax = cling.x; az = cling.z;
    const { grip, bark } = cling;
    st.pitch = (st.pitch || 0) + ((grip ? (grip.pitch - bark.lean) * (st.sinking ? 0.5 : 1) : 1.2) - (st.pitch || 0)) * Math.min(1, k * 2);
    if (grip) {
      // (a sculpted climber: it hops up to its next hold, and chisels in blows, drawing back slowly and striking fast)
      bark.shown += clamp((bark.hold - bark.shown) * Math.min(1, frameDt * 14), -0.8 * frameDt, 0.8 * frameDt); // (no faster than its body follows: a long shuffle down left it above its feet)
      const blow = (time * 3.2 + a.id * 0.37) % 1, back = blow < 0.72 ? 0.5 - 0.5 * Math.cos(blow / 0.72 * Math.PI) : 1 - ((blow - 0.72) / 0.28) ** 2;
      st.work = (st.work || 0) + (((a.bird?.kind === 'trunk' || a.bird?.cling) && Math.sin(time * 0.9 + a.id * 2.1) > 0.1 ? 1 : 0) - (st.work || 0)) * Math.min(1, frameDt * 8);
      st.graze = st.work * (1 - 0.75 * back);
    } else st.graze = Math.sin(time * 0.9 + a.id * 2.1) > 0.1 ? (Math.sin(time * 26 + a.id) > 0 ? 0.9 : 0.15) : 0.3;
  } else {
    if (snagTop) [ax, az] = snagTop;
    if (def.move === 'fly' && st.pitch) st.pitch += (0 - st.pitch) * Math.min(1, k * 2);
  }
  const grips = c.mo?.birdSkin?.rig.cling;
  if (grips) {
    st.cling = (st.cling || 0) + ((cling && !st.sinking ? 1 : 0) - (st.cling || 0)) * Math.min(1, k * (cling ? 2 : 3));
    if (st.cling > 0.004) c.gaitSlot = clingSlot(cling && st.cling > 0.99 ? 1 : st.cling, (st.bark?.r || 0.05) / c.sc);
    else st.cling = 0;
  }
  // (a bird letting go of a trunk or a snag's top, or landing on one, swoops between the bark
  // and where it flies rather than jumping there: the gap fades over about half a second)
  if (def.move === 'fly' && !def.reef) {
    const anchor = cling ? 1 : snagTop ? 2 : 0;
    if (!returning && st.anchor != null && anchor !== st.anchor && st.drawnX != null) { st.offX = st.drawnX - ax; st.offZ = st.drawnZ - az; }
    if (returning) st.offX = st.offZ = 0;
    const leaving = !anchor && st.anchor;
    st.anchor = anchor;
    if (st.offX || st.offZ) {
      let fade = leaving ? 1 : Math.exp(-frameDt * (cling?.grip && st.sinking ? 1.5 : 6));
      // A perch can be ahead of the simulation position. On departure, taking
      // that gap back too fast slides the bird tail first, especially at watch pace.
      if (!anchor && a.flying) {
        const ahead = st.offX * c.dx + st.offZ * c.dz;
        if (ahead > 0) fade = Math.max(fade, 1 - 0.7 * (c.dx * c.dx + c.dz * c.dz) / ahead);
      }
      st.offX *= fade; st.offZ *= fade;
      if (Math.abs(st.offX) + Math.abs(st.offZ) < 1e-3) st.offX = st.offZ = 0;
      ax += st.offX; az += st.offZ;
    }
    st.drawnX = ax; st.drawnZ = az;
  }
  c.ax = ax; c.az = az;
}

// The bird being tracked, perched in a tree, sits on one of its real limbs (see bird-perch.js);
// the others keep their place in the crown. Moving onto a limb, off it (selected or let go,
// or taking off) or between limbs, the jump fades out over a moment as an offset, so the
// drawn bird never trails behind one that's flying away.
export function perchLimb(A, c) {
  const { game, w, a, st, k, returning, perchSite, snagTop, canopySites } = c;
  let { ax, az, y } = c;
  const tracked = a === A.followAgent || a === game.selectedAgent;
  const atop = !!perchSite && perchShare(a, st.ctile) > 0.9 && treetopPoint(perchSite, A.perchGoal); // (on the very top, mobbing or mobbed: mobbing-flight.js)
  const spot = perchSite && tracked && !atop ? perchPoint(perchSite, a.x, a.y, A.perchGoal, st.limbSite === perchSite ? st.limbSpot : -1) : -1;
  const onLimb = atop || spot >= 0;
  st.limbSite = spot >= 0 ? perchSite : null; st.limbSpot = spot; // (it keeps its limb until it leaves the tree)
  if (onLimb) { ax = A.perchGoal.x; az = A.perchGoal.z; y = A.perchGoal.y; }
  if (st.sc != null && !returning && (onLimb !== !!st.onLimb || onLimb && st.limbAt.distanceToSquared(A.perchGoal) > 1e-4))
    (st.perchOffset ||= new THREE.Vector3()).set(st.x - ax, st.y - y, st.z - az);
  else if (returning) st.perchOffset?.set(0, 0, 0);
  st.onLimb = onLimb;
  if (onLimb) (st.limbAt ||= new THREE.Vector3()).copy(A.perchGoal);
  const off = st.perchOffset;
  if (off && off.lengthSq() > 1e-6) { ax += off.x; y += off.y; az += off.z; off.multiplyScalar(1 - Math.min(1, k * 1.2)); }
  if (spot >= 0) A.perchBough.show(perchSite, spot, A.perchGoal); // (a conifer's bough under it: bird-perch.js)
  // (the focus window opens everything in front of the bird being tracked: keep the snag it's on solid, as a tree's wood is)
  if (snagTop && tracked) { const site = A.snagSite(w, Math.floor(snagTop[0]), Math.floor(snagTop[1])); if (site) canopySites.add(site); }
  if (onLimb) {
    st.canopyY = y;
    // (the focus window opens the whole tree in front of it: keep the limb it sits on solid, as for a climber)
    if (A.flora.treeSites.get(perchSite.tile) === perchSite) canopySites.add(perchSite);
  }
  c.ax = ax; c.az = az; c.y = y;
}

// How a bird flies (drawing only): its wings on a clock of their own, a landing's flare, banked
// turns, and its kind's flight style (trait flightStyle). Every change eases, so nothing jumps.
//  - Wing clock (st.wing, which bodyPhase draws with): it follows the simulation's phase (a.phase,
//    which a soaring hawk's sim already holds still in a glide), beating faster to land and to
//    climb away, and held level through a glide. Its offset from the sim's phase returns to whole
//    beats when nothing else holds it, so the sim's own glide still holds the wings level.
//  - Landing (Cole, 2026-11-27: birds "just dropped"): through the last FLARE_H of the way down to
//    where it settles, wings held open and beating hard to brake, body pitched nose up, and in the
//    last REACH_H its legs swing forward to take the ground (the fly slot over 1: animal-material.js).
//    Only once the simulation has it landing (arrived, settling, at a kill, the last tile of its
//    flight, a vulture's last turn down), never a stoop, a seabird's plunge or a cruise glide.
//  - Bank: it leans into its turns by how fast it turns (BANK_GAIN), up to its style's BANK_MAX; a
//    circling soarer leans SOAR_BANK into its circle as before (decision 0012).
//  - Style, in cruising flight: 'soar' beats a few times and glides on level wings (GLIDE), 'bound'
//    beats a few times then folds its wings in a shallow dip (BOUND, st.undul: the dip is drawn on
//    top of its steady line, decision 0039), 'swoop' and 'steady' only bank, steeply and gently.
//    The cycles run on the simulation's phase, so they keep time with the wingbeats and pause with it.
const SOAR_BANK = 0.35; // (a circling hawk leans into its turn)
const BANK_MAX = { soar: 0.5, bound: 0.4, swoop: 0.85, steady: 0.25 }, BANK_GAIN = { soar: 0.35, bound: 0.35, swoop: 0.7, steady: 0.3 };
const FLARE_H = 1.4, REACH_H = 0.5, FLARE_PITCH = 0.5, FLARE_BEAT = 1.2, HOVER_PITCH = 0.4, STRIKE_PITCH = 0.35;
const BOUND = { beats: 5, flap: 0.5, dip: 0.35 }, GLIDE = { beats: 11, flap: 0.36 };
// Tumbling (trait tumbles, a raven): now and then, soaring or gliding, it rolls right over and comes
// up level, one full turn over TUMBLE_S seconds, eased in and out; the next comes TUMBLE_GAP later.
const TUMBLE_S = 0.9, TUMBLE_GAP = [10, 30];
// The fly slot from 2.5 up (AIR + how open its wings are) is a bird in the air with its wings part
// shut and its legs still tucked: a bounding dip, a stoop, a plunge (animal-material.js). Folding the
// wings by a plain fly under 1 also let its legs down, so a bounding jay or a diving bird flew with
// its legs hanging straight out (Cole, 2026-12-06). wingsOpen reads any fly slot back as the wings'
// opening, 0 to 1 (silhouettes, checks).
// From 4.5 up (STAND + opening) it stands on its legs with its wings part open: mantling.
export const AIR = 3, STAND = 5;
export const wingsOpen = fly => fly >= SETTLE ? MANTLE_OPEN : clamp(fly >= STAND - 0.5 ? fly - STAND : fly >= AIR - 0.5 ? fly - AIR : fly, 0, 1);
// A stoop (a.stoop in a hunt's dive, sim/raptor-swoop.js): the wings swept half shut and held, legs
// tucked, nose along its way down; in its last moment, the strike, the wings open to brake, the body rears
// and the feet are thrown forward (reach). Two eased weights, st.stoop and st.strike, so that climbing out
// of a miss it doesn't fold and nod again (it did, 2026-12-25, when one weight ran the dive backwards).
const SNATCH_LOW = 0.5; // (a fish-snatcher watching the water flies this share lower than it cruises)
const STOOP_SHUT = 0.55, STRIKE = [0.7, 0.95];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
export function flightPose(c) {
  const { a, def, st, mo, sc, k, frameDt, flying, returning, yaw0 } = c;
  if (def.move !== 'fly' || !mo.bird || def.reef) return;
  const style = trait(def, 'flightStyle') || 'steady', beat = Math.PI * 2 / (mo.flap || 1);
  const src = a.phase * Math.PI;
  if (st.wing == null || returning) { st.wing = st.wingSrc = src; st.flare = st.power = st.styleW = 0; st.cycle = (a.id * 0.618) % 1; st.undul = 0; }
  // (the sim's phase moves on smoothly; a bigger change in one frame isn't passed on as a jump)
  const dP = clamp(src - st.wingSrc, -1, 1); st.wingSrc = src;
  const soaring = a.bird?.kind === 'soar';
  // Landing: how far above where it will settle, once the simulation has it coming in.
  const goal = landingDistance(a);
  const comingIn = !a.passing && !(a.stoop > 0) && a.fishing?.phase !== 'dive' &&
    (!a.flying || goal < 1.5 || // (landed in the sim, or its last stretch; not hovering over water to eat on the wing)
     soaring && a.bird.carcass != null && a.bird.t < 0.6);
  const gap = st.birdY != null && st.restY != null ? st.birdY - st.restY : 0;
  const landing = comingIn && (st.flare > 0.05 ? gap > 0.01 : gap > 0.08 && (st.birdVy || 0) < 0); // (not a hop: 0.045)
  const flareTo = landing ? 1 - smooth(FLARE_H * 0.6, FLARE_H, gap) : 0;
  st.flare += (flareTo - st.flare) * Math.min(1, k * (flareTo > st.flare ? 3 : comingIn ? 1.5 : 4)); // (off quickly when it takes off again)
  // Climbing away (taking off, or out over the crowns), it beats harder too.
  const powerTo = flying && !soaring && !a.passing && !landing ? clamp(((st.birdVy || 0) - 0.2) / 1.3, 0, 1) : 0;
  st.power += (powerTo - st.power) * Math.min(1, k * 2);
  // Hovering over its prey before the drop (a buzzard, trait hovers; a kingfisher over the water, trait billFisher): beating hard, body raised.
  st.hover = (st.hover || 0) + ((a.hunt?.hover || a.fishing?.phase === 'watch' && trait(def, 'billFisher') ? 1 : 0) - (st.hover || 0)) * Math.min(1, k * 3);
  // Stooping on its prey: eased in, and out quickly once it has struck or broken off.
  const down = a.state === 'hunt' && a.hunt?.phase === 'rush' && flying && !trait(def, 'billFisher') ? a.stoop || 0 : mobFold(a);
  const strikeTo = smooth(...STRIKE, down), stoopTo = smooth(0, 0.6, down) * (1 - strikeTo);
  st.stoop = (st.stoop || 0) + (stoopTo - (st.stoop || 0)) * Math.min(1, k * 3);
  st.strike = (st.strike || 0) + (strikeTo - (st.strike || 0)) * Math.min(1, k * (strikeTo > (st.strike || 0) ? 5 : 3));
  const stoop = st.stoop, strike = st.strike;
  const effort = Math.max(st.flare, st.power * 0.6, st.hover * 0.7);
  // Its style, in cruising flight only.
  const cruising = flying && st.fly > 0.9 && !soaring && !a.passing && !(a.stoop > 0) && !comingIn && a.fishing == null && !a.hunt?.hover;
  const styled = style === 'bound' || style === 'soar' && !a.carry ? 1 : 0;
  st.styleW += ((cruising ? styled * (1 - effort) : 0) - st.styleW) * Math.min(1, k * 1.5);
  const cyc = style === 'bound' ? BOUND : GLIDE;
  st.cycle = (st.cycle + Math.abs(dP) / (beat * cyc.beats)) % 1;
  const u = st.cycle, rest = smooth(cyc.flap, cyc.flap + 0.08, u) * (1 - smooth(0.92, 1, u)) * st.styleW;
  const fold = style === 'bound' ? rest : 0, glide = style === 'soar' ? rest : 0;
  // The wing clock: faster with effort, still while folded, eased to level in a glide.
  st.wing += dP * (1 + FLARE_BEAT * effort) * (1 - fold) * (1 - glide) * (1 - stoop);
  if (glide > 0.001) { const half = Math.PI / (mo.flap || 1); st.wing += (Math.round(st.wing / half) * half - st.wing) * Math.min(1, k * 2) * glide; }
  else if (effort < 0.01 && fold < 0.01 && stoop < 0.01 && frameDt > 0) {
    const off = st.wing - src, whole = Math.ceil(off / beat - 1e-6) * beat;
    st.wing += Math.min(whole - off, frameDt * 2);
  }
  // The bounding dip: up through the beats, down with the wings folded (on top of its steady line).
  const undul = style === 'bound' ? -Math.cos(u * Math.PI * 2) * BOUND.dip * (def.sprite.size || 10) * sc * st.styleW : 0;
  c.y += undul; st.undul = undul;
  // Bank: into the turn, by how fast it is turning (a still frame, paused, leaves it as it was).
  if (frameDt > 0) {
    // (its rate of turn smoothed first, so a small correction of course isn't a rock of the wings)
    st.turnRate = (st.turnRate || 0) + (wrap(st.yaw - yaw0) / frameDt - (st.turnRate || 0)) * Math.min(1, k);
    const bankTo = soaring ? a.bird.dir * SOAR_BANK
      : clamp(-st.turnRate * BANK_GAIN[style], -BANK_MAX[style], BANK_MAX[style]) * clamp(st.fly, 0, 1) * (1 - 0.6 * st.flare);
    st.bank = (st.bank || 0) + (bankTo - (st.bank || 0)) * Math.min(1, k * (soaring ? 1 : 0.7));
  }
  if (trait(def, 'tumbles')) {
    const free = flying && (soaring || cruising) && !landing && !a.carry && !a.prey;
    const wait = n => TUMBLE_GAP[0] + ((a.id * 0.618 + n * 0.382) % 1) * (TUMBLE_GAP[1] - TUMBLE_GAP[0]); // (each bird its own rhythm, no random draw)
    st.tumbleIn ??= wait(0) * 0.4;
    if (st.roll == null) {
      if (free && frameDt > 0 && (st.tumbleIn -= frameDt) <= 0) { st.tumbles = (st.tumbles || 0) + 1; st.roll = 0; st.tumbleIn = wait(st.tumbles); }
    } else if ((st.roll += frameDt / TUMBLE_S) >= 1) st.roll = null; // (a whole turn: it ends level, as it began)
    else c.poseRoll += (a.id % 2 ? 1 : -1) * Math.PI * 2 * smooth(0, 1, st.roll);
  }
  // Follow the slope of the eased flight line, ignoring individual wingbeats.
  // Ease toward a modest angle even on a steep climb. Special poses steer themselves.
  if (returning || st.flarePitch == null) st.flarePitch = 0;
  if (frameDt > 0) {
    const follow = flying && !a.passing && !a.hunt?.hover && !a.fishing;
    const speed = follow ? Math.hypot(c.dx, c.dz) / frameDt : 0;
    const slope = follow ? clamp(Math.atan2(st.birdVy || 0, Math.max(1, speed)) * 0.75, a.state === 'hunt' ? -0.8 : -0.55, 0.5) * st.fly : 0;
    // Pull up to brake faster than we track the slope, still limiting the turn
    // through level so even an abrupt touchdown can't snap the bill upward.
    const target = slope * (1 - st.flare) + FLARE_PITCH * st.flare + HOVER_PITCH * st.hover + STRIKE_PITCH * strike;
    const ease = 1 - Math.exp(-(8 + 10 * st.flare) * frameDt);
    st.flarePitch += clamp((target - st.flarePitch) * ease, -3 * frameDt, 3 * frameDt);
  }
  c.posePitch += st.flarePitch;
  // (a duck coming down onto the water lands feet first, then tucks them: the flare wins over the
  // afloat tuck, dabblePose, until it is down)
  // A sculpted hunter's legs hang a little with a catch in them (rig.laden), not tucked away from it.
  const rigLaden = c.mo.birdSkin?.rig.laden;
  // A short dive can strike before the takeoff blend has caught up. A reach
  // already drew full extension, so carry that pose into the first catch frame.
  if (rigLaden && a.prey && flying && st.drawFly > 1 && st.drawFly <= 2) st.fly = 1;
  if (rigLaden) st.laden = (st.laden || 0) + (((flying || st.sinking) && a.prey && st.fly > 0.9 ? 1 : 0) - (st.laden || 0)) * Math.min(1, k * 5);
  else st.laden = 0;
  // Snatching a fish from the surface (sim/fishing.js 'snatch'), it comes down on open wings with its feet swung forward, and they
  // close back under it with the catch.
  const snatchTo = rigLaden && a.state === 'fish' && a.fishing?.phase === 'dive' ? smooth(0.15, 0.8, a.stoop || 0) : 0;
  st.snatch = rigLaden ? (st.snatch || 0) + (snatchTo - (st.snatch || 0)) * Math.min(1, k * (snatchTo > (st.snatch || 0) ? 8 : 2.5)) : 0;
  if ((c.poseFly == null || c.poseFly === -st.tuck && st.flare > 0.05) && (st.laden > 0.002 || st.snatch > 0.002 || st.flare > 0.002 || fold > 0.002 || stoop > 0.002 || strike > 0.002)) {
    const reach = a.prey ? Math.max(st.laden * (rigLaden || 0), st.snatch) : // (its catch in its feet, carried or eaten where it lands)
       Math.max(st.snatch, st.flare * (1 - smooth(REACH_H * 0.4, REACH_H, gap)), strike);
    // Reaching encodes fully spread wings. Start the fold from there when the feet
    // settle, instead of switching straight to a flight blend that has already faded.
    const touchingDown = rigLaden && !flying && !st.sinking;
    const reaching = reach > (touchingDown ? 0.05 : 0.001);
    if (touchingDown && reaching) st.fly = 1;
    // Once the talons have closed, the dive no longer pulls the wings in.
    const open = touchingDown || rigLaden && a.prey ? st.fly : Math.max(st.fly, st.flare) * (1 - 0.85 * fold) * (1 - STOOP_SHUT * stoop);
    // (in the air, legs tucked whatever the wings do; on the ground, as before)
    c.poseFly = reaching ? 1 + reach : flying && !(rigLaden && a.prey) && open < 0.999 ? AIR + open : open;
  }
}

// Mantling (decision 0012): a raptor or owl on the ground or its perch with a catch in its feet (its
// meal, or the moment after the strike) hunches over it, wings half open and drooped round it, body
// tipped forward, and tears at it (eating-pose.js pluckHead). Drawing only.
const MANTLE_PITCH = 0.25;
export function mantlePose(c) {
  const { a, def, st, mo, k, flying } = c;
  if (def.move !== 'fly' || !mo.bird) return;
  const on = !flying && !st.sinking && !!a.prey && (!a.prey.fish || mo.birdSkin?.rig.laden) && (a.state === 'feed' || a.state === 'carry' && a.carry?.phase === 'mantle');
  st.mantle = (st.mantle || 0) + ((on ? 1 : 0) - (st.mantle || 0)) * Math.min(1, k * 3);
  // The body and feet keep easing while the wings shield the catch, including
  // the first beats of lifting off with it. Keep the reach pose until it releases.
  const settling = mo.birdSkin?.rig.laden && (on || a.carry?.phase === 'lift') && st.fly < MANTLE_OPEN && st.fly > 0.001;
  if (st.mantle < 0.002 && !settling) return;
  const m = st.mantle * st.mantle * (3 - 2 * st.mantle);
  c.posePitch -= MANTLE_PITCH * m;
  // A fading flare or strike can still write a nearly closed pose for several
  // frames. Catch the fold at the mantle width, even while that pose fades.
  const open = MANTLE_OPEN * m;
  if (settling && wingsOpen(c.poseFly ?? st.fly) < MANTLE_OPEN) c.poseFly = SETTLE + st.fly;
  else if (wingsOpen(c.poseFly ?? st.fly) < open) c.poseFly = STAND + open;
}

// Bathing or preening (st.splash, how far its wings are open: actors-ground.js gait): both feet stay planted.
export function splashPose(c) {
  const { st, mo } = c;
  if (mo.bird && c.poseFly == null && st.splash > 0.002 && st.fly < st.splash) c.poseFly = STAND + st.splash;
}
