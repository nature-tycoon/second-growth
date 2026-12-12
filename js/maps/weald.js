// Map: Sussex, an old dairy farm in the Low Weald of West Sussex, England, as it was in 2001.
// Seventeen years of intensive farming on heavy Weald clay had lost money every year, so the dairy herd
// and the machinery were sold. Following Frans Vera's ideas about how Europe's wild herds once shaped
// its landscapes, the internal fences came out and free-roaming longhorn cattle, Exmoor ponies,
// Tamworth pigs and fallow and red deer were let loose to do what aurochs, tarpan, wild boar and elk
// once did. Thorny scrub came up through the old fields, oaks grew up inside it, and nightingales,
// turtle doves, purple emperors, peregrines and white storks came back. The facts and numbers in the
// map's texts are real results from rewilding in Sussex (decision 0061); the estate is made up (Ashdell Estate), after no real one.
//
// What's this map's own: free-roaming herds you release from the Wildlife tab (and Tauros cattle and
// bison, which the Sussex rewilding hasn't got), pigs that root the turf open for seed to land in
// (sim/rooting.js), an autumn cull that keeps the herds below what the land can feed and sells the
// meat, rent from the old farm buildings, and goals that follow real results. The thorn-nursery idea
// itself is the game's own herbivory model (decision 0033): thorny shrubs shelter the young trees
// growing up in them.

import buildWealdPlants from '../data/plants-weald.js';
import buildWealdAnimals from '../data/animals-weald.js';
import { generateWeald, wealdBorderCell, streamX, FIELDS } from './weald-world.js';
import { FIRST_GOAL, culvertExists, pop, speciesPresent } from '../sim/goals.js';
import { T, F, H } from '../config.js';
import { moment, momentFree } from '../sim/moments.js';
import { rootGround, rootedTiles } from '../sim/rooting.js';
import { one, many } from '../data/animals.js';

const st = (g, k) => g.world.stats?.[k] || 0;
const invPct = g => (g.cache.score?.invFrac ?? 1) * 100;
// the count at the start of the game, remembered the first time a goal asks
const start = (g, k, now) => { const f = g.flags.startCounts || (g.flags.startCounts = {}); if (f[k] == null) f[k] = now; return f[k]; };
const fencesGone = g => Math.max(0, start(g, 'fence', st(g, 'fences')) - st(g, 'fences'));
const pct = (g, k) => st(g, 'land') ? Math.round(100 * st(g, k) / st(g, 'land')) : 0;
const mosaic = g => [pct(g, 'grassland'), pct(g, 'scrub'), pct(g, 'woodland')];
const mosaicOk = g => { const [a, b, c] = mosaic(g); return a >= 25 && a <= 60 && b >= 15 && b <= 45 && c >= 10 && c <= 40; };
const herdHere = g => ['longhorn', 'pony', 'tamworth'].filter(k => pop(g, k) > 0).length;
const beaverDams = g => { const w = g.world; let n = 0; for (let i = 0; i < w.n; i++) if (w.feature[i] === F.DAM && !(w.marks[i] & 4)) n++; return n; };

// The herds and deer the estate culls each autumn, and what a head fetches as free-range meat (one
// Sussex rewilding sells about 75 tonnes a year of it). Ponies aren't eaten; the spare ones go to
// other rewilding projects.
const CULL = { longhorn: 1500, tauros: 1700, tamworth: 350, pony: 300, fallow: 140, reddeer: 260 };
const KEEP = 0.8;   // a full herd is taken back this far below what the land can carry, so it isn't grazed bare
const RENT = { barn: 220, house: 160, silo: 40, shed: 90 }; // a month: the old farm buildings are let as workshops and offices

const GOALS = [
  FIRST_GOAL,
  { key: 'fences', name: 'Take the fences out', reward: 1500,
    desc: 'Pull out 150 tiles of internal field fence (Remove → Demolish). Out go the internal fences, so the animals can roam the whole farm, as in the Sussex rewilding of 2001. Keep the boundary fence: it holds the herds in.',
    check: g => fencesGone(g) >= 150, prog: g => `${Math.min(150, fencesGone(g))} / 150 removed` },
  { key: 'plough', name: 'The plough stops', reward: 2000,
    desc: 'Let 600 tiles of the old arable fields turn to grassland or scrub. Most of the land will come back on its own; sowing Weald meadow seed on the worst clay speeds it up.',
    check: g => st(g, 'arableBack') >= 600, prog: g => `${Math.min(600, st(g, 'arableBack')).toLocaleString()} / 600 tiles` },
  { key: 'herd', name: 'The free-roaming herd', reward: 3000,
    desc: 'Release longhorn cattle, Exmoor ponies and Tamworth pigs (Wildlife tab). Each feeds differently: cattle graze and browse, ponies crop grass short, pigs root the turf open. Together they make the patchwork that nothing else can.',
    check: g => herdHere(g) >= 3, prog: g => `${herdHere(g)} / 3 kinds released` },
  { key: 'culvert', name: 'Free the stream', reward: 2000,
    desc: 'Take out the culvert where the track crosses the stream. In 2012 the Environment Agency took weirs out of the Adur beside a Sussex rewilding, and sea trout were back within a year.',
    check: g => !culvertExists(g.world), prog: g => culvertExists(g.world) ? 'Culvert still in place' : 'Done' },
  { key: 'deer', name: 'Deer on the move', reward: 3000,
    desc: 'Bring fallow and red deer onto the estate. Rewilders in Sussex brought fallow in from an old deer park. Deer browse more than cattle, so they hold the scrub back from the open glades.',
    check: g => pop(g, 'fallow') > 0 && pop(g, 'reddeer') > 0, prog: g => `${pop(g, 'fallow') ? 'Fallow here' : 'No fallow'}, ${pop(g, 'reddeer') ? 'red deer here' : 'no red deer'}` },
  { key: 'balsam', name: 'Beat the balsam', reward: 2500,
    desc: 'Get invasive plants below half a percent of the land. Himalayan balsam smothers the stream and riverbanks; pull it before it seeds in late summer.',
    check: g => invPct(g) < 0.5, prog: g => `${invPct(g).toFixed(1)}% invasive` },
  { key: 'scrub', name: 'Thorny nurseries', reward: 4000,
    desc: 'Grow 600 tiles of thicket: scrub in blocks, not lines of hedge. Blackthorn suckers outwards, birds drop hawthorn and rose seed in the grass, and the grazers keep it open at the edges. Scrub was the missing habitat of lowland England.',
    check: g => st(g, 'thicket') >= 600, prog: g => `${Math.min(600, st(g, 'thicket')).toLocaleString()} / 600 tiles of thicket` },
  { key: 'oaks', name: 'Oaks in the thorns', reward: 5000,
    desc: 'Get 25 young oaks growing up inside thorny scrub, where the grazers can\'t reach them. Jays bury the acorns; the thorns keep the deer and cattle off. This is how the wood-pastures of Europe renewed themselves, and why there are oaks centuries old standing in the hedges.',
    check: g => st(g, 'oakNursery') >= 25, prog: g => `${Math.min(25, st(g, 'oakNursery'))} / 25 young oaks in thorn` },
  { key: 'nightingale', name: 'Nightingales', reward: 4000,
    desc: 'Have 6 nightingales singing on the estate in spring. They nest deep in big thorn thickets. A Sussex rewilding went from one territory in 2005 to 62 singing males in 2025.',
    check: g => pop(g, 'nightingale') >= 6, prog: g => `${pop(g, 'nightingale')} / 6 here` },
  { key: 'turtledove', name: 'Turtle doves', reward: 5000,
    desc: 'Turtle doves breed on the estate. Britain has lost 98% of them; they need tall thorn to nest in, water, and seed from bare, disturbed ground like the soil the pigs root up.',
    check: g => pop(g, 'turtledove') > 0, prog: g => `${pop(g, 'turtledove')} here` },
  { key: 'emperor', name: 'His Majesty', reward: 5000,
    desc: 'Purple emperors fly here. Their caterpillars eat only sallow, which seeds into bare ground; the adults hold court high in the oaks. A Sussex rewilding now has the biggest colony in Britain.',
    check: g => pop(g, 'emperor') > 0, prog: g => `${pop(g, 'emperor')} here` },
  { key: 'beavers', name: 'The engineers return', reward: 4000,
    desc: 'Release beavers (Wildlife tab) and let them dam the stream. Beavers came back to a Sussex rewilding in 2020. Their ponds hold back floodwater on the clay and fill with dragonflies.',
    check: g => beaverDams(g) > 0, prog: g => pop(g, 'beaver') ? `${pop(g, 'beaver')} beavers, ${beaverDams(g)} dam${beaverDams(g) === 1 ? '' : 's'}` : 'No beavers yet' },
  { key: 'storks', name: 'Storks on the oaks', reward: 6000,
    desc: 'White storks raise young here. In 2020 a pair on rewilded land in Sussex hatched the first wild white storks in Britain for over 600 years. They nest on big old oaks and feed on wet, insect-rich grassland.',
    check: g => !!g.flags.storkChicks, prog: g => pop(g, 'stork') ? `${pop(g, 'stork')} storks, no chicks yet` : 'No storks yet' },
  { key: 'mosaic', name: 'A shifting mosaic', reward: 6000,
    desc: 'Hold the land as a patchwork: a quarter to 60% grassland, 15 to 45% scrub, and 10 to 40% woodland, all at once. Too few grazers and scrub closes over everything; too many and nothing grows up.',
    check: mosaicOk, prog: g => { const [a, b, c] = mosaic(g); return `${a}% grassland, ${b}% scrub, ${c}% wood`; } },
  { key: 'meat', name: 'Free-range meat', reward: 3000,
    desc: 'Earn $3,000 from one autumn\'s cull. With no wolves left, the herds are culled each autumn to keep them below what the land can feed; the meat is sold, and it pays for the rewilding.',
    check: g => (g.flags.bestCull || 0) >= 3000, prog: g => `Best autumn: $${(g.flags.bestCull || 0).toLocaleString()} / $3,000` },
  { key: 'species25', name: 'Wild Sussex', reward: 6000,
    desc: 'Have 25 animal species living here at once.',
    check: g => speciesPresent(g) >= 25, prog: g => `${speciesPresent(g)} / 25 species` },
  { key: 'score', name: 'Thriving', reward: 12000,
    desc: 'Reach an ecosystem health score of 75.',
    check: g => (g.cache.score?.total ?? 0) >= 75, prog: g => `${Math.round(g.cache.score?.total ?? 0)} / 75` },
];

// ------------------------------------------------------------------ the estate's own counts
const ARABLE = FIELDS.filter(f => f[4]);
const thornyIds = new WeakMap();
function thorns(cat) {
  let t = thornyIds.get(cat);
  if (!t) { t = new Uint8Array(cat.plants.length); cat.plants.forEach((p, k) => { if (p?.thorny) t[k] = 1; }); thornyIds.set(cat, t); }
  return t;
}
function estateStats(w, s) {
  const cat = w.catalog, thorny = thorns(cat), oak = cat.plant.oak?.id, sallow = cat.plant.sallow?.id, W = w.w;
  const shrubby = new Uint8Array(w.n);
  const wooded = new Uint8Array(w.n);
  for (let i = 0; i < w.n; i++) {
    const h = w.habitat[i];
    if (h === H.SHRUB || (h === H.RIPARIAN && !w.tree[i])) shrubby[i] = 1;
    else if (h === H.YOUNG_FOREST || h === H.MATURE_FOREST || (h === H.RIPARIAN && w.tree[i])) wooded[i] = 1;
  }
  let thicket = 0, woodCore = 0;
  let fences = 0, scrub = 0, sallows = 0, oaks = 0, oakNursery = 0, arableBack = 0, grassland = 0, woodland = 0;
  for (let i = 0; i < w.n; i++) {
    const h = w.habitat[i];
    if (w.feature[i] === F.FENCE) fences++;
    if (shrubby[i]) {
      scrub++;
      // a thicket: scrub with scrub on most sides, not a one-tile hedge line
      const x = i % W, y = (i / W) | 0; let k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.inb(x + dx, y + dy) && shrubby[w.idx(x + dx, y + dy)]) k++;
      if (k >= 5) thicket++;
    }
    if (h === H.MEADOW || h === H.FARM) grassland++;
    if (wooded[i]) {
      woodland++;
      // the inside of a block of wood: wood all round, not a hedgerow line or a copse's edge (the pine
      // martens' need: animals-weald.js)
      const x = i % W, y = (i / W) | 0; let k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.inb(x + dx, y + dy) && wooded[w.idx(x + dx, y + dy)]) k++;
      if (k >= 8) woodCore++;
    }
    if (sallow && w.shrub[i] === sallow && w.shrubG[i] > 0.4) sallows++;
    if (oak && w.tree[i] === oak) {
      if (w.treeG[i] > 0.6) oaks++;
      else if (w.treeG[i] > 0.15) { // (an established sapling, past the seedling stage)
        // a young oak with thorns on its tile or all round it
        const x = i % W, y = (i / W) | 0;
        let armed = thorny[w.shrub[i]] && w.shrubG[i] > 0.3;
        for (let dy = -1; dy <= 1 && !armed; dy++) for (let dx = -1; dx <= 1 && !armed; dx++) {
          if (!w.inb(x + dx, y + dy)) continue;
          const j = w.idx(x + dx, y + dy);
          if (thorny[w.shrub[j]] && w.shrubG[j] > 0.4) armed = true;
        }
        if (armed) oakNursery++;
      }
    }
  }
  for (const [x0, y0, x1, y1] of ARABLE) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = w.habitat[w.idx(x, y)];
    if (h === H.MEADOW || h === H.SHRUB || h === H.YOUNG_FOREST || h === H.MATURE_FOREST || h === H.RIPARIAN) arableBack++;
  }
  Object.assign(s, { fences, scrub, thicket, sallow: sallows, oaks, oakNursery, arableBack, grassland, woodland, woodCore, rooted: rootedTiles(w), herd: w.herdCount || 0 });
}

// ------------------------------------------------------------------ the estate's year
function estateDaily(g) {
  const w = g.world, W = g.wildlife, cat = g.catalog;
  // the herds root, graze and trample; the pigs turn the turf over
  if (rootGround(g) && !g.flags.rootHint) {
    g.flags.rootHint = true;
    const pig = W.agents.find(a => cat.animals[a.sp]?.roots);
    g.notify('The Tamworths are rooting. Where they turn the turf over looking for worms and roots, the bare soil is a seedbed: sallow, thistle and wildflowers come up in it, and turtle doves feed on the seeds.', 'info', pig);
  }
  let herd = 0;
  for (const k of ['longhorn', 'pony', 'tamworth', 'tauros', 'fallow', 'reddeer', 'bison']) herd += pop(g, k);
  w.herdCount = herd;

  // The farm buildings let as workshops and offices: a month's rent from each one still standing.
  if (g.day % 10 === 0) {
    let rent = 0;
    for (const s of w.structures) if (s && RENT[s.type]) rent += RENT[s.type];
    if (rent) g.earn(rent, 'lets');
    if (!g.flags.rentHint && g.day >= 20 && rent) {
      g.flags.rentHint = true;
      g.notify(`The old dairy buildings are let as workshops and offices: $${rent.toLocaleString()} a month. Many rewilding farms do the same. Bats and barn owls like them too.`, 'info');
    }
  }

  // The autumn cull (November): each herd held to KEEP of what the land can carry, the meat sold.
  if (g.month === 8 && g.day % 10 === 5) {
    let total = 0; const parts = [];
    for (const [k, price] of Object.entries(CULL)) {
      const def = cat.animal[k]; if (!def) continue;
      // (only a herd that has filled what the land can carry, and never below a breeding group)
      const s = W.state[def.index], keep = Math.max(4, Math.floor((s.K || 0) * KEEP));
      if (s.pop < Math.floor(s.K || 0) || s.pop <= keep) continue;
      // the oldest go first, never the last breeding animals
      const mine = W.agents.filter(a => a.sp === def.index && !a.leaving && !a.juvenile).sort((a, b) => (b.age || 0) - (a.age || 0));
      let n = Math.min(s.pop - keep, Math.max(0, mine.length - 2));
      if (n <= 0) continue;
      for (const a of mine.slice(0, n)) W.remove(a, 'cull');
      total += n * price; parts.push(`${n} ${n === 1 ? one(def) : many(def)}`);
    }
    if (total) {
      g.earn(total, 'meat');
      g.flags.bestCull = Math.max(g.flags.bestCull || 0, total);
      g.notify(`The autumn cull: ${parts.join(', ')} taken off to keep the herds below what the land can feed. The farm sold it as free-range meat for $${total.toLocaleString()}. With no wolves, this is the predator's job.`, 'info');
    }
  }

  // Keystone moments.
  const done = g.flags.moments || {};
  const first = (k, test) => W.agents.find(a => cat.animals[a.sp]?.key === k && !a.leaving && (!test || test(a)));
  if (momentFree(g)) {
    // a young oak through the top of its thorn bush
    if (done.thornNursery == null && st(g, 'oakNursery') >= 3) {
      const oak = cat.plant.oak.id;
      for (let i = 0; i < w.n; i++) if (w.tree[i] === oak && w.treeG[i] > 0.3 && w.treeG[i] < 0.7 && w.shrub[i] && cat.plants[w.shrub[i]]?.thorny) {
        moment(g, 'thornNursery', { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5 }); break;
      }
    }
    const ng = done.nightingale == null && [1, 2].includes(g.month) && first('nightingale');
    if (ng) moment(g, 'nightingale', ng);
    const em = done.emperor == null && first('emperor');
    if (em) moment(g, 'emperor', em);
    const td = done.turtledove == null && first('turtledove');
    if (td) moment(g, 'turtledove', td);
  }
  // white stork chicks: young storks born here (a release brings only adults)
  if (!g.flags.storkChicks) {
    const chick = first('stork', a => a.juvenile);
    if (chick) { g.flags.storkChicks = g.day; moment(g, 'storkChicks', chick); }
  }
}

const MOMENTS = {
  thornNursery: {
    title: 'An oak in the thorns',
    text: 'A young oak is pushing up through the top of a blackthorn thicket. A jay buried the acorn here; the thorns kept the deer, cattle and ponies off it while it grew. In a few decades its shade will kill the thorn that sheltered it, and it will stand alone in the grass, the way the old oaks in the hedges once began. "The thorn is the mother of the oak."',
  },
  nightingale: {
    title: 'The nightingale sings',
    text: 'Back from West Africa, a nightingale is singing from deep inside the thorn scrub, all day and through the night: rich, liquid phrases, whistles and throbbing trills, over two hundred different ones. Nightingales were vanishing from Britain. They need thickets just like these, big and dense, opened up at the edges by the grazers.',
    night: true,
  },
  emperor: {
    title: 'His Majesty comes down',
    text: 'A purple emperor has come down from the oak canopy to drink salts from the ground, flashing iridescent purple as it turns in the sun. Its caterpillars fed on the sallow that seeded into ground the pigs rooted and the plough left bare. Collectors once lured them down with rotting meat; here they come down to the cowpats.',
  },
  turtledove: {
    title: 'The turtle dove purrs',
    text: 'A turtle dove has flown in from Africa and is purring from a tall hawthorn: the sound of an English summer, almost gone now. It found everything it needs here: thorny scrub to nest in, water to drink, and seeds on the bare soil the pigs have rooted up.',
  },
  storkChicks: {
    title: 'Stork chicks on the oak',
    text: 'The white storks have raised chicks in their nest on top of an old oak. For six hundred years no stork had hatched wild in Britain; the last pair on record nested on St Giles\' Cathedral in Edinburgh in 1416. In August the young will fly to Africa, and in a few years they will come back to nest here.',
  },
};

export default {
  id: 'weald',
  name: 'Sussex',
  farm: 'Ashdell Estate',
  income: ['meat', 'lets'], // (its own money rows: see the money panel)
  incomeNames: { meat: 'Free-range meat (the autumn cull)', lets: 'Rent from the old farm buildings' },
  region: 'West Sussex, England',
  blurb: 'A failing dairy farm on heavy Weald clay by the River Adur, where free-roaming longhorns, ponies, pigs and deer are let loose to do the rewilding. Bring back the nightingales, turtle doves, purple emperors and white storks.',
  image: 'assets/maps/weald.jpg',
  pinLabel: 'n',
  lat: 51.35, lon: -0.2, // (nudged north of the real site, 51.0N: at this scale the tip must land clearly on land)
  plants: buildWealdPlants,
  animals: buildWealdAnimals,
  goals: GOALS,
  moments: MOMENTS,
  generate: generateWeald,
  borderCell: wealdBorderCell,
  northCreek: streamX, // (its stream carried on through the drawn land beyond the north fence, outsideCreek)
  stats: estateStats,
  daily: estateDaily,
  stones: 0.01, // (heavy clay: hardly a stone in it, the odd lump of Horsham stone)
  clay: 1, // how well the soil holds standing water through the wet months (0034 wallows): heavy Weald clay, waterlogged all winter
  startView: { x: 60, y: 46, zoom: 0.3 }, // the old dairy and its fields, the stream and the Adur
  startWildlife: [['rabbit', 6, 32, 44, 5], ['woodpigeon', 6, 60, 20, 10], ['buzzard', 1, 100, 12, 6], ['roedeer', 2, 104, 18, 5], ['fox', 1, 18, 72, 6],
    ['mallard', 2, 96, 12, 3], ['heron', 1, 66, 72, 4], ['vole', 6, 60, 76, 10], ['jay', 2, 106, 6, 5], ['woodpecker', 1, 108, 8, 5],
    ['toad', 3, 22, 40, 3], ['roach', 4, 96, 10, 2], ['badger', 2, 104, 10, 4]],
  startText: 'Spring, 2001. The dairy herd has been sold and the machinery auctioned. The fields lie bare after the last ploughing, the hedges are flailed into boxes, and the stream runs straight and brown to the Adur. A buzzard mews over Big Field. There are no nightingales.',
  story: `<p><b>Ashdell Estate, 2001.</b> For seventeen years this estate was farmed on heavy Weald clay, as hard as any: dairy, arable, the best machinery. It lost money every year. The clay sets like concrete in summer and turns to porridge in winter. So the owners sold the herd and stopped. Instead of planting a wood or tending a nature reserve, they will let nature lead, with free-roaming animals standing in for the great herds that shaped Europe before people: the aurochs, the wild horse, the wild boar, the elk and the bison. This is one corner of the estate, by the River Adur. No one knows yet what it will become.</p>`,
  rules: [
    'This is rewilding, not restoration. You don\'t decide what grows where. <b>You release the animals, take out what holds nature back, and let the land find its own way.</b> Wildlife comes in from the rest of the estate and the countryside when there is room for it.',
    '<b>The herd does the work.</b> Release longhorn cattle, Exmoor ponies and Tamworth pigs, and fallow and red deer, from the Wildlife tab. Cattle and ponies graze; deer browse; pigs root the turf open. Grazing keeps glades open; browsing holds scrub back at its edges; rooting makes seedbeds.',
    '<b>Thorns are the mother of the oak.</b> Blackthorn, hawthorn, dog rose and bramble are armed: grazers can\'t get in, so young oaks, maples and crab apples grow up safely inside. In time the trees shade the thorns out, and grazers open new glades. Scrub, grassland and wood keep shifting.',
    '<b>No predators.</b> Wolves, lynx and bears are long gone from England, so the herds would grow until they ate the land bare. Every November the estate culls them back below what the land can feed, and sells the meat. That is income, and it keeps the balance.',
    '<b>Heavy clay.</b> It is waterlogged all winter and cracks in summer. It recovers slowly, but rooting, trampling and dung bring the life back into it. The plough wore it out; the grass and the dung beetles will rebuild it.',
    '<b>The estate pays its way.</b> Rent from the old dairy buildings, the meat from the cull, safari and camping visitors, and a Countryside Stewardship grant.',
    '<b>Go bigger.</b> Tauros cattle (bred to bring back the aurochs) and European bison aren\'t part of the Sussex rewilding that inspired this land, though bison are hoped for one day. You can try them here.',
  ],
  firstYear: [
    '<b>Take out the internal fences</b> (Remove → Demolish) so the herds can roam everywhere. Leave the boundary fence.',
    'Release <b>longhorn cattle</b> and <b>Exmoor ponies</b>, then <b>Tamworth pigs</b> and <b>fallow deer</b> (Wildlife tab).',
    '<b>Pull the Himalayan balsam</b> on the stream and the riverbank before it seeds in late summer.',
    'Sow <b>Weald meadow seed</b> on the worst of the arable clay, and plant a little <b>thorn scrub</b> to get the nurseries going. Then watch.',
  ],
  toolText: {
    pull: { icon: { plant: 'balsam' }, desc: 'Pull Himalayan balsam. Native plants are left alone. Do it before the seed pods burst in August.' },
    demolish: { desc: 'Take out fences, old buildings, the track, the culvert, or habitat features you placed. Natural snags, logs and stumps stay. Keep the boundary fence: it holds the herds in.' },
    clear: { desc: 'Strip a tile back to bare clay, whatever is on it. The pigs do this for free.' },
  },
  structureNames: { house: "Dairyman's cottage", barn: 'Milking parlour', silo: 'Silage tower', shed: 'Machinery shed', tractor: 'Abandoned plough', parking: 'Safari car park', center: 'Visitor centre' },
  habitatNames: {
    FARM: 'Ryegrass ley and arable', INVASIVE: 'Himalayan balsam', MEADOW: 'Native grassland', SHRUB: 'Thorn scrub', YOUNG_FOREST: 'Young wood',
    MATURE_FOREST: 'Old oak wood', RIPARIAN: 'Wet woodland and sallow', MARSH: 'Wet meadow and reed', POND: 'Pond', CREEK: 'Stream', RIVER: 'River Adur', BARE: 'Bare clay',
  },
  terrainNames: { PASTURE: 'Old dairy ley', FIELD: 'Ploughed clay', SOIL: 'Bare or rooted soil', MUD: 'Poached mud', ROAD: 'Farm track', DUFF: 'Woodland floor', RIVER: 'River Adur', CREEK: 'Stream' },

  // Grazing pressure (sim/grazing.js, 0033): full strength. The herds' pressure on seedlings in the
  // open grass is the whole point; the thorns are what lets trees through it.
  grazing: 1,
  recruitment: { cndd: 0.3 },
  disturbance: {
    // the Great Storm of October 1987 flattened 15 million trees in southern England
    storms: [{ name: 'An autumn gale', months: [7, 8, 9, 10], perYear: 0.6, patch: [6, 400], severity: 0.7 }],
    pathogen: { host: ['ash'], perYear: 1, spread: 0.05, kill: 0.15,
      news: 'Ash dieback. A fungus from Asia, Hymenoscyphus fraxineus, has reached the ash trees here. It kills most of the ash it infects over a few years, spreading on the wind from tree to tree; a few trees resist it. The dead ash become standing deadwood for woodpeckers, bats and beetles, and oak, field maple and hornbeam fill the gaps.',
      note: 'Ash dieback is killing the ash trees here. Oak, field maple and hornbeam will fill the gaps.' },
  },
  climate: {
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
    rain: [0.35, 0.32, 0.3, 0.28, 0.25, 0.3, 0.33, 0.45, 0.5, 0.5, 0.5, 0.42],
    growth: [0.5, 0.85, 1.0, 1.0, 0.85, 0.75, 0.7, 0.45, 0.15, 0.05, 0.05, 0.2],
    spread: [0.3, 0.6, 0.9, 1.0, 1.1, 1.2, 1.2, 0.9, 0.4, 0.05, 0.05, 0.1],
    // heavy clay: waterlogged in winter, baked and cracked by late summer
    moist: [0.08, 0.03, -0.02, -0.08, -0.15, -0.15, -0.06, 0.06, 0.12, 0.14, 0.14, 0.12],
    snow: { months: [10, 11], chance: () => 0.12 },
    fireMonths: [4, 5], fireRate: 0.3, crownFires: false,
    floodMonths: [8, 9, 10, 11],
    tips: [
      'Spring: blackthorn blossom in March, then the nightingales, cuckoos and turtle doves arrive from Africa. Hares box in the fields.',
      'Summer: the clay bakes hard. Purple emperors fly in July, and the storks feed their chicks on the wet meadows.',
      'Autumn: the fallow and red deer rut, jays bury acorns, and the herds are culled back for the winter.',
      'Winter: the clay floods and the Adur spills over its meadows. The pigs root hardest now, and the ponies strip bark.',
    ],
    fireCause: ['A barbecue on the footpath', 'A spark from the A24'],
  },
  // seeds drifting in from each side
  seedRain: {
    N: ['oak', 'hornbeam', 'hazel', 'bramble', 'blackthorn', 'hawthorn', 'yorkshirefog', 'bent', 'knapweed'],
    E: ['oak', 'hornbeam', 'birch', 'hazel', 'sallow', 'blackthorn', 'dogrose', 'bluebell', 'buttercup'],
    W: ['ryegrass', 'thistle', 'ragwort', 'bramble'],
    S: ['balsam', 'balsam', 'alder', 'crackwillow', 'rush', 'meadowsweet', 'sallow'],
  },
  forestRain: { N: 0.003, E: 0.004 },
  regionalRain: 2, // (the rest of the estate, rewilding all round this corner, seeds it from every side)
  windSeeds: ['sallow', 'sallow', 'birch', 'thistle', 'ragwort', 'ash', 'fleabane'],
  berrySeeds: ['hawthorn', 'blackthorn', 'dogrose', 'bramble', 'elder', 'holly', 'crab', 'guelder', 'dogwood'],
  floodSeeds: ['crackwillow', 'alder', 'sallow', 'balsam', 'rush', 'meadowsweet'],
  burnSeeds: ['thistle', 'ragwort', 'bent', 'yorkshirefog'],

  text: {
    edges: { N: 'the rest of the estate to the north', E: 'the woods to the east', S: 'the River Adur', W: 'the A24 to the west' },
    creekFish: 'sea trout', culvertBlocks: 'sea trout and eels', fenceBlocks: 'the herds and deer',
    flood: 'The Adur is in flood!',
    floodOut: 'Silt spreads over the meadows, and sallow, alder and willow seed come up in it. The floods were always part of this valley.',
    fireOutRain: 'The rain put it out. The grass will be green again in weeks.',
    fireOut: 'Grass fires on the clay burn out fast; the thorns resprout from their roots.',
    crownOut: 'The scorched trees will stand as deadwood for woodpeckers and beetles.',
  },
  look: {
    // morning valley mist: the chance a morning has it, by season (0065, valley-mist.js): often, above all in autumn: the Weald's clay vales and river meadows
    morningMist: [0.35, 0.12, 0.55, 0.45],
    skyHaze: 0.32, // the clear-day sky at eye level: soft, damp southern-English air (0..1, see SKY_DEEP in scene.js)
    grade: { gain: [0.995, 1.0, 1.01], lift: [0.002, 0.002, 0.003], sat: 1.04, contrast: 1.08 },
    pasture: ['#8db45a', '#93ad56', '#a6a35c', '#83916a'],
    soil: [0.6, 0.52, 0.4], mud: [0.46, 0.41, 0.33], // (Weald clay: grey-yellow-brown)
    borderMoss: [0.46, 0.52, 0.34],
    water: { pond: [0.33, 0.43, 0.38, 0.86], creek: [0.36, 0.46, 0.4, 0.8], river: [0.32, 0.42, 0.4, 0.88], marsh: [0.42, 0.52, 0.42, 0.55] },
    light: [
      { sun: 0xfff4e0, sunI: 2.55, sky: 0xe2eaf4, ground: 0x4a7a4c, hemiI: 1.18 },
      { sun: 0xfff0d8, sunI: 2.85, sky: 0xeaeef6, ground: 0x4d7a4a, hemiI: 1.2 },
      { sun: 0xffe8c8, sunI: 2.5, sky: 0xece6de, ground: 0x4a7044, hemiI: 1.12 },
      { sun: 0xeaeef8, sunI: 2.2, sky: 0xdce2ea, ground: 0x525e52, hemiI: 1.16 },
    ],
    ambience: {
      // bees and butterflies at the flowers (pollinators.js): peacock, brimstone, buff-tailed bumblebee
      // (peacock: rusty red, a big eye on each wing, near-black underneath like a dead leaf)
      pollinators: [{ sprite: { kind: 'butterfly', size: 9, show: 1, wings: 'eyed', color: '#a8302a', vein: '#3a2622', edge: 0.05,
        eyes: [{ at: [0.41, 0.73], r: 0.15, rings: ['#e4d4a0', '#5a62b4', '#161212'] }, { at: [-0.15, 0.56], r: 0.17, rings: ['#b4aca2', '#161414', '#3a58c4'] }],
        under: '#2a2320', underBand: null, underVein: '#161210' }, w: 2 },
        { sprite: { kind: 'butterfly', size: 9, show: 1, plain: true, color: '#f0e46a', vein: '#a8a040', edge: 0.03 }, w: 2 },
        { sprite: { kind: 'bee', size: 5, color: '#e8b82a', band: '#c89a1c', tailTip: '#ece4cc', dark: '#1a1612', show: 1.32 }, w: 4 }],
      leaves: [0, 0.05, 1, 0.08], fluff: [0.6, 1, 0.3, 0], mist: [0.35, 0.05, 0.5, 0.6],
      leafColors: ['#c8a03a', '#b8782a', '#a8582a', '#d8c050', '#8a6a3a'],
      flocks: [['geese', 'songbirds'], ['swallows', 'songbirds', 'storks'], ['geese', 'songbirds', 'storks'], ['geese', 'songbirds']],
    },
    tint: ['rgba(255,250,230,0)', 'rgba(255,230,170,0.02)', 'rgba(255,195,130,0.03)', 'rgba(160,180,205,0.05)'],
  },
};
