import { dormancyProfileFor } from './animal-dormancy.js';
import { territoryProfileFor } from './animal-territories.js';
import { activityProfileFor } from './animal-activity.js';
import { fishingProfileFor } from './animal-fishing.js';
import { trait } from './animal-kinds.js';
// Behavioral guilds complement species habitat/diet data; they never change population capacity.
// Research and per-map audit: tools/animal-behavior-audit.json.
const GRAZE = new Set(['rabbit', 'capybara', 'zebra', 'wildebeest', 'gazelle', 'antelope', 'buffalo', 'warthog', 'hippo']);
const BROWSE = new Set(['deer', 'tapir', 'rhino', 'giraffe', 'elephant', 'impala']);
const INSECTS = new Set(['armadillo', 'anteater', 'pangolin', 'frog', 'newt']);
const HORNS = new Set(['deer', 'buffalo', 'impala', 'gazelle', 'antelope', 'wildebeest', 'rhino']);
// Grazers that must drink most days and walk well beyond their grazing to reach water.
const WATER_DEPENDENT = new Set(['wildebeest', 'zebra', 'buffalo', 'elephant', 'gajah', 'cattle']);
// How far an animal walks to drink (a multiple of its species' usual reach), and the
// share of its time water trips may take. With no water in reach it gets by on food and dew (decision 0013).
// Which young play-chase each other: mammals do (and many birds, though not on foot here). Frogs,
// reptiles, fish and insects don't, nor do the slow, solitary mammals whose young ride on the mother.
const NO_PLAY = new Set(['sloth', 'armadillo', 'anteater', 'pangolin', 'bat']);
// Out only after dark, in a roost by day (roostingNow in animal-activity.js): bats, flying squirrels.
const nocturnalFor = def => def.sprite.kind === 'bat' || def.key === 'flyingsquirrel';
// Climbers share out the trees, two of a kind to a tree at most, and tree squirrels come down to
// forage and bury nuts or cones on the ground (sim/climbers.js): ground is the chance at a decision
// (the `groundForage` trait, animal-kinds.js).
const climbFor = def => def.move === 'tree' ? { cap: 2, ground: trait(def, 'groundForage') ?? 0 } : null;
const playsFor = def => def.group === 'Mammals' && !NO_PLAY.has(def.sprite.kind);
// Large herbivores (decision 0033): adult mass (def.kg) and the share of feeding that is browse rather than
// grass. By default a browser-first diet is 80% browse and a grazer that also browses 30%; these are the
// species that differ (giraffe and black rhino never graze, impala and elephants switch with the season).
const BROWSE_SHARE = { giraffe: 1, rhino: 1, sumrhino: 1, tapir: 0.9, impala: 0.45, elephant: 0.5, gajah: 0.5, sambar: 0.6, elk: 0.35 };
function herbivoreFor(def, forage) {
  if (!def.kg || def.reef || def.move === 'fly' || !forage.some(f => f === 'grass' || f === 'browse')) return null;
  // (browseShare on a species' definition: its own share, for cattle and deer that differ from their kind)
  const browse = def.browseShare ?? BROWSE_SHARE[def.key] ?? (forage[0] === 'browse' ? 0.8 : forage.includes('browse') ? 0.3 : 0);
  // breaks: elephants push over and strip young trees; rubs: antlered males fray saplings
  return { kg: def.kg, browse, breaks: !!def.tramples, rubs: !!def.sprite.male?.antlers };
}
const waterProfileFor = def => WATER_DEPENDENT.has(def.key) ? { reach: 1.5, share: 0.15 } : { reach: 1, share: 0.08 };
export function behaviorFor(def) {
  const s = def.sprite, k = s.kind;
  let forage = [];
  if (GRAZE.has(k)) forage = ['grass'];
  if (BROWSE.has(k)) forage = ['browse', 'grass'];
  if (def.key === 'elk') forage = ['grass', 'browse']; // (a grazer first: elk feed out on the meadows and browse in winter)
  if (INSECTS.has(k)) forage = ['insects'];
  if (['squirrel', 'rodent', 'agouti', 'peccary', 'raccoon'].includes(k)) forage = ['fruit', 'seeds', 'insects'];
  if (k === 'bear') forage = ['fruit', 'insects'];
  if (trait(def, 'berryMeal')) forage = ['fruit']; // (a hunter that tops up on berries in season)
  if (k === 'sloth' || ['howler', 'congo', 'langur'].includes(def.key)) forage = ['leaves'];
  if (k === 'monkey' || k === 'orangutan') forage = forage.length ? forage : ['fruit'];
  let dayRoost = null;
  if (k === 'bat') {
    const fruit = s.batType === 'fruit' || s.batType === 'fox';
    forage = fruit ? ['fruit'] : ['insects'];
    dayRoost = fruit ? 'canopy' : 'cavity';
  }
  if (['bee', 'butterfly', 'hummer'].includes(k) || def.key === 'sunbird') forage = ['nectar'];
  if (s.lizard === 'iguana') forage = ['browse'];
  if (s.lizard === 'ctenosaur') forage = ['browse', 'insects'];
  if (s.lizard === 'anole') forage = ['insects'];
  if (k === 'turtle' && s.dome) forage = ['grass'];
  if (def.key === 'boxturtle') forage = ['fruit', 'insects'];
  if (def.key === 'dungbeetle') forage = ['dung'];
  if (def.key === 'boar') forage = ['seeds', 'insects', 'fruit'];
  if (def.reef) {
    const reefFood = { greenturtle: ['seagrass'], dugong: ['seagrass'], hawksbill: ['sponge'],
      idol: ['sponge'], butterfly: ['coral'], cleaner: ['cleaning'], manta: ['plankton'],
      chromis: ['plankton'], anthias: ['plankton'], clownfish: ['plankton'], tang: ['algae'], parrotfish: ['algae'],
      urchin: ['algae'], seacucumber: ['sediment'], humphead: ['starfish'] };
    forage = reefFood[def.key] || [];
  }
  let hunt = k === 'feline' ? (def.key === 'cheetah' ? 'sprint' : 'stalk')
    : ['snake', 'caiman', 'monitor'].includes(k) ? 'ambush'
    : k === 'canine' || k === 'hyena' ? 'chase' : 'pursue';
  if (def.move === 'fly') hunt = ['heron', 'crane', 'secretary'].includes(k) ? 'wade' : 'stoop';
  // Coyotes pursuing the small prey represented here hunt alone or with one companion.
  const partners = def.key === 'coyote' ? 1 : ['lion', 'hyena', 'giantotter'].includes(def.key) ? 3 : 0;
  const combat = def.domestic ? null : HORNS.has(k) ? 'horns' : k === 'giraffe' ? 'necking' : null;
  return { dayRoost, forage, herbivore: herbivoreFor(def, forage), hunt, partners, combat, plays: playsFor(def), nocturnal: nocturnalFor(def), fishing: fishingProfileFor(def), climb: climbFor(def), territory: territoryProfileFor(def), dormancy: dormancyProfileFor(def), water: waterProfileFor(def), activity: activityProfileFor(def) };
}
