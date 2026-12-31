import { strideScale } from './animals/prowl.js';
import { LEVEL, BORDER } from '../config.js';
// Drawing walkers (part of Actors.update, actors.js): a land animal wading or swimming out of its
// depth, its stride and gait (birds' wings blend here too), where its head is (grazing, drinking,
// stalking, a bout, a bird's head), and a hunter's crouch, pounce, lunge and stumble.
import { trait } from '../data/animal-kinds.js';
import { cougarStep, bankLift, lipReach } from './animals/cougar.js';
import { strideFollowsGround, rigStride, runGait, turnSteps, TURN_GAIT } from './stride.js';
import { reachTo } from './animals/sculpted-bird.js';
import { mealHead, nibbles, fruitHead, swallowHead } from './eating-pose.js';
import { grazeWalking } from '../sim/graze-walk.js';
import { waterSurfaceY } from './terrain.js';
import { DIP_SLOT, DIP_ONE, DIP_STRIDE, dipRamp, reachFor } from './animals/neck-dip.js';
import { lieSlot, cockSlot, lieDrop } from './animals/lie-pose.js';
import { resting } from '../sim/lying-rest.js';
import { rearSlot } from './animals/bear-rub.js';
import { rakeAt, rakePoint, rakeRest, rakeSlot, THRASH_REACH, THRASH_UP } from './animals/antler-thrash.js';
import { shakePlant } from './plant-shake.js';
import { thrashStem } from '../sim/antler-thrash.js';

// A land animal wades while its head is clear of the water. Where the water is deeper than
// that it swims, body under and head out, instead of walking along the bottom. (The drawn
// water also reaches onto the bank, and managed water covers land tiles.)
export function wadeOrSwim(A, c) {
  const { w, a, mo, sc, surf, ground } = c;
  const drawn = A.terrain?.waterAt?.(a.x, a.y);
  const level = Number.isFinite(drawn) ? drawn : surf ?? waterSurfaceY(w, a.x, a.y) ?? -Infinity;
  const swimY = level - mo.eye[1] * sc * 0.85;
  if (swimY > ground) { c.y = swimY; c.swimming = true; }
}

// A bird that walks in true steps (rig.step, animals/sculpted-bird.js): on the ground its legs turn with the
// distance it covers, so a planted foot stays put. Its wings and legs share one clock (st.wing), so this keeps the
// offset between them, eased back to whole wingbeats in the air. A dash is held to a cadence the eye can follow.
const STEP_CADENCE = 24; // radians a second
function birdStep(c) {
  const { st, mo, sc, dx, dz, moving, flying, returning, frameDt } = c;
  const wing = st.wing ?? 0, beat = Math.PI * 2 / (mo.flap || 1), clock = returning ? 0 : wing - (st.stepWing ?? wing);
  st.stepWing = wing; st.stepOff ??= 0;
  if (flying || st.sinking) { const off = Math.round(st.stepOff / beat) * beat - st.stepOff; st.stepOff += Math.max(-1, Math.min(1, off / Math.max(1e-6, frameDt * 2))) * frameDt * 2; return; }
  const turn = moving && !returning ? Math.min(frameDt * STEP_CADENCE, Math.hypot(dx, dz) / (mo.stepReach * sc * Math.max(0.3, st.gait))) : 0;
  st.stepOff += turn - clock;
  c.birdWalked = turn / (Math.PI * 2);
}

// Turning, it steps round (stride.js turnSteps): the legs take the extra cycles the turn needs. Standing, only
// those: the step clock ticks on while it stands, which showed nothing with the legs still.
function stepRound(c, phase0) {
  const { a, st, mo, sc, k, frameDt, moving, walker } = c;
  const yaw = st.yaw - c.yaw0, turn = yaw - Math.round(yaw / (Math.PI * 2)) * Math.PI * 2, still = !moving && (c.turning || st.turnQ !== 0 && st.gait > 0.02);
  if (walker) {
    if (still) st.legPhase = phase0 ?? st.legPhase;
    const walked = (st.legPhase - (phase0 ?? st.legPhase)) / (Math.PI * 2);
    const cycles = turnSteps(st, turn, walked, st.gait, mo.len * sc, frameDt, k);
    if (cycles !== walked) st.legPhase += (cycles - walked) * Math.PI * 2;
  } else {
    // (a bird's legs go by its wing clock, and that ticks on while it stands: birdStep holds it for the true walkers)
    const beat = st.wing ?? a.phase * Math.PI, tick = Math.max(0, Math.min(9, beat - (st.turnClock ?? beat)));
    const walked = mo.stepReach ? c.birdWalked ?? 0 : moving ? tick / (Math.PI * 2) : 0; // (a true walker's own steps, whatever its wings do)
    st.turnClock = beat;
    if (still && !mo.stepReach) st.turnOff = (st.turnOff || 0) - tick;
    st.turnOff = (st.turnOff || 0) + (turnSteps(st, turn, walked, st.gait, mo.len * sc, frameDt, k) - walked) * Math.PI * 2;
  }
}

// a longer stride at a sprint, a shorter one at a creep, and blend between standing, walking and flying
export function gait(c) {
  const { game, a, def, st, mo, k, time, flying, swimming, dx, dz, moving, returning } = c;
  st.t = time;
  st.px = a.x; st.py = a.y;
  // (standing but nudged over by a neighbour: a little shuffle of the feet, not a glide)
  const shuffle = !moving && !flying && a.state === 'idle' && dx * dx + dz * dz > 1e-8;
  // (and the legs keep pace with the ground it covers: held up by a trunk or the one in front,
  // it shortens its step and slows its legs instead of striding on the spot: stride.js)
  const walker = !flying && !mo.primate && !mo.swims && !swimming && !def.reef && (def.move === 'ground' || def.move === 'semi');
  const clock = returning ? 0 : a.phase - (st.legClock ?? a.phase);
  st.legClock = a.phase;
  const stepping = walker && game.speed > 0;
  const travel = stepping ? Math.sqrt(dx * dx + dz * dz) : 0;
  const stride = stepping ? strideFollowsGround(st, def, travel, clock, k) : null;
  // (head down grazing on the move the drawn stride is shorter, so the steps quicken to cover the same ground: last frame's dip, reachPose runs later)
  const dipQuick = st.dipR > 0 ? 1 / (1 - DIP_STRIDE * Math.min(1, st.dipR)) : 1;
  const elk = walker && mo.elk;
  const amplitude = elk ? (a.run > 1 ? runGait(elk, def, st, a.run, game.speed, c.sc) : 1) : Math.min(1.35, 0.55 + 0.45 * (a.run || 1));
  const walkGait = moving ? amplitude * (stride ? Math.max(0.3, stride.width) : 1) : shuffle ? 0.35 : 0;
  st.gait += ((c.turning ? Math.max(TURN_GAIT, walkGait) : walkGait) - st.gait) * k;
  const phase0 = st.legPhase;
  if (walker && mo.cougarSkin) cougarStep(c, returning ? 0 : travel);
  else if (elk) {
    // Match the shader's blended stride, including short steps in a crowd.
    const distance = c.sc * elk.unit * rigStride(elk, st.gait) * Math.max(.3, Math.min(1, st.gait));
    st.legPhase = (st.legPhase ?? a.phase * Math.PI) + (returning ? 0 : travel * 2 * Math.PI / distance);
  } else if (walker) {
    const tick = Math.max(0, Math.min(3, clock)) * Math.PI;
    // The planted foot travels back one stride per cycle. Follow actual travel, including
    // a shortened grazing step. Limit catch-up on tiny young, spacing shoves and starts.
    // (mo.cadence: a small animal that keeps up on quicker steps, the sculpted newt)
    // A sprint already accelerates the clock. Never add catch-up on top of it
    // (only the quicker beat of a step still lengthening from a walk's to a run's: prowl.js).
    const advance = mo.stride && moving && stride
      ? Math.min(a.run > 1 ? tick * (mo.runStride || 1) / strideScale(mo, st.gait) : tick * 1.35 * (mo.cadence || 1), travel * (2 * Math.PI) / (c.sc * mo.stride * Math.max(0.3, st.gait) * strideScale(mo, st.gait)))
      : tick * (moving && stride ? stride.rate : 1);
    st.legPhase = (st.legPhase ?? a.phase * Math.PI) + advance * dipQuick;
  }
  if (mo.stepReach) birdStep(c);
  if (!c.steps) { st.turnQ = 0; if (flying) st.turnOff = 0; }
  else if (game.speed > 0) stepRound(c, phase0); // (paused mid-turn, the step it is taking stays a turn)
  const bathing = a.bird?.kind === 'bathe', preening = a.bird?.kind === 'preen';
  const airborne = flying || st.sinking;
  st.fly += ((airborne ? 1 : 0) - st.fly) * k * 1.5;
  // (wings opened on its feet, to splash or preen, are no part of st.fly: any fly between 0 and 1 lifts the
  // legs. They wait for a landing to finish. actors-fly.js splashPose draws them)
  const settled = !airborne && st.fly < 0.02 && !(st.flare > 0.02);
  const birdWings = !settled ? 0 : bathing ? 0.16 + Math.abs(Math.sin(a.phase * 1.7)) * 0.2 : preening ? 0.08 : 0;
  st.splash = (st.splash || 0) + (birdWings - (st.splash || 0)) * k * 1.5;
  c.walker = walker; c.bathing = bathing; c.preening = preening;
}

// How far down a long-necked wader (rig.sneck) must reach for the tip of its bill to dip into the water it stands in or beside, or touch the
// ground: the head slot, remembered on the rig by height, to half a model unit.
function neckReach({ mo, sc, surf, y }) {
  const rig = mo.birdSkin.rig, up = Math.round(Math.max(0, surf != null ? (surf - y) / sc - 1 : 0) * 2) / 2, seen = rig.sneck.reach ||= new Map();
  if (!seen.has(up)) seen.set(up, reachTo(rig, up));
  return seen.get(up);
}

// heads down to graze, and for everyone drinking at the water's edge or feeding at a kill;
// low while stalking, sniffing at a neighbour or locking horns, up when something's wrong
export function headPose(A, c) {
  const { game, w, a, def, st, mo, sc, k, time, swimming, heading, moving, bathing, preening } = c;
  let { y } = c;
  const aligned = heading == null || Math.cos(st.yaw + heading) > 0.95;
  const creep = a.state === 'hunt' && a.hunt?.phase === 'creep' ? a.hunt : null;
  // A rear fold only. The planted rig lowers its own hips and tucks the hind paws.
  if (creep?.sit > 0 || st.sit) {
    st.sit = Math.max(0, Math.min(1, (st.sit || 0) + (creep?.sit > 0 && !moving ? 1 : -1) * k));
    if (st.sit) c.poseFly = lieSlot(0, st.sit);
  }
  const stalking = creep && !creep.mousing && !st.sit && !(creep.sit > 0);
  // (a freezer gone still at a hunter in view sits crouched with its head low, not up and staring:
  // trait freezes, sim/animal-life.js freeze)
  const frozen = a.state === 'idle' && a.alertT > 0 && trait(def, 'freezes');
  const fight = A.bout(game, a, st, time);
  const bugling = a.bugleT > 0 && !moving; // (a bull elk throws his head back to bugle)
  const birdHead = a.bird?.kind === 'fruit' ? fruitHead(def, a, time) : a.bird?.kind === 'forage' ? (Math.sin(a.phase * 1.8) > 0.25 ? 1 : -0.1)
    : bathing ? 0.5 + Math.sin(a.phase * 2.1) * 0.35 : preening ? 0.35 + Math.sin(a.phase * 0.8) * 0.3 : a.bird?.kind === 'nest' ? 0.45 : null;
  const meal = c.turning && !aligned ? null : mealHead(a, w, time); // (the eating styles: eating-pose.js; it comes round to its food first)
  const plucking = meal != null && !!a.prey && a.move === 'fly';
  // (a herd grazing on a few slow steps crops as it goes, head down: sim/graze-walk.js. Any other
  // walk keeps its head up while it pauses or pivots on the spot: the head dropped to graze and
  // came up again each time a walker turned round, a bob, 2026-12-06)
  const grazeWalk = grazeWalking(a), walking = a.state === 'walk' || a.state === 'approach';
  // (resting, sim/lying-rest.js: lying, head up chewing the cud, a slow chew of about one a second and
  // now and then a toss of the head at the flies; dozing on three legs, head a little low; flat on its side, level)
  const rest = mo.dip && resting(a) ? a.restPose : null;
  const restHead = rest === 'lie' ? (Math.sin(time * 0.5 + a.id * 2.1) > 0.985 ? -0.6 : -0.32 + 0.05 * Math.sin(time * 6.3 + a.id)) : rest === 'doze' ? 0.3 : rest === 'flat' ? 0 : null;
  const head = swimming ? 0 : a.cache && a.move === 'ground' && !moving ? (Math.sin(time * 7 + a.id) > -0.3 ? 1 : 0.5) : fight ? fight.head : bugling ? -0.75 : def.sprite.dewlapOut ? -0.3 - 0.3 * Math.max(0, Math.sin(time * 8 + a.id)) : meal != null ? meal : stalking ? 0.45 : a.greetT > 0 ? 0.35 : frozen ? 0.2 : a.alertT > 0 ? -0.3 : birdHead != null ? birdHead : restHead != null ? restHead
    : grazeWalk ? 0.9 + 0.06 * Math.sin(time * 2.5 + a.id * 1.3) : !moving && !walking && a.state !== 'bask' && (a.drinkT > 0 ? aligned : ((trait(def, 'idleEat') === 'graze' || nibbles(def, a)) && !a.headUp && Math.sin(time * 0.35 + a.id * 1.7) > 0.1)) ? 1 : 0;
  // (a grazer's neck dip, animals/neck-dip.js: in a fight the head nods about its own pivot as before,
  // so rivals' stances hold (SPAR_FIT); between the two the head comes up first, so nothing jumps)
  // Listening is upright. The ears already face forward in a hunt. The deep negative
  // nod also rolls the head on the continuous canine neck (animal-material.js).
  let aim = creep?.mousing ? (creep.listen > 0 ? -0.65 : 0.32) : st.sit ? 0.08 : head;
  // (a hunter that bends to drink, trait drinkPose: its dip only while it drinks at the water, the old nod
  // otherwise, so a stalk, a kill and a fight look as before)
  const drinkPose = mo.dip && trait(def, 'idleEat') !== 'graze' ? trait(def, 'drinkPose') : null;
  const drinking = !!drinkPose && a.drinkT > 0 && !moving && !walking;
  if (mo.dip) {
    // The continuous ruff must follow the shoulder through a bite too.
    // Retain the shallow nod for stalking, fighting and looking around.
    const feeding = mo.coyoteSkin && !moving && !walking && (meal != null || a.cache);
    const want = fight || drinkPose && !drinking && !feeding ? 'nod' : 'reach';
    if (mo.dip.crop) {
      // Retain the current reach through recovery. Change only near neutral.
      const crop = !(a.drinkT > 0);
      if (Math.abs(st.graze) < .05 || st.crop == null) st.crop = crop;
      else if (aim > 0 && st.crop !== crop) aim = 0;
    }
    st.dipMode ??= want;
    if (st.dipMode !== want) { if (Math.abs(st.graze) < 0.05) st.dipMode = want; else aim = 0; }
  }
  const reach = mo.birdSkin?.rig.sneck ? neckReach(c) : 0; // (a long neck stops where its bill's tip meets the water or the ground)
  const gulping = reach ? swallowHead(st, a, c.frameDt, !moving && !a.flying && !swimming, reach) : null;
  if (a.state === 'rub' || st.rear > 0 || a.state === 'thrash' || st.rake > 0) aim = 0; // (its head is the pose's own: rubPose, thrashPose)
  if (reach) aim = plucking ? 0 : a.bird?.kind === 'nest' ? 0.06 : aim > 0 ? aim * reach : aim; // (it swallows its catch whole and never plucks it; on its nest it sits with its neck drawn in)
  if (gulping != null) st.graze = gulping;
  else st.graze += (aim - st.graze) * k * (aim < 0 ? 1.2 : fight || plucking ? 3 : 0.5); // (a raptor's pluck is a sharp tug: eating-pose.js pluckHead)
  if (fight) st.gait += (fight.gait - st.gait) * k;
  // stalking cats sink low to the ground, and a frozen rabbit a little. A walker's legs fold under
  // it so its paws stay on the ground (it sank them by a third of a leg: f3.md question 2): the fly
  // slot carries the drop, in model units, as -(2 + drop), which the shader reads as a fold of each
  // leg at the knee (foldLeg in animals/animal-material.js). A pounce's leap (huntPose) overrides it.
  // A snake lies along the ground already: lowering it sank it (motion sweep `sunk`).
  // (a cat drinking crouches, all four legs folded, as it laps: drinkPose 'crouch')
  const lapping = drinking && drinkPose === 'crouch' && st.dipMode === 'reach' && st.graze > 0.3;
  st.crouch = (st.crouch || 0) + ((swimming ? 0 : stalking ? 1 : frozen ? 0.5 : lapping ? 0.75 : 0) - (st.crouch || 0)) * k;
  const drop = !st.sit && st.crouch > 0.01 && !mo.slither && !mo.cougarSkin ? st.crouch * (def.sprite.leg || def.sprite.h || 8) * 0.3 : 0;
  const folds = drop && c.walker && !mo.primate;
  y -= drop * sc; st.fold = folds ? drop * sc : 0; // (how far its paws are drawn up from the body's height: the motion sweep's `sunk`)
  if (folds) c.poseFly = -(2 + drop);
  c.y = y; c.fight = fight; c.bugling = bugling;
}

// A resting grazer (sim/lying-rest.js, decision 0066) lies down, dozes on three legs or lies flat.
// Lying down a cow goes onto its front knees first, then lets its hind end down; it gets up hind end
// first, then the front: two folds, fore and hind (st.lieF, st.lieH), eased on the animals' clock
// (a.age) so the moves keep pace with the simulation at every speed. It starts up as its rest's wait
// runs low (RISE), so it's standing when it walks on, and at once, faster, when anything stirs it.
// Each end's body drop is its legs' fold (lie-pose.js lieDrop, from the hip heights the neck dip
// measured), the body pitched by the difference: nose down while kneeling. A pig, lying down, rolls
// over onto its side (st.lieR), its legs out straight. The fly slot carries the folds (lieSlot,
// cockSlot); st.fold how far its hooves are above the drawn body's base (the motion sweep's sunk).
// A grazer that kneels to graze (trait kneelsToGraze: the warthog) goes down on its front knees while it
// crops on the spot, its hind legs straight: the fore fold alone, held at KNEEL (the shin folded back,
// the upper leg upright), the body pitched nose down by it; reachPose then dips the neck only what's
// left to the grass. Up again the moment it walks or is stirred (st.kneel, eased on the animals' clock).
const RISE = 0.35, DOWN = [0.3, 0.3], UP = [0.2, 0.22], ROLL = [0.35, 0.2], COCK_T = 0.3, KNEEL = 0.5, KNEEL_T = [0.08, 0.05]; // (days)
export function liePose(c) {
  const { a, st, mo, sc, walker, swimming } = c, d = mo.dip;
  if (!d || !walker || swimming) { st.lieF = st.lieH = st.lieR = st.cock = st.kneel = 0; return; }
  const dA = Math.max(0, Math.min(1, a.age - (st.lieAge ?? a.age))); st.lieAge = a.age;
  const pose = resting(a) ? a.restPose : null, stirred = a.alertT > 0 || a.state !== 'idle' || c.moving;
  const settled = pose && !stirred && a.wait > RISE && !(a.age < a.restFrom), up = stirred ? 4 : 1;
  st.lieF ??= 0; st.lieH ??= 0; st.lieR ??= 0; st.cock ??= 0; st.kneel ??= 0;
  const kneels = !pose && !stirred && st.graze > 0.6 && trait(c.def, 'kneelsToGraze');
  st.kneel = kneels ? Math.min(1, st.kneel + dA / KNEEL_T[0]) : Math.max(0, st.kneel - dA * (stirred ? 4 : 1) / KNEEL_T[1]);
  if (settled && pose !== 'doze') {
    st.lieF = Math.min(1, st.lieF + dA / DOWN[0]);
    if (st.lieF > 0.6) st.lieH = Math.min(1, st.lieH + dA / DOWN[1]);
    if (pose === 'flat' && st.lieH > 0.99) st.lieR = Math.min(1, st.lieR + dA / ROLL[0]);
  } else if (st.lieR > 0) st.lieR = Math.max(0, st.lieR - dA * up / ROLL[1]);
  else {
    st.lieH = Math.max(0, st.lieH - dA * up / UP[1]);
    if (st.lieH < 0.4) st.lieF = Math.max(0, st.lieF - dA * up / UP[0]);
  }
  st.cock = settled && pose === 'doze' ? Math.min(1, st.cock + dA / COCK_T) : Math.max(0, st.cock - dA * up / COCK_T);
  if (st.cock > 0.01 && st.lieF < 0.01) {
    c.poseFly = cockSlot(a.id & 1, st.cock); c.poseRoll += (a.id & 1 ? 0.025 : -0.025) * st.cock; // (the hip on the resting side down a touch)
    return;
  }
  if (st.lieF < 0.001 && st.lieH < 0.001 && st.kneel < 0.001) return;
  const R = st.lieR, F = Math.max(st.lieF * (1 - R), KNEEL * st.kneel), H = st.lieH * (1 - R);
  const [xf, hf] = d.fore, [xh, hh] = d.hip, span = Math.max(1e-3, xf - xh);
  const Df = lieDrop(hf, F), Dh = lieDrop(hh, H), D0 = Dh + (Df - Dh) * (0 - xh) / span;
  c.posePitch += Math.atan2(Dh - Df, span);
  c.poseFly = lieSlot(F, H);
  if (R > 0) { // (rolled onto its side: its middle lifted to half its girth)
    const b = mo.revealBounds, girth = b ? (b.max.z - b.min.z) * 0.5 * 0.8 : mo.center.y * 0.5, hc = mo.center.y;
    const roll = (a.id & 2 ? 1 : -1) * 1.4 * R, lift = (hc - D0) + (girth - (hc - D0)) * R - hc * Math.cos(roll);
    c.poseRoll += roll;
    c.y += lift * sc; // (it tips over where it lay, its middle going down beside its spot, as a pig flops: kept over the spot, the body slid sideways with its legs still, the motion sweep's glide)
  } else c.y -= D0 * sc;
  st.fold = Math.max(st.fold || 0, (c.ground ?? c.y) - c.y);
}

// A grazer dipping (animals/neck-dip.js) reaches its muzzle to what is under it: the ground there, or
// the water's surface where it drinks at a shore (never into the bank or under the water), with the
// body's pitch on a slope. The head slot carries it as DIP_SLOT + r (finishAnimal); st.graze stays the
// head's aim, 0 up to 1 down (eating-pose.js), eased by dipRamp.
export function reachPose(A, c) {
  const { w, st, mo, sc } = c;
  st.dip = mo.dip; st.dipR = 0; c.headSlot = null;
  const clip = mo.cougarSkin && c.a.drinkT > 0 && !c.swimming;
  if (!clip && (!mo.dip || st.dipMode !== 'reach')) return;
  if (st.graze <= 0) { c.headSlot = DIP_SLOT + st.graze; return; }
  const d = st.crop && mo.dip?.crop && !(c.poseFly ?? st.fly) ? mo.dip.crop : mo.dip, x = (clip ? lipReach : d.table[DIP_ONE][0]) * sc, mx = c.ax + Math.cos(st.yaw) * x, mz = c.az - Math.sin(st.yaw) * x;
  const cx = Math.min(w.w + BORDER - 0.001, Math.max(-BORDER, mx)), cz = Math.min(w.h + BORDER - 0.001, Math.max(-BORDER, mz));
  let level = w.heightAt(cx, cz) * LEVEL;
  const drawn = A.terrain?.waterAt?.(mx, mz), sim = waterSurfaceY(w, mx, mz);
  if (Number.isFinite(drawn)) level = Math.max(level, drawn);
  if (sim != null) level = Math.max(level, sim);
  // (eased: the point under the muzzle crossing a water's edge mustn't drop the head in one frame)
  const height = (level - c.y) / sc, pitch = c.posePitch + (st.pitch || 0);
  if (clip) {
    const lift = bankLift(height, pitch);
    st.bankLift = st.bankLift == null ? lift : st.bankLift + (lift - st.bankLift) * Math.min(1, c.k * 2);
    return;
  }
  const want = reachFor(d, height, pitch, st.kneel > 0); // (on its knees the head may have to come up a little instead: liePose)
  st.dipFull = st.dipFull == null ? want : st.dipFull + (want - st.dipFull) * Math.min(1, c.k * 2);
  st.dipR = st.dipFull * dipRamp(st.graze);
  // A second positive range above DIP_MAX selects the short crop in elk.js.
  c.headSlot = DIP_SLOT + st.dipR + (d === mo.dip.crop && st.dipR > 0 ? 2 : 0);
}

// A pounce (startLeap in sim/animal-life.js): up on its arc, the body stretched out, forelegs
// reaching for the prey and hind legs trailing, nose up as it springs and down as it lands.
// A dog or hyena closing to grab drives its head and forequarters in (hunt.lunge); a hunter
// that came down short stumbles (stumblePose).
export function huntPose(c) {
  const { a, st, mo, sc, k, walker, fight } = c;
  let { y, posePitch, poseFly } = c;
  let ax = a.x + (fight?.dx || 0), az = a.y + (fight?.dz || 0);
  const hunt = a.state === 'hunt' ? a.hunt : null, leap = walker && hunt?.leap;
  st.leapU = leap ? leap.u : -1; // (scene.js puffs dust where it springs and lands)
  if (leap) {
    const u = leap.u;
    y += 4 * u * (1 - u) * leap.arc * mo.len * sc;
    posePitch = (0.5 - u) * Math.min(0.7, 0.15 + leap.arc * 1.2);
    // A mouser reaches down before it lands. Ease the pitch out over the last
    // part of the descent so the front paws meet the ground before the hinds.
    if (hunt.mousing) posePitch *= Math.min(1, (1 - u) * 9);
    poseFly = hunt.mousing ? -Math.sin(Math.PI * u) : -(0.55 + 0.45 * Math.sin(Math.PI * u));
    st.gait = 0.1;
  }
  st.lunge = (st.lunge || 0) + ((hunt?.lunge || 0) - (st.lunge || 0)) * Math.min(1, k * 3);
  if (st.lunge > 0.01) {
    const reach = st.lunge * mo.len * sc * 0.12;
    ax += Math.cos(st.yaw) * reach; az -= Math.sin(st.yaw) * reach;
    posePitch -= 0.12 * st.lunge; st.graze = Math.max(st.graze, 0.35 * st.lunge);
  }
  c.y = y; c.ax = ax; c.az = az; c.hunt = hunt; c.posePitch = posePitch; c.poseFly = poseFly;
}

// A sprawler (mo.sprawl: caiman, monitor) swimming lays its legs back along its flanks and drives
// with its tail, as crocodilians and monitors do, rather than striding through the water. The fly
// slot carries how far (0..1, eased), read by the shader's sprawl branch (animal-material.js).
// A pond turtle (mo.paddles) floats rather than swims by this code's reckoning (trait floats), and rows;
// a sculpted frog (mo.kicks) floats too, and kicks (sculpted-frog.js).
export function sprawlSwim(c) {
  const { mo, st, k } = c, swimming = c.swimming || (mo.paddles || mo.kicks) && c.afloat;
  if (!mo.sprawl && !mo.kicks) return;
  st.swimTuck = (st.swimTuck || 0) + ((swimming ? 1 : 0) - (st.swimTuck || 0)) * Math.min(1, k * 2);
  if (st.swimTuck > 0.01 && c.poseFly == null) c.poseFly = st.swimTuck;
}

export function stumblePose(c) {
  const { a, hunt } = c;
  if (hunt?.stumble > 0) { const f = hunt.stumble / 0.3; c.posePitch -= 0.25 * f; c.poseRoll = 0.14 * f * (a.id % 2 ? 1 : -1); }
}

// A walker stands along the ground's slope, nose up uphill and down downhill: the ground a third of
// a body length ahead and behind along the way it's drawn facing, eased (a body drawn level on a
// slope had its uphill hooves in the ground: Cole, the intro film's first cut). Not swimming, not a
// slithering body (it lies along the ground already). Motion sweep: `sunk`.
export function slopePose(c) {
  const { w, a, st, mo, sc, k, walker, swimming } = c;
  st.swimming = swimming;
  if (!walker || swimming || mo.slither) { st.slope = st.cross = 0; return; }
  const L = (st.foot || mo.len * sc) * 0.32, fx = Math.cos(st.yaw) * L, fy = -Math.sin(st.yaw) * L;
  const at = (x, y) => w.heightAt(Math.min(w.w + BORDER - 0.001, Math.max(-BORDER, x)), Math.min(w.h + BORDER - 0.001, Math.max(-BORDER, y))) * LEVEL;
  const want = Math.max(-0.5, Math.min(0.5, Math.atan2(at(a.x + fx, a.y + fy) - at(a.x - fx, a.y - fy), 2 * L)));
  st.slope = st.slope == null ? want : st.slope + (want - st.slope) * Math.min(1, k * 2);
  c.posePitch += st.slope;
  // (and across it, up toward its right side: only its shadow leans that way, or a bank it stands along cuts the shadow off)
  const sx = Math.sin(st.yaw) * L * 0.5, sy = Math.cos(st.yaw) * L * 0.5;
  const lean = Math.max(-0.6, Math.min(0.6, Math.atan2(at(a.x + sx, a.y + sy) - at(a.x - sx, a.y - sy), L)));
  st.cross = st.cross == null ? lean : st.cross + (lean - st.cross) * Math.min(1, k * 2);
  // (on ground that dips under its middle, the foot of a bank, the line pitched through its middle
  // runs below the ground at the hooves: it stands on its hooves, the body lifted that much, never
  // over a tenth of its height. An elephant idle below a Serengeti bank had a forefoot 0.04 in it, 2026-11-24)
  if (c.ground != null && Math.abs(c.y - c.ground) < 1e-6) {
    const s = Math.sin(st.slope) * L, lift = Math.max(at(a.x + fx, a.y + fy) - (c.y + s), at(a.x - fx, a.y - fy) - (c.y - s));
    if (lift > 0) c.y += Math.min(lift, 0.1 * (st.h || mo.len * sc));
  }
}

// A bear rubbing its back on a tree (sim/tree-rub.js) stands up against it: how far up (st.rear) goes to the shader
// in the fly slot (animals/bear-rub.js), eased on the animals' clock like lying down, so it keeps pace with the
// simulation at every speed. It rises only once it is drawn facing right away from the trunk, and comes down four
// times faster when startled, before it runs. The trunk is upright whatever the ground does, so standing it gives up
// the slope's pitch and rests on its hind paws. The scratching runs on the leg clock, at a pace of its own.
const REAR_UP = 1.2, REAR_DOWN = 0.9, SCRATCH = 5, HIND = 0.51; // (days up, days down, radians a day, hind paws behind the middle in body lengths)
export function rubPose(c) {
  const { a, st, w, mo, sc } = c, dA = Math.max(0, Math.min(1, a.age - (st.rearAge ?? a.age))); st.rearAge = a.age;
  const want = a.state === 'rub' && a.rub?.phase === 'rub';
  if (!want && !st.rear) return;
  if (want && c.returning) { st.yaw = -a.heading; st.rear = 1; } // (come back into view already standing)
  const square = Math.cos(st.yaw + (a.heading ?? 0)) > 0.9998;
  if (want) { if (square || st.rear > 0.02) st.rear = Math.min(1, (st.rear || 0) + dA / REAR_UP); }
  else st.rear = Math.max(0, st.rear - dA * (a.state === 'flee' || a.alertT > 0 ? 4 : 1) / REAR_DOWN);
  if (!st.rear) { st.rubPhase = null; return; }
  const up = st.rear * st.rear * (3 - 2 * st.rear), d = HIND * mo.len * sc;
  c.poseFly = rearSlot(up); c.poseRoll = 0;
  c.posePitch -= (st.slope || 0) * up;
  const x = Math.min(w.w + BORDER - 0.001, Math.max(-BORDER, a.x - Math.cos(st.yaw) * d)), y = Math.min(w.h + BORDER - 0.001, Math.max(-BORDER, a.y + Math.sin(st.yaw) * d));
  c.y += (w.heightAt(x, y) * LEVEL - c.y) * up;
  st.legPhase = (st.rubPhase ?? st.legPhase ?? 0) + Math.min(dA * SCRATCH, c.frameDt * 9); // (never too quick to follow at fast speeds)
  st.rubPhase = st.legPhase;
}

// A stag thrashing a sapling or shrub (sim/antler-thrash.js): how far his head is down to it (st.rake), eased on the
// animals' clock, and what it does there (animals/antler-thrash.js) go to the shader in the head slot and the head's
// lead. Only his head and neck move. The stem goes where the front of his rack carries it (plant-shake.js), and swings
// free when he lifts his head.
const RAKE_DOWN = 0.5, RAKE_UP = 0.4, STROKE = 7.5, PUSH = 0.16; // (days down, days up, radians a day, tiles the stem gives at most)
const raked = {}, stemAt = [0, 0, 0];
export function thrashPose(c) {
  const { a, st, w, mo, sc, def } = c, dA = Math.max(0, Math.min(1, a.age - (st.rakeAge ?? a.age))); st.rakeAge = a.age;
  const want = a.state === 'thrash' && a.thrash?.phase === 'rake', antlers = def.sprite.antlers;
  if (!want && !st.rake || !mo.elk || !mo.dip || !THRASH_REACH[antlers]) { st.rake = 0; return; }
  if (want && c.returning) { st.yaw = -a.heading; st.graze = 0; st.rake = 1; } // (come back into view already at it)
  if (want) { if (st.rake || Math.abs(st.graze) < 0.02 && Math.cos(st.yaw + (a.heading ?? 0)) > 0.9998) st.rake = Math.min(1, (st.rake || 0) + dA / RAKE_DOWN); }
  else st.rake = Math.max(0, st.rake - dA * (a.state === 'flee' || a.alertT > 0 ? 4 : 1) / RAKE_UP);
  if (!st.rake) { st.stroke = null; return; }
  st.stroke = (st.stroke ?? a.id * 1.7) + Math.min(dA * STROKE, c.frameDt * 9); // (never too quick to follow at fast speeds)
  const on = st.rake * st.rake * (3 - 2 * st.rake), pose = rakeAt(st.stroke, on, raked);
  c.headSlot = rakeSlot(pose.down, pose.twist); st.lead = (st.lead || 0) * (1 - on) + pose.lead;
  const stem = want && on > 0.8 && thrashStem(w, a.thrash.i, a.thrash.shrub);
  if (!stem) return;
  // the spot on the rack the stem lies in: from where it stands as he is drawn at rest over it
  const at = rakeRest(mo, THRASH_REACH[antlers] * mo.len + stem[2] / sc, THRASH_UP[antlers] * mo.len, 0.9);
  rakePoint(mo, at[0], at[1], 0, pose, stemAt);
  const cp = Math.cos(c.posePitch), sp = Math.sin(c.posePitch), cy = Math.cos(st.yaw), sy = Math.sin(st.yaw);
  const fx = (stemAt[0] * cp - stemAt[1] * sp) * sc, fy = (stemAt[0] * sp + stemAt[1] * cp) * sc, fz = stemAt[2] * sc, foot = w.heightAt(stem[0], stem[1]) * LEVEL;
  let ox = c.ax + fx * cy + fz * sy - stem[0], oz = c.az - fx * sy + fz * cy - stem[1];
  const far = Math.hypot(ox, oz), k = Math.min(1, PUSH / Math.max(far, 1e-6)) * Math.min(1, (on - 0.8) / 0.2);
  shakePlant(a.id, stem[0], foot, stem[1], a.thrash.shrub ? 0.45 : 0.06, Math.max(0.1, c.y + fy - foot), ox * k, oz * k, c.frameDt);
}
