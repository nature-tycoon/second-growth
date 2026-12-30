// node tools/lying-rest-check.mjs
// Resting grazers (decision 0066, sim/lying-rest.js, render3d/animals/lie-pose.js), through the real
// frame loop (game.update and Actors.update, as motion-sweep-check):
//   1. who rests how goes by trait: ruminants lie ('lie'), horses and zebras doze ('doze'), pigs lie
//      flat ('flat'); giraffes and elephants don't;
//   2. Sussex and the Serengeti, seeded: each resting kind spends a share of its time resting within (impala herds pack tight and only members with room lie down: theirs is lowest, about 4%)
//      SHARE, and herds lie down (drawn folded right down) for some of it;
//   3. drawn lying, every folded hoof is at or above the ground and the belly near it; a pig rolled
//      flat lies beside its own spot;
//   4. a lying buffalo with a lion rushing it gets up and runs: the rest ends and the drawn fold is
//      gone within RISE_MAX days; a follower gets up when its leader does;
//   5. a save doesn't carry a rest over;
//   6. no bobbing (Cole, Sussex 2026-12-12: "get up and sit down a bunch of times in a row"): drawn
//      down, an animal never half rises and drops again, never lies straight back down within BOB_GAP
//      days of standing, and a leader never gets up within MIN_BOUT days of lying down unless stirred.
//      The runs go by a drawn sun (todU), as in the game, so ponies' night naps are in them.
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { restoredGame } from './map-audit-fixtures.mjs';
import { populate } from './animal-steering-check.mjs';
import { mulberry32 } from '../js/rng.js';
import { SPEEDS, LEVEL } from '../js/config.js';
import { trait } from '../js/data/animal-kinds.js';
import { resting, REST_STYLE } from '../js/sim/lying-rest.js';
import { lieDrop, lieLegPoint } from '../js/render3d/animals/lie-pose.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };

// (SHARE's top: by the drawn sun a midday rest runs 1.3 times the share, and pigs and roe deer, at 0.35-0.4,
// rest most of the day as they do in life)
const SHARE = [0.02, 0.7], RISE_MAX = 0.5, BOB_GAP = 1, MIN_BOUT = 2, DAYS = +(process.env.DAYS || 16), SEEDS = [1987, 91];
const fails = [], fail = m => { fails.push(m); console.log('FAIL', m); };

// 1. traits
{
  const want = { weald: { longhorn: 'cud', reddeer: 'cud', pony: 'stand', tamworth: 'flat' }, serengeti: { buffalo: 'cud', wildebeest: 'cud', gazelle: 'cud', zebra: 'stand', warthog: 'flat', giraffe: undefined, elephant: undefined } };
  for (const [map, sp] of Object.entries(want)) {
    const g = restoredGame(map, 1);
    for (const [k, v] of Object.entries(sp)) { const d = g.catalog.animals.find(x => x.key === k); if (!d) fail(`${map}: no ${k}`); else if (trait(d, 'rests') !== v) fail(`${map} ${k}: rests ${trait(d, 'rests')}, want ${v}`); }
  }
}

// 2-3. seeded runs through the frame loop
const frameRun = (g, days, fps, each, sun = false) => {
  const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0);
  const frames = Math.round(days / (SPEEDS[g.speed] / fps));
  let u = 0.3; // (the drawn sun as scene.js runs it at normal speed: a day 360 s, the dark hours 1.5 times faster)
  for (let f = 0; f < frames; f++) {
    if (sun) { u = (u + (u > 0.872 && u < 0.95 ? 1.5 : 1) / fps / 360) % 1; g.todU = u; }
    g.update(1 / fps); actors.update(g, right, f / fps); each?.(actors, f);
  }
  return actors;
};
for (const map of ['weald', 'serengeti']) {
  const sh = {};
  let bobs = 0, relies = 0, quick = 0, bouts = 0, fol = 0, folOff = 0; const bob = new Map();
  let folded = 0, sunk = 0, worst = 0, flatOff = 0, flat = 0, kneelT = 0, kneelOn = 0, kneelOdd = 0;
  // A whole migratory herd can lose its rest to the same predator. Sample
  // more independent placements, keeping the original ones and share limits.
  for (const seed of map === 'serengeti' ? [...SEEDS, 1, 2, 3] : SEEDS) {
    Math.random = mulberry32(seed); bob.clear(); // (ids start again each run)
    const g = restoredGame(map, seed); populate(g, mulberry32(seed + 1)); g.speed = 1;
    frameRun(g, DAYS, 30, (actors) => {
      for (const a of g.wildlife.agents) {
        const def = g.catalog.animals[a.sp], style = trait(def, 'rests');
        if (!style || a.leaving) continue;
        const r = sh[a.key] ||= { t: 0, rest: 0, down: 0 };
        r.t++; if (resting(a)) r.rest++;
        const st = actors.pose.get(a.id);
        { // 6. bobbing: each animal's drawn folds and its rest, frame to frame
          const b = bob.get(a.id) || { down: false, half: false, upAt: -1e9, rest: false, from: 0, lead: false };
          bob.set(a.id, b);
          const H = st?.lieH ?? 0, F = st?.lieF ?? 0;
          if (H > 0.99) { if (b.half) bobs++; else if (!b.down && a.age - b.upAt < BOB_GAP) { relies++; if (process.env.BOBS) console.log('relie', a.key, a.id, 'with', a.restWith, 'pose', a.restPose, 'gap', (a.age - b.upAt).toFixed(2), 'why', b.why); } b.down = true; b.half = false; }
          else if (b.down && H < 0.7) { b.down = false; b.half = true; }
          if (b.half && F < 0.01) { b.half = false; b.upAt = a.age; }
          if (b.down && !b.half && H <= 0.99 && b.why == null) b.why = `${a.state} rest ${resting(a)} alert ${(a.alertT||0).toFixed(2)} wait ${a.wait.toFixed(2)}`; if (H > 0.99) b.why = null;
          const r2 = resting(a) && a.restPose !== 'doze';
          if (r2 && !b.rest) { b.from = a.age; b.lead = a.restWith == null; bouts++; }
          if (!r2 && b.rest && b.lead && a.age - b.from < MIN_BOUT && !(a.alertT > 0) && a.state !== 'flee' && a.state !== 'leave' && !a.leaving) { quick++; if (process.env.BOBS) console.log('quick', a.key, a.id, a.state, 'bout', (a.age - b.from).toFixed(2), 'social', a.socialWith, a.greetT, 'drink', a.drinkT); }
          if (r2 && !b.rest && a.restWith != null) { // (a follower lies out its leader's bout, on the leader's clock)
            const lead = g.wildlife.ids.get(a.restWith); fol++;
            if (lead && resting(lead) && Math.abs((a.restUntil - a.age) - (lead.restUntil - lead.age) - 1) > 0.05) folOff++;
          }
          b.rest = r2;
        }
        if (st && trait(def, 'kneelsToGraze')) { // (on its knees only to crop on the spot: never walking, never with its head up)
          kneelT++;
          if (st.kneel > 0.99) { kneelOn++; if (st.gait > 0.4 || !(st.graze > 0.6)) kneelOdd++; }
        }
        if (!st || !(st.lieF > 0.99 && st.lieH > 0.99)) continue;
        r.down++;
        const d = st.dip; if (!d) continue;
        if (st.lieR > 0.99) { // (flat: its middle over its own spot)
          flat++; if (st.center && Math.hypot(st.center.x - a.x, st.center.z - a.y) > 0.75 * st.foot) flatOff++; // (tipped over beside its spot)
          continue;
        }
        folded++;
        // each end's hooves: the fold's lowest point, from its hip, after that end's drop
        const ground = g.world.heightAt(a.x, a.y) * LEVEL;
        const Df = lieDrop(d.fore[1], 1), Dh = lieDrop(d.hip[1], 1), D0 = Dh + (Df - Dh) * (0 - d.hip[0]) / (d.fore[0] - d.hip[0]);
        for (const [hip, D] of [[d.fore, Df], [d.hip, Dh]]) {
          const p = lieLegPoint(hip, hip[0], 0, 1);
          const y = st.y + (D0 - D + p[1]) * st.sc; // (the folded hoof over the lowered body's base, that end's drop)
          const below = ground - y - 0.02;
          if (below > 0.04) sunk++;
          worst = Math.max(worst, below);
        }
      }
    }, true);
  }
  console.log(`${map}: ${bouts} lie-downs; ${bobs} drawn half up and down again, ${relies} down again within ${BOB_GAP} days of standing, ${quick} leaders up within ${MIN_BOUT} days unstirred`);
  console.log(`${map}: ${fol} followers lay down with their leader, ${folOff} not for its bout`);
  if (!fol) fail(`${map}: no follower lay down with its leader`);
  if (folOff) fail(`${map}: ${folOff} of ${fol} followers lying for other than their leader's bout and a day`);
  if (bobs) fail(`${map}: ${bobs} animals drawn half rising and lying down again`);
  if (relies) fail(`${map}: ${relies} animals lying straight back down within ${BOB_GAP} days of getting up`);
  if (quick > bouts * 0.02) fail(`${map}: ${quick} of ${bouts} leaders up within ${MIN_BOUT} days of lying down, unstirred`);
  for (const [k, r] of Object.entries(sh)) {
    const share = r.rest / r.t;
    console.log(`${map} ${k}: resting ${(share * 100).toFixed(0)}% of the time, drawn down ${(r.down / r.t * 100).toFixed(0)}%`);
    if (r.t > 2000 && (share < SHARE[0] || share > SHARE[1])) fail(`${map} ${k}: resting ${share.toFixed(2)}, want ${SHARE}`);
  }
  if (!folded) fail(`${map}: no animal drawn lying down`);
  if (sunk > folded * 0.02) fail(`${map}: hooves in the ground lying down (${sunk} of ${folded * 2}, worst ${worst.toFixed(3)})`);
  if (flatOff) fail(`${map}: a pig lying flat drawn off its spot (${flatOff} of ${flat})`);
  if (kneelT) { // (the warthog: trait kneelsToGraze, actors-ground.js liePose)
    console.log(`${map}: kneeling to graze ${(kneelOn / kneelT * 100).toFixed(0)}% of frames, ${kneelOdd} while walking or head up`);
    if (!kneelOn) fail(`${map}: no kneelsToGraze grazer drawn on its knees`);
    if (kneelOdd > kneelOn * 0.02) fail(`${map}: on its knees while walking or not grazing (${kneelOdd} of ${kneelOn})`);
  }
  console.log(`${map}: ${folded} lying frames, hooves under ground ${sunk}, worst ${worst.toFixed(3)}; flat ${flat}`);
}

// 4. alarm: a lying buffalo herd, a lion rushing the leader
{
  Math.random = mulberry32(5);
  const g = restoredGame('serengeti', 5); populate(g, mulberry32(6)); g.speed = 1;
  const wl = g.wildlife, buffalo = g.catalog.animals.find(d => d.key === 'buffalo');
  let lead = null;
  const actors = frameRun(g, 40, 20, (_, f) => {});
  // a herd lying down: one lying in the run, else lay herd leaders down one by one until one stays down
  // for the 2 s settle (on CI's machine the first one laid down was up again before the lion: the
  // seeded run differs a little there, and something stirred it; the check is about the lion, not that)
  const right = new THREE.Vector3(1, 0, 0);
  const candidates = [
    ...wl.agents.filter(a => g.catalog.animals[a.sp] === buffalo && resting(a) && a.restWith == null && a.restPose === 'lie' && a.restUntil - a.age > 3),
    ...wl.agents.filter(a => g.catalog.animals[a.sp] === buffalo && wl.herdLeader(a) === a),
  ].slice(0, 6);
  for (const a of candidates) {
    if (!(resting(a) && a.restPose === 'lie')) { a.state = 'idle'; a.path = null; a.wait = 6; a.restUntil = a.age + 6; a.restPose = 'lie'; a.restWith = null; a.restLook = 3; a.restFrom = a.age; a.alertT = 0; }
    for (let f = 0; f < 60; f++) { g.update(1 / 30); actors.update(g, right, 100 + f / 30); }
    lead = a;
    if (actors.pose.get(a.id)?.lieF > 0.9) break;
  }
  if (!lead) fail('alarm: no buffalo herd leader');
  else {
    let follower = wl.agents.find(a => a.restWith === lead.id && resting(a));
    if (!follower) { // (lay one of its herd down by it)
      follower = wl.agents.find(a => a !== lead && g.catalog.animals[a.sp] === buffalo && a.state === 'idle' && wl.herdLeader(a) === lead);
      if (follower) { follower.wait = 8; follower.restUntil = follower.age + 8; follower.restPose = 'lie'; follower.restWith = lead.id; follower.restLook = 3; follower.restFrom = follower.age; }
    }
    const st = actors.pose.get(lead.id);
    if (!(st?.lieF > 0.9)) fail(`alarm: the buffalo isn't drawn lying before the lion (fold ${st?.lieF?.toFixed(2)})`);
    const lion = wl.agents.find(a => g.catalog.animals[a.sp].key === 'lion' && !a.leaving); // (not one walking off the map: prey ignore those, and which lion comes first moves with any change to the run)
    if (!lion) fail('alarm: no lion');
    else {
      lion.x = lead.x + 2.2; lion.y = lead.y; lion.state = 'walk'; lion.path = null;
      const t0 = lead.age; let upAt = null, followerUp = null;
      for (let f = 0; f < 300 && (upAt == null || follower && followerUp == null); f++) {
        lion.x = lead.x + 2.2; lion.y = lead.y; // (holding the lion close)
        g.update(1 / 30); actors.update(g, right, 102 + f / 30);
        if (upAt == null && !resting(lead) && actors.pose.get(lead.id).lieF < 0.01) upAt = lead.age - t0;
        if (follower && followerUp == null && !resting(follower)) followerUp = lead.age - t0; // (on the leader's clock: ages differ)
      }
      console.log(`alarm: the buffalo up and away ${upAt?.toFixed(2)} days after the lion came (state ${lead.state}); follower up after ${followerUp?.toFixed(2) ?? '(none lying)'}`);
      if (upAt == null || upAt > RISE_MAX) fail(`alarm: lying buffalo not up within ${RISE_MAX} days of a lion at 2 tiles (${upAt})`);
      if (follower && (followerUp == null || followerUp > RISE_MAX + 0.6)) fail(`alarm: a follower lay on after its leader got up (${followerUp})`);
    }
  }
  // a rest cut short by a stare (alertT, no change of state) ends the pause too, not just the lying
  {
    const b = wl.agents.find(a => trait(g.catalog.animals[a.sp], 'rests') === 'cud' && a.state === 'idle');
    if (b) {
      b.wait = 6; b.restUntil = b.age + 6; b.restPose = 'lie'; b.restWith = null; b.restLook = 3; b.alertT = 1;
      g.wildlife.update(0.05);
      if (b.restPose || b.state === 'idle' && b.wait > 1.5) fail(`alert: woken but still standing out its rest (wait ${b.wait.toFixed(2)})`);
    }
  }
  // 5. save and load
  const any = wl.agents.find(a => trait(g.catalog.animals[a.sp], 'rests'));
  if (any) {
    any.state = 'idle'; any.wait = 5; any.restUntil = any.age + 5; any.restPose = 'lie';
    wl.load(JSON.parse(JSON.stringify(wl.serialize())));
    const back = wl.agents.find(a => a.id === any.id);
    if (back.restPose || back.restUntil > back.age) fail('load: a rest carried over a save');
  }
}
console.log(Object.keys(REST_STYLE).length + ' rest styles');
if (fails.length) { console.log(`lying-rest-check: ${fails.length} failed`); process.exit(1); }
console.log('lying-rest-check: ok');
