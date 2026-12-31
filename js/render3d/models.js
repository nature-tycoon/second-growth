// The Blender-built models' data, 8 MB of it, downloaded as a farm needs it (0080): the land's before the farm
// opens, with the animals already on it; the map's other animals once it's playing; other maps' never.
// The game's own page asks for this (index.html, data-models). Anywhere else (node, the review pages, the
// browser checks) everything loads up front, by loadEverything below.
import { TREE_SHAPES } from './geometry/tree-shapes.js';

const each = (path, names) => Object.fromEntries(names.split(' ').map(n => [n, path(n)]));
const plant = n => `./geometry/${n}-data.js`, usual = n => `../../assets/${n}/Usual.js`;

export const TUFTS = each(plant, 'swordfern skunkcabbage lupine cattail fireweed fescue wildrye camas yarrow oregonsunshine sloughsedge bulrush reedcanary');
export const SHRUBS = { ...each(plant, 'blackberry salalbush oregongrape redosier sitkawillow redelder nootkarose'), vinemaplebush: plant('vinemaple'),
  salmonberrybush: plant('salmonberry'), huckleberrybush: plant('huckleberry'), oceanspraybush: plant('oceanspray'), snowberrybush: plant('snowberry'), scotchbroom: plant('broom') };
export const CROWNS = each(plant, 'douglasfir redcedar hemlock');
export const TREES = each(plant, 'redalder bigleafmaple cottonwood oregonoak paperbirch oregonash');
export const BUILDINGS = { ...each(plant, 'pnwbarn pnwcenter'), ...each(() => plant('pnwfarm'), 'pnwhouse pnwsilo pnwshed pnwtractor') };
const LAND = { ...TUFTS, ...SHRUBS, ...CROWNS, ...TREES, ...BUILDINGS };

// (birds and the small animals: their own module, which brings its data. The large ones' modules are the
// animal shader's too, so only their data waits.)
const ANIMALS = {
  ...each(n => `./animals/${n}.js`, 'robin thrush wren meadowlark dipper jay crow kingfisher woodpecker hawk eagle owl mallard woodduck heron hummingbird canada_goose barn_swallow'
    + ' douglas coho treefrog redlegged rough-newt garter-snake little-brown-bat sculpted-insects'),
  ...each(n => `./animals/${n}-data.js`, 'townsend brush-rabbit pond-turtle cutthroat'),
  ...each(usual, 'bear beaver bobcat coyote raccoon otter cougar'),
  'cougar-far': '../../assets/cougar/Far.js', 'cougar-clips': '../../assets/cougar/clips.js',
  elk: '../../assets/elk/models.js', blacktail: '../../assets/elk/blacktail.js',
  'doe-fold': '../../assets/elk/btcow-Usual-fold.js', 'buck-fold': '../../assets/elk/bthard-Usual-fold.js',
};
// What each kind of sculpted sprite is made of (tools/model-loading-check.mjs builds every look on every map against this)
const SCULPTS = {
  meadowSculpt: ['townsend'], brushSculpt: ['brush-rabbit'], douglasSculpt: ['douglas'], blacktail: ['blacktail', 'doe-fold', 'buck-fold'], elkSculpt: ['elk'],
  riverSculpt: ['beaver'], ripple: ['otter'], raccoonSculpt: ['raccoon'], prairieSculpt: ['coyote'], bobcatSculpt: ['bobcat'], bearSculpt: ['bear'],
  cougarSculpt: ['cougar', 'cougar-far', 'cougar-clips'], myotisSculpt: ['little-brown-bat'], chorusSculpt: ['treefrog'], redLegSculpt: ['redlegged'],
  roughSculpt: ['rough-newt'], pondSculpt: ['pond-turtle'], garterSculpt: ['garter-snake'], troutSculpt: ['cutthroat'], cohoSculpt: ['coho'], insectSculpt: ['sculpted-insects'],
};
const FILES = { ...LAND, ...ANIMALS };

const have = new Map(), coming = new Map(), failed = new Map(); // (by file: the module, its request, and retry state)

let used = null;
/** Which models a function draws from (tools/model-loading-check.mjs). */
export function recordUse(run) { const names = used = new Set(); try { run(); } finally { used = null; } return names; }

/** A model's module, already loaded; undefined for a name that isn't a model's. */
export function model(name) {
  const file = Object.hasOwn(FILES, name) ? FILES[name] : null;
  if (!file) return undefined;
  used?.add(name);
  if (!have.has(file)) throw new Error(`The model "${name}" was used before it was loaded`);
  return have.get(file);
}

// Keep a single promise through two short retries. Later requests (during
// play) back off per file, so a missing bird never stalls the other models.
async function fetchModel(file, tries) {
  for (;;) {
    try {
      const m = await import(file + (tries ? '?again=' + tries : ''));
      have.set(file, m); failed.delete(file);
      return;
    } catch (error) {
      tries++;
      if (error instanceof TypeError && tries <= 2) {
        await new Promise(resolve => setTimeout(resolve, tries === 1 ? 250 : 1000));
        continue;
      }
      failed.set(file, { tries, error, until: Date.now() + Math.min(60000, 5000 * 2 ** Math.max(0, tries - 3)) });
      coming.delete(file);
      throw error;
    }
  }
}
function load(file) {
  const failure = failed.get(file);
  if (failure && Date.now() < failure.until) return Promise.reject(failure.error);
  if (!coming.has(file)) coming.set(file, fetchModel(file, failure?.tries || 0));
  return coming.get(file);
}
function coolingDown(file) { return failed.get(file)?.until > Date.now(); }
export const waitingToRetry = def => animalModels(def).some(name => coolingDown(FILES[name]));
export const loadModels = names => Promise.all([...new Set(names.map(n => FILES[n]))].map(load));

/** The models a map's plants and buildings are drawn from. */
export function landModels({ plants, definition }) {
  const names = plants.flatMap(p => p ? [p.look.model, TREE_SHAPES[p.look.type]?.model] : []);
  return [...new Set([...names, ...Object.values(definition.look?.structures || {})])].filter(n => Object.hasOwn(LAND, n));
}

const needs = new WeakMap(); // (by sprite: asked for every animal, every frame)
/** The models one look of an animal is made of; none for one drawn in code. */
export function animalModels({ sprite }) {
  let names = needs.get(sprite);
  if (!names) {
    names = Object.keys(SCULPTS).flatMap(k => sprite[k] ? SCULPTS[k] : []);
    if (sprite.birdSculpt) names.push(sprite.birdSculpt.replace(/(Drake|Male)$/, ''));
    needs.set(sprite, names);
  }
  return names;
}

/** Can this look be drawn yet? If not, it's sent for (with per-file backoff on failure). */
export function arrived(def) {
  const names = animalModels(def);
  let ready = true;
  for (const name of names) {
    const file = FILES[name];
    if (have.has(file)) continue;
    ready = false;
    if (!coming.has(file) && !coolingDown(file)) {
      load(file).catch(error => console.warn('An animal model did not load yet', error));
    }
  }
  return ready;
}

export const asNeeded = typeof document !== 'undefined' && document.documentElement?.dataset?.models === 'as-needed' && !globalThis.sgEveryModel;
/** Everything up front, unless this is the game's own page. */
export const loadEverything = kind => asNeeded ? null : loadModels(Object.keys(kind === 'land' ? LAND : ANIMALS));
