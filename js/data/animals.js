// Each map supplies a species builder. createAnimals compiles a catalog's wildlife and diets.
// The uppercase exports are selected-map adapters for older tools and standalone previews.
// Each species says where it can live (suit: per-tile 0..1) and what it needs across the whole
// property (req: multiplier on carrying capacity). K = sum(suit) / hr (home range), capped at max.

import { behaviorFor } from './animal-behavior.js';
import { assertAnimalSpec, assertAnimalMetadata, ContractError } from './contracts.js';
import { H, DAYS_PER_YEAR, lifeAge } from '../config.js';
import { antlerStage, coatStage, ANTLER_LOOKS } from './antler-year.js';

export const habW = obj => {
  const a = new Float32Array(13);
  for (const k in obj) a[H[k]] = obj[k];
  return a;
};
export const near = (d, n, far = 0.15) => d <= n ? 1 : far;

export const ANIMALS = [];
export const ANIMAL = {};
export const animalDef = (a, catalog) => a.passageDef || (catalog?.animals || ANIMALS)[a.sp];

// Additional diets are active only in Challenging; existing food webs retain
// their diets in every difficulty. The registry compiles fish keys once per map.
export const preyFor = (def, game) => def.prey || (game.diff.ecology ? def.challengePrey : null);
export const preyPer = (def, game) => def.prey ? def.preyPer : game.diff.ecology ? def.challengePreyPer || def.preyPer : def.preyPer;

function defineAnimal(animals, animal, a) {
  const path = `${a.mapId || 'map'}.animals.${a.key || '?'}`;
  assertAnimalSpec(a, path);
  if (Object.hasOwn(animal, a.key)) throw new ContractError(path, 'a unique species key');
  const o = Object.assign({
    minK: 1, groupSize: [1, 1], mig: 0.3, intro: null, breed: [1, 2], litter: [1, 2],
    life: 5, mature: 1, season: null, prey: null, preyPer: 5, speed: 1, max: 10,
    req: () => 1, hint: '',
  }, a);
  // fixedMax preserves the configured ceiling; strictMax additionally prevents recruitment
  // and whole litters from overshooting it (including animals still walking out).
  // the maps are larger than the original design, so there's room for more of most species
  if (!o.fixedMax) o.max = Math.round(o.max * 1.4);
  o.index = animals.length;
  animals.push(o);
  animal[o.key] = o;
  return o;
}

export const ANIMAL_GROUPS = [];

// Build one map without changing the selected-map adapters.
/** @param {import('./contracts.js').AnimalBuilder} build
 * @param {string} [mapId]
 * @returns {import('./contracts.js').AnimalCatalog} */
export function createAnimals(build, mapId) {
  const animals = [], animal = {};
  const meta = build(a => defineAnimal(animals, animal, { ...a, mapId }));
  assertAnimalMetadata(meta, animal, `${mapId || 'map'}.animalMetadata`);
  for (const a of animals) {
    a.nouns = meta.names?.[a.key];
    a.behavior = behaviorFor(a);
    a.shy = meta.shy?.[a.key] ?? 0.2;
    a.frugivore = !!meta.frugivores?.includes(a.key);
    a.fenced = !!meta.fenced?.includes(a.key);
    a.damBuilder = !!meta.damBuilders?.includes(a.key);
    a.browseRate = meta.browsers?.[a.key] || 0;
    const diet = meta.fishHunters?.[a.key];
    a.challengePrey = diet ? animals.filter(p => !p.notPrey && (p.sprite.kind === 'fish' && p.move === 'swim' || diet === 'fish-frogs' && p.sprite.kind === 'frog')).map(p => p.key) : null;
    a.challengePreyPer = a.sprite.kind === 'otter' ? 4 : 2;
  }
  return { animals, animal, animalGroups: [...meta.groups] };
}

export function selectAnimals(catalog) {
  ANIMALS.splice(0, ANIMALS.length, ...catalog.animals);
  ANIMAL_GROUPS.splice(0, ANIMAL_GROUPS.length, ...catalog.animalGroups);
  for (const key in ANIMAL) delete ANIMAL[key];
  Object.assign(ANIMAL, catalog.animal);
}

export function loadAnimals(build) {
  selectAnimals(createAnimals(build));
}

// A species can look different in some of its adults (Sumatra's flanged male orangutans, tusker
// bull elephants): sprite.male holds the overrides and sprite.maleShare how many adults wear them.
// Which ones is fixed per animal. Returns the def to draw it with.
const variants = new WeakMap();
// Each animal's sex, fixed by its id: the species' share of males where adults look different
// (antlers, manes: see isMaleVariant), otherwise half and half.
export const isMale = (def, a) => ((a.id * 7919) % 100) / 100 < (def.sprite.male ? def.sprite.maleShare ?? 0.5 : 0.5);
export const isMaleVariant = (def, a) => !!def.sprite.male && !a.juvenile && (a.age == null || a.age >= def.mature * DAYS_PER_YEAR) && isMale(def, a);
// The species drawn as its adult male, where males look different (the field guide shows this one:
// antlers, manes and bright plumage are what people recognise).
export function maleLook(def) {
  if (!def.sprite.male) return def;
  let look = variants.get(def);
  if (!look) { look = { ...def, key: def.key + ':male', sprite: { ...def.sprite, ...def.sprite.male } }; variants.set(def, look); }
  return look;
}
// day (game.day): an antlered male's rack through its year and a winter coat by the day, each
// animal on his own days (data/antler-year.js). Without a day (field guide, the sim's own measures)
// the summer coat and hard antlers.
export function drawDef(def, a, month = null, day = null) {
  const young = youngStage(def, a);
  let look = young ? stageLook(def, young, () => youngOverrides(def, young)) : isMaleVariant(def, a) ? maleLook(def) : def;
  // Without a calendar (field-guide/model previews), show breeding plumage.
  // Winter only changes drawing; the animal's sex, identity and ecology stay fixed.
  if (month != null && def.sprite.winter && !def.sprite.breedingPlumage.includes(month)) look = winterLook(def, look);
  if (day != null) {
    if (def.sprite.winterCoat) { const c = coatStage(def, a, day); if (c !== 'summer') look = stageLook(look, c, coatOverrides(def.sprite.winterCoat, look.sprite, c)); }
    if (look.sprite.antlers) { const st = antlerStage(def, a, day); if (st !== 'hard') look = stageLook(look, st, ANTLER_LOOKS[st]); }
  }
  return look;
}
const winterVariants = new WeakMap();
function winterLook(def, look) {
  let winter = winterVariants.get(look);
  if (!winter) { winter = { ...look, key: look.key + ':winter', sprite: { ...look.sprite, ...def.sprite.winter } }; winterVariants.set(look, winter); }
  return winter;
}
// A look with a stage's sprite overrides (a moulting coat, a rack in velvet), cached per look and stage.
const stageVariants = new WeakMap();
function stageLook(look, stage, overrides) {
  let byStage = stageVariants.get(look);
  if (!byStage) stageVariants.set(look, byStage = new Map());
  let v = byStage.get(stage);
  if (!v) { v = { ...look, key: look.key + ':' + stage, sprite: { ...look.sprite, ...(typeof overrides === 'function' ? overrides() : overrides) } }; byStage.set(stage, v); } // (overrides may be a function: worked out only on the first call)
  return v;
}
// The winter coat's colours, or halfway to them while moulting.
const mixHex = (a, b, t) => '#' + [0, 2, 4].map(i => Math.round(parseInt(a.slice(1 + i, 3 + i), 16) * (1 - t) + parseInt(b.slice(1 + i, 3 + i), 16) * t).toString(16).padStart(2, '0')).join('');
function coatOverrides(coat, sprite, stage) {
  const o = {};
  for (const k in coat) if (!COAT_TIMING.has(k)) o[k] = stage === 'winter' || typeof coat[k] !== 'string' || typeof sprite[k] !== 'string' ? coat[k] : mixHex(sprite[k], coat[k], 0.5);
  return o;
}
const COAT_TIMING = new Set(['on', 'off', 'spread']);
// A youngster's coat (sprite.young: { until, ...sprite overrides }; model-pass-2 s3): wild boar piglets'
// pale stripes along the back, a tapir calf's pale stripes, worn from birth to YOUNG_FADE of `until`
// (years), then a 'fading' look, the young colours halfway to the adult's (stripes halfway into the
// coat), until `until`. Drawing only; an animal without an age (field guide) is an adult.
const YOUNG_FADE = 0.6;
function youngStage(def, a) {
  const y = def.sprite.young;
  if (!y || a.age == null) return null;
  const t = lifeAge(a) / (y.until * DAYS_PER_YEAR);
  return t < YOUNG_FADE ? 'young' : t < 1 ? 'fading' : null;
}
function youngOverrides(def, stage) {
  const { until, ...o } = def.sprite.young, s = def.sprite;
  if (stage === 'fading') {
    const hex = v => typeof v === 'string' && v[0] === '#';
    for (const k in o) if (k !== 'stripes' && hex(o[k]) && hex(s[k])) o[k] = mixHex(o[k], s[k], 0.5);
    if (hex(o.stripes)) o.stripes = mixHex(o.stripes, o.color ?? s.color, 0.5); // (the stripes fade into the coat)
  }
  return o;
}
const youngLooks = def => def.sprite.young ? ['young', 'fading'].map(st => stageLook(def, st, () => youngOverrides(def, st))) : [];
// Every look drawDef can give this species (adult male, winter plumage; with day, the coats and
// racks its animals can wear over the next few days), so the drawing can prepare their models
// before the first one is needed.
export function drawLooks(def, day = null) {
  let looks = def.sprite.male ? [def, maleLook(def)] : [def];
  if (def.sprite.winter) looks = [...looks, ...looks.map(look => winterLook(def, look))];
  looks.push(...youngLooks(def));
  if (day == null || !(def.sprite.male?.antlers || def.sprite.winterCoat)) return looks;
  // (sample animals' own offsets over the next ten days)
  const out = new Set(looks);
  for (let id = 1; id <= 24; id++) for (const d of [day, day + 5, day + 10]) {
    out.add(drawDef(def, { id, age: 1e9, juvenile: false }, null, d));
    if (def.sprite.male) for (const age of [1e9, ((def.mature ?? 1) + 1) * DAYS_PER_YEAR]) {
      const male = { id: maleId(def, id), age };
      if (male.id != null) out.add(drawDef(def, male, null, d));
    }
  }
  return [...out];
}
// an id from id onward that this species draws as male
function maleId(def, id) { for (let k = id; k < id + 400; k++) if (isMale(def, { id: k })) return k; return null; }

export const one = def => def.nouns?.[0] ?? def.name;
export const many = def => def.nouns?.[1] ?? def.name + 's';
export const aOne = def => (/^[aeiou]/i.test(one(def)) ? 'an ' : 'a ') + one(def);
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
