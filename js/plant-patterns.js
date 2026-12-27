// Stable, overlapping plant communities, shared by seed mixes and their appearance.
// Habitat suitability still decides what can grow; this only groups suitable species.
import { hashStr, valueNoise } from './rng.js';

export function plantAffinity(p, x, y) {
  const salt = hashStr(p.key) % 10000;
  const scale = p.layer === 2 ? 11 : p.layer === 1 ? 6 : 4.5;
  const n = valueNoise(x + 83, y + 137, scale, salt) * 0.8
    + valueNoise(x + 227, y + 59, scale * 0.45, salt + 1) * 0.2;
  return Math.exp((n - 0.5) * 8);
}

const FORMS = {
  coneflower: 'cone', blackeyed: 'darkdaisy', sunshine: 'daisy', coreopsis: 'daisy',
  aster: 'aster', cosmos: 'daisy', tithonia: 'daisy',
  camas: 'camas', lupine: 'spike', fireweed: 'spire', cardinalflower: 'spire',
  salvia: 'spire', indigofera: 'spike', crotalaria: 'spike', kudzu: 'spike',
  yarrow: 'umbel', butterflyweed: 'umbel', swampmilkweed: 'umbel', joepye: 'umbel',
  mountainmint: 'umbel', parthenium: 'umbel', mikania: 'umbel',
  goldenrod: 'plume', phlox: 'star', sodomapple: 'star', pescaprae: 'trumpet',
  asystasia: 'trumpet', honeysuckle: 'trumpet',
  beebalm: 'crown', mimosa: 'puff', dormilona: 'puff', fireball: 'globe',
  skunk: 'spathe', heliconia: 'claw', costus: 'cone', calathea: 'spathe',
  bluelily: 'waterlily', waterlily: 'waterlily', lotus: 'waterlily', hyacinth: 'camas',
  // (Sussex: told apart by their heads, all on the plain two-stem leaves, so no extra draw calls: flora.js STAR_LEAVES)
  oxeye: 'daisy', fleabane: 'daisy', knapweed: 'crown', thistle: 'puff', balsam: 'trumpet', rattle: 'trumpet',
};
export function flowerForm(p) {
  if (!p.look.flower) return null;
  if (FORMS[p.key]) return FORMS[p.key];
  return ['forb', 'tallforb'].includes(p.look.type) ? 'star' : null;
}

// Fruit drawn close up (render3d/botanical.js fruitHead): shrubs bear berry clusters unless
// listed; trees only show fruit where their look says so (hangFruit).
const FRUITS = {
  blackberry: 'drupelets', salmonberry: 'drupelets', elderberry: 'umbel', beautyberry: 'whorl',
  rose: 'hips', cacao: 'pod', pricklypear: 'tuna', seagrape: 'grape', rattan: 'grape', oregongrape: 'grape',
  durian: 'spiky', terap: 'spiky', rambutan: 'hairy', mangosteen: 'capped', cempedak: 'oblong',
  petai: 'pods', jengkol: 'pods', fig: 'figs', jicaro: 'gourd', inga: 'pods', acai: 'grape',
  elder: 'umbel', dogrose: 'hips', // (Sussex)
};

export function fruitForm(p) {
  if (!p.look.berry) return null;
  return p.look.fruitHead || FRUITS[p.key] || (p.layer === 1 ? 'berries' : null);
}

// Trees that show real blossom heads round the crown in bloom (render3d/flora.js); the rest
// show their flowers as a crown tint.
const TREE_BLOSSOMS = {
  dogwood: 'star', redbud: 'star', magnolia: 'waterlily', ipe: 'trumpet', cortes: 'trumpet', macuelizo: 'trumpet',
  crepemyrtle: 'plume', genizaro: 'puff', sausage: 'pendant',
};
export function treeBlossomForm(p) { return p.look.flower ? TREE_BLOSSOMS[p.key] || null : null; }

export function grassForm(p) {
  return p.key === 'redoat' ? 'savannagrass' : p.key === 'sporobolus' ? 'dropseed'
    : p.key === 'papyrus' ? 'papyrus' : p.look.type;
}
