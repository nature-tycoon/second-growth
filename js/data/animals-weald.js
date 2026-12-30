// Low Weald wildlife (the Sussex map). This rewilding works through animals: with no
// wolves, lynx or bears left in England, free-roaming stand-ins for the great herbivores that once
// lived here (aurochs, tarpan, wild boar, elk, bison) are let loose on the old farm, and the way they
// graze, browse, trample, root and wallow makes the patchwork of grassland, thorny scrub and young
// wood that nightingales, turtle doves and purple emperors need.
// Each species describes where it can live (suit: per-tile 0..1) and what it needs across the whole
// estate (req: multiplier on carrying capacity). Carrying capacity K = sum(suit) / hr, capped at max.
// Numbers are this map's share (about 180 acres) of a Sussex rewilding's herds (about 2009 onwards).
// Months: 0=Mar ... 9=Dec 10=Jan 11=Feb

import { habW, near } from './animals.js';

/** @param {import('./contracts.js').DefineAnimal} def */
export default function buildWealdAnimals(def) {
  const stat = (g, k) => g.stats?.[k] || 0;
  // scrub and grassland side by side: what most of the returning birds want. (thicket, maps/weald.js:
  // scrub in blocks, not the old flailed hedge lines, which held a nightingale or two at most)
  const edge = (W, i, n = 3) => near(W.distCover[i], n, 0.35);

  // ------------------------------------------------------------------ The herd
  // Domestic animals, standing in for wild ones that are gone. They don't count as wildlife, they
  // breed on the estate, and the surplus goes off to the butcher every autumn (maps/weald.js).
  {
    const w = habW({ MEADOW: 1, FARM: 0.85, SHRUB: 0.55, YOUNG_FOREST: 0.45, MATURE_FOREST: 0.3, RIPARIAN: 0.5, MARSH: 0.35, INVASIVE: 0.4, BARE: 0.15 });
    def({ key: 'longhorn', kg: 550, domestic: true, fixedMax: true, intro: 6000, minK: 3, browseShare: 0.25,
      name: 'English longhorn cattle', sci: 'Bos taurus', wiki: 'English_Longhorn', group: 'The herd', move: 'ground',
      herd: true, herdR: 3, herdMax: 10, speed: 0.9, hr: 260, max: 10, groupSize: [5, 6], sources: [], mig: 0, breed: [1, 2, 3], litter: [1, 1], life: 18, mature: 2,
      suit: (W, i) => w[W.habitat[i]] * (0.55 + 0.45 * Math.min(1, W.graze[i] * 1.5)),
      sprite: { kind: 'buffalo', horns: 'sweep', len: 38, h: 20, leg: 15, color: '#7e4428', belly: '#8e5232', dark: '#3a2418', brindle: '#3a2016', finch: '#f2ece0', show: 1.1, hornDrop: 0.7,
        male: { h: 21, hornLen: 0.72, hornDrop: 0.35, hornThick: 1.25 }, maleName: 'bull' }, // (the cows' horns long and sweeping, the bulls' short and heavy)
      desc: 'Stand-ins for the aurochs, the wild ox of prehistoric Britain. Hardy, calm, with huge curving horns and a white "finching" stripe down the back. They graze, browse bramble and sallow, push through scrub and open it up, and calve out on the estate with no help.',
      hint: 'Grassland with scrub to browse. Release them anywhere with grazing.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.8, SHRUB: 0.45, YOUNG_FOREST: 0.3, MATURE_FOREST: 0.2, RIPARIAN: 0.35, MARSH: 0.45, INVASIVE: 0.4, BARE: 0.15 });
    def({ key: 'pony', kg: 320, domestic: true, fixedMax: true, intro: 4000, minK: 2, browseShare: 0.1,
      name: 'Exmoor pony', sci: 'Equus ferus caballus', wiki: 'Exmoor_pony', group: 'The herd', move: 'ground',
      herd: true, herdR: 2.5, herdMax: 6, speed: 1.2, hr: 320, max: 5, groupSize: [3, 4], sources: [], mig: 0, breed: [1, 2], litter: [1, 1], life: 25, mature: 3,
      suit: (W, i) => w[W.habitat[i]] * (0.5 + 0.5 * Math.min(1, W.graze[i] * 1.5)),
      sprite: { kind: 'zebra', plain: true, len: 30, h: 16, leg: 14, color: '#7a5a3a', belly: '#b8986a', dark: '#2a1e16', mealy: '#d8c09a', show: 1.1 },
      desc: 'Stand-ins for the tarpan, the wild horse of Europe. A tough moorland breed close to the wild type: bay-brown with a pale "mealy" muzzle. They crop grass short and leave latrines that become patches of tall herbs, and they strip bark in hard winters.',
      hint: 'Open grassland. They need room more than shelter.' });
  }
  {
    const w = habW({ YOUNG_FOREST: 1, MATURE_FOREST: 1, SHRUB: 0.9, MEADOW: 0.7, FARM: 0.6, RIPARIAN: 0.9, MARSH: 0.6, INVASIVE: 0.6 });
    def({ key: 'tamworth', kg: 230, domestic: true, fixedMax: true, intro: 2500, minK: 2, roots: true, wallow: { size: 0.8 },
      name: 'Tamworth pig', sci: 'Sus scrofa domesticus', wiki: 'Tamworth_pig', group: 'The herd', move: 'ground',
      speed: 1.1, hr: 260, max: 6, groupSize: [3, 4], sources: [], mig: 0, breed: [8, 9, 0, 1], litter: [3, 5], life: 12, mature: 1,
      suit: (W, i) => w[W.habitat[i]] * (0.6 + 0.4 * Math.min(1, W.berries[i] + W.insects[i])),
      sprite: { kind: 'peccary', len: 32, h: 15, leg: 9, color: '#c8642a', belly: '#d07a3a', snout: 0.24, bristle: 0.06, longBody: true, longEars: true, curlTail: true, show: 1.15 }, // (curlTail: a thin pig's tail curling at the end)
      desc: 'Stand-ins for the wild boar: a ginger, long-snouted old English breed. They root the turf up like a rotavator, hunting worms and roots, and the bare soil they leave is where sallow, thistles and wildflowers seed in. They wallow in summer and swim the ponds.',
      hint: 'Woods, scrub and wet ground with roots and acorns to dig for.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.75, SHRUB: 0.65, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.45, RIPARIAN: 0.6, MARSH: 0.55, INVASIVE: 0.4, BARE: 0.1 });
    // (not part of the Sussex rewilding: the Tauros Programme's cattle run free in the Netherlands, Spain, Portugal,
    // Croatia and Czechia. Here it is the step further the longhorns point towards.)
    def({ key: 'tauros', kg: 750, domestic: true, fixedMax: true, intro: 15000, minK: 3, browseShare: 0.3,
      name: 'Tauros cattle', sci: 'Bos taurus', wiki: 'Tauros_Programme', group: 'The herd', move: 'ground',
      herd: true, herdR: 3, herdMax: 8, speed: 1.1, hr: 320, max: 8, groupSize: [4, 5], sources: [], mig: 0, breed: [1, 2, 3], litter: [1, 1], life: 18, mature: 2.5,
      suit: (W, i) => w[W.habitat[i]] * (0.55 + 0.45 * Math.min(1, W.graze[i] * 1.5)),
      // (the cows red-brown, the bulls black with a pale stripe down the back and a pale muzzle)
      sprite: { kind: 'buffalo', horns: 'lyre', len: 42, h: 23, leg: 18, color: '#7a4a2a', belly: '#8a5a36', dark: '#3a2418', muzzle: '#d8d0c0', show: 1.15,
        male: { len: 44, h: 25, leg: 19, color: '#241a14', belly: '#2e2219', dark: '#120c0a', eel: '#c8a878', withers: 0.14 }, maleName: 'bull' },
      desc: 'Not part of the Sussex rewilding yet. The Tauros Programme in the Netherlands has spent twenty years crossing hardy old breeds (Sayaguesa, Maremmana, Highland and more) to bring back the aurochs\' look and wildness: long-legged, lyre-horned, the bulls black with a pale stripe down the back, the cows red-brown. Herds already run free in rewilded land across Europe. Bigger and wilder than longhorns, they open thicker scrub.',
      hint: 'A big, varied landscape: grassland, scrub and wood. Takes the place of longhorns or runs with them.' });
  }

  // ------------------------------------------------------------------ Mammals
  {
    const w = habW({ MEADOW: 1, SHRUB: 0.75, YOUNG_FOREST: 0.8, MATURE_FOREST: 0.65, RIPARIAN: 0.6, FARM: 0.35, MARSH: 0.2 });
    // (they came from an old deer park; fallow graze more than any other deer here)
    // antlerYear (cast late April into May, clean by late August)
    def({ key: 'fallow', kg: 55, antlerYear: [18, 51, 6], fixedMax: true, herd: true, familyHerd: true, familySize: 6, herdR: 1.6, intro: 4000, minK: 2, browseShare: 0.3,
      name: 'Fallow deer', sci: 'Dama dama', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.6, hr: 140, max: 10, groupSize: [4, 6], sources: [], mig: 0, breed: [3], litter: [1, 1], life: 14, mature: 1.5,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 6, 0.5),
      sprite: { kind: 'deer', slender: true, len: 33, h: 16, leg: 16, color: '#a8683a', belly: '#f0e6d4', dark: '#3a2416', tailTop: '#141010', rump: '#f4f0e8', dapple: '#f2ead8', tailLen: 1.4, earSize: 1.05,
        winterCoat: { on: 70, off: 18, spread: 8, color: '#6b5a4c', dapple: '#75665a' }, // (October to April: grey-brown, the spots barely showing)
        male: { len: 36, h: 17, leg: 17, antlers: 'palmate' }, maleName: 'buck' },
      desc: 'Brought to Britain by the Normans for their deer parks, and turned out on rewilded Sussex land from an old deer park in 2001. Spotted chestnut in summer, with a black-edged white rump; the bucks carry broad, flat antlers and groan in the autumn rut.',
      hint: 'Grassland near woodland cover.' });
  }
  {
    const w = habW({ MEADOW: 1, SHRUB: 0.7, YOUNG_FOREST: 0.8, MATURE_FOREST: 0.7, RIPARIAN: 0.6, MARSH: 0.55, FARM: 0.3 });
    // antlerYear (cast late March into April, clean by early September)
    def({ key: 'reddeer', antlerYear: [8, 50, 7], fixedMax: true, jinks: false, wallow: { rut: true, size: 1 }, kg: 120, herd: true, familyHerd: true, familySize: 6, herdR: 1.6, intro: 6000, minK: 2, browseShare: 0.35,
      bachelorSize: 3, bachelorR: 4.5, bachelorJoin: 8, bachelorSoloAge: 6,
      name: 'Red deer', sci: 'Cervus elaphus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.5, hr: 220, max: 6, groupSize: [3, 5], sources: [], mig: 0, breed: [3], litter: [1, 1], life: 16, mature: 2,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { scale: 0.85, kind: 'deer', slender: true, len: 42, h: 20, leg: 20, color: '#8a5634', belly: '#a8846a', dark: '#3a2618', neck: '#6a4228', rump: '#e0ccaa',
        depth: 0.92, neckWidth: 0.19, headSize: 1.1, snoutLen: 1.22, muzzleDepth: 0.52, earSize: 1.15, tailLen: 0.5, tailW: 0.7, tailTop: '#d8c09a',
        face: { brow: 0.1, bridge: 0.15, ring: 0.1, tear: 0.4, band: 0, chin: 0.25, spot: 0, throat: 0, grey: 0.05 },
        male: { len: 46, h: 22, leg: 21, antlers: 'red' }, maleName: 'stag' },
      desc: 'Britain\'s biggest wild land animal. Hinds and calves graze and browse together; in October the stags roar, wallow in mud and fight over the hinds.',
      hint: 'A big mix of grassland, scrub and woodland.' });
  }
  {
    const w = habW({ SHRUB: 1, YOUNG_FOREST: 1, MATURE_FOREST: 0.7, RIPARIAN: 0.8, MEADOW: 0.55, FARM: 0.25, MARSH: 0.3 });
    // antlerYear (cast in December, grow in velvet over winter, clean in April)
    def({ key: 'roedeer', antlerYear: [90, 12, 8], kg: 22, name: 'Roe deer', sci: 'Capreolus capreolus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.7, hr: 90, max: 8, minK: 1, groupSize: [1, 2], sources: ['N', 'E'], mig: 0.35, breed: [2, 3], litter: [1, 2], life: 10,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 2, 0.3) * (0.6 + 0.4 * Math.min(1, W.browse[i])),
      sprite: { kind: 'deer', slender: true, len: 26, h: 13, leg: 14, color: '#9a5a32', belly: '#c8b098', dark: '#2a2018', tailTop: '#f4f0e8', rump: '#f4f0e8', tailLen: 0.2, earSize: 1.15,
        winterCoat: { on: 68, off: 22, spread: 6, color: '#6f6458', belly: '#aa9e8c' }, // (grey-brown from October, foxy red again in May)
        face: { brow: 0, bridge: 0, ring: 0.2, tear: 0.2, band: 0.8, chin: 0.9, spot: 0, throat: 0, grey: 0 },
        male: { antlers: 'roe' }, maleName: 'buck' },
      desc: 'A small native deer, foxy red in summer and grey in winter, with a white rump and a black nose. Roe live alone or in pairs in scrub and woodland edge, and come back to rewilded land by themselves.',
      hint: 'Scrub and young woodland next to grassland.' });
  }
  {
    const w = habW({ MEADOW: 1, YOUNG_FOREST: 0.85, MATURE_FOREST: 0.75, SHRUB: 0.75, RIPARIAN: 0.6, MARSH: 0.4, FARM: 0.5 });
    // (an ambition of the Sussex rewilding, not yet its herd: Britain's first wild bison since prehistory were let go at
    // Wilder Blean in Kent in 2022, and Sussex ecologists went to see them in the Netherlands in 2026)
    def({ key: 'bison', fixedMax: true, kg: 650, herd: true, herdR: 2.5, herdMax: 6, intro: 25000, minK: 3, browseShare: 0.3, tramples: false,
      name: 'European bison', sci: 'Bison bonasus', iucn: 'NT', group: 'Mammals', move: 'ground',
      speed: 1.1, hr: 360, max: 6, groupSize: [4, 5], sources: [], mig: 0, breed: [2, 3], litter: [1, 1], life: 22, mature: 3,
      suit: (W, i) => w[W.habitat[i]] * near(W.distForest[i], 8, 0.5),
      sprite: { kind: 'buffalo', horns: 'short', len: 40, h: 24, leg: 15, color: '#5a3a22', belly: '#4a3020', dark: '#24180e', mane: '#3a2614', show: 1.2 },
      desc: 'Not part of the Sussex rewilding yet, but long on its wish list. The wisent, Europe\'s heaviest land animal, hunted out of the wild by 1927 and bred back from 54 zoo animals. Bison fell trees by stripping bark, dust-bathe in sandy hollows and open paths through scrub that nothing else can.',
      hint: 'Grassland beside woodland, and room: they need the biggest range of anything here.' });
  }
  {
    const wt = habW({ CREEK: 1, POND: 0.9, MARSH: 0.8, RIVER: 0.5, RIPARIAN: 0.35 });
    def({ key: 'beaver', name: 'Eurasian beaver', sci: 'Castor fiber', iucn: 'LC', group: 'Mammals', move: 'semi',
      speed: 0.9, hr: 20, max: 8, groupSize: [2, 2], sources: [], mig: 0, intro: 5000,
      breed: [1], litter: [1, 3], life: 12, mature: 2,
      suit: (W, i) => wt[W.habitat[i]] * near(W.distWoody[i], 3, 0.1),
      sprite: { kind: 'beaver', len: 26, color: '#6a4a32', belly: '#7a5a3e' },
      desc: 'Hunted out of Britain by the 1500s. A pair came to a Sussex rewilding in 2020; they and their kits have dammed the streams into ponds and flooded meadows, and in 2026 the young ones dug their way out into the Adur.',
      hint: 'A stream or pond lined with sallow, alder or willow.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.6, SHRUB: 0.65, YOUNG_FOREST: 0.5, RIPARIAN: 0.5, MARSH: 0.3, MATURE_FOREST: 0.3 });
    def({ key: 'fox', name: 'Red fox', sci: 'Vulpes vulpes', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 2, hr: 220, max: 3, sources: ['N', 'E', 'W'], mig: 0.3, breed: [0], litter: [3, 5], life: 6,
      prey: ['rabbit', 'vole', 'hare'], preyPer: 7,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'canine', len: 26, h: 11, leg: 11, color: '#c8642a', belly: '#f2ece2', dark: '#2a1a12', tailTip: '#f4f0e8', legs: '#2a1d16', brush: true, depth: 0.92 },
      desc: 'With no wolves or lynx, the fox is the top predator left here, hunting voles and rabbits in the long grass.',
      hint: 'Rough grassland with voles and rabbits, and scrub to den in.' });
  }
  {
    const w = habW({ YOUNG_FOREST: 1, MATURE_FOREST: 1, SHRUB: 0.9, MEADOW: 0.6, RIPARIAN: 0.7, FARM: 0.3 });
    def({ key: 'badger', name: 'European badger', sci: 'Meles meles', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 0.9, hr: 160, max: 5, groupSize: [2, 3], sources: ['N', 'E'], mig: 0.25, breed: [11, 0], litter: [2, 3], life: 12,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 3, 0.4) * (0.5 + 0.5 * Math.min(1, W.insects[i] * 1.5)),
      sprite: { kind: 'raccoon', badger: true, len: 28, color: '#8a8682', belly: '#2a2624', dark: '#141210' },
      desc: 'Lives in family groups in big setts dug into woodland banks, and snuffles out earthworms and beetles at night, many of them from under the cowpats.',
      hint: 'Woodland or thick scrub to dig a sett in, next to grassland full of worms.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.6, SHRUB: 0.4, RIPARIAN: 0.3 });
    def({ key: 'hare', kg: 3.5, name: 'Brown hare', sci: 'Lepus europaeus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 2.1, hr: 30, max: 8, groupSize: [1, 2], sources: ['W', 'E', 'N'], mig: 0.35, breed: [0, 1, 2, 3, 4], litter: [1, 3], life: 4, mature: 0.4,
      suit: (W, i) => w[W.habitat[i]] * (W.distCover[i] >= 2 ? 1 : 0.5),
      sprite: { kind: 'rabbit', hare: true, len: 24, color: '#a87a4a', dark: '#6e5434', belly: '#efe8dc', show: 1.3 }, // (its own build: long legs, long black-tipped ears, amber eyes)
      desc: 'Long-legged and black-tipped ears. In March the hares "box" in the open fields; the leverets lie out in the grass with no burrow at all.',
      hint: 'Wide open grassland.' });
  }
  {
    const w = habW({ SHRUB: 1, MEADOW: 0.8, FARM: 0.5, RIPARIAN: 0.6, YOUNG_FOREST: 0.4, INVASIVE: 0.5 });
    def({ key: 'rabbit', kg: 1.5, name: 'European rabbit', sci: 'Oryctolagus cuniculus', iucn: 'EN', group: 'Mammals', move: 'ground',
      speed: 1.3, hr: 8, max: 24, groupSize: [2, 3], sources: ['W', 'E'], mig: 0.4, breed: [0, 1, 2, 3, 4, 5], litter: [3, 5], life: 2.5, mature: 0.3,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 2, 0.3),
      sprite: { kind: 'rabbit', len: 18, color: '#8a7458', belly: '#c8b8a0', show: 1.3 },
      desc: 'Rabbits graze the sward short round their warrens. Food for the fox, buzzards and stoats.',
      hint: 'Grassland next to scrub or a bank to burrow in.' });
  }
  {
    const w = habW({ MEADOW: 1, MARSH: 0.6, RIPARIAN: 0.6, SHRUB: 0.5, FARM: 0.05, INVASIVE: 0.2 });
    def({ key: 'vole', name: 'Field vole', sci: 'Microtus agrestis', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 0.8, hr: 5, max: 40, sources: ['W', 'E', 'N', 'S'], mig: 0.6, breed: [0, 1, 2, 3, 4, 5, 6], litter: [3, 5], life: 1.2, mature: 0.15,
      suit: (W, i) => w[W.habitat[i]] * (0.4 + 0.6 * Math.min(1, W.graze[i] * 1.5)),
      sprite: { kind: 'rodent', len: 11, color: '#6a5a42', belly: '#8a7a62' },
      desc: 'Lives in runways through tussocky grass. Barn owls, kestrels, foxes and storks all depend on it.',
      hint: 'Long, rough native grassland.' });
  }
  {
    const w = habW({ SHRUB: 1, YOUNG_FOREST: 0.9, MATURE_FOREST: 0.6, RIPARIAN: 0.6 });
    def({ key: 'dormouse', loner: false, eatsMast: 0, name: 'Hazel dormouse', sci: 'Muscardinus avellanarius', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 0.7, hr: 6, max: 20, sources: ['N', 'E'], mig: 0.15, breed: [3, 4], litter: [2, 4], life: 4, mature: 0.3,
      suit: (W, i) => w[W.habitat[i]] * (W.shrub[i] ? 1 : 0.3) * (0.4 + 0.6 * Math.min(1, W.berries[i] + W.nectar[i])),
      req: g => Math.min(1, stat(g, 'thicket') / 300),
      sprite: { kind: 'squirrel', len: 8, color: '#d09040', belly: '#f0dca8', show: 1.6 },
      desc: 'A golden, big-eyed climber that hardly ever touches the ground. It sleeps through the winter, feeds on flowers, berries and hazelnuts, and needs thick, joined-up scrub and hedges. Rare and protected.',
      hint: 'Big, connected thickets of hazel, bramble and thorn.' });
  }
  {
    const w = habW({ MEADOW: 1, RIPARIAN: 1, MARSH: 0.9, POND: 0.9, SHRUB: 0.7, YOUNG_FOREST: 0.7, MATURE_FOREST: 0.6, FARM: 0.1 });
    def({ key: 'bat', name: 'Barbastelle bat', sci: 'Barbastella barbastellus', iucn: 'NT', group: 'Mammals', move: 'fly',
      speed: 3, hr: 10, max: 20, sources: ['N', 'E', 'S', 'W'], mig: 0.3, breed: [3], litter: [1, 1], life: 10,
      season: [0, 1, 2, 3, 4, 5, 6, 7],
      suit: (W, i) => w[W.habitat[i]] * Math.min(1, W.insects[i] * 1.4),
      // (roosts behind loose bark on old and dead oaks)
      req: g => Math.min(1, (g.snagCount * 3 + g.bigTrees * 0.3 + g.nestboxCount * 2 + g.structureCount * 2) / 20),
      sprite: { kind: 'bat', size: 12, color: '#2a2420' },
      desc: 'One of Britain\'s rarest bats, with a pug face and ears that meet over its head. It roosts under loose bark on dead and dying trees and hunts moths over the scrub. One Sussex rewilding has 13 of Britain\'s 17 breeding bat species.',
      hint: 'Old trees and snags to roost in, and moth-rich scrub and grassland.' });
  }

  // ------------------------------------------------------------------ Birds
  {
    const w = habW({ SHRUB: 1, YOUNG_FOREST: 0.55, RIPARIAN: 0.8, MATURE_FOREST: 0.1, MEADOW: 0.1 });
    // Sussex rewilding: 1 territory in 2005, 62 singing males in 2025. They want big, dense thorn scrub, cut
    // open by the grazers, not a closed wood.
    def({ key: 'nightingale', groundFeed: true, name: 'Nightingale', sci: 'Luscinia megarhynchos', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.4, hr: 8, max: 24, sources: ['N', 'E', 'S'], mig: 0.5, breed: [1, 2], litter: [2, 4], life: 3,
      season: [1, 2, 3, 4, 5],
      suit: (W, i) => w[W.habitat[i]] * (W.shrub[i] && W.shrubG[i] > 0.6 ? 1 : 0.35) * (0.5 + 0.5 * Math.min(1, W.insects[i] * 1.5)),
      req: g => Math.min(1, Math.max(0, (stat(g, 'thicket') - 120) / 400)),
      sprite: { kind: 'songbird', billShape: 'thrush', beak: 0.13, posture: 0.5, legH: 0.26, headR: 0.17, tailLength: 0.5, tailWidth: 0.17, tailFan: 0.28, size: 11, color: '#8a6a4a', breast: '#d8ccb8', head: '#8a6a4a', tail: '#a8603a', ring: '#e8e0d0' },
      desc: 'A plain brown bird with the most famous song in Europe, sung day and night from deep in the thorns in April and May. Nightingales have fallen by over 90% in Britain; A Sussex rewilding went from one territory to more than sixty.',
      hint: 'Big, dense thickets of blackthorn, hawthorn and bramble, with grazers keeping their edges open.' });
  }
  {
    const w = habW({ SHRUB: 1, MEADOW: 0.7, RIPARIAN: 0.6, YOUNG_FOREST: 0.4, FARM: 0.2 });
    // Sussex rewilding: 2 singing males in 2008, 23 in 2020. Seed-eaters: they need weedy, bare and rooted ground
    // for seed, tall thorn to nest in, and water.
    def({ key: 'turtledove', groundFeed: true, name: 'Turtle dove', sci: 'Streptopelia turtur', iucn: 'VU', group: 'Birds', move: 'fly',
      speed: 2.8, hr: 18, max: 12, groupSize: [2, 2], sources: ['S', 'E'], mig: 0.4, breed: [2, 3], litter: [1, 2], life: 4,
      season: [1, 2, 3, 4, 5],
      suit: (W, i) => w[W.habitat[i]] * edge(W, i) * near(W.distWater[i], 12, 0.4),
      req: g => Math.min(1, Math.max(0, (stat(g, 'thicket') - 150) / 350)) * Math.min(1, 0.3 + stat(g, 'rooted') / 60),
      sprite: { kind: 'songbird', billShape: 'pigeon', posture: 0.22, legH: 0.12, headR: 0.14, bodyR: [0.42, 0.25, 0.24], tailLength: 0.55, tailGraduation: 0.2, size: 13, color: '#b0784a', breast: '#d8b0a8', head: '#9aa0a8', tail: '#4a4448', spots: true, collar: '#2a2a2a', wingShape: 'pointed' },
      desc: 'Its soft purring was the sound of the English summer; it has fallen by 98% since 1970 and could be gone from Britain soon. Rewilded land in Sussex is one of its last strongholds: seeds on bare, disturbed ground (pigs!), thorny scrub to nest in, and water.',
      hint: 'Tall thorn scrub, weedy ground the pigs have rooted, and water nearby.' });
  }
  {
    const w = habW({ SHRUB: 1, MEADOW: 0.8, YOUNG_FOREST: 0.7, RIPARIAN: 0.8, MARSH: 0.6 });
    def({ key: 'cuckoo', name: 'Cuckoo', sci: 'Cuculus canorus', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: false, // (lays in other birds' nests)
      speed: 3, hr: 60, max: 4, sources: ['S', 'E'], mig: 0.35, breed: [1, 2], litter: [1, 1], life: 5,
      season: [1, 2, 3, 4],
      suit: (W, i) => w[W.habitat[i]] * Math.min(1, W.insects[i] * 1.5),
      // (it lays in the nests of small birds, and its young eat hairy caterpillars)
      req: g => Math.min(1, stat(g, 'thicket') / 300),
      sprite: { kind: 'songbird', billShape: 'thrush', beak: 0.13, billDroop: 0.1, posture: 0.18, legH: 0.1, headR: 0.15, bodyR: [0.46, 0.22, 0.2], span: 0.85, size: 15, color: '#6a7078', breast: '#e8e4dc', head: '#6a7078', tail: '#4a5058', barred: true, wingShape: 'pointed', tailLength: 0.9 },
      desc: 'The call of spring, back from the Congo in April. Each female lays her eggs in the nests of dunnocks, reed warblers and meadow pipits.',
      hint: 'Scrub and rough grassland full of caterpillars and small birds\' nests.' });
  }
  {
    const w = habW({ YOUNG_FOREST: 1, MATURE_FOREST: 1, SHRUB: 0.6, RIPARIAN: 0.7, MEADOW: 0.2 });
    // the oak planter: jays bury thousands of acorns each autumn, many in thorny scrub (sim/acorns.js)
    def({ key: 'jay', name: 'Eurasian jay', sci: 'Garrulus glandarius', iucn: 'LC', group: 'Birds', move: 'fly', caches: 40, eatsMast: 0.5,
      speed: 3, hr: 30, max: 8, sources: ['N', 'E'], mig: 0.4, breed: [1, 2], litter: [2, 3], life: 6,
      suit: (W, i) => w[W.habitat[i]] * (W.distForest[i] <= 2 ? 1 : 0.4),
      sprite: { kind: 'songbird', billShape: 'stout', crest: 'nub', posture: 0.35, legH: 0.24, bodyR: [0.42, 0.26, 0.24], tailLength: 0.52, size: 14, color: '#c8a090', breast: '#d8b0a0', head: '#d8c8c0', tail: '#141414', covertBar: '#3a6ad0' },
      desc: 'A shy, pinkish crow with electric-blue wing patches. Each autumn a jay buries thousands of acorns, often at the edge of thorn scrub, and forgets plenty. The oaks coming up through the blackthorn were mostly planted by jays.',
      hint: 'Oaks with acorns, and woodland or scrub to bury them in.' });
  }
  {
    const w = habW({ YOUNG_FOREST: 1, MATURE_FOREST: 0.9, SHRUB: 0.7, MEADOW: 0.6, FARM: 0.7, RIPARIAN: 0.6 });
    def({ key: 'woodpigeon', eatsMast: 0.3, kg: 0.5, groundFeed: true, name: 'Woodpigeon', sci: 'Columba palumbus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 10, max: 24, groupSize: [2, 4], sources: ['N', 'E', 'S', 'W'], mig: 0.5, breed: [1, 2, 3, 4], litter: [1, 2], life: 4,
      suit: (W, i) => w[W.habitat[i]] * (0.6 + 0.4 * Math.min(1, W.berries[i] + W.browse[i])),
      sprite: { kind: 'songbird', billShape: 'pigeon', posture: 0.25, legH: 0.12, headR: 0.13, bodyR: [0.44, 0.27, 0.27], tailLength: 0.6, tailWidth: 0.2, tailGraduation: 0.05, size: 15, color: '#8a8e98', breast: '#b8989a', head: '#7a8090', tail: '#5a5e68', collar: '#f4f4f0' },
      desc: 'Plump, grey, with a white neck patch and a lazy five-note coo. Eats clover, acorns, ivy berries and crops. The peregrines\' favourite meal.',
      hint: 'Trees to nest in and fields to feed on. Not picky.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.6, RIPARIAN: 0.5 });
    def({ key: 'woodpecker', name: 'Great spotted woodpecker', sci: 'Dendrocopos major', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 40, max: 5, sources: ['N', 'E'], mig: 0.3, breed: [1, 2], litter: [2, 3], life: 7,
      suit: (W, i) => w[W.habitat[i]] * near(W.distSnag[i], 6, 0.35),
      req: g => Math.min(1, (g.snagCount + g.bigTrees * 0.1) / 4),
      sprite: { kind: 'woodpecker', size: 13, color: '#141414', breast: '#f2efe6', head: '#141414', vent: '#c8201e' },
      desc: 'Drums on dead branches in spring. It chisels its nest hole in soft dead wood, and old holes become homes for bats and other birds.',
      hint: 'Old trees and standing dead wood.' });
  }
  {
    const w = habW({ MARSH: 1, MEADOW: 0.8, POND: 0.6, CREEK: 0.6, RIPARIAN: 0.5, FARM: 0.3 });
    // The white stork project (with Roy Dennis and the Durrell trust) brought storks to a Sussex rewilding from 2016;
    // in 2020 a pair hatched the first wild white storks in Britain for over 600 years.
    def({ key: 'stork', name: 'White stork', sci: 'Ciconia ciconia', iucn: 'LC', group: 'Birds', move: 'fly', intro: 8000, minK: 1,
      snagNest: true, // (and on the broken tops of dead oaks: sim/bird-nests.js)
      speed: 1.2, hr: 70, max: 8, groupSize: [2, 2], sources: ['S', 'E'], mig: 0, breed: [1, 2], litter: [2, 4], life: 25, mature: 3,
      season: [0, 1, 2, 3, 4, 5], // (March to August, then Africa; mig 0: only released birds and their young know the way back)
      suit: (W, i) => w[W.habitat[i]] * near(W.distWater[i], 6, 0.4) * (0.5 + 0.5 * Math.min(1, W.insects[i] * 1.5)),
      // they nest in the crowns of big old oaks (in Sussex they nest in dead and dying oaks)
      req: g => Math.min(1, (g.bigTrees + g.snagCount * 2) / 12),
      // (few voles a bird: a white stork lives mostly on worms, beetles and grasshoppers, which suit counts)
      prey: ['vole', 'toad'], preyPer: 3,
      sprite: { scale: 0.8, kind: 'heron', stork: true, size: 27, color: '#eeeae0', breast: '#f4f0e8', head: '#f4f0e8', flight: '#1e1e1c', bill: '#c8402e', show: 0.9,
        under: { lining: '#f2eee6', flight: '#1e1e1c' } }, // (white with black flight feathers, above and below)
      desc: 'Gone from Britain since the Middle Ages. The birds released here nest on big old oaks, clattering their bills at each other, and stalk the wet grassland for worms, beetles, voles and frogs. They fly to Africa for the winter, and come back.',
      hint: 'Wet, insect-rich grassland and big old trees to nest in.' });
  }
  {
    const w = habW({ MARSH: 1, POND: 0.9, CREEK: 0.9, RIVER: 0.7, RIPARIAN: 0.5, MEADOW: 0.3 });
    def({ key: 'heron', name: 'Grey heron', sci: 'Ardea cinerea', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2, hr: 60, max: 3, sources: ['S', 'N'], mig: 0.4, breed: [0, 1], litter: [2, 3], life: 8,
      suit: (W, i) => w[W.habitat[i]] * W.waterQ[i],
      req: g => Math.min(1, (g.fishIndex + g.frogIndex) / 6),
      sprite: { scale: 0.72, kind: 'heron', size: 26, color: '#9aa0a8', breast: '#e8e8e4', head: '#f2f2ee', flight: '#2a2c30' },
      desc: 'Stands like a statue at the water\'s edge, then stabs for fish and frogs.',
      hint: 'Ponds and streams with fish and frogs.' });
  }
  {
    const w = habW({ CREEK: 1, POND: 0.9, RIVER: 0.8, MARSH: 0.5 });
    def({ key: 'kingfisher', groundFeed: false, name: 'Kingfisher', sci: 'Alcedo atthis', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'bank', // (digs a burrow in a creek bank)
      speed: 3.5, hr: 40, max: 3, sources: ['S'], mig: 0.4, breed: [1, 2], litter: [2, 4], life: 3,
      suit: (W, i) => w[W.habitat[i]] * W.waterQ[i] * near(W.distPerch[i], 2, 0.2),
      req: g => Math.min(1, g.fishIndex / 4),
      sprite: { kind: 'songbird', billShape: 'dagger', posture: 0.55, legH: 0.06, headR: 0.22, headLong: 1.12, bodyR: [0.36, 0.26, 0.24], size: 10, color: '#1a8ac8', breast: '#e8782a', head: '#1a7ab8', face: '#e8782a', wingShape: 'pointed', tailLength: 0.3, bill: '#141414' },
      desc: 'A streak of electric blue along the stream. It dives for small fish from a branch over the water and nests in a tunnel in the bank.',
      hint: 'Clear water with small fish, and branches hanging over it.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 0.9, CREEK: 0.6, RIVER: 0.5, RIPARIAN: 0.3, MEADOW: 0.15 });
    def({ key: 'mallard', kg: 1.1, name: 'Mallard', sci: 'Anas platyrhynchos', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 12, max: 12, groupSize: [2, 2], sources: ['S', 'W'], mig: 0.5, breed: [1, 2], litter: [2, 4], life: 4,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'duck', size: 15, mallard: true, color: '#917650', head: '#a08b65', breast: '#b79d70', mottled: true, faceStripe: true, bill: '#c08c4c', speculum: '#3a48b8',
        male: { color: '#9a9690', head: '#1e5a3a', breast: '#6a3a2a', bill: '#d8c040', mottled: false, faceStripe: false, collar: '#f4f4f0' } },
      desc: 'The everyday duck. Dabbles in the shallows and nests in the long grass by the water.',
      hint: 'Ponds and slow water with reedy edges.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.6, SHRUB: 0.7, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.6, RIPARIAN: 0.5 });
    def({ key: 'buzzard', kg: 0.9, soar: true, hovers: true, name: 'Common buzzard', sci: 'Buteo buteo', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 260, max: 3, sources: ['N', 'E', 'W'], mig: 0.3, breed: [1], litter: [1, 3], life: 12,
      prey: ['rabbit', 'vole'], preyPer: 8,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPerch[i], 4, 0.5),
      // Stockier than a red-tailed hawk: a rounder head, broad wings held in a shallow V when it soars,
      // a short, broad, finely barred grey-brown tail; brown with a pale band across the breast, and
      // under the wing pale flight feathers, a dark patch at the bend and a dark trailing edge.
      sprite: { kind: 'raptor', size: 22, color: '#5e4330', breast: '#6e4e36', breastBand: '#e6d9c0', head: '#5e4330', tail: '#8a7864', tailBars: '#4a3b2e', bill: '#3a3632',
        headR: 0.172, headLong: 0.97, bodyR: [0.47, 0.285, 0.255], chord: 0.36, wingV: 0.17,
        tailLength: 0.34, tailWidth: 0.235, tailFan: 0.4, tailGraduation: 0, carpal: '#ebe3d4', wrist: '#2c1f16', lining: '#6a4a32' },
      desc: 'Mewing as it circles over the fields. Hunts rabbits and voles from a fence post or the air, and eats worms and carrion when it has to.',
      hint: 'Open grassland with trees to perch and nest in.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.8, MARSH: 0.6, SHRUB: 0.5, RIPARIAN: 0.5, YOUNG_FOREST: 0.3 });
    def({ key: 'kite', soar: true, name: 'Red kite', sci: 'Milvus milvus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 300, max: 2, sources: ['N', 'W'], mig: 0.3, breed: [1], litter: [1, 2], life: 15,
      suit: (W, i) => w[W.habitat[i]] * near(W.distForest[i], 6, 0.5),
      // Longer, slimmer wings than a buzzard's; rufous above with a pale bar across the inner wing and
      // black primaries; below, rufous lining, white windows at the bases of the primaries, black tips.
      sprite: { kind: 'raptor', posture: 0.45, legH: 0.14, headR: 0.14, bodyR: [0.47, 0.23, 0.22], tailLength: 0.6, size: 26, color: '#a84a26', breast: '#b8603a', head: '#c8c8c0', tail: '#c8602a', forkTail: true, bill: '#3a3632',
        span: 1.1, chord: 0.27, flight: '#2c2420', covertBar: '#cfb48e', under: { lining: '#a5512e', flight: '#3c3430', window: '#e9e5da', tips: '#1a1614' } },
      desc: 'Nearly wiped out in Britain by 1990, brought back from Spain and Sweden, and now drifting over Sussex again on long, angled wings, twisting its forked tail. A scavenger of road kill and carcasses.',
      hint: 'Open country with tall trees by the woods to nest in.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.8, MARSH: 0.8, POND: 0.6, SHRUB: 0.6, RIPARIAN: 0.6 });
    def({ key: 'peregrine', kg: 0.9, name: 'Peregrine falcon', sci: 'Falco peregrinus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 4, hr: 500, max: 2, sources: ['N', 'S'], mig: 0.2, breed: [1], litter: [2, 3], life: 12, mature: 2,
      prey: ['woodpigeon', 'mallard'], preyPer: 6,
      suit: (W, i) => w[W.habitat[i]],
      // (a pair first bred there in 2016, on a building; here, they need tall perches: the big old oaks)
      req: g => Math.min(1, g.bigTrees / 20),
      sprite: { kind: 'raptor', beak: 0.1, posture: 0.75, legH: 0.15, headR: 0.17, headLong: 0.97, bodyR: [0.45, 0.27, 0.25], tailLength: 0.36, size: 20, color: '#3a4250', breast: '#e8e4dc', head: '#1e2228', tail: '#3a4250', tailBars: '#1e2228', bill: '#3a3a3a', wingShape: 'pointed' },
      desc: 'The fastest animal on Earth, stooping on pigeons at over 300 km/h. Nearly wiped out by DDT in the 1960s, and nesting on a Sussex rewilding since 2016.',
      hint: 'Open ground full of pigeons and ducks, and a tall perch.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.7, SHRUB: 0.7, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.7, MARSH: 0.5 });
    // (it soars on long fingered wings, rolling and tumbling, rather than bounding like a small bird)
    def({ key: 'raven', flightStyle: 'soar', flightBout: 'soar', tumbles: true, name: 'Raven', sci: 'Corvus corax', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'platform', // (a stick nest high in a tall tree)
      speed: 3, hr: 400, max: 2, sources: ['N', 'W'], mig: 0.25, breed: [0, 1], litter: [2, 4], life: 15, mature: 2,
      suit: (W, i) => w[W.habitat[i]],
      // (scavengers: where the herds die out on the land, there are carcasses)
      req: g => Math.min(1, g.bigTrees / 15) * Math.min(1, 0.3 + stat(g, 'herd') / 15),
      // Bigger than a crow, buzzard-sized; glossy black all over; a big flat-crowned head, a heavy, deep
      // bill arching down to the tip, a shaggy throat (hackles); long fingered wings with slow beats and
      // a long wedge-shaped tail.
      sprite: { kind: 'songbird', size: 25, color: '#121217', breast: '#16161b', head: '#121217', tail: '#121217', bill: '#141418', legs: '#141416', wingShape: 'fingered', glossy: true, hackles: true,
        span: 0.9, chord: 0.27, flap: 0.8, headR: 0.165, headLong: 1.15, bodyR: [0.44, 0.24, 0.22], beak: 0.27, beakR: 0.068, billDroop: 0.2,
        tailLength: 0.64, tailWidth: 0.17, tailFan: 0.3, tailGraduation: 0.6 },
      desc: 'The biggest crow, tumbling and croaking over the estate. Ravens were persecuted out of lowland England; The first pair in living memory on a Sussex rewilding nested in 2009, drawn by the carcasses of animals that die out on the land.',
      hint: 'Big old trees to nest in, and a herd on the land.' });
  }
  {
    const w = habW({ MEADOW: 1, MARSH: 0.6, RIPARIAN: 0.6, SHRUB: 0.4, FARM: 0.15 });
    def({ key: 'barnowl', kg: 0.3, name: 'Barn owl', sci: 'Tyto alba', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 120, max: 3, sources: ['N', 'E', 'W'], mig: 0.3, breed: [1, 2], litter: [2, 4], life: 4,
      prey: ['vole'], preyPer: 10,
      suit: (W, i) => w[W.habitat[i]],
      req: g => Math.min(1, (g.nestboxCount * 4 + g.structureCount * 3 + g.bigTrees * 0.3) / 6),
      sprite: { kind: 'owl', barn: true, size: 20, color: '#c8a46a', breast: '#f4ece0', head: '#c8a46a' },
      desc: 'Ghost-white over the long grass at dusk, quartering for voles. It nests in old barns, hollow oaks and owl boxes.',
      hint: 'Rough, tussocky grassland full of voles, and an old barn, hollow tree or nest box.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.7, RIPARIAN: 0.6, SHRUB: 0.4, MEADOW: 0.4 });
    def({ key: 'tawnyowl', kg: 0.45, name: 'Tawny owl', sci: 'Strix aluco', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 100, max: 3, sources: ['N', 'E'], mig: 0.3, breed: [0, 1], litter: [2, 3], life: 6,
      prey: ['vole', 'dormouse'], preyPer: 10,
      suit: (W, i) => w[W.habitat[i]],
      req: g => Math.min(1, (g.bigTrees * 0.2 + g.snagCount + g.nestboxCount * 2) / 5),
      // (a round face with no ear tufts, big dark eyes, pale brows; rufous brown, mottled and streaked)
      sprite: { kind: 'owl', size: 19, color: '#8a5634', breast: '#c4996a', head: '#8a5634', disc: '#b4875c', discPale: '#d4ae82', discRings: '#8a5a36', brows: '#e4cfa8', bill: '#c9b98c', mottled: true },
      desc: 'The "tu-whit tu-whoo" of the woods at night: the female\'s "ke-wick" and the male\'s hoot. Nests in hollow oaks.',
      hint: 'Woodland with old, hollow trees.' });
  }

  // ------------------------------------------------------------------ Insects
  {
    const w = habW({ YOUNG_FOREST: 1, SHRUB: 0.9, RIPARIAN: 0.9, MATURE_FOREST: 0.8, MEADOW: 0.3 });
    // The purple emperor: caterpillars on sallow, adults up in the oak canopy (a "master tree"), and the
    // males come down to drink from dung, puddles and carcasses. A Sussex rewilding has the biggest colony in Britain.
    def({ key: 'emperor', quick: true, name: 'Purple emperor', sci: 'Apatura iris', group: 'Insects', move: 'fly',
      speed: 1.3, hr: 2.5, max: 30, groupSize: [1, 2], sources: ['N', 'E'], mig: 0.5, breed: [4], litter: [2, 4], life: 1, mature: 0.08,
      season: [3, 4, 5],
      suit: (W, i) => w[W.habitat[i]] * (W.tree[i] || W.shrub[i] ? 1 : 0.4),
      req: g => Math.max(0, Math.min(1, (stat(g, 'sallow') - 80) / 250)) * Math.min(1, 0.2 + stat(g, 'oaks') / 40),
      // (from above: dark brown-black, a broken white band across both wings, white spots by the
      // forewing tip, an orange-ringed eyespot on the hindwing, the male's violet-blue flash at an
      // angle; folded: a paler brown-grey underside with the band and a big blue-centred forewing eye)
      sprite: { kind: 'butterfly', size: 11, show: 1.2, wings: 'eyed', sheen: true, color: '#2c231d', vein: '#16110e', edge: 0.03,
        band: '#f2efe6', tipSpots: '#ece8dc',
        eyes: [{ at: [-0.27, 0.52], r: 0.07, rings: ['#d4822e', '#141010'] }, { at: [0.15, 0.63], r: 0.045, rings: ['#8a5a32', '#141010'] }],
        under: '#8e7e6c', underFore: '#a2785a', underBand: '#f0ece2', underVein: '#5e4e40',
        underEyes: [{ at: [0.17, 0.63], r: 0.1, rings: ['#e2a456', '#141010', '#4a68c8'] }, { at: [-0.27, 0.52], r: 0.05, rings: ['#d4822e', '#2a1c14', '#e8e2d4'] }] },
      flitsLow: false, // (up in the oak crowns, not low over the flowers)
      desc: 'Britain\'s "His Majesty": a big, wary butterfly that flashes iridescent purple. The caterpillars eat only sallow; the adults live up in the oaks and come down to drink from cowpats, puddles and dead animals. A Sussex rewilding went from none to the biggest colony in Britain, 283 counted in a day in 2025.',
      hint: 'Lots of sallow (goat willow), and tall oaks nearby.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.6, SHRUB: 0.5, RIPARIAN: 0.4, MARSH: 0.3 });
    def({ key: 'dungbeetle', noDrink: true, name: 'Dor beetle', sci: 'Geotrupes spiniger', group: 'Insects', move: 'ground',
      speed: 0.3, hr: 2, max: 30, minK: 2, groupSize: [2, 4], sources: ['N', 'E'], mig: 0.5, breed: [3, 4, 5], litter: [3, 5], life: 1, mature: 0.2,
      // (dung from animals never wormed with ivermectin: a Sussex rewilding has 23 species of dung beetle)
      needs: ['longhorn', 'pony', 'tamworth', 'tauros', 'fallow', 'reddeer', 'bison'], needsPer: 1.5,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'beetle', size: 5, color: '#1a1e2a', show: 0.55 },
      desc: 'A big, shiny blue-black beetle that digs tunnels under cowpats and fills them with dung for its larvae. Dung beetles bury the dung, aerate the clay and feed badgers, bats and storks; they can only live where animals graze that aren\'t dosed with wormers.',
      hint: 'Grazing animals on the land, and no wormers.' });
  }
  {
    const w = habW({ MEADOW: 1, SHRUB: 0.8, RIPARIAN: 0.6, MARSH: 0.5, YOUNG_FOREST: 0.3, FARM: 0.05 });
    def({ key: 'bumblebee', quick: true, name: 'Buff-tailed bumblebee', sci: 'Bombus terrestris', iucn: 'LC', group: 'Insects', move: 'fly',
      speed: 1.4, hr: 1.2, max: 30, groupSize: [2, 4], sources: ['N', 'E', 'S', 'W'], mig: 0.9, breed: [1, 2, 3], litter: [2, 4], life: 0.5, mature: 0.08,
      season: [0, 1, 2, 3, 4, 5, 6],
      suit: (W, i) => w[W.habitat[i]] * Math.min(1, 0.1 + W.nectar[i] * 1.8),
      sprite: { kind: 'bee', size: 5, color: '#e8b82a', band: '#c89a1c', tailTip: '#ece4cc', dark: '#1a1612', show: 1.32 },
      desc: 'The queens wake in March and need flowers every month until autumn: sallow and blackthorn first, then clover, bramble, knapweed and thistle.',
      hint: 'Flowers from spring to autumn: blossoming scrub, then a flowery sward.' });
  }

  // ------------------------------------------------------------------ Reptiles & amphibians
  {
    const w = habW({ POND: 1, MARSH: 1, MEADOW: 0.6, RIPARIAN: 0.8, SHRUB: 0.6, YOUNG_FOREST: 0.4 });
    def({ key: 'toad', name: 'Common toad', sci: 'Bufo bufo', iucn: 'LC', group: 'Reptiles & amphibians', move: 'semi',
      speed: 0.4, hr: 6, max: 24, sources: ['N', 'E', 'S'], mig: 0.3, breed: [0], litter: [3, 5], life: 8, mature: 1,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPond[i], 12, 0.15) * (0.4 + 0.6 * Math.min(1, W.insects[i] * 1.5)),
      sprite: { kind: 'frog', size: 10, color: '#8a6a44', dark: '#5a4028' },
      desc: 'Walks back to the pond it was born in every March, in great crowds on wet nights.',
      hint: 'A pond to breed in, and rough grassland and scrub around it.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 0.7, MEADOW: 0.5, SHRUB: 0.7, YOUNG_FOREST: 0.6, RIPARIAN: 0.6 });
    def({ key: 'newt', name: 'Great crested newt', sci: 'Triturus cristatus', iucn: 'LC', group: 'Reptiles & amphibians', move: 'semi',
      speed: 0.35, hr: 5, max: 20, sources: ['N', 'E'], mig: 0.2, breed: [1, 2], litter: [2, 3], life: 12,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPond[i], 5, 0.05) * (W.distCover[i] <= 3 ? 1 : 0.4),
      // (fish eat its eggs and young: it breeds in the old field ponds, not the river)
      sprite: { kind: 'newt', size: 11, color: '#3a362e', belly: '#f0a02a' },
      desc: 'Britain\'s biggest newt: warty, nearly black, with a fiery orange belly and, in spring, a jagged crest on the male. It needs fish-free field ponds with scrub and long grass close by.',
      hint: 'Old field ponds without fish, with scrub and rough grass around them.' });
  }
  {
    const w = habW({ MARSH: 1, POND: 0.9, RIPARIAN: 0.9, MEADOW: 0.7, SHRUB: 0.7, CREEK: 0.6 });
    def({ key: 'grasssnake', huntsAshore: true, activeForager: true, name: 'Grass snake', sci: 'Natrix helvetica', iucn: 'LC', group: 'Reptiles & amphibians', move: 'semi',
      speed: 0.6, hr: 20, max: 6, sources: ['N', 'E', 'S'], mig: 0.25, breed: [3], litter: [3, 5], life: 12, mature: 2,
      prey: ['toad', 'newt'], preyPer: 4,
      suit: (W, i) => w[W.habitat[i]] * near(W.distWater[i], 8, 0.3),
      sprite: { kind: 'snake', size: 22, color: '#5a6a3a', stripe: '#5a6a3a', side: '#141410', belly: '#e8e0b8' },
      desc: 'Britain\'s biggest snake, olive with a yellow collar, harmless, and a strong swimmer. It hunts frogs and toads, and lays its eggs in warm, rotting heaps of vegetation.',
      hint: 'Ponds and wet grassland full of frogs and toads.' });
  }

  // ------------------------------------------------------------------ Fish
  {
    const w = habW({ CREEK: 1, RIVER: 0.5, POND: 0.3 });
    // The Adur's sea trout: brown trout that go to sea and come back up to spawn in clean gravel. When
    // the Environment Agency took out the Adur's weirs there in 2012, they were back within a year.
    def({ key: 'seatrout', name: 'Sea trout', sci: 'Salmo trutta', iucn: 'LC', group: 'Fish', move: 'swim',
      speed: 1.8, hr: 4, max: 16, minK: 1, groupSize: [1, 2], sources: ['S'], mig: 0.3, breed: [8, 9], litter: [2, 4], life: 6, mature: 2,
      suit: (W, i) => w[W.habitat[i]] * (W.connected[i] ? 1 : 0) * Math.max(0, Math.min(1, (W.waterQ[i] - 0.34) / 0.35)),
      sprite: { kind: 'fish', size: 18, color: '#c8ccd0', back: '#36506a', flank: '#c8d0d6', belly: '#f4f4ee', spots: '#1c2024', spotsHigh: true, finColor: '#6c7a86' },
      desc: 'A silver, sea-going brown trout. It runs up the Adur from the sea in autumn to spawn in clean gravel in the stream, if weirs and culverts don\'t stop it, and unlike a salmon it lives to come back another year.',
      hint: 'A shaded, clean stream with open passage down to the river.' });
  }
  {
    const w = habW({ POND: 1, CREEK: 0.7, RIVER: 0.8, MARSH: 0.4 });
    def({ key: 'roach', name: 'Roach', sci: 'Rutilus rutilus', iucn: 'LC', group: 'Fish', move: 'swim',
      speed: 1.2, hr: 2, max: 30, groupSize: [3, 5], sources: ['S'], mig: 0.3, breed: [1, 2], litter: [3, 6], life: 6, mature: 1,
      suit: (W, i) => w[W.habitat[i]] * (0.3 + 0.7 * W.waterQ[i]) * (W.connected[i] ? 1 : 0.4),
      sprite: { kind: 'fish', size: 11, color: '#b8c0c4', back: '#3a6a68', flank: '#c4ccce', belly: '#eeeee6', finColor: '#6e7468', tailColor: '#a86048', lowerFin: '#e05a26', eye: '#e0381c', noAdipose: true },
      desc: 'A silvery shoaling fish with red fins and eyes, in the ponds and the slow river. Food for herons, kingfishers and otters.',
      hint: 'Ponds and slow water connected to the river.' });
  }

  // ------------------------------------------------------------------ Later arrivals
  // (defined last: saves store each animal's species by its place in this list, so a species added
  // later goes at the end or old farms reload with every animal after it shifted one along)
  {
    // The same species as Atlanta's (animals-atlanta.js): the same model, climbing and acorn caching.
    // It comes in from the woods round about on its own once the farm has woodland with oaks and other
    // seed trees, and in May-July strips bark from young broadleaves (stripsBark: its daily odds;
    // sim/bark-stripping.js). No cull: wire tree guards spare a young tree.
    const mastTree = (W, i) => W.catalog.plants[W.tree[i]]?.barkStrip ? 1 : 0.6; // (oak, maple, hornbeam: acorns, keys, nutlets)
    def({ key: 'greysquirrel', stripsBark: 0.15, name: 'Grey squirrel', sci: 'Sciurus carolinensis', iucn: 'LC', group: 'Mammals', move: 'tree',
      speed: 1.4, hr: 12, max: 16, sources: ['N', 'E', 'W', 'S'], mig: 0.4, breed: [11, 3], litter: [2, 3], life: 5, mature: 0.6, // (litters in February and June)
      suit: (W, i) => (W.tree[i] && W.treeG[i] > 0.45 && !W.catalog.plants[W.tree[i]].conifer ? (0.4 + 0.6 * Math.min(1, W.nbCanopy[i])) * mastTree(W, i) : 0),
      // (enough wood to hold them: a few hedgerow oaks don't; the woods growing up through the scrub do)
      req: g => Math.min(1, Math.max(0, (g.forestTiles - 300) / 400)),
      fewerWith: { pinemarten: 0.5 }, // (where martens come back greys fall: they keep low and breed less in a marten's wood)
      sprite: { kind: 'squirrel', len: 16, color: '#8c8780', belly: '#e4dfd4', show: 1.35 },
      desc: 'Brought over from North America in the 1870s and let go on country estates, the grey squirrel is now in every wood in southern England, and the native red squirrel has been gone from Sussex for decades. Greys bury acorns and forget some, planting oaks, but in early summer they strip the bark off young oaks and maples for the sap beneath, stunting them or killing their tops.',
      hint: 'They come by themselves once there is woodland with oaks. Wire tree guards keep them off young trees.' });
  }
  {
    // A climber and a ground hunter (kind 'marten', animal-kinds.js: the squirrels' crown leaps and
    // trips to the ground, a hunter's day): field voles and grey squirrels, which
    // it takes far more than reds (greys spend longer on the ground and are heavier, so slower up a
    // trunk), and berries in autumn (berryMeal). Rare and slow to come: only once the farm holds the
    // inside of a real block of wood (woodCore, maps/weald.js) with old trees and snags to den in,
    // and then one or two at most.
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.7, RIPARIAN: 0.6 });
    def({ key: 'pinemarten', name: 'Pine marten', sci: 'Martes martes', iucn: 'LC', group: 'Mammals', move: 'tree',
      // (speed: quicker than a grey on the ground and up a trunk, as martens are)
      speed: 2.6, hr: 150, max: 2, minK: 1, sources: ['N', 'E', 'W'], mig: 0.05, breed: [1], litter: [2, 3], life: 8, mature: 1,
      prey: ['vole', 'greysquirrel'], huntsFirst: ['greysquirrel'], preyPer: 6, // (huntsFirst: in its woods it looks for greys before voles)
      suit: (W, i) => (W.tree[i] && W.treeG[i] > 0.45 ? w[W.habitat[i]] * (0.4 + 0.6 * Math.min(1, W.nbCanopy[i])) : 0),
      req: g => Math.min(1, Math.max(0, (stat(g, 'woodCore') - 30) / 50)) * Math.min(1, (g.bigTrees + g.snagCount * 3) / 400),
      sprite: { kind: 'marten', len: 20, color: '#5a3420', belly: '#4e2c1a', dark: '#2e1a10', bib: '#e8b46e', show: 1.25 },
      desc: 'A cat-sized, chestnut-brown climber with a creamy-yellow bib and a long bushy tail, at home in the treetops and on the woodland floor. Trapped and shot almost out of southern England by 1900, it has lately been seen in Sussex woods again. Where martens come back, grey squirrels decline: greys spend more time on the ground than reds and are slower up a trunk.',
      hint: 'A big block of woodland with old trees and snags to den in. It comes by itself, slowly.' });
  }

  return {
    groups: ['The herd', 'Mammals', 'Birds', 'Insects', 'Reptiles & amphibians', 'Fish'],
    names: {
      longhorn: ['longhorn', 'longhorns'], pony: ['Exmoor pony', 'Exmoor ponies'], tamworth: ['Tamworth pig', 'Tamworth pigs'], tauros: ['Tauros', 'Tauros cattle'],
      fallow: ['fallow deer', 'fallow deer'], reddeer: ['red deer', 'red deer'], roedeer: ['roe deer', 'roe deer'], bison: ['bison', 'bison'],
      beaver: ['beaver', 'beavers'], fox: ['fox', 'foxes'], badger: ['badger', 'badgers'], hare: ['brown hare', 'brown hares'], rabbit: ['rabbit', 'rabbits'],
      vole: ['field vole', 'field voles'], greysquirrel: ['grey squirrel', 'grey squirrels'], pinemarten: ['pine marten', 'pine martens'], dormouse: ['dormouse', 'dormice'], bat: ['barbastelle', 'barbastelles'],
      nightingale: ['nightingale', 'nightingales'], turtledove: ['turtle dove', 'turtle doves'], cuckoo: ['cuckoo', 'cuckoos'], jay: ['jay', 'jays'],
      woodpigeon: ['woodpigeon', 'woodpigeons'], woodpecker: ['great spotted woodpecker', 'great spotted woodpeckers'], stork: ['white stork', 'white storks'],
      heron: ['grey heron', 'grey herons'], kingfisher: ['kingfisher', 'kingfishers'], mallard: ['mallard', 'mallards'], buzzard: ['buzzard', 'buzzards'],
      kite: ['red kite', 'red kites'], peregrine: ['peregrine', 'peregrines'], raven: ['raven', 'ravens'], barnowl: ['barn owl', 'barn owls'], tawnyowl: ['tawny owl', 'tawny owls'],
      emperor: ['purple emperor', 'purple emperors'], dungbeetle: ['dor beetle', 'dor beetles'], bumblebee: ['bumblebee', 'bumblebees'],
      toad: ['common toad', 'common toads'], newt: ['great crested newt', 'great crested newts'], grasssnake: ['grass snake', 'grass snakes'],
      seatrout: ['sea trout', 'sea trout'], roach: ['roach', 'roach'],
    },
    // how far each keeps from people on the trails and safari tracks (0..1)
    shy: {
      longhorn: 0, pony: 0.05, tamworth: 0, tauros: 0.2, fallow: 0.6, reddeer: 0.6, roedeer: 0.6, bison: 0.3, beaver: 0.7, fox: 0.6, badger: 0.8,
      hare: 0.4, rabbit: 0.2, vole: 0.05, greysquirrel: 0.1, pinemarten: 0.8, dormouse: 0.6, bat: 0.05, nightingale: 0.3, turtledove: 0.6, cuckoo: 0.4, jay: 0.5, woodpigeon: 0.1,
      woodpecker: 0.3, stork: 0.3, heron: 0.5, kingfisher: 0.4, mallard: 0.15, buzzard: 0.4, kite: 0.3, peregrine: 0.5, raven: 0.5, barnowl: 0.4,
      tawnyowl: 0.4, emperor: 0.2, dungbeetle: 0, bumblebee: 0, toad: 0.1, newt: 0.2, grasssnake: 0.5, seatrout: 0.3, roach: 0.1,
    },
    frugivores: ['tamworth', 'badger', 'fox', 'jay', 'woodpigeon', 'dormouse', 'nightingale', 'pinemarten'],
    // (the deer fence round the estate holds the herds and the big deer in; roe jump it, and foxes,
    // badgers and hares go under)
    fenced: ['longhorn', 'pony', 'tamworth', 'tauros', 'fallow', 'reddeer', 'bison'],
    damBuilders: ['beaver'],
    browsers: { longhorn: 0.004, tauros: 0.005, fallow: 0.004, reddeer: 0.006, roedeer: 0.006, bison: 0.006, pony: 0.002 },
    fishHunters: { heron: 'fish', kingfisher: 'fish' },
  };
}
