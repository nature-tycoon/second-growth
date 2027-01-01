// What every drawn animal goes through in Actors.update (actors.js), whatever its mode: the
// set-up (cull, pose record, scale, its record `c` that the per-mode drawers in actors-ground.js,
// -climb, -fly, -swim and -reef read and write), the one turn (0025), and the final instance.
import { billAt, gripAt } from './animals/sculpted-bird.js';
import * as THREE from 'three';
import { cougarPose } from './animals/cougar.js';
import { LEVEL, BORDER, isWater, T, F as FEAT, clamp, lifeAge, ANIMAL_SPEEDS } from '../config.js';
import { drawDef, animalDef } from '../data/animals.js';
import { moodLook } from './lizard-mood.js';
import { trait } from '../data/animal-kinds.js';
import { roostingNow, activityProfileFor } from '../data/animal-activity.js';
import { treeHeight } from './tree-stature.js';
import { adultAnimalScale } from './animal-scale.js';
import { individualScale, coatShade } from './animals/individual.js';
import { rackNumber } from './animals/rack-shape.js';
import { waterSurfaceY } from './terrain.js';
import { siamangSwing } from './siamang-swing.js';
import { canopyTile } from './canopy-support.js';
import { isCanopyWalker } from './canopy-walker-profile.js';
import { animalViewRadius } from './actor-view.js';
import { carrying } from '../sim/acorn-caching.js';
import { insideNest, nestLoad } from '../sim/bird-nests.js';
import { wingsOpen } from './actors-fly.js';
import { turnRate } from '../sim/steering.js';
import { packTurn } from './animals/turn-bend.js';
import { turnPace, turnStep, TURN_GAIT } from './stride.js';
import { gulpU, GULP_GRIP, GULP_TOSS, SWALLOW } from './eating-pose.js';

export const PX = 1 / 50; // sprite pixels to scene units
// Every drawn animal and visitor turns through turnToward, and only once a frame (0025): kinds
// differ in what they turn toward (the simulation's `a.heading`, the bark a woodpecker clings to,
// a starfish being eaten, the branch a climber is on) and how fast (TURN), never in how. A drawn
// yaw is minus the simulation's heading (x east, z south). `ease` is per frame ease k (about 6 a
// second); `max` caps the radians it turns this frame.
const ABOUT_FACE = 2.8; // (radians: a turn this near a half circle is an about-face, see turnToward)
// How many times faster than normal the game is played (at least 1: watch pace and checks count as normal).
export const playPace = game => Math.max(1, (ANIMAL_SPEEDS[game.speed] || 0) / ANIMAL_SPEEDS[1]);
export const TURN = { body: 1.6, flight: 3, cling: 3, canopy: 1.2, ape: 0.7, snap: Infinity }; // (ape: an orangutan's long body swings round slowly)
export function turnToward(st, target, ease, k, max = Infinity) {
  let d = target - st.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  // An about-face can go either way round. One straight after another (within about a second,
  // st.aboutClock in ease units) goes back the way the last came: a salmon stopping to face
  // upstream and setting off again turned both times the same way, a full circle in half a second
  // (motion-sweep `spin`). Once chosen, a turn keeps its side until it is nearly done.
  st.aboutClock = (st.aboutClock ?? 99) + k;
  if (Math.abs(d) > ABOUT_FACE) {
    st.about ||= st.aboutClock < 6 && st.aboutLast ? -st.aboutLast : Math.sign(d);
    if (Math.sign(d) !== st.about) d += st.about * Math.PI * 2;
  } else if (st.about && Math.abs(d) < ABOUT_FACE - 0.5) { st.aboutLast = st.about; st.about = 0; st.aboutClock = 0; }
  // (a turn stepped round takes longer than that second: the second is counted from its end)
  if (max !== Infinity && st.aboutLast && Math.abs(d) > 0.3 && st.aboutClock < 6) st.aboutClock = 0;
  st.yaw += clamp(d * Math.min(1, k * ease), -max, max);
}

// Turning with the feet (0025, stride.js): how far an animal on its feet may turn this frame. The simulation can
// face it anywhere at once, and the drawn body whipped round after it in a third of a second, too quick for any
// legs. It comes round at a pace its steps can carry instead: gently from a stand, as the first foot lifts; at
// least as fast as its own walk turns; quicker to drink, eat or look at an alarm, or when it is already off that
// way, or it would walk backwards. A dash or a chase wheels round
// WHEEL times as fast (half a circle in 0.4 s for a deer); a bout keeps its own. Paused or lying, it waits.
const WHEEL = 4.5;
const heldDown = st => st.lieF > 0.05 || st.lieH > 0.05 || st.kneel > 0.05 || st.cock > 0.05 || st.rear > 0.02 || st.rake > 0.02; // (lying, kneeling, dozing on a cocked leg, up on its hind legs or antlers on a stem)
function steppedTurn(c, target) {
  const { game, a, def, st, mo, sc, moving } = c;
  if (a.state === 'spar') return Infinity;
  if (st.rear > 0.3) return 0; // (up against a tree: down first, whatever startled it)
  if (a.run > 1 || a.state === 'flee' || a.state === 'hunt' && a.hunt?.phase !== 'creep') return game.speed > 0 ? WHEEL * turnPace(mo.len * sc) * playPace(game) * c.frameDt : 0;
  if (!(game.speed > 0) || heldDown(st)) return 0;
  const off = Math.abs(wrap(target - st.yaw)), pace = turnPace(mo.len * sc) * (a.drinkT > 0 || a.state === 'feed' || a.feedT > 0 || a.acorn || a.alertT > 0 ? 2 : 1);
  const rate = moving ? Math.max(pace, 1.15 * turnRate(def) * ANIMAL_SPEEDS[game.speed] / playPace(game), Math.min(5, 3 * off)) : pace * (0.3 + 0.7 * Math.min(1, st.gait / TURN_GAIT));
  return rate * playPace(game) * c.frameDt;
}
// The head and neck lead the turn and the spine curves into it (animals/turn-bend.js): toward where it is about to
// face, and round the bend it is walking. st.lead eases, so the head goes first and comes straight as the body arrives.
const LEAD = 0.55, LEAD_RUN = 0.3; // (radians at most, standing or walking and at a run)
function leadTurn(c, body) {
  const { game, a, st, mo, frameDt } = c;
  if (!mo.turnRig || !(game.speed > 0)) return;
  let want = 0;
  if (c.steps && body && !heldDown(st) && a.state !== 'spar' && !a.acorn) { // (an acorn in the teeth is drawn at the straight head)
    const off = wrap(body.target - st.yaw), most = (a.run > 1 ? LEAD_RUN : LEAD) * mo.turnRig.neckTurn;
    // (in an about-face either way round is as near: it looks the way the body is going, turnToward)
    want = clamp(st.about ? st.about * most : off * 0.8, -most, most);
  }
  st.lead = (st.lead || 0) + (want - (st.lead || 0)) * Math.min(1, 6 * frameDt * playPace(game));
  if (Math.abs(st.lead) < 0.002 && !want) st.lead = 0;
}
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// Where a salmon is in its leap (0..1 across the arc), or -1 when it's swimming. Each fish leaps
// on its own clock, every 3.2 to 5.9 seconds while moving.
export function salmonLeap(a, time) {
  const period = 3.2 + (a.id % 7) * 0.45, dur = 0.95;
  const t = (time + a.id * 1.37) % period;
  return t < dur ? t / dur : -1;
}

// A raptor's or owl's catch (sim/bird-behavior.js carryCatch): hanging limp below its feet in
// flight (a fish carried level, back up) and lying under its feet while it eats.
const CARRY_FORWARD = 0.18, MEAL_FORWARD = 0.4, BILL_CATCH = 0.45, BILL_SWALLOW = 0.42, FISH_FORWARD = 0.15; // (BILL_CATCH: a fish across a bill, of the bird's length, BILL_SWALLOW: a sculpted heron's; FISH_FORWARD: how far ahead of its feet a landed fish lies)
const GULP_BACK = 0.25, GULP_RISE = 0.3; // (how far back and up an owl's bill goes, of its height, with its head thrown back)
// tracked: the holder is followed or selected; the meal is then drawn as part of it, through cover
// by the lens (look-through.js), and st.meal (centre, radius) widens the lens's opening (Renderer.updateFocus).
function drawCatch(F, game, a, def, st, sc, mo, tracked, k) {
  const pdef0 = game.catalog.animals[a.prey.sp];
  if (!pdef0) return;
  const pdef = drawDef(pdef0, a.prey, game.month, game.day);
  if (!F.shown(pdef)) return;
  const ageF = pdef.mature > 0 ? clamp(0.55 + 0.45 * (a.prey.age || 0) / (pdef.mature * 120), 0.55, 1) : 1;
  const len = s => s.sprite.len || s.sprite.size || 10;
  // (never drawn longer than the bird that holds it: the display boost that makes a vole readable
  // on the ground would otherwise hand a hawk a vole its own size)
  let psc = adultAnimalScale(pdef.sprite) * (a.prey.juvenile ? pdef.sprite.juv ?? 0.5 : 1) * ageF;
  psc = Math.min(psc, len(def) * sc * 0.85 / len(pdef));
  const lie = (pdef.sprite.h || 10) * psc * 0.32, fx = Math.cos(st.yaw), fz = -Math.sin(st.yaw);
  if (a.prey.whole && mo.slither) {
    // A snake's catch (sim/animal-life.js swallow) lies on its side with its snout in the snake's jaws,
    // held while it stops breathing; then it goes in head first, drawn sliding into the mouth and
    // shrinking away as the bulge behind the head grows (gulpBulge). It is placed by its snout: tipping it
    // over turns it about its feet, which on its own throws the body out beside the mouth.
    const u = swallowed(a);
    if (u >= 0.97) return;
    const p = preyInJaws(F.snout(pdef), F.motion(pdef).revealBounds, psc * (1 - 0.75 * u), mo.slither, sc, u);
    const sx = -fz, sz = fx; // (the snake's own side)
    const x = st.x + fx * p.ahead + sx * p.aside, y = st.y + p.up, z = st.z + fz * p.ahead + sz * p.aside;
    held(st, pdef, st.x + fx * p.middle, y, st.z + fz * p.middle, p.scale, tracked);
    F.add(pdef, x, y, z, st.yaw + Math.PI, p.scale, 0, 0, 0, 0.6, p.pitch, Math.PI / 2, null, tracked);
    return;
  }
  if (a.prey.gulp && a.state === 'feed' && mo.mouth && gulpU(a) >= GULP_GRIP) {
    // An owl swallowing it whole (eating-pose.js gulpHead): it hangs head first from the bill, tail
    // down, raised and drawn back as the head is thrown back, and goes in over the last gulp.
    const u = gulpU(a);
    if (u >= 0.97) return;
    const g = u < GULP_TOSS ? 0 : (u - GULP_TOSS) / (0.97 - GULP_TOSS), up = Math.max(0, -st.graze);
    const ps = psc * 0.8 * (1 - 0.75 * g), half = len(pdef) * ps * 0.5;
    mouthAt.set(mo.mouth[0], mo.mouth[1], mo.mouth[2]).applyMatrix4(F.m); // (F.m: still the owl's own instance)
    const back = up * st.h * GULP_BACK, x = mouthAt.x - fx * back, z = mouthAt.z - fz * back, y = mouthAt.y + up * st.h * GULP_RISE - half * 0.9;
    held(st, pdef, x, y, z, ps, tracked);
    F.add(pdef, x, y, z, st.yaw + 0.4, ps, 0, 0, 0, 0, Math.PI / 2, 0, null, tracked);
    return;
  }
  const aloft = a.state === 'carry' && a.carry?.phase !== 'mantle';
  if (a.prey.fish && mo.birdSkin && trait(def, 'billFisher')) { // held crosswise in the bill, on the wing and on its perch
    const ps = Math.min(psc, len(def) * sc * BILL_CATCH / len(pdef)), yaw = st.yaw + Math.PI / 2;
    billAt(mo.birdSkin.rig, st.drawFly, mouthAt, st.graze, mo.head ?? 0.9).applyMatrix4(F.m);
    mouthAt.y -= (pdef.sprite.h || 8) * ps * 0.5;
    held(st, pdef, mouthAt.x, mouthAt.y, mouthAt.z, ps, tracked);
    F.add(pdef, mouthAt.x, mouthAt.y, mouthAt.z, yaw, ps, 0, 0, 0, 0.6, 0, 0, null, tracked);
  } else if (mo.birdSkin?.rig.laden && a.prey.fish) { // (a fish in a sculpted hunter's feet: gripped by the back, head forward as it flies; landed, it lies on its side pinned under them)
    gripAt(mo.birdSkin.rig, st.drawFly, mouthAt).applyMatrix4(F.m);
    const tall = (pdef.sprite.h || 8) * psc;
    st.laid = a.state === 'feed' ? Math.min(1, (st.laid || 0) + (st.drawFly > 0.05 && st.drawFly < 4.5 ? 0 : k * 2)) : 0;
    const u = st.laid * st.laid * (3 - 2 * st.laid), f = len(def) * sc * FISH_FORWARD * u;
    const x = mouthAt.x + fx * f, z = mouthAt.z + fz * f, y = Math.max(mouthAt.y - tall * 0.9 * (1 - u), st.y + lie * u);
    held(st, pdef, x, y, z, psc, tracked);
    F.add(pdef, x, y, z, st.yaw + 0.5 * u, psc, 0, 0, 0, 0.6, 0, Math.PI / 2 * u, null, tracked);
  } else if (mo.birdSkin?.rig.laden) { // (in a sculpted hunter's feet, hung limp under them, or lying under them as it mantles; once it has settled to eat, laid out under its bill)
    gripAt(mo.birdSkin.rig, st.drawFly, mouthAt).applyMatrix4(F.m);
    const y = Math.max(mouthAt.y - lie * 1.3, st.y + lie), f = len(def) * sc * MEAL_FORWARD;
    st.laid = a.state === 'feed' ? Math.min(1, (st.laid || 0) + (st.drawFly > 0.05 && st.drawFly < 4.5 ? 0 : k * 2)) : 0;
    const u = st.laid * st.laid * (3 - 2 * st.laid), x = mouthAt.x + (st.x + fx * f - mouthAt.x) * u, z = mouthAt.z + (st.z + fz * f - mouthAt.z) * u;
    held(st, pdef, x, y, z, psc, tracked);
    F.add(pdef, x, y, z, st.yaw + 0.5 * u, psc, 0, 0, 0, 0.6, 0, Math.PI / 2, null, tracked);
  } else if (aloft) {
    const f = len(def) * sc * CARRY_FORWARD * 0.5, y = st.center.y - st.h * 0.35 - (a.prey.fish ? (pdef.sprite.h || 8) * psc * 0.6 : lie * 1.4); // (in the feet, tucked under the body)
    held(st, pdef, st.x + fx * f, y, st.z + fz * f, psc, tracked);
    F.add(pdef, st.x + fx * f, y, st.z + fz * f, st.yaw, psc, 0, 0, 0, 0.6, 0, a.prey.fish ? 0 : Math.PI / 2, null, tracked);
  } else {
    // (eaten: under its head, where it tears at it, clear of its mantled wings; mantling just after
    // the strike, under its feet)
    const f = len(def) * sc * (a.state === 'feed' ? MEAL_FORWARD : CARRY_FORWARD);
    held(st, pdef, st.x + fx * f, st.y + lie, st.z + fz * f, psc, tracked);
    F.add(pdef, st.x + fx * f, st.y + lie, st.z + fz * f, st.yaw + 0.5, psc, 0, 0, 0, 0.6, 0, Math.PI / 2, null, tracked);
  }
}

// A sculpted heron's catch (eating-pose.js swallowHead), from the moment its bill comes up: held crosswise, then tossed round head first
// and drawn down the throat, along the bill.
const throatAt = new THREE.Vector3();
function drawSwallow(F, game, def, st, sc, mo, tracked) {
  const { prey, t } = st.swallow, { hit, held: tossing, tossed, down } = SWALLOW, pdef0 = game.catalog.animals[prey.sp];
  if (!pdef0 || t < hit || t >= down) return;
  const pdef = drawDef(pdef0, prey, game.month, game.day), long = pdef.sprite.len || pdef.sprite.size || 10, rig = mo.birdSkin.rig;
  if (!F.shown(pdef)) return;
  const size = Math.min(adultAnimalScale(pdef.sprite) * (prey.juvenile ? pdef.sprite.juv ?? 0.5 : 1), (def.sprite.size || 10) * sc * BILL_SWALLOW / long);
  const turn = Math.min(1, Math.max(0, (t - tossing) / 0.3)), g = Math.max(0, (t - tossed) / (down - tossed)), ps = size * (1 - 0.6 * g);
  billAt(rig, st.drawFly, mouthAt, st.graze).applyMatrix4(F.m);
  billAt(rig.throat ||= { ...rig, mouth: rig.gullet }, st.drawFly, throatAt, st.graze).applyMatrix4(F.m);
  const dx = mouthAt.x - throatAt.x, dy = mouthAt.y - throatAt.y, dz = mouthAt.z - throatAt.z, bill = Math.hypot(dx, dy, dz) || 1, rise = Math.asin(dy / bill);
  const along = 0.82 + turn * (0.08 + long * ps * 0.32 / bill) - 1.0 * g, tall = (pdef.sprite.h || 8) * ps * 0.5; // (its middle, in bill lengths from the gape: across the bill near its tip, then past the tip, then in)
  const x = throatAt.x + dx * along, y = throatAt.y + dy * along - tall * (1 - turn * 0.6), z = throatAt.z + dz * along;
  held(st, pdef, x, y, z, ps, tracked);
  F.add(pdef, x, y, z, st.yaw + Math.PI / 2 * (1 + turn), ps, 0, 0, 0, 0.6, -rise * turn, 0, null, tracked); // (nose down the throat)
}

// A jay's or squirrel's acorn (sim/acorn-caching.js): in the bill or the teeth while it's carried
// (the mouth point moved with the body, F.m: the head is level then), and lying in its scrape in
// front of the animal while it's buried, sinking out of sight. Not drawn through cover by the lens.
const ACORN_LEN = 0.13; // (of the animal's length: drawn a little big, like the animals, to read at a distance)
const mouthAt = new THREE.Vector3();
function drawAcorn(A, a, def, st, sc, mo, ground) {
  const c = a.acorn, len = (def.sprite.len || def.sprite.size || 10) * sc * ACORN_LEN;
  if (mo.birdSkin) billAt(mo.birdSkin.rig, st.fly, mouthAt); else mouthAt.set(mo.mouth[0], mo.mouth[1], mo.mouth[2]); // (a sculpted bird's body tips level to fly, and its bill moves with it)
  mouthAt.applyMatrix4(A.fauna.m);
  if (carrying(a)) { A.acorns.add(mouthAt.x, mouthAt.y - len * 0.15, mouthAt.z, st.yaw, len); return; }
  if (c.phase !== 'bury' || !(c.T > 0)) return;
  const u = 1 - c.t / c.T;
  if (u < 0.85) A.acorns.add(mouthAt.x, ground + len * (0.3 - 0.55 * u / 0.85), mouthAt.z, st.yaw + 0.8, len);
}

// Where the held meal is, for the lens: its centre and about half its length (only while tracked).
function held(st, pdef, x, y, z, psc, tracked) {
  if (!tracked) return;
  st.meal ||= { x: 0, y: 0, z: 0, r: 0 };
  Object.assign(st.meal, { x, y, z, r: (pdef.sprite.len || pdef.sprite.size || 10) * psc * 0.5 });
}

// Where a snake's catch goes so that its snout [x, y, z] (animal-pools.js) is held in the jaws, u of the
// way down: its origin ahead of, aside from and above the snake's, and its nose tipped down from where its
// body rests on the ground to the mouth. For a model turned to face the snake and rolled a quarter turn.
const GRIP = 0.3, DEEPER = 0.4; // (how far inside the jaws the snout is, of the head's length: at first, and as it goes in)
export function preyInJaws(snout, box, scale, slither, sc, u) {
  const [nx, ny, nz] = snout, lip = slither.lip * sc, grip = (slither.nose - slither.head * (GRIP + DEEPER * u)) * sc;
  const dip = Math.asin(clamp((box.max.z * scale - lip) / ((nx - box.min.x) * scale), 0, 0.6)), c = Math.cos(dip), s = Math.sin(dip);
  const reach = (nx * c - nz * s) * scale;
  return { scale, pitch: -dip, ahead: grip + reach, aside: ny * scale, up: lip + (nx * s + nz * c) * scale, middle: grip + (nx - box.min.x) * scale * 0.5 };
}

// How far a snake's meal has gone in, 0 to 1: the first third it holds its catch in its coils, the
// rest it swallows it (sim/animal-life.js swallow, a.gulp.T: the whole meal), or 1 after the meal.
function swallowed(a) {
  if (a.state !== 'feed' || !a.gulp) return 1;
  return clamp((1 - Math.max(0, a.feedT) / (a.gulp.T || 1) - 0.35) / 0.65, 0, 1);
}
// A snake's swallowed meal as a bulge along its body, packed into the instance's last anim slot
// (the shader's slither, animals/animal-material.js): the whole part is how far down the body its
// middle is, in thousandths of the body, and the fraction half how much thicker the body is there
// (0: none; a capybara in an anaconda about two and a half times as thick). It swells behind the
// head as the prey goes in, then while the snake lies up digesting (`digest` days of hunger,
// data/animal-activity.js) it moves down to mid-body and goes down.
export function gulpBulge(game, a, def) {
  const g = a.gulp, pdef = g && game.catalog.animals[g.sp];
  if (!pdef) return 0;
  const size = clamp(0.4 + 1.2 * (pdef.sprite.len || pdef.sprite.size || 10) * (g.juvenile ? pdef.sprite.juv ?? 0.5 : 1) / (def.sprite.size || 20), 0.3, 1.8);
  let at, amp;
  if (a.state === 'feed') { const u = swallowed(a); at = 0.15 + 0.07 * u; amp = size * u; }
  else {
    const digest = (def.behavior?.activity || activityProfileFor(def))?.digest || 0, v = digest > 0 ? (a.hunger || 0) / digest : 1;
    if (v >= 1) return 0;
    at = 0.22 + 0.33 * v; amp = size * (1 - 0.8 * v) * Math.min(1, (1 - v) * 6);
  }
  return amp > 0.02 ? Math.round(at * 1000) + Math.min(0.99, amp / 2) : 0;
}

const GATHER = 16; // tiles round an animal whose neighbours are all posed as its eye-level view starts (a giraffe's eye stands about 15 back)

// One animal's set-up for this frame: null when it isn't drawn (dormant, roosting, out of view).
// Its record `c` carries the frame's values, what's known of it, and what the drawers work out on
// the way (its height y, where it's drawn ax/az, its pose); fr is the frame (Actors.update).
export function beginAnimal(A, fr, a) {
  const { game, w, F, k, frameDt, time, seen } = fr;
  // Dormant residents are sheltered inside dens/roosts, not walking models.
  if (a.state === 'dormant') return null;
  let def = drawDef(animalDef(a, game.catalog), a, game.month, game.day); // Adult sex traits and seasonal plumage.
  def = moodLook(def, a, game.month, game.day, time); // (a colour-changing lizard: green or brown, a male's dewlap display: lizard-mood.js)
  if (roostingNow(a, def, A.nightOut)) return null; // (a bat by day: in its roost until dusk)
  if (insideNest(a)) return null; // (sitting inside its nest hole: bird-nests.js)
  if (isCanopyWalker(def)) {
    let walker = A.walkerModels.get(def);
    if (!walker) {
      walker = { ...def, key: A.canopyWalkerMotion ? def.key : `${def.key}:legacy-motion`, sprite: { ...def.sprite, canopyWalkerMotion: A.canopyWalkerMotion } };
      A.walkerModels.set(def, walker);
    }
    def = walker;
  }
  // (not ready to draw yet, Fauna.shown: one that has just changed look keeps the last, a newcomer waits)
  if (!A.fauna.shown(def)) { def = A.pose.get(a.id)?.look; if (!def || !A.fauna.shown(def)) return null; }
  seen.add(a.id);
  let st = A.pose.get(a.id);
  const xi = Math.floor(a.x), yi = Math.floor(a.y);
  const inside = w.inb(xi, yi);
  const i = inside ? w.idx(xi, yi) : -1;
  const canopyKey = def.move === 'tree' ? canopyTile(w, game.border, xi, yi) : i;
  const t = inside ? w.terrain[i] : T.RIVER;
  const onWater = isWater(t) && t !== T.MARSH;
  const flying = (def.move === 'fly' && (a.flying || a.alt > 0.05)) || !!trait(def, 'alwaysFlying'); // (a manta "flies" through the water)
  const ground = w.heightAt(clamp(a.x, -BORDER, w.w + BORDER - 0.001), clamp(a.y, -BORDER, w.h + BORDER - 0.001)) * LEVEL; // (the whole drawn border: a clamp to 9 tiles sank animals further out into it)
  const seaY = game.catalog.definition.look.underwater ? game.catalog.definition.look.underwater.level * LEVEL : null;
  // A located animal must acquire a fresh pose even before the camera has
  // reached it. Otherwise an offscreen canopy animal can never be followed.
  // (and as an eye-level view starts, so must those round the animal, whichever way the last view looked: bodiesNear)
  if (A.view.enabled && a !== A.followAgent && !(A.gather && Math.hypot(a.x - A.gather.x, a.y - A.gather.y) < GATHER)) {
    let low = ground, high = ground;
    if (onWater || def.move === 'swim' || def.move === 'fly' && isWater(t)) {
      const surface = waterSurfaceY(w, a.x, a.y) ?? ground;
      low = Math.min(low, surface); high = Math.max(high, surface + 0.3); // leaping salmon
    }
    if (seaY != null) { low = Math.min(low, seaY); high = Math.max(high, seaY + (def.sprite.escape === 'skip' ? 0.5 : 0)); }
    if (flying && !def.reef) high = Math.max(high, ground, seaY ?? ground, a.flightY ?? -Infinity) + 4.2; // (over the tallest crowns too: flight-clearance.js)
    else if (inside && (def.move === 'fly' || def.move === 'tree')) {
      if (w.tree[i]) {
        const p = game.catalog.plants[w.tree[i]];
        high += treeHeight(p) * w.treeG[i];
      } else if (w.feature[i] === FEAT.SNAG) high += 0.9;
    }
    if (!inside && def.move === 'tree') {
      const site = A.flora?.treeSites.get(canopyKey);
      if (site) {
        if (!site.geo.boundingBox) site.geo.computeBoundingBox();
        high = Math.max(high, site.transform[1] + site.geo.boundingBox.max.y * site.transform[4]);
      }
    }
    const travellingHold = def.move === 'tree' && st?.branchPoint && st.visible !== false &&
      A.view.visible(st.x, st.y, st.y + st.h, st.z, animalViewRadius(def));
    if (!travellingHold && !A.view.visible(a.x, low, high, a.y, animalViewRadius(def))) {
      if (st) st.visible = false;
      return null;
    }
  }
  A.visibleWildlife.push(a);
  const returning = st?.visible === false;
  if (!st) { st = { yaw: -(a.heading ?? 0), gait: 0, fly: 0, graze: 0, px: a.x, py: a.y, x: a.x, y: 0, z: a.y, h: 0.2 }; A.pose.set(a.id, st); }
  if (returning) {
    // Resume from the current simulation state, not the position/turn/depth last drawn
    // minutes ago. The edge margin gives normal animation blending room to resume.
    st.yaw = -(a.heading ?? 0);
    st.px = a.x; st.py = a.y; st.depth = null; st.bend = 0; st.lead = 0; st.t = time;
    st.gait = game.speed > 0 && a.state !== 'idle' ? 1 : 0;
    st.fly = flying ? 1 : 0; st.graze = 0;
    st.rippled = a.drinkT > 0; st.leaping = salmonLeap(a, time) >= 0;
  }
  st.visible = true; st.look = def;
  const ageF = def.mature > 0 ? clamp(0.55 + 0.45 * lifeAge(a) / (def.mature * 120), 0.55, 1) : 1;
  const sc = adultAnimalScale(def.sprite) * (a.juvenile ? def.sprite.juv ?? 0.5 : 1) * ageF * individualScale(def, a.id); // (scale: relative proportions; show: display boost; juv: how small the young are)
  const mo = F.motion(def);
  const surf = onWater || def.move === 'swim' || def.move === 'fly' && isWater(t) ? waterSurfaceY(w, a.x, a.y) : null;
  // Flyers descend relative to the visible surface, even above a deeply carved basin.
  const y = def.move === 'fly' ? Math.max(ground, surf ?? ground) : ground;
  return {
    game, w, F, k, frameDt, time, chased: fr.chased, hunters: fr.hunters, canopySites: fr.canopySites, bridges: fr.bridges, shadow: fr.shadow,
    a, def, st, xi, yi, inside, i, canopyKey, t, onWater, flying, ground, seaY, returning, sc, mo, surf, y,
    perchSite: null, // (the tree a perched bird sits in, when its limbs are known)
    cling: null, // (a woodpecker on a trunk: where on it, and facing it: trunkCling)
    snagTop: null, // (the snag a perched bird sits on top of: its middle)
    swimming: false, // (a land animal out of its depth, paddling with its head out)
    fl: null, // (the water surface a floater floats at: Actors.floatLevel)
    afloat: false, // (a floater drawn on the water, not on the bank or the bed)
    // (worked out on the way: the turn, gait and pose, then where it's drawn)
    dx: 0, dz: 0, yaw0: 0, gait0: 0, moving: false, munch: -1, heading: null, body: null,
    walker: false, bathing: false, preening: false, fight: null, bugling: false,
    lift: 0, // (a flier's height over where it would rest: drawnHeight; a landing bird's flare reads it)
    ax: 0, az: 0, hunt: null, poseFly: null, posePitch: 0, poseRoll: 0,
    branchPitch: 0, branchRoll: 0, branchYaw: 0, eating: false, eatPose: 0, phase: 0, grips: null, gaitScale: 1,
  };
}

// Which crown a climber or percher is in: it keeps the tree it's in until it's clearly into
// the next one, so an animal nudged back and forth across the line between two trees of
// different heights doesn't bob up and down between them.
export function crownTile(A, c) {
  const { def, st, a, w, returning, canopyKey, i } = c;
  if (def.move === 'tree' && A.flora) {
    const old = A.flora.treeSites.get(st.ctile), cell = old?.cell;
    if (cell && !returning && Math.max(cell[0] - a.x, a.x - cell[0] - 1, cell[1] - a.y, a.y - cell[1] - 1) < .25) return st.ctile;
    return (st.ctile = canopyKey);
  }
  if (st.ctile != null && st.ctile !== i && !returning && st.ctile < w.n) {
    const ox = st.ctile % w.w, oy = (st.ctile / w.w) | 0;
    if (Math.max(ox - a.x, a.x - ox - 1, oy - a.y, a.y - oy - 1) < 0.25 && (w.tree[st.ctile] || w.feature[st.ctile] === FEAT.SNAG)) return st.ctile;
  }
  return (st.ctile = i);
}

// face the way it's moving: the one turn
export function turnBody(c) {
  const { game, def, a, st, mo, k, flying, cling, munch, returning } = c;
  const dx = a.x - st.px, dz = a.y - st.py, yaw0 = st.yaw, gait0 = st.gait;
  const moving = a.state !== 'idle' && (dx * dx + dz * dz > 1e-7 || flying);
  // The one turn: to the simulation's heading, which wins over small spacing corrections (they
  // mustn't turn a resting animal sideways; a drinker's heading is the water), or to the bark it
  // clings to, or the starfish it eats. Climbers on a branch and an orangutan on the ground
  // re-take this turn below with their own target and pace.
  const heading = a.heading;
  // (a bird on a flight line of its own, hunting or laden, sim/raptor-swoop.js: that line already turns
  // like a body, so it is followed closely, and as closely at the faster speeds of play)
  const steered = def.move === 'fly' && flying && (a.state === 'hunt' || a.state === 'carry');
  const body = cling ? { target: cling.yaw, ease: cling.grip ? TURN.canopy : TURN.cling }
    : munch >= 0 && st.munch > 0.01 && !returning ? { target: Math.atan2(-(st.munchAt[2] - a.y), st.munchAt[0] - a.x), ease: TURN.body }
    : heading != null ? { target: -heading, ease: steered ? TURN.flight * playPace(game) : TURN.body }
    : dx * dx + dz * dz > 1e-6 ? { target: Math.atan2(-dz, dx), ease: TURN.body } : null;
  // (on its feet: not flying, afloat, up a tree or a trunk, or perched, where nothing carries its weight round)
  c.steps = !!mo.steps && !flying && !st.sinking && !c.swimming && !c.afloat && !cling && !c.perchSite && c.snagTop == null && !returning && a.bird?.kind !== 'nest' && (def.move !== 'tree' || a.move === 'ground');
  if (body) turnToward(st, body.target, body.ease, k, c.steps ? steppedTurn(c, body.target) : Infinity);
  // (stepping round from about 7 degrees off, until it is nearly there)
  const off = c.steps && body ? Math.abs(wrap(body.target - st.yaw)) : 0;
  c.turning = st.turning = c.steps && game.speed > 0 && !heldDown(st) && (off > (st.turning ? 0.03 : 0.12));
  leadTurn(c, body);
  c.dx = dx; c.dz = dz; c.yaw0 = yaw0; c.gait0 = gait0; c.moving = moving; c.heading = heading; c.body = body;
}

// The animation clock it's drawn with: a climber's own, a swimmer's tail beat, a walker's legs.
export function bodyPhase(c) {
  const { a, st, mo, sc, dx, dz, walker, eating } = c;
  // (a bird's wings beat on its own wing clock: faster to land and take off, held still in a glide: actors-fly.js flightPose)
  const phase = st.wing != null ? st.wing + (st.stepOff || 0) : mo.primate === 2 || mo.primate === 1 && !st.branch && a.move === 'ground' || st.branch && (mo.primate || mo.canopyFeet) ? st.branchPhase || 0 : mo.swims ? st.swimPhase : walker && st.legPhase != null ? st.legPhase : a.phase * Math.PI;
  if (eating) st.graze = 0;
  // A crawling snake's bends advance by the distance it covers, so they stay put on the ground
  // (one full bend per body length; see uSlither in animals/animal-material.js, which reads it from the fly slot).
  if (mo.slither) st.slither = ((st.slither ?? a.id * 2.3) + Math.min(0.5, Math.hypot(dx, dz)) / (mo.slither.len * sc) * Math.PI * 2) % (Math.PI * 2);
  c.phase = c.trunkPhase ?? phase + (st.turnOff || 0); // (turnOff: a bird's, or a squirrel's on the ground, steps round as it turns: actors-ground.js gait)
}

// The instance itself, what the camera, the lens and the marker read from its pose, its catch
// and its shadow.
export function finishAnimal(A, c) {
  const { game, F, k, a, def, st, sc, mo, surf, ground, flying, swimming, ax, az, y, phase, grips, eatPose, poseFly, posePitch, poseRoll, branchPitch, branchRoll, branchYaw, fight, bugling, bathing, shadow } = c;
  // In the sculpted rig the neck and jaw carry the call. Keep all four
  // feet grounded instead of tipping the whole animal about its origin.
  if (mo.elk && bugling && def.sprite.antlers && !def.sprite.velvet && def.sprite.antlerGrow !== 0) {
    st.callLength = Math.max(st.callLength || 0, a.bugleT);
    c.headSlot = -2 - (1 - a.bugleT / st.callLength);
  } else if (st.callLength) st.callLength = 0;
  const clip = mo.cougarSkin && cougarPose(c);
  const gait = clip?.weight ?? c.gaitSlot ?? st.gait * (c.gaitScale ?? 1);
  F.add(def, ax, y, az, st.yaw + branchYaw, sc, phase, gait, clip?.row ?? (mo.primate ? eatPose : mo.slither ? st.slither : poseFly ?? st.fly), mo.primate === 2 ? 0 : mo.bend ? st.bend : mo.slither ? gulpBulge(game, a, def) : c.roar && grips ? -(1 + c.roar) : clip?.lift ?? c.headSlot ?? st.graze, branchPitch + posePitch + (st.pitch || 0) + (fight?.pitch || 0) + (st.bugle = (st.bugle || 0) + ((bugling && !mo.elk ? 0.14 : 0) - (st.bugle || 0)) * k), branchRoll + poseRoll + (fight?.roll || (bathing ? Math.sin(a.phase * 2.1) * 0.12 : (st.bank || 0))), grips, a === A.followAgent || a === game.selectedAgent, null, c.ear, packTurn(st.turnQ || 0, st.lead || 0), coatShade(def, a.id), rackNumber(def, a.id));
  st.drawFly = poseFly ?? st.fly; st.drawPhase = phase; // (as drawn: the checks read them)
  st.sc = sc; st.eye = mo.eye; st.eyePivot = mo.eyePivot; st.neckX = mo.turnRig?.neck[0]; st.bob = Math.abs(Math.sin(phase)) * (mo.bob || 0) * st.gait * (1 - st.fly);
  // (the marker lies on the ground under a flyer, at the surface under a swimmer, else at its feet)
  st.base = flying && !def.reef ? Math.max(ground, surf ?? ground) : def.move === 'swim' && surf != null ? surf : y;
  st.foot = (def.sprite.len || def.sprite.size || 10) * sc;
  st.x = ax; st.y = y; st.z = az; st.h = (def.sprite.h ? def.sprite.h + (def.sprite.leg || 0) : (def.sprite.size || def.sprite.len || 10) * 0.6) * sc;
  st.tall = F.height(def) * sc; // (the model's real height, for eye level)
  st.center ||= new THREE.Vector3();
  st.center.copy(mo.center); st.center.y += st.bob;
  if (st.rear) { st.center.x -= 0.3 * mo.len * st.rear; st.center.y += 0.35 * mo.len * st.rear; st.h += (1.73 * mo.len * sc - st.h) * st.rear; } // (up on its hind legs, its middle is over them and its head far higher: rubPose)
  if (mo.primate === 3) {
    const swing = siamangSwing(phase, st.gait, eatPose);
    st.center.sub(A.swingGrip.set(...swing.grip).multiplyScalar(mo.len)).applyAxisAngle(A.swingAxis, swing.sway).add(A.swingBase.set(.14, 1.38, .02).multiplyScalar(mo.len));
  }
  st.center.applyMatrix4(F.m); // same heading, pitch, scale and height as the instance
  st.revealBounds = mo.revealBounds; // (the body's box, for the tracking lens: see focus.js)
  if (st.revealBounds) { st.revealMatrix ||= new THREE.Matrix4(); st.revealMatrix.copy(F.m); }
  // (after the reads of F.m above, which must still hold this animal's own instance)
  if (a.acorn && !a.leaving && mo.mouth && A.acorns) drawAcorn(A, a, def, st, sc, mo, ground);
  // (a twig for the nest or food for the chicks in the bill: sim/bird-nests.js)
  const load = mo.mouth && A.nests && nestLoad(a);
  if (load) {
    if (mo.birdSkin) billAt(mo.birdSkin.rig, poseFly ?? st.fly, mouthAt, c.gaitSlot ? st.graze : 0, 0, c.gaitSlot ? st.cling : 0); else mouthAt.set(mo.mouth[0], mo.mouth[1], mo.mouth[2]);
    mouthAt.applyMatrix4(A.fauna.m);
    A.nests.bit(mouthAt.x, mouthAt.y, mouthAt.z, st.yaw, (def.sprite.len || def.sprite.size || 10) * sc * (load === 'twig' ? 0.45 : 0.12), load);
  }
  if (st.meal) st.meal.r = 0; // (none held unless drawCatch says so)
  if (st.swallow) drawSwallow(F, game, def, st, sc, mo, a === A.followAgent || a === game.selectedAgent);
  else if (a.prey && (a.state === 'carry' || a.state === 'feed')) drawCatch(F, game, a, def, st, sc, mo, a === A.followAgent || a === game.selectedAgent, c.k);
  // (no shadow afloat: on a seabird resting on the sea it lay on the seabed, a dark bird on the bottom)
  if (!st.branch && def.move !== 'swim' && !swimming && c.fl == null && !(surf != null && trait(def, 'floats'))) {
    // (a shaped shadow fades and softens a little the higher the animal is above the ground)
    const air = def.reef || def.move === 'fly';
    // (a snake's bends travel along it and a primate's limbs reach every way, so no one silhouette fits: they keep the disc)
    const shape = (air || !mo.slither && !mo.primate) && A.silhouettes.shape(F, def, def.reef ? 0.5 : 0);
    if (mo.hops) {
      // frogMove (sculpted-frog.js) moves the whole body inside the instance. Follow
      // its forward step and stepRound on the ground plane, leaving the lift to the frog.
      const cycle = phase * 0.159154943, u = cycle - Math.floor(cycle);
      const t = clamp((u - 0.30) / 0.54, 0, 1);
      const step = (t * t * (3 - 2 * t) - u + 0.07) * (1 - clamp(st.drawFly, 0, 1));
      const q = st.turnQ || 0, yaw = st.yaw + branchYaw + q * step * turnStep(gait) * Math.min(1, gait / TURN_GAIT);
      const distance = step * mo.stride * gait * sc * Math.sqrt(1 - q * q);
      const slope = st.slope || 0, forward = distance * Math.cos(slope);
      const x = ax + forward * Math.cos(yaw), z = az - forward * Math.sin(yaw), base = ground + distance * Math.sin(slope);
      if (shape) A.silhouettes.add(shape, x, base, z, yaw, sc, 0, 0, 1, slope, st.cross || 0);
      else shadow(x, base, z, st.foot * (0.4 / 0.62));
    } else if (shape && air) A.silhouettes.add(shape, a.x, ground, a.y, st.yaw, sc * (1 + Math.min(1, Math.max(0, y - ground) * 0.06)), wingsOpen(poseFly ?? st.fly), Math.sin(phase * (mo.flap || 1)), clamp(1.1 - (y - ground) * 0.22, 0.4, 1));
    // (a walker's lies where it's drawn, along the slope it stands on; its fly slot holds lying and leaping, never open wings)
    else if (shape) A.silhouettes.add(shape, ax, ground, az, st.yaw + branchYaw, sc, 0, 0, clamp(1.1 - (y - ground) * 0.22, 0.4, 1), st.slope || 0, st.cross || 0);
    else shadow(a.x, ground, a.y, (def.sprite.len || def.sprite.size || 10) * sc * (0.4 / 0.62) * (flying || def.reef ? 0.7 : 1));
  }
}
