import { douglas } from './douglas.js';
import { coyoteSkin } from './coyote-sculpt.js';
// Species-to-model dispatch, movement metadata and model-space poses.
import { elkModel } from './elk.js';
import * as THREE from 'three';
import { Model, P, EAR_FLAG, quadruped, smooth } from './model-core.js';
import { bear, rabbit, squirrel, vole } from './small-mammals.js';
import { armadillo, capybara, hippo, tapir } from './large-mammals.js';
import { monkey, orangutan, pangolin, siamang, sloth } from './canopy-mammals.js';
import { butterflyfish, caiman, dolphin, dugong, fish, frog, idol, monitor, newt, ray, seaCucumber, seaTurtle, seaUrchin, shark, snake, turtle } from './aquatic-reptiles.js';
import { MAMMALS, sumatranElephant, tiger } from './quadrupeds.js';
import { BIRDS, bird, birdShape } from './birds.js';
import { bat, bee, beetle, butterfly } from './winged-animals.js';
import { person } from './people.js';
import { bakeSurface } from './animal-surface.js';
import { ripple } from './ripple.js';
import { turnRig } from './turn-bend.js';
import { raccoonSkin } from './raccoon-sculpt.js';
import { townsend } from './townsend.js';
import { brushRabbit } from './brush-rabbit.js';
import { pondTurtle } from './pond-turtle.js';
import { birdSkin, sculptedBird } from './sculpted-bird.js';
import { cutthroat } from './cutthroat.js';
import { coho } from './coho.js';
import { treefrog } from './treefrog.js';
import { roughNewt } from './rough-newt.js';
import { garterSnake } from './garter-snake.js';
import { littleBrownBat } from './little-brown-bat.js';
import { sculptedInsect } from './sculpted-insects.js';
import { redlegged } from './redlegged.js';
import { beaverSkin } from './beaver-sculpt.js';
import { bearSkin, bearReady } from './bear-sculpt.js';
import { BEAR_STRIDE } from './bear-gait.js';
import { cougarSkin } from './cougar.js';
import { bobcatSkin } from './bobcat-sculpt.js';
import { neckDip } from './neck-dip.js';
import { howlerRig } from '../howler-motion.js';
import { canopyWalkerBends, isCanopyWalker } from '../canopy-walker-profile.js';
import { trait, climbStyle } from '../../data/animal-kinds.js';

// Select fitted meshes by sprite so other maps keep their existing builds.
const OWN_QUADRUPED = {
  otter: s => s.ripple && ripple,
  beaver: s => s.riverSculpt && beaverSkin,
  raccoon: s => s.raccoonSculpt && raccoonSkin,
  canine: s => s.prairieSculpt && coyoteSkin,
  feline: s => s.cougarSculpt ? cougarSkin : s.bobcatSculpt ? bobcatSkin : s.stripes && tiger,
  elephant: s => s.asian && sumatranElephant,
};
// Which hand-to-mouth feeding pose and canopy rig a climber has (mo.primate), by how it climbs.
const PRIMATE = { walk: 1, clamber: 2, swing: 3 };

// Returns static geometry and movement metadata. The caller owns the returned geometry.
// close: the close-up model, the same shapes in finer segments (drawn for animals large on screen;
// its motion is not used, the detailed model's is).
// It steps round as it turns (stride.js): everything that walks on two or four feet, except climbers that carry
// their grips in the instance (canopyFeet), whose programs have no attribute to spare, and primates, whose body
// the climbing pose turns (actors-climb.js branchPose).
const steps = (def, mo) => mo.leg > 0 && !mo.swims && !mo.slither && !mo.canopyFeet && !mo.primate && (def.move === 'ground' || def.move === 'semi' || def.move === 'tree' || !!mo.bird);

export function buildSpecies(def, { close = false, far = false } = {}) {
  const s = { ...def.sprite, far, canopyWalkerMotion: isCanopyWalker(def) && def.sprite.canopyWalkerMotion !== false }, m = new Model(close);
  const mo = { leg: 0.55, bob: 0, tail: 0.25, flap: 1.6, wave: 0, waveK: 0, waveHead: 0, waveLen: 1, sink: 0, len: s.len || s.size };
  if (s.elkSculpt || s.blacktail) { mo.steps = true; const built = elkModel(def, close, mo); mo.turnRig = turnRig(def, built.geo, mo); return built; }
  // (the one place that names body kinds: each has its own builder and motion; what an animal does is a trait)
  switch (s.kind) {
    case 'squirrel':
      if (s.douglasSculpt) { douglas(m, s); mo.douglasSkin = true; mo.head = .48; }
      else squirrel(m, s);
      mo.leg = 0.45; mo.bob = mo.douglasSkin ? .25 : 1.1; mo.sink = 3; mo.leapTail = !!trait(def, 'crownLeap'); break; // (leapTail: a tree squirrel's plume streams out in a leap between crowns; no extra shader for the dormouse)
    case 'marten': quadrupedModel(m, s, mo, def); mo.leapTail = !!trait(def, 'crownLeap'); break; // (a pine marten: the shared quadruped, its tail streaming in a crown leap)
    case 'rodent':
      // (the sculpted meadow vole: planted, quick short steps, and a nod from the shoulders instead of a neck dip)
      if (s.meadowSculpt) { townsend(m, s); mo.townsendSkin = true; mo.head = 0.85; mo.leg = 0.4; mo.stride = 4.6; mo.bob = 0.1; mo.sink = 2.5; break; }
      vole(m, s); mo.leg = 0.6; mo.bob = 0.5; mo.sink = 2.5; break;
    case 'rabbit':
      // (the sculpted brush rabbit: planted hops, its forehand and head going down to graze in its own motion)
      if (s.brushSculpt) { brushRabbit(m, s); mo.rabbitSkin = true; mo.head = 0.8; mo.leg = 0.35; mo.stride = 10; mo.bob = 0.9; mo.sink = 3.5; break; }
      rabbit(m, s); mo.leg = 0.35; mo.bob = 2.6; mo.sink = 3.5; break;
    case 'bear':
      if (s.bearSculpt) { bearSkin(m, s); mo.bearReady = bearReady; mo.leg = 0.38; mo.stride = s.len * BEAR_STRIDE; mo.bob = 0; mo.sink = s.leg + s.h * 0.45; break; }
      bear(m, s);
      mo.leg = 0.38; mo.bob = 0.6; mo.sink = s.leg + s.h * 0.45; break;
    case 'capybara': capybara(m, s); mo.leg = 0.45; mo.bob = 0.4; mo.sink = s.len * 0.3; break;
    case 'tapir': tapir(m, s); mo.leg = 0.45; mo.bob = 0.3; mo.sink = s.leg + s.h * 0.4; break;
    case 'armadillo': armadillo(m, s); mo.leg = 0.7; mo.bob = 0.3; mo.sink = s.len * 0.2; break;
    case 'monkey': if (s.ape) { siamang(m, s); mo.leg = 0.45; mo.bob = 0.4; mo.tail = 0; mo.head = 0.45; } else { monkey(m, s, def.move === 'tree'); mo.leg = 0.6; mo.bob = 0.6; mo.tail = 0.15; } break;
    case 'orangutan': orangutan(m, s); mo.leg = 0.3; mo.bob = 0; mo.tail = 0; mo.head = 0.45; mo.sink = s.len * 0.4; break;
    case 'pangolin': pangolin(m, s); mo.leg = 0.5; mo.bob = 0.25; mo.tail = 0.12; mo.sink = s.len * 0.22; break;
    case 'sloth': sloth(m, s); mo.leg = 0.12; mo.tail = 0; mo.canopyHanging = true; break;
    case 'caiman': caiman(m, s); mo.leg = 0.4; mo.tail = 0.35; mo.wave = s.len * 0.025; mo.waveK = 6 / s.len; mo.waveHead = s.len * 0.1; mo.waveLen = s.len * 0.7; mo.sink = s.len * 0.09; mo.sprawl = true; break;
    case 'ray': ray(m, s); mo.flap = 0.9; mo.wingSpan = s.size * 0.66; mo.wingRoot = s.size * 0.14; mo.tail = 0.3; mo.leg = 0; break;
    case 'dolphin': dolphin(m, s); mo.swims = 1; mo.verticalWave = 1; mo.tail = 0.12; mo.wave = s.size * 0.03; mo.waveK = 3 / s.size; mo.waveHead = s.size * 0.2; mo.waveLen = s.size * 0.8; mo.sink = s.size * 0.1; break;
    case 'bat':
      mo.flap = 2.6;
      if (s.myotisSculpt) { Object.assign(mo, littleBrownBat(m, s)); break; } // (the sculpted little brown bat: little-brown-bat.js)
      bat(m, s); break;
    case 'butterfly': if (s.insectSculpt) Object.assign(mo, sculptedInsect(m, s)); else butterfly(m, s); mo.flap = 1.7; mo.leg = 0; mo.tail = 0; break;
    case 'bee': if (s.insectSculpt) Object.assign(mo, sculptedInsect(m, s)); else bee(m, s); mo.flap = 9; mo.leg = 0.2; mo.tail = 0; break;
    case 'seacucumber': seaCucumber(m, s); mo.leg = 0; mo.tail = 0; break;
    case 'urchin': seaUrchin(m, s); mo.leg = 0; mo.tail = 0; break;
    case 'beetle': beetle(m, s); mo.leg = 0.7; mo.tail = 0; break;
    case 'monitor': monitor(m, s); if (m.tongueNod) { mo.tongue = 1; mo.tongueNod = m.tongueNod; } mo.leg = 0.55; mo.wave = s.size * 0.04; mo.waveK = 3 / s.size; mo.waveHead = s.size * 0.3; mo.waveLen = s.size * 1.2; mo.sink = s.size * 0.1; mo.sprawl = true; break;
    case 'hippo': hippo(m, s); mo.leg = 0.28; mo.bob = 0.3; mo.tail = 0.5; mo.sink = s.leg + s.h * 0.55; break;
    case 'frog':
      // (the sculpted chorus and red-legged frogs: leaps and kicks of its own, sculpted-frog.js)
      if (s.chorusSculpt) { Object.assign(mo, treefrog(m, s)); break; }
      if (s.redLegSculpt) { Object.assign(mo, redlegged(m, s)); break; }
      frog(m, s); mo.leg = 0.3; mo.bob = s.size * 0.5; mo.sink = s.size * 0.3; break;
    case 'newt':
      // (the sculpted rough-skinned newt: a walk and a swim of its own, rough-newt.js)
      if (s.roughSculpt) { Object.assign(mo, roughNewt(m, s)); break; }
      newt(m, s); mo.leg = 0.5; mo.wave = s.size * 0.05; mo.waveK = 3 / s.size; mo.waveHead = s.size * 0.4; mo.waveLen = s.size * 1.2; mo.sink = s.size * 0.12; break;
    case 'turtle':
      if (s.pondSculpt) { pondTurtle(m, s); mo.pondSkin = true; mo.sprawl = true; mo.paddles = true; mo.head = 0.95; mo.leg = 0.45; mo.stride = 2.7; mo.tail = 0.18; mo.sink = 3; break; }
      if (s.sea) { seaTurtle(m, s); mo.leg = 0.55; mo.bob = 0; } else turtle(m, s); mo.leg ??= 0.35; mo.sink = s.size * 0.2; break;
    case 'dugong': dugong(m, s); mo.leg = 0.32; mo.tail = 0; break; // (the flukes beat up and down: see dugong)
    // (a snake's S-curve rides back along its body as it crawls; see uSlither in the shader)
    case 'snake':
      if (s.garterSculpt) { Object.assign(mo, garterSnake(m, s)); break; } // (the sculpted garter snake: garter-snake.js)
      mo.slither = snake(m, s); mo.tongue = 1; mo.sink = s.size * (s.heavy ? .095 : .045); break;
    case 'person': person(m, s.look, !!s.snorkel); mo.leg = 0.5; mo.bob = 0.5; mo.len = 8; break;
    case 'butterflyfish': butterflyfish(m, s); mo.swims = 1; mo.wave = s.size * 0.04; mo.waveK = 3 / s.size; mo.waveHead = s.size * 0.1; mo.waveLen = s.size * 0.6; mo.sink = s.size * 0.32; mo.tail = 0.5; break;
    // (a shark swims with its whole back half: about one wave along the body, the head almost
    // still and the sweep growing toward the tail, which rides the same wave rather than flicking
    // on its own; and it curves into a C as it turns: see bend in actors.js)
    case 'shark': shark(m, s); mo.swims = 1; mo.wave = s.size * 0.085; mo.waveK = 6.28 / (s.size * 1.05); mo.waveHead = s.size * 0.42; mo.waveLen = s.size * 1.1; mo.waveMin = 0.04; mo.wavePow = 1.8; mo.bend = s.size * 0.22; mo.sink = s.size * 0.16; mo.tail = 0; break;
    case 'idol': idol(m, s); mo.swims = 1; mo.wave = s.size * 0.04; mo.waveK = 3 / s.size; mo.waveHead = s.size * 0.1; mo.waveLen = s.size * 0.6; mo.sink = s.size * 0.32; mo.tail = 0.5; break;
    // (a fish swims like the shark, with a stiffer front: a bit over a body length per wave, the head
    // nearly still and the sweep growing toward the tail, whose fin turns in step with it: animatePart)
    // (the sculpted cutthroat and coho keep that swim, curve into their turns and work their paired fins)
    case 'fish': if (s.troutSculpt) Object.assign(mo, cutthroat(m, s)); else if (s.cohoSculpt) Object.assign(mo, coho(m, s)); else fish(m, s);
      mo.swims = 1; mo.wave = s.size * 0.07; mo.waveK = 5.5 / s.size; mo.waveHead = s.size * 0.25; mo.waveLen = s.size * 0.9; mo.waveMin = 0.08; mo.wavePow = 1.5; mo.sink = s.size * 0.2; mo.tail = 0.5; break;
    // (every other four-legged mammal and every bird: the shared builders, from each kind's options)
    default: if (MAMMALS[s.kind]) quadrupedModel(m, s, mo, def); else if (BIRDS[s.kind]) birdModel(m, s, mo, def); else m.ell([0, 4, 0], [4, 4, 4], s.color || '#888');
  }
  mo.mouth = m.mouthAt || null; // (a held acorn: held-acorns.js)
  mo.eye = m.eyeAt || null; mo.eyePivot = m.eyePivot || [0, 0, 0]; // where the eyes are, in model units (for eye-shine)
  if (m.noseAt) mo.faceMarks = { nose: m.noseAt, eye: m.eyeAt, ear: m.earMarks, brow: m.browAt }; // (review tools only)
  mo.eyeSpot = m.eyeAt || m.eyeSpot || null; // (and for fitting a kill's skull: every model with eyes)
  const climb = climbStyle(def);
  if (PRIMATE[climb]) {
    mo.primate = PRIMATE[climb];
    mo.bob = 0; mo.len = s.len;
    const hand = climb === 'clamber' ? [.3, .06, .14] : climb === 'swing' ? [.6, 1.02, -.1] : [.32, .03, def.move === 'tree' ? .04 : .12];
    m.ell(hand.map((v, i) => (v + (i === 0 ? .035 : 0)) * s.len), [s.len * .045, s.len * .045, s.len * .045], '#d9a342', { part: P.FRUIT, pivot: hand.map(v => v * s.len), lo: true });
  }
  const geo = m.sculpt || m.build();
  // (how far a swimmer's body reaches above and below its origin, so actors.js keeps it under the surface)
  if (mo.swims) { geo.computeBoundingBox(); mo.top = geo.boundingBox.max.y; mo.bottom = mo.belly ?? geo.boundingBox.min.y; } // (belly: where a deep fish may touch the bed, its fin tips brushing it, or shallow water holds it up out of the surface)
  if (mo.primate) feedingPose(geo, s, climb, def.move === 'tree');
  if (s.ape) swingPoses(geo, s.len);
  geo.computeBoundingBox();
  mo.dip = close || mo.cougarSkin || mo.townsendSkin || mo.rabbitSkin || mo.pondSkin || mo.troutSkin || mo.frogSkin || mo.birdSkin ? null : neckDip(def, geo, mo.eye || mo.eyeSpot, mo.len, mo.head ?? 0.9); // (a grazer's neck dip, measured on the usual model: neck-dip.js)
  // crease shading and shine, last, so the poses above keep plain normals
  bakeSurface(geo, { gloss: geo.userData.gloss });
  // fur and feathers soften the light; scales, shells, skin and fins keep a firmer edge
  mo.fur = trait(def, 'firmSkin') ? 0.3 : 1;
  mo.coats = geo.userData.coats?.length ? geo.userData.coats : null; // (markings the shader draws per pixel)
  if (def.move === 'tree') {
    // Tails and orangutan hair can hang below the grips. Use actual toes for
    // orangutans, the high hand for a gibbon, and limb bounds for other climbers.
    const p = geo.attributes.position, parts = geo.attributes.aPart;
    let foot = Infinity;
    for (let i = 0; i < p.count; i++) if (parts.getX(i) >= 1 && parts.getX(i) <= 4) foot = Math.min(foot, p.getY(i));
    mo.supportY = climb === 'swing' ? s.len * 1.38 : climb === 'clamber' ? -s.len * .015 : climb === 'hang' ? s.len * .98 : Number.isFinite(foot) ? foot : 0;
  }
  if (s.ape) { mo.gripX = s.len * .14; mo.gripZ = s.len * .02; }
  if (def.move === 'tree' && mo.primate === 1) {
    mo.canopyFeet = [[.32, 0, .04], [.32, 0, -.04], [-.2, 0, .04], [-.2, 0, -.04]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
    const height = s.long ? .62 : .45;
    mo.canopyJoints = [[.22, height + .06, .1], [.22, height + .06, -.1], [-.26, height, .1], [-.26, height, -.1]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
    mo.canopyWalkerMotion = s.canopyWalkerMotion;
    mo.canopyReachScale = height / .45;
    mo.canopyTurnLead = s.long ? 1.35 : .85;
    if (mo.canopyWalkerMotion) howlerRig(mo);
  }
  if (def.move === 'tree' && mo.primate === 2) {
    // Actual curled finger/toe contacts, and the shoulders/hips above them.
    // The clamber is supported by these contacts instead of a sliding cycle.
    const bulk = s.flanged ? 1.15 : 1;
    mo.canopyFeet = [[.32, -.005, .14], [.32, -.005, -.14], [-.125, -.015, .12], [-.125, -.015, -.12]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
    mo.canopyJoints = [[.07, .56, .13 * bulk], [.07, .56, -.13 * bulk], [-.07, .27, .08 * bulk], [-.07, .27, -.08 * bulk]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
    mo.canopyFootReach = [.36, .36, .18, .18];
    mo.canopyPitchLimit = 1.25;
  }
  if (def.move === 'tree' && mo.canopyHanging) {
    mo.canopyFeet = [[.4, .98, .02], [.4, .98, -.02], [-.44, .98, .02], [-.44, .98, -.02]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
    mo.canopyJoints = [[.18, .56, .12], [.18, .56, -.12], [-.26, .56, .12], [-.26, .56, -.12]].map(p => new THREE.Vector3(...p).multiplyScalar(s.len));
  }
  // (ears that move by mood, ear-mood.js: any pinna on the head, model-core marks them in aExtN; not on a
  // canopy climber's grips rig, whose shader already uses every vertex attribute some GPUs allow)
  if (!mo.canopyFeet) { const en = geo.attributes.aExtN, part = geo.attributes.aPart; for (let i = 0; i < en.count && !mo.ears; i++) if (part.getX(i) === P.HEAD && en.getX(i) ** 2 + en.getY(i) ** 2 + en.getZ(i) ** 2 > EAR_FLAG * EAR_FLAG / 2) mo.ears = true; }
  // A shared anchor for locating, picking and highlighting the visible model,
  // including models that hang below their origin or have an offset body.
  mo.center = geo.boundingBox.getCenter(new THREE.Vector3());
  mo.revealBounds = geo.boundingBox.clone();
  if (mo.primate || mo.canopyHanging) {
    // Deduplicate the actual body surface for clearance at crowded woody forks.
    // Hands, feet, fruit, the tail, fur fringes and eyes are allowed to touch their support.
    const cells = new Map(), cell = s.len * .001; let offset = 0;
    geo.userData.canopyCore = [];
    for (const part of m.parts) {
      const p = part.attributes.position, id = part.attributes.aPart.getX(0);
      if (!part.userData.canopyFur && !part.userData.eye && (id === P.BODY || id === P.HEAD)) {
        geo.userData.canopyCore.push([offset, offset + p.count]);
        for (let i = 0; i < p.count; i++) {
          const v = new THREE.Vector3().fromBufferAttribute(p, i), key = [v.x, v.y, v.z].map(n => Math.round(n / cell)).join(':');
          if (!cells.has(key)) cells.set(key, v);
        }
      }
      offset += p.count;
    }
    mo.canopyBody = [...cells.values()];
    mo.canopyBounds = new THREE.Box3().setFromPoints(mo.canopyBody);
  }
  mo.steps = steps(def, mo); mo.turnRig = turnRig(def, geo, mo);
  return { geo, motion: mo };
}

function quadrupedModel(m, s, mo, def) {
  const own = OWN_QUADRUPED[s.kind]?.(s);
  if (own) Object.assign(mo, own(m, s));
  else {
    const o = MAMMALS[s.kind](s);
    quadruped(m, s, o);
    mo.bob = o.H * (o.bobMotion ?? 0.04);
    mo.leg = o.legMotion ?? 0.55;
    mo.sink = o.leg + o.H * 0.45;
    if (o.felineWalk) mo.felineWalk = true;
    if (o.tailFlag) mo.tailFlag = o.tailFlag; // (a tail hanging at rest that goes up as a flag at a run: the shader's uTailFlag)
  }
  // Distance per full cycle in model units. The shared builds use sink as the
  // approximate hip height, with a shorter stride for stiff, column-legged walkers.
  if (def.move === 'ground' || def.move === 'semi') mo.stride ??= mo.sink * (0.6 + 2.4 * mo.leg);
}

function birdModel(m, s, mo, def) {
  const wades = trait(def, 'wades'), hops = trait(def, 'hops');
  // (a bird sculpted in Blender, birdSculpt: its wings, tail and flight slots work as every bird's do)
  if (sculptedBird(s)) {
    const rig = birdSkin(m, s);
    mo.birdSkin = sculptedBird(s); mo.hops = !!hops;
    mo.flap = rig.flap; mo.leg = 0.5; mo.tail = rig.tail ?? 0.065; mo.bird = 1; mo.wingSpan = rig.wingSpan;
    if (rig.sink) mo.sink = rig.sink; // (a floating bird's waterline)
    if (rig.step && !hops) { mo.leg = rig.step.swing; mo.stepReach = rig.step.leg * rig.step.swing * 2 / Math.PI; } // (how far a planted foot carries it, in model units per radian of its step)
    if (wades) mo.wadeDepth = rig.hip[1] * 0.55;
    return;
  }
  const tip = bird(m, s), o = birdShape(s);
  // Straight bill slopes down one tenth of its length. Pitch it level to sip.
  if (trait(def, 'hoverFeeds') && tip) mo.hover = { tip, pitch: Math.atan(0.1), billLength: s.size * o.beak, beat: 138, most: 2.35 };
  mo.flap = o.flap ?? 2;
  mo.leg = 0.5; mo.tail = s.cocked ? 0.13 : 0.065; mo.bird = 1; mo.billSweep = !!s.spoonbill;
  mo.wingSpan = s.size * o.span * 1.7;
  mo.sink = o.swimmer || o.duck ? s.size * 0.24 : 0;
  // Wading can cover the lower legs, while the belly stays above the surface.
  if (o.wades || wades) mo.wadeDepth = o.legH * s.size * 0.55;
}

// Fold the feeding arm at its elbow into a hand-to-mouth pose. The second
// position/normal attributes are already shared by the fauna shader for wing poses.
function feedingPose(geo, s, climb, onBranches) {
  const L = s.len, ape = climb === 'swing', orang = climb === 'clamber', by = s.long ? .62 : .45;
  const shoulder = orang ? [.07, .56, .13 * (s.flanged ? 1.15 : 1)] : ape ? [.04, .84, -.1] : [.22, by + .06, .1];
  const elbow = orang ? [.19, .31, .15] : ape ? [.32, .8, -.18] : s.canopyWalkerMotion ? canopyWalkerBends(1,by)[0] : [.26, by * .5, .12];
  const hand = orang ? [.3, .06, .14] : ape ? [.6, 1.02, -.1] : [.32, .03, onBranches ? .04 : .12];
  const target = orang ? [.32, .615, .09] : ape ? [.28, .95, -.08] : [s.shortTail ? .59 : .55, by + .19, .08];
  poseArm(geo, P.LEG_FL, L, shoulder, elbow, hand, target, 'aExt', 'aExtN', ape ? 0 : 1, s.canopyWalkerMotion);
  const pos = geo.attributes.position, ext = geo.attributes.aExt, part = geo.attributes.aPart;
  for (let i = 0; i < pos.count; i++) if (part.getX(i) === P.FRUIT) {
    // Keep the fruit just beyond the fingers instead of rotating it inside the face.
    ext.setXYZ(i, pos.getX(i) + (target[0] - hand[0]) * L, pos.getY(i) + (target[1] - hand[1]) * L, pos.getZ(i) + (target[2] - hand[2]) * L);
  }
}

function swingPoses(geo, L) {
  // Only gibbons need these extra static attributes; instance data stays unchanged.
  geo.setAttribute('aSwing', geo.attributes.position.clone());
  geo.setAttribute('aSwingN', geo.attributes.normal.clone());
  poseArm(geo, P.LEG_FL, L, [.04, .84, -.1], [.32, .8, -.18], [.6, 1.02, -.1], [.14, 1.355, -.02], 'aSwing', 'aSwingN', 0);
  poseArm(geo, P.LEG_FR, L, [.05, .84, .1], [.13, 1.1, .12], [.14, 1.355, .02], [.53, 1.02, .1], 'aSwing', 'aSwingN', 1);
}

// Two-bone elbow bend baked into an alternate pose, including matching normals.
function poseArm(geo, id, L, shoulder, elbow, hand, target, positions, normals, axis, rigid = false) {
  const a = Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1]), b = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]);
  const dx = target[0] - shoulder[0], dy = target[1] - shoulder[1], d = Math.min(a + b - .001, Math.max(Math.abs(a - b) + .001, Math.hypot(dx, dy)));
  const angle = Math.atan2(dy, dx) - Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const e = [shoulder[0] + a * Math.cos(angle), shoulder[1] + a * Math.sin(angle)];
  const upper = angle - Math.atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0]);
  const lower = Math.atan2(target[1] - e[1], target[0] - e[0]) - Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
  const pos = geo.attributes.position, ext = geo.attributes[positions], normal = geo.attributes.normal, extN = geo.attributes[normals], part = geo.attributes.aPart;
  for (let i = 0; i < pos.count; i++) {
    if (part.getX(i) !== id) continue;
    const x = pos.getX(i) / L, y = pos.getY(i) / L, z = pos.getZ(i) / L;
    let t = smooth(elbow[axis] - .03, elbow[axis] + .03, axis === 0 ? x : y);
    if (hand[axis] < shoulder[axis]) t = 1 - t;
    if(rigid) {
      const pivot=geo.attributes.aPivot;
      t=Math.hypot(pivot.getX(i)/L-elbow[0],pivot.getY(i)/L-elbow[1],pivot.getZ(i)/L-elbow[2])<.001?1:0;
    }
    const transform = (ox, oy, tx, ty, angle) => [tx + (x - ox) * Math.cos(angle) - (y - oy) * Math.sin(angle), ty + (x - ox) * Math.sin(angle) + (y - oy) * Math.cos(angle)];
    const u = transform(shoulder[0], shoulder[1], shoulder[0], shoulder[1], upper), v = transform(elbow[0], elbow[1], e[0], e[1], lower);
    const reach = Math.min(1, Math.hypot(x - shoulder[0], y - shoulder[1]) / Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1]));
    ext.setXYZ(i, (u[0] * (1 - t) + v[0] * t) * L, (u[1] * (1 - t) + v[1] * t) * L, (z + (target[2] - hand[2]) * reach) * L);
    const turn = upper * (1 - t) + lower * t, nx = normal.getX(i), ny = normal.getY(i);
    extN.setXYZ(i, nx * Math.cos(turn) - ny * Math.sin(turn), nx * Math.sin(turn) + ny * Math.cos(turn), normal.getZ(i));
  }
}
