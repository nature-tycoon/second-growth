// Plants modelled in Blender. A species asks for one with look.model; the models come already
// lit from their dense masters, so they skip the baked shading other tufts get (bakeAO).
import * as THREE from 'three';
import swordfern from './swordfern-data.js';
import skunkcabbage, { bloom as skunkcabbageBloom } from './skunkcabbage-data.js';
import lupine, { bloom as lupineBloom } from './lupine-data.js';
import cattail, { heads as cattailHeads } from './cattail-data.js';
import bulrush, { heads as bulrushHeads } from './bulrush-data.js';
import fireweed, { bloom as fireweedBloom, seed as fireweedSeed } from './fireweed-data.js';
import oregonsunshine, { bloom as oregonsunshineBloom } from './oregonsunshine-data.js';
import fescue, { heads as fescueHeads } from './fescue-data.js';
import wildrye, { heads as wildryeHeads } from './wildrye-data.js';
import camas, { bloom as camasBloom } from './camas-data.js';
import yarrow, { bloom as yarrowBloom } from './yarrow-data.js';
import sloughsedge, { heads as sloughsedgeHeads } from './sloughsedge-data.js';
import reedcanary, { heads as reedcanaryHeads } from './reedcanary-data.js';
import douglasfir from './douglasfir-data.js';
import redcedar from './redcedar-data.js';
import hemlock from './hemlock-data.js';
import redalder from './redalder-data.js';
import blackberry from './blackberry-data.js';
import bigleafmaple from './bigleafmaple-data.js';
import cottonwood from './cottonwood-data.js';
import salalbush from './salalbush-data.js';
import oregonoak from './oregonoak-data.js';
import paperbirch from './paperbirch-data.js';
import oregonash from './oregonash-data.js';
import oregongrape from './oregongrape-data.js';
import vinemaplebush from './vinemaple-data.js';
import salmonberrybush from './salmonberry-data.js';
import redosier from './redosier-data.js';
import sitkawillow from './sitkawillow-data.js';
import huckleberrybush from './huckleberry-data.js';
import redelder from './redelder-data.js';
import oceanspraybush from './oceanspray-data.js';
import snowberrybush from './snowberry-data.js';
import nootkarose from './nootkarose-data.js';
import scotchbroom from './broom-data.js';
import pnwbarn from './pnwbarn-data.js';
import pnwfarm from './pnwfarm-data.js';
import rockpile, { bank as bankstone } from './rockpile-data.js';
import deadwood from './deadwood-data.js';
import * as NESTS from './nests-data.js';
import beaverdam from './beaverdam-data.js';
import pnwcenter from './pnwcenter-data.js';
import built from './built-data.js';

const MODELS = { swordfern, skunkcabbage, lupine, cattail, fireweed, fescue, wildrye, camas, yarrow, oregonsunshine, sloughsedge, bulrush, reedcanary };
const BLOOMS = { skunkcabbage: skunkcabbageBloom, lupine: lupineBloom, fireweed: fireweedBloom, camas: camasBloom, yarrow: yarrowBloom, oregonsunshine: oregonsunshineBloom };
const HEADS = { cattail: cattailHeads, fescue: fescueHeads, wildrye: wildryeHeads, sloughsedge: sloughsedgeHeads, bulrush: bulrushHeads, reedcanary: reedcanaryHeads };
const SEEDS = { fireweed: fireweedSeed };

/** @param {string} name look.model  @param {number} variant  @param {boolean} [lo] the light version, shown at play zoom */
export function sculpted(name, variant, lo = false) {
  const kinds = MODELS[name];
  return unpack(kinds[variant % kinds.length][lo ? 1 : 0], 0.01);
}

/** A model with one shape instead of two: its heads sit on its own stems, so every plant wears them (the draw call of the second shape pays for theirs). */
export const isSingleSculpt = name => MODELS[name]?.length === 1;

/** The flowers a model wears in its bloom months, drawn at the plant's own place in the flower colour; null if it has none. */
export const sculptedBloom = (name, lo = false) => BLOOMS[name] ? unpack(BLOOMS[name][lo ? 1 : 0], 0.01) : null;
export const hasSculptedBloom = name => !!BLOOMS[name];

/** The seed heads a model carries on their own stalks, in every season but spring, drawn at the plant's own place in look.head. */
export const sculptedHeads = (name, lo = false) => HEADS[name] ? unpack(HEADS[name][lo ? 1 : 0], 0.01) : null;
export const hasSculptedHeads = name => !!HEADS[name];
/** The down a model lets go between its flowers and winter, in its own colours, drawn at the plant's own place. */
export const sculptedSeed = (name, lo = false) => SEEDS[name] ? unpack(SEEDS[name][lo ? 1 : 0], 0.01) : null;
export const hasSculptedSeed = name => !!SEEDS[name];

/** A building modelled in Blender, in its own colours; null if this look has none. smooth: it's drawn with soft shading, not in flat facets. */
const BUILDINGS = { pnwbarn, ...pnwfarm, pnwcenter };
export function sculptedBuilding(look) {
  if (!Object.hasOwn(BUILDINGS, look)) return null;
  const g = unpack(BUILDINGS[look], 0.001);
  g.userData.smooth = true;
  return g;
}

/** The rock pile (F.ROCKS) on every map, two shapes; also drawn small and flat as the heap of stones loosened soil turns up. */
export const sculptedRocks = variant => unpack(rockpile[variant % rockpile.length], 0.001);
/** One stone, about 1 each way, for the creek banks (riverbanks.js stretches, sinks and tints it). */
export const sculptedBankStone = () => unpack(bankstone, 0.001);
/** Dead wood: kind is snag, log, stump, brush or litter; every map shares them, and flora.js tints and squashes them as they rot. */
export const sculptedDeadwood = (kind, seed = 0) => unpack(deadwood[kind][seed % deadwood[kind].length], 0.001);
/** A bird's nest ('cup', 'platform'), 'chick' or 'duckling', one unit across (bird-nests.js); a nest's colours multiply its tint. */
export const sculptedNest = name => unpack(NESTS[name], 0.001);
/** One piece of a beaver dam, in its own colours: along x, crest at 0.16, sticks sloping down its +z (downstream) face. */
export const beaverDam = () => unpack(beaverdam, 0.001);
/** Something small people build (features.js), in its own colours, the same on every map. */
export const sculptedProp = name => unpack(built[name], 0.001);

function unpack([xyz, nor, rgb, tri], shade) {
  const g = new THREE.BufferGeometry();
  for (const [key, from, unit] of [['position', xyz, 1e-4], ['normal', nor, 0.01], ['color', rgb, shade]]) {
    const a = new Float32Array(tri.length * 3); // (unshared like every other tuft: geometry-index.js joins them)
    for (let i = 0; i < tri.length; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = from[tri[i] * 3 + k] * unit;
    g.setAttribute(key, new THREE.BufferAttribute(a, 3));
  }
  g.userData.ao = true;
  return g;
}

const SHRUBS = { blackberry, salalbush, oregongrape, vinemaplebush, salmonberrybush, redosier, sitkawillow, huckleberrybush, redelder, oceanspraybush, snowberrybush, nootkarose, scotchbroom }; // (never a name that is also a look.type: 'salal' would change the Amazon's and Sumatra's too)
export const isSculptedShrub = name => name in SHRUBS;

const spotsOf = ([, , , , at]) => Array.from({ length: at.length / 3 }, (_, i) => [0, 1, 2].map(k => at[i * 3 + k] * 1e-4));
/** A whole bush (a shrub's look.model), by shrub()'s lods: 0 close, 2 play zoom, 1 distant, 3 the whole valley in view.
 * userData.spots: where its flowers and berries sit, [x, y, z] each. */
export function sculptedShrub(name, seed, lod) {
  const kinds = SHRUBS[name], kind = kinds[seed % kinds.length], g = unpack(kind[[0, 2, 1, 3][lod]], 0.01);
  g.userData.spots = spotsOf(kind);
  return g;
}

/** Does this model bring its own winter wood? A deciduous one should: the same stems, bare. */
export const hasBareShrub = name => !!SHRUBS[name]?.[0][5];
/** A deciduous bush in winter, on the stems it has in leaf (give it sculptedShrub's seed), by the same lods.
 * userData.spots as in leaf: a berry that stays on hangs from the same twig end. */
export function sculptedBareShrub(name, seed, lod) {
  const kind = SHRUBS[name][seed % SHRUBS[name].length], g = unpack(kind[5][[0, 2, 1, 3][lod]], 0.01);
  g.userData.spots = spotsOf(kind);
  return g;
}

const CROWNS = { douglasfir, redcedar, hemlock };

/** A conifer's crown (shape.model in tree-shapes.js), stretched to the height its species is drawn at.
 * @param {number} level 0 close, 1 play zoom, 2 distant (and every shadow) */
export function sculptedCrown(name, seed, level, height) {
  const { height: H, under, gain, kinds } = CROWNS[name], [xyz, nor, rgb, top, below] = kinds[seed % kinds.length][level];
  const dark = under[level], n = (top.length + below.length) * 3, pos = new Float32Array(n), normal = new Float32Array(n), color = new Float32Array(n), up = height / H;
  let o = 0;
  const put = (i, flip) => {
    for (let k = 0; k < 3; k++, o++) {
      pos[o] = xyz[i * 3 + k] * 1e-4 * (k === 1 ? up : 1);
      normal[o] = nor[i * 3 + k] * 0.01 * (flip && dark < 1 && k === 1 ? -1 : 1);
      color[o] = rgb[i * 3 + k] * 0.004 * (flip ? dark : 1);
    }
  };
  for (const i of top) put(i, false);
  for (let t = 0; t < below.length; t += 3) { put(below[t], true); put(below[t + 2], true); put(below[t + 1], true); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.userData.ao = true;
  g.userData.gain = gain; // (its colours are shares of this: whoever tints the crown multiplies it in, see crownTint)
  return g;
}

const TREES = { redalder, bigleafmaple, cottonwood, oregonoak, paperbirch, oregonash };
const limb = ([x, y, z, X, Y, Z, r0, r1]) => ({ from: [x, y, z], to: [X, Y, Z], r0, r1 });

/** A whole broadleaf (shape.model in tree-shapes.js): its crown, and the trunk and limbs that carry it, with the
 * limbs climbers and perching birds use in userData as trees.js's own have them. `level` as for sculptedCrown.
 * The limbs are listed whole at every level, so the tree is stretched the same (liftTree) at all of them. */
export function sculptedTree(name, seed, level, trunkR) {
  const { gain, kinds } = TREES[name], kind = kinds[seed % kinds.length], crown = unpack(kind.crown[level], 0.004);
  crown.userData.gain = gain;
  return { crown, trunk: sculptedWood(name, kind, level, trunkR) };
}
/** The same tree in winter: the same trunk and limbs, and their twigs. */
export const sculptedBare = (name, seed, level, trunkR) => sculptedWood(name, TREES[name].kinds[seed % TREES[name].kinds.length], level, trunkR, true);
function sculptedWood(name, kind, level, trunkR, bare = false) {
  const g = unpack((bare ? kind.bare : kind.wood)[level], 0.004), fork = TREES[name].fork;
  g.userData.ao = bare; // (in leaf, treeParts darkens the trunk's foot, as for any tree)
  g.userData.canopyBranches = (bare ? [...kind.limbs, ...kind.twigs] : kind.limbs).map(limb);
  g.userData.canopyTrunks = [{ from: [0, 0, 0], to: [0, fork, 0], r0: trunkR * 1.25, r1: trunkR * 0.72 }];
  return g;
}

/** A leaf colour as a crown wants it: sculpted crowns keep their own colours within 0..1, for the
 * zoomed-out tree pictures (tree-impostors.js), and are brightened here instead. */
export const crownTint = (crown, c) => crown.userData.gain ? c.map((x, k) => x * crown.userData.gain[k]) : c;
