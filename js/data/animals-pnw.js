// Pacific Northwest wildlife (the Hollis farm map). Each species describes where it can live
// (suit: per-tile 0..1) and what it needs across the whole property (req: multiplier on
// carrying capacity). Carrying capacity K = sum(suit) / hr (home range in tiles), capped at max.
// Months: 0=Mar ... 9=Dec 10=Jan 11=Feb

import { habW, near } from './animals.js';
import { bedDrop } from '../maps/landform.js';

/** @param {import('./contracts.js').DefineAnimal} def */
export default function buildPnwAnimals(def) {
  // ------------------------------------------------------------------ Mammals
  {
    const w = habW({ MEADOW: 1, RIPARIAN: 0.5, SHRUB: 0.3, INVASIVE: 0.15, FARM: 0.025, MARSH: 0.2 });
    def({ key: 'vole', name: "Townsend's vole", sci: 'Microtus townsendii', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 0.8, hr: 6, max: 36, sources: ['W', 'E', 'N'], mig: 0.6, breed: [0, 1, 2, 3, 4, 5, 6], litter: [2, 4], life: 1.3, mature: 0.15,
      suit: (W, i) => w[W.habitat[i]] * (0.5 + 0.5 * Math.min(1, W.graze[i] * 1.5)),
      sprite: { kind: 'rodent', meadowSculpt: true, beat: 3.8, len: 12, color: '#6b5642', belly: '#8d7a62' },
      desc: 'A chunky meadow vole. Not glamorous, but it feeds hawks, owls, coyotes and snakes.',
      hint: 'Grassy native meadows.' });
  }
  {
    const w = habW({ SHRUB: 1, RIPARIAN: 0.8, INVASIVE: 0.55, MEADOW: 0.35, YOUNG_FOREST: 0.45 });
    def({ key: 'rabbit', kg: 0.7, name: 'Brush rabbit', sci: 'Sylvilagus bachmani', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.3, hr: 14, max: 20, groupSize: [1, 2], sources: ['W', 'E'], mig: 0.4, breed: [0, 1, 2, 3, 4, 5], litter: [2, 4], life: 3, mature: 0.3,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 2, 0.3),
      sprite: { kind: 'rabbit', brushSculpt: true, beat: 2.1, len: 18, color: '#7a6448', belly: '#a89478', show: 1.3 },
      desc: 'A small, dark rabbit that never strays far from dense brush.',
      hint: 'Dense shrubs next to open ground.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.35 });
    // a tree squirrel like Atlanta's gray squirrel (move 'tree', the squirrel kind's crownLeap and
    // groundForage): it lives in the conifer crowns and comes down to forage and cache
    def({ key: 'squirrel', eatsMast: 0.15, name: 'Douglas squirrel', sci: 'Tamiasciurus douglasii', iucn: 'LC', group: 'Mammals', move: 'tree',
      speed: 1.4, hr: 12, max: 20, sources: ['N', 'E'], mig: 0.4, breed: [1, 2], litter: [2, 4], life: 5, mature: 0.5,
      suit: (W, i) => (W.tree[i] && W.treeG[i] > 0.45 ? w[W.habitat[i]] * (W.conifer[i] ? 1 : 0.25) : 0),
      sprite: { kind: 'squirrel', douglasSculpt: true, len: 14, color: '#6e4a2e', belly: '#d9954a', show: 1.25 },
      desc: 'The chattering "chickaree" of conifer forests. It leaps from crown to crown and comes down to stash cones and bury acorns, planting the odd oak.',
      hint: 'Maturing conifer forest, crowns close enough to leap.' });
  }
  {
    const w = habW({ MEADOW: 0.7, SHRUB: 1, YOUNG_FOREST: 0.9, RIPARIAN: 0.85, MATURE_FOREST: 0.45, INVASIVE: 0.25, FARM: 0.05, MARSH: 0.2 });
    // antlerYear (black-tails cast in February and March, clean by early September)
    def({ key: 'deer', antlerThrash: true, antlerYear: [112, 49, 8], kg: 55, herd: true, familyHerd: true, familySize: 4, herdR: 1.4, name: 'Black-tailed deer', sci: 'Odocoileus hemionus columbianus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.6, hr: 45, max: 14, minK: 1.5, groupSize: [1, 2], sources: ['N', 'E'], mig: 0.35, breed: [2, 3], litter: [1, 2], life: 10,
      suit: (W, i) => w[W.habitat[i]] * near(W.distCover[i], 4, 0.3) * (0.6 + 0.4 * Math.min(1, W.browse[i])),
      sprite: { kind: 'deer', slender: true, blacktail: true, len: 34, h: 16, leg: 16, color: '#8a6a48', belly: '#c9b595', dark: '#3a2c20', tailTop: '#1f1914',
        male: { len: 37, h: 18, leg: 17, antlers: 'mule' }, maleName: 'adult buck' },
      desc: 'Coastal mule deer. Browses shrubs along forest edges and hides fawns in tall grass.',
      hint: 'A patchwork of shrubs, young forest and meadow. Fences stop deer from wandering in.' });
  }
  {
    const w = habW({ MEADOW: 1, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.55, RIPARIAN: 0.6, SHRUB: 0.5, MARSH: 0.25 });
    def({ key: 'elk', varies: { size: 0.05, coat: true, rack: true }, antlerThrash: true, eatsMast: 0.1, jinks: false, wallow: { rut: true, size: 1 }, kg: 300, herd: true, familyHerd: true, familySize: 7, herdR: 1.6,
      bachelorSize: 3, bachelorR: 4.5, bachelorJoin: 8, bachelorSoloAge: 6,
      name: 'Roosevelt elk', sci: 'Cervus canadensis roosevelti', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.5, hr: 120, max: 14, minK: 3, groupSize: [3, 5], sources: ['N'], mig: 0.3, intro: 15000,
      breed: [2, 3], litter: [1, 1], life: 14, mature: 2,
      suit: (W, i) => w[W.habitat[i]],
      req: g => Math.min(1, g.forestTiles / 120),
      sprite: { scale: 0.85, kind: 'deer', elkSculpt: true, slender: true, len: 48, h: 22, leg: 22, color: '#a3865f', belly: '#4f3a2a', dark: '#4a3322', neck: '#4f3a28', rump: '#d9c6a0',
        depth: 0.9, neckWidth: 0.2, headSize: 1.15, snoutLen: 1.3, muzzleDepth: 0.56, muzzleWidth: 0.46, earSize: 1.2, legs: '#3e2c1f', tailLen: 0.5, tailW: 0.7, tailTop: '#d9c6a0', // (elk: a pale tan body over a dark belly, a long body, a long straight face, smaller ears, dark legs, a short pale tail on the pale rump)
        face: { brow: 0.15, bridge: 0.2, ring: 0.1, tear: 0.4, band: 0, chin: 0.25, spot: 0, throat: 0, grey: 0.1 },
        male: { len: 52, h: 24, leg: 23, antlers: 'elk' }, maleName: 'adult bull' },
      desc: 'The largest elk in North America. Herds graze meadows and shelter in old forest.',
      hint: 'Large native meadows beside forest.' });
  }
  {
    const wt = habW({ CREEK: 1, POND: 0.9, MARSH: 0.8, RIVER: 0.3, RIPARIAN: 0.35 });
    // (hr 20: a family of about five, the parents and two years' young, shares one stretch of creek,
    // so the farm's creek holds a colony; at 40 it held two or three, and one alone builds nothing: 0034)
    def({ key: 'beaver', tailSlap: ['cougar', 'coyote', 'bobcat', 'bear'], name: 'North American beaver', sci: 'Castor canadensis', iucn: 'LC', group: 'Mammals', move: 'semi',
      speed: 0.9, hr: 20, max: 8, groupSize: [2, 2], sources: ['S'], mig: 0.2, intro: 3000,
      breed: [1], litter: [1, 3], life: 12, mature: 2,
      suit: (W, i) => wt[W.habitat[i]] * near(W.distWoody[i], 3, 0.1),
      sprite: { kind: 'beaver', riverSculpt: true, len: 26, color: '#5b3f2a', belly: '#6d4d34' },
      desc: 'Nature\'s engineer. Beavers dam creeks, flood new wetlands, and coppice willow and alder.',
      hint: 'A creek or pond lined with willow, alder or cottonwood.' });
  }
  {
    const wt = habW({ POND: 1, CREEK: 0.85, MARSH: 0.6, RIVER: 0.8, RIPARIAN: 0.25 });
    def({ key: 'otter', shakesWater: 0.2, bankSlide: true, name: 'North American river otter', sci: 'Lontra canadensis', iucn: 'LC', group: 'Mammals', move: 'semi',
      speed: 1.6, hr: 70, max: 4, groupSize: [1, 2], sources: ['S'], mig: 0.3, breed: [1], litter: [1, 3], life: 10,
      suit: (W, i) => wt[W.habitat[i]] * (0.4 + 0.6 * W.waterQ[i]) * (W.connected[i] ? 1 : 0.5),
      req: g => g.fishIndex >= 4 ? 1 : g.fishIndex / 4,
      sprite: { kind: 'otter', ripple: true, len: 30, color: '#4a3526', belly: '#8a7358' },
      desc: 'Playful and always hungry. Otters travel whole watersheds following fish.',
      hint: 'Clean, fish-filled water connected to the river.' });
  }
  {
    const w = habW({ RIPARIAN: 1, MARSH: 0.6, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.5, SHRUB: 0.5, DEVELOPED: 0.35, FARM: 0.03, INVASIVE: 0.4 });
    def({ key: 'raccoon', shakesWater: 0.29, name: 'Raccoon', sci: 'Procyon lotor', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.1, hr: 35, max: 8, sources: ['W', 'E'], mig: 0.4, breed: [2], litter: [2, 4], life: 5,
      suit: (W, i) => w[W.habitat[i]] * near(W.distWater[i], 6, 0.4),
      sprite: { kind: 'raccoon', raccoonSculpt: true, beat: 1.65, len: 22, color: '#77716a', belly: '#9c958c', dark: '#2a2622' },
      desc: 'A clever generalist that forages frogs, crayfish, berries and anything left in the barn.',
      hint: 'Anywhere near water with some cover. Not picky.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.35, SHRUB: 0.6, YOUNG_FOREST: 0.35, INVASIVE: 0.3, RIPARIAN: 0.4 });
    def({ key: 'coyote', shakesWater: 0.48, name: 'Coyote', sci: 'Canis latrans', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 2, hr: 130, max: 5, sources: ['E', 'W'], mig: 0.3, breed: [2], litter: [2, 4], life: 8,
      prey: ['vole', 'rabbit'], preyPer: 6, mouser: true,
      ranges: true, // (its range runs over the neighbours' farms too: one passes through now and then while none live here)
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'canine', len: 30, h: 12, leg: 13, color: '#9c8466', belly: '#cdbfa6', dark: '#4a3b2c', depth: 0.86, prairieSculpt: true, beat: 1.32, wedgeFace: true },
      desc: 'An adaptable hunter of voles and rabbits. Keeps rodent numbers in check.',
      hint: 'Open ground with plenty of voles and rabbits.' });
  }
  {
    const w = habW({ SHRUB: 1, YOUNG_FOREST: 1, MATURE_FOREST: 0.7, RIPARIAN: 0.8, MEADOW: 0.35 });
    def({ key: 'bobcat', name: 'Bobcat', sci: 'Lynx rufus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.6, hr: 180, max: 3, sources: ['E', 'N'], mig: 0.25, breed: [2], litter: [1, 3], life: 10,
      prey: ['rabbit', 'vole', 'squirrel', 'meadowlark'], preyPer: 7, stalker: 0.72,
      suit: (W, i) => w[W.habitat[i]],
      // Its baked drink already folds all four legs. Skip the extra feline body drop.
      drinkPose: 'bend', sprite: { kind: 'feline', len: 26, h: 12, leg: 12, color: '#a0825c', belly: '#d8c7a8', dark: '#4d3a28', bobtail: true, bobcatSculpt: true, beat: 1.35 },
      desc: 'A secretive, spotted wild cat that ambushes rabbits from brushy cover.',
      hint: 'Brushy young forest with lots of rabbits.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.8, RIPARIAN: 0.9, SHRUB: 0.7, MEADOW: 0.3, MARSH: 0.3 });
    def({ key: 'bear', backRub: true, shakesWater: 0.31, name: 'American black bear', sci: 'Ursus americanus', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.2, hr: 400, max: 2, sources: ['N'], mig: 0.25, breed: [3], litter: [1, 2], life: 20, mature: 3,
      suit: (W, i) => w[W.habitat[i]],
      req: g => Math.min(1, g.berryTiles / 150) * (g.forestTiles > 150 ? 1 : g.forestTiles / 150) + g.salmonBonus,
      sprite: { kind: 'bear', bearSculpt: true, len: 40, h: 22, leg: 12, color: '#1f1a17', belly: '#2d2622', muzzle: '#8a6a4a' },
      desc: 'Mostly eats berries, roots and insects, plus salmon in the fall. Needs a big, wild home.',
      hint: 'Forest with lots of berry shrubs. Salmon help a lot.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.8, SHRUB: 0.5, RIPARIAN: 0.6 });
    def({ key: 'cougar', fixedMax: true, name: 'Cougar', sci: 'Puma concolor', iucn: 'LC', group: 'Mammals', move: 'ground',
      speed: 1.8, hr: 450, max: 1, sources: ['N'], mig: 0.3, breed: [], life: 12, mature: 2,
      prey: ['deer', 'elk'], preyPer: 6, travels: true, stalker: 1,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'feline', cougarSculpt: true, len: 42, h: 16, leg: 16, color: '#b08a5e', belly: '#e0cfb0', dark: '#4d3a28', longtail: true },
      desc: 'The apex predator of Cascadia. Its presence keeps deer moving so streamside plants can recover.',
      hint: 'Forest and a healthy deer or elk herd.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 1, CREEK: 0.8, MEADOW: 0.6, RIPARIAN: 0.8, YOUNG_FOREST: 0.4, RIVER: 0.5 });
    def({ key: 'bat', name: 'Little brown bat', sci: 'Myotis lucifugus', iucn: 'EN', group: 'Mammals', move: 'fly',
      speed: 3, hr: 8, max: 20, sources: ['N', 'E', 'S', 'W'], mig: 0.3, breed: [3], litter: [1, 1], life: 8,
      season: [0, 1, 2, 3, 4, 5, 6, 7],
      suit: (W, i) => w[W.habitat[i]] * Math.min(1, W.insects[i] * 1.4),
      req: g => Math.min(1, (g.snagCount * 3 + g.nestboxCount * 5 + g.structureCount * 4) / 20),
      sprite: { kind: 'bat', myotisSculpt: true, size: 12, color: '#4a3a30' },
      desc: 'Eats up to half its weight in insects each night over ponds and meadows. Hibernates off-site in winter.',
      hint: 'Insect-rich water and meadows, plus roosts: snags, nest boxes or old buildings.' });
  }

  // ------------------------------------------------------------------ Birds
  {
    const w = habW({ MEADOW: 0.8, SHRUB: 0.85, YOUNG_FOREST: 0.8, RIPARIAN: 0.9, MATURE_FOREST: 0.4, FARM: 0.04, DEVELOPED: 0.3, INVASIVE: 0.3 });
    def({ key: 'robin', name: 'American robin', sci: 'Turdus migratorius', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 12, max: 20, sources: ['N', 'E', 'S', 'W'], mig: 0.5, breed: [1, 2, 3], litter: [2, 3], life: 3,
      suit: (W, i) => w[W.habitat[i]] * (0.6 + 0.4 * Math.min(1, W.berries[i] + W.insects[i])),
      sprite: { kind: 'songbird', birdSculpt: 'robin', billShape: 'thrush', posture: 0.55, legH: 0.27, headR: 0.18, bodyR: [0.4, 0.27, 0.24], tailLength: 0.48, size: 12, color: '#5a5048', breast: '#d86a2e', head: '#2e2926', bill: '#e0a830', ring: '#f2eee6' },
      desc: 'Tugs worms from lawns and gorges on berries, spreading seeds as it goes.',
      hint: 'Almost anywhere with some trees and open ground.' });
  }
  {
    def({ key: 'hummingbird', name: 'Rufous hummingbird', sci: 'Selasphorus rufus', iucn: 'NT', group: 'Birds', move: 'fly',
      speed: 4, hr: 6, max: 14, sources: ['S'], mig: 0.5, breed: [2, 3], litter: [1, 2], life: 4,
      season: [0, 1, 2, 3, 4, 5],
      suit: (W, i) => Math.min(1, W.nectar[i] * 1.2) * near(W.distCover[i], 3, 0.3),
      sprite: { kind: 'hummer', birdSculpt: 'hummingbird', size: 7, color: '#588254', breast: '#f0e4d4', head: '#588254', flanks: '#c8844e', tail: '#b8682e', tailTip: '#eeeae2',
        male: { birdSculpt: 'hummingbirdMale', color: '#c8642e', head: '#b8682e', gorget: '#e8482a', flanks: null, tailTip: null }, maleName: 'adult male' },
      desc: 'Flies 3,000 miles from Mexico each spring, timing its arrival with salmonberry flowers.',
      hint: 'Lots of flowers blooming in spring and summer.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.005 });
    def({ key: 'meadowlark', name: 'Western meadowlark', sci: 'Sturnella neglecta', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'ground', // (a domed grass cup on the ground)
      speed: 3, hr: 20, max: 10, minK: 2, sources: ['S', 'W'], mig: 0.35, breed: [1, 2, 3], litter: [2, 3], life: 4,
      suit: (W, i) => w[W.habitat[i]] * (W.distForest[i] >= 4 ? 1 : 0.25),
      sprite: { kind: 'songbird', birdSculpt: 'meadowlark', billShape: 'spike', posture: 0.16, legH: 0.3, headR: 0.17, headLong: 1.18, bodyR: [0.42, 0.27, 0.26], tailLength: 0.26, tailWidth: 0.17, size: 13, color: '#8a6e4a', breast: '#f0c83a', head: '#7a6040', vee: true },
      desc: 'Its flute-like song was once the sound of every Puget lowland prairie. Now rare west of the Cascades.',
      hint: 'Big, open native meadows away from trees.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.7, RIPARIAN: 0.4 });
    def({ key: 'jay', name: "Steller's jay", sci: 'Cyanocitta stelleri', iucn: 'LC', group: 'Birds', move: 'fly', caches: 30, eatsMast: 0.4, mobs: ['hawk', 'owl'],
      speed: 3, hr: 25, max: 10, sources: ['N', 'E'], mig: 0.4, breed: [1, 2], litter: [2, 3], life: 6,
      suit: (W, i) => w[W.habitat[i]] * (W.conifer[i] || W.distForest[i] <= 1 ? 1 : 0.4),
      sprite: { kind: 'songbird', birdSculpt: 'jay', billShape: 'stout', posture: 0.4, legH: 0.25, tailLength: 0.58, tailGraduation: 0.15, size: 14, color: '#2a4a8a', breast: '#3a62a8', head: '#1c1c2a', crest: 'tall' },
      desc: 'A loud, crested blue jay of conifer forests. Buries seeds and forgets some, planting trees.',
      hint: 'Conifer forest.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.3, RIPARIAN: 0.3 });
    def({ key: 'woodpecker', name: 'Pileated woodpecker', sci: 'Dryocopus pileatus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 150, max: 3, sources: ['N'], mig: 0.3, breed: [1, 2], litter: [1, 2], life: 9,
      suit: (W, i) => w[W.habitat[i]] * near(W.distSnag[i], 5, 0.25),
      req: g => Math.min(1, g.snagCount / 4),
      sprite: { kind: 'woodpecker', birdSculpt: 'woodpecker', size: 16, color: '#1e1c1c', breast: '#1e1c1c', head: '#d8322a' },
      desc: 'A crow-sized woodpecker whose rectangular holes become homes for owls, ducks and bats.',
      hint: 'Mature forest with standing dead trees (snags).' });
  }
  {
    const w = habW({ MARSH: 1, POND: 0.6, CREEK: 0.8, RIVER: 0.35 });
    def({ key: 'heron', name: 'Great blue heron', sci: 'Ardea herodias', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 60, max: 4, sources: ['S'], mig: 0.4, breed: [1, 2], litter: [1, 2], life: 15,
      suit: (W, i) => w[W.habitat[i]] * (0.4 + 0.6 * W.waterQ[i]),
      req: g => Math.min(1, (g.fishIndex + g.frogIndex) / 5),
      sprite: { scale: 0.72, kind: 'heron', birdSculpt: 'heron', size: 26, color: '#7c8ea0', breast: '#b9c3cc', head: '#e8ecee', flight: '#2a2e38' },
      desc: 'Stands motionless in the shallows, then strikes. Hunts fish, frogs, and voles.',
      hint: 'Shallow marshes with fish and frogs.' });
  }
  {
    const w = habW({ POND: 1, CREEK: 1, RIVER: 0.6, MARSH: 0.3 });
    def({ key: 'kingfisher', groundFeed: false, billFisher: true, name: 'Belted kingfisher', sci: 'Megaceryle alcyon', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'bank', // (digs a burrow in a creek bank)
      speed: 3.5, hr: 50, max: 3, sources: ['S'], mig: 0.4, breed: [2], litter: [2, 3], life: 5,
      suit: (W, i) => w[W.habitat[i]] * W.waterQ[i] * near(W.distPerch[i], 2, 0.2),
      req: g => Math.min(1, g.fishIndex / 4),
      sprite: { kind: 'songbird', birdSculpt: 'kingfisher', billShape: 'dagger', posture: 0.6, legH: 0.07, headR: 0.23, headLong: 1.12, bodyR: [0.37, 0.26, 0.24], tailLength: 0.32, size: 13, color: '#4a6a8a', breast: '#f2f2ee', head: '#3a5a7a', crest: 'shaggy', band: '#b0502a', wingShape: 'pointed' },
      desc: 'Rattles along creeks and dives for small fish from an overhanging branch.',
      hint: 'Clear water with fish and overhanging perches.' });
  }
  {
    // Fast, clear creek water only: clean enough for caddisfly and mayfly larvae (water quality:
    // shade and native banks), and best where it runs fastest, over a riffle or a fall (bedDrop).
    // A pair holds a reach of creek; nothing else will do, not even a pond on the same creek.
    const w = habW({ CREEK: 1 });
    def({ key: 'dipper', name: 'American dipper', sci: 'Cinclus mexicanus', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'bank', // (a moss dome on a ledge by the creek, entrance hole)
      wades: true, fastWater: true, bobs: true, flitsLow: true, sitsInCrowns: false, perches: false,
      groundFeed: false, flocks: false, hops: false, bathes: false,
      speed: 2.5, hr: 12, max: 4, groupSize: [1, 2], sources: ['N', 'E'], mig: 0.3, breed: [1, 2], litter: [2, 4], life: 4,
      suit: (W, i) => w[W.habitat[i]] * Math.max(0, Math.min(1, (W.waterQ[i] - 0.25) / 0.35)) * (0.4 + 0.6 * Math.min(1, bedDrop(W, i) / 0.4)),
      req: g => Math.min(1, g.cleanWater / 15),
      sprite: { kind: 'songbird', billShape: 'needle', posture: 0.3, legH: 0.27, headR: 0.17, bodyR: [0.36, 0.28, 0.26], size: 11, color: '#646a71', breast: '#6c7279', head: '#6e6964', bill: '#26241f', cocked: true, birdSculpt: 'dipper' },
      desc: 'North America\'s only truly aquatic songbird. It bobs on splash rocks, then walks right under fast water to pick insect larvae off the stones.',
      hint: 'A clear, shaded, fast-flowing creek, best of all one with a waterfall.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 1, CREEK: 0.5 });
    def({ key: 'woodduck', eatsMast: 0.3, nestHole: true, name: 'Wood duck', sci: 'Aix sponsa', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 20, max: 10, groupSize: [1, 2], sources: ['S'], mig: 0.4, breed: [1, 2], litter: [2, 4], life: 4,
      suit: (W, i) => w[W.habitat[i]] * (W.distForest[i] <= 2 || W.distNest[i] <= 3 ? 1 : 0.2),
      sprite: { kind: 'duck', birdSculpt: 'woodduck', size: 15, woodduck: true, color: '#786958', head: '#777873', breast: '#ada18a', mottled: true, eyePatch: true, bill: '#575a53', speculum: '#2a5aa0',
        male: { birdSculpt: 'woodduckDrake', color: '#9d8866', head: '#2a6a4a', breast: '#8a3a2a', fancy: true, eye: '#b44736', mottled: false, eyePatch: false }, maleName: 'adult drake' },
      desc: 'The most ornate duck in North America. Nests in tree cavities or nest boxes near wooded ponds.',
      hint: 'Ponds with trees or nest boxes close by.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 0.9, CREEK: 0.35, RIVER: 0.4 });
    def({ key: 'mallard', name: 'Mallard', sci: 'Anas platyrhynchos', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2.5, hr: 12, max: 14, groupSize: [2, 2], sources: ['S', 'W'], mig: 0.5, breed: [1, 2], litter: [2, 4], life: 4,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'duck', birdSculpt: 'mallard', size: 15, mallard: true, color: '#917650', head: '#a08b65', breast: '#b79d70', mottled: true, faceStripe: true, bill: '#c08c4c', speculum: '#3a48b8',
        male: { birdSculpt: 'mallardDrake', color: '#92948a', head: '#276b40', breast: '#754532', mottled: false, faceStripe: false, collar: true, bill: '#e0b73f', tail: '#ece8da', tailTip: '#262b25', tailLength: 0.3, curlTail: true }, maleName: 'adult drake' },
      desc: 'The familiar dabbling duck. Shows up on almost any pond.',
      hint: 'Any pond or marsh.' });
  }
  {
    const w = habW({ MEADOW: 1, FARM: 0.45, SHRUB: 0.45, RIPARIAN: 0.3, INVASIVE: 0.2 });
    def({ key: 'hawk', name: 'Red-tailed hawk', sci: 'Buteo jamaicensis', iucn: 'LC', group: 'Birds', move: 'fly', carries: ['vole', 'gartersnake'], soar: true,
      speed: 3, hr: 250, max: 2, sources: ['N', 'E', 'S', 'W'], mig: 0.35, breed: [1], litter: [1, 2], life: 12,
      prey: ['vole', 'rabbit', 'gartersnake'], preyPer: 8,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPerch[i], 6, 0.3),
      sprite: { kind: 'raptor', birdSculpt: 'hawk', posture: 0.55, headR: 0.16, bodyR: [0.49, 0.28, 0.25], tailLength: 0.36, tailWidth: 0.24, size: 22, color: '#6a4a30', breast: '#e8dcc6', head: '#5a3c26', tail: '#b0502a', bill: '#3a3632' },
      desc: 'Circles over open country, then drops onto voles. Perches on tall snags and trees.',
      hint: 'Open meadows full of voles, with tall perches.' });
  }
  {
    const w = habW({ YOUNG_FOREST: 0.8, MATURE_FOREST: 1, RIPARIAN: 0.7, MEADOW: 0.3 });
    def({ key: 'owl', name: 'Great horned owl', sci: 'Bubo virginianus', iucn: 'LC', group: 'Birds', move: 'fly', carries: ['vole', 'squirrel', 'rabbit'],
      speed: 2.5, hr: 220, max: 2, sources: ['N', 'E'], mig: 0.3, breed: [11, 0], litter: [1, 2], life: 13,
      prey: ['vole', 'rabbit', 'squirrel'], preyPer: 8,
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'owl', birdSculpt: 'owl', size: 20, color: '#6a5238', breast: '#c9b08a', head: '#6a5238' },
      desc: 'The tiger of the sky. Hoots through winter nights and nests before anything else.',
      hint: 'Forest next to open hunting ground with rodents.' });
  }
  {
    const w = habW({ RIVER: 1, POND: 0.8, CREEK: 0.5, MARSH: 0.5 });
    def({ key: 'eagle', flightBout: 'soar', name: 'Bald eagle', sci: 'Haliaeetus leucocephalus', iucn: 'LC', group: 'Birds', move: 'fly', carries: ['cutthroat'],
      speed: 3, hr: 350, max: 2, sources: ['S'], mig: 0.3, breed: [0], litter: [1, 2], life: 20, mature: 4,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPerch[i], 3, 0.2),
      req: g => Math.min(1, g.fishIndex / 6 + g.salmonBonus) * (g.bigTrees >= 3 ? 1 : 0.3),
      sprite: { kind: 'raptor', birdSculpt: 'eagle', beak: 0.21, posture: 0.45, legH: 0.18, headR: 0.16, headLong: 1.2, bodyR: [0.52, 0.27, 0.25], span: 1.05, tailLength: 0.36, tailGraduation: 0.12, size: 30, color: '#3a2a1e', breast: '#3a2a1e', head: '#f4f2ea', tail: '#f4f2ea' },
      desc: 'Gathers along Northwest rivers each winter to feast on spawned-out salmon.',
      hint: 'Big trees beside fish-rich water. Salmon runs bring them in.' });
  }
  {
    const w = habW({ RIPARIAN: 1, YOUNG_FOREST: 0.9, SHRUB: 0.7, MATURE_FOREST: 0.6 });
    def({ key: 'thrush', name: "Swainson's thrush", sci: 'Catharus ustulatus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 3, hr: 10, max: 14, sources: ['S'], mig: 0.45, breed: [3, 4], litter: [2, 3], life: 4,
      season: [2, 3, 4, 5, 6],
      suit: (W, i) => w[W.habitat[i]],
      sprite: { kind: 'songbird', birdSculpt: 'thrush', billShape: 'thrush', posture: 0.62, legH: 0.24, headR: 0.17, bodyR: [0.37, 0.25, 0.22], tailLength: 0.42, size: 12, color: '#7a6a4a', breast: '#e0d0b0', head: '#7a6a4a', spots: true },
      desc: 'Its spiraling, flute-like song means summer evenings in the PNW. Winters in the tropics.',
      hint: 'Dense streamside thickets and young forest.' });
  }
  {
    const w = habW({ MATURE_FOREST: 1, YOUNG_FOREST: 0.4, RIPARIAN: 0.5 });
    def({ key: 'wren', name: 'Pacific wren', sci: 'Troglodytes pacificus', iucn: 'LC', group: 'Birds', move: 'fly',
      speed: 2, hr: 10, max: 12, sources: ['N'], mig: 0.35, breed: [1, 2], litter: [2, 3], life: 3,
      suit: (W, i) => w[W.habitat[i]] * near(W.distLog[i], 3, 0.3),
      sprite: { kind: 'songbird', birdSculpt: 'wren', billShape: 'needle', posture: 0.3, legH: 0.18, headR: 0.18, bodyR: [0.33, 0.27, 0.25], size: 8, color: '#6a4a30', breast: '#8a6a48', head: '#6a4a30', cocked: true },
      desc: 'A tiny brown bird with an enormous song, flitting among mossy logs and ferns.',
      hint: 'Mature forest with fallen logs.' });
  }

  // ------------------------------------------------------------------ Amphibians & reptiles
  {
    const w = habW({ MARSH: 1, POND: 0.5, MEADOW: 0.4, RIPARIAN: 0.6, SHRUB: 0.3, YOUNG_FOREST: 0.3, CREEK: 0.3 });
    def({ key: 'treefrog', name: 'Pacific chorus frog', sci: 'Pseudacris regilla', iucn: 'LC', group: 'Amphibians & reptiles', move: 'semi',
      speed: 0.5, hr: 3, max: 40, sources: ['N', 'E', 'S', 'W'], mig: 0.5, breed: [0, 1], litter: [2, 4], life: 3,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPond[i], 4, 0.05),
      sprite: { kind: 'frog', size: 7, color: '#5a9a3a', dark: '#2a4a1e', chorusSculpt: true },
      desc: 'The "ribbit" of Hollywood movies. Breeds in shallow, fishless wetlands.',
      hint: 'Shallow marshes and ponds with vegetation.' });
  }
  {
    const w = habW({ MARSH: 1, POND: 0.7, RIPARIAN: 1, YOUNG_FOREST: 0.6, MATURE_FOREST: 0.7, CREEK: 0.3 });
    def({ key: 'redlegged', name: 'Northern red-legged frog', sci: 'Rana aurora', iucn: 'LC', group: 'Amphibians & reptiles', move: 'semi',
      speed: 0.6, hr: 6, max: 24, sources: ['N', 'E'], mig: 0.12, intro: 800, breed: [11, 0], litter: [2, 3], life: 8,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPond[i], 3, 0.05) * (W.distForest[i] <= 4 ? 1 : 0.2),
      sprite: { kind: 'frog', size: 10, color: '#8a6a4a', dark: '#b03a2a', redLegSculpt: true },
      desc: 'A declining native frog that breeds in shaded ponds and lives in damp forest.',
      hint: 'Ponds or marshes shaded by nearby forest.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 0.9, MATURE_FOREST: 0.6, YOUNG_FOREST: 0.5, RIPARIAN: 0.6 });
    def({ key: 'newt', name: 'Rough-skinned newt', sci: 'Taricha granulosa', iucn: 'LC', group: 'Amphibians & reptiles', move: 'semi',
      speed: 0.35, hr: 5, max: 20, sources: ['N'], mig: 0.25, breed: [1, 2], litter: [2, 3], life: 10,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPond[i], 5, 0.05) * (W.distForest[i] <= 3 ? 1 : 0.3),
      sprite: { kind: 'newt', size: 10, color: '#6a4a2e', belly: '#f08a2a', roughSculpt: true },
      desc: 'Toxic enough to deter almost every predator. Wanders forest floors on rainy days.',
      hint: 'Ponds inside or near forest.' });
  }
  {
    const w = habW({ POND: 1, MARSH: 0.6 });
    def({ key: 'turtle', basks: true, name: 'Western pond turtle', sci: 'Actinemys marmorata', iucn: 'VU', group: 'Amphibians & reptiles', move: 'semi',
      speed: 0.3, hr: 20, max: 8, sources: ['S'], mig: 0.04, intro: 2500, breed: [3], litter: [1, 3], life: 40, mature: 6,
      suit: (W, i) => w[W.habitat[i]] * near(W.distLog[i], 2, 0.35),
      req: g => g.meadowTiles > 30 ? 1 : 0.5,
      sprite: { kind: 'turtle', pondSculpt: true, size: 12, color: '#5e583e', dark: '#6c6c53' },
      desc: "Washington's only native freshwater turtle, nearly lost from the state. Basks on logs, nests in sunny meadows.",
      hint: 'Ponds with basking logs and open meadow nearby.' });
  }
  {
    const w = habW({ MEADOW: 0.8, MARSH: 0.6, RIPARIAN: 0.8, SHRUB: 0.5, FARM: 0.1 });
    def({ key: 'gartersnake', name: 'Common garter snake', sci: 'Thamnophis sirtalis', iucn: 'LC', group: 'Amphibians & reptiles', move: 'semi',
      speed: 0.6, hr: 10, max: 12, sources: ['N', 'E', 'S', 'W'], mig: 0.5, breed: [4], litter: [3, 5], life: 6,
      prey: ['treefrog'], preyPer: 3, huntsAshore: true, activeForager: true,
      suit: (W, i) => w[W.habitat[i]] * near(W.distWater[i], 5, 0.3) * (W.distRocks[i] <= 3 ? 1 : 0.6),
      sprite: { kind: 'snake', size: 18, color: '#2a3a2a', stripe: '#e8d23a', side: '#b03a2a', garterSculpt: true },
      desc: 'Harmless and colorful. Hunts frogs and slugs near water, warms up on rock piles.',
      hint: 'Meadows near water with frogs. Rock piles help.' });
  }

  // ------------------------------------------------------------------ Fish
  {
    const w = habW({ CREEK: 1, POND: 0.7, MARSH: 0.3, RIVER: 0.4 });
    def({ key: 'cutthroat', name: 'Coastal cutthroat trout', sci: 'Oncorhynchus clarkii clarkii', iucn: 'LC', group: 'Fish', move: 'swim',
      speed: 1.5, hr: 6, max: 20, minK: 3, sources: ['S'], mig: 0.4, intro: 1500, breed: [11, 0], litter: [2, 3], life: 5,
      suit: (W, i) => w[W.habitat[i]] * W.waterQ[i] * (W.connected[i] ? 1 : 0.6),
      sprite: { kind: 'fish', troutSculpt: true, size: 12, color: '#8a9a6a', spots: '#2a2a1a', throat: '#e04a2a', show: 1.25 },
      desc: 'Named for the red slash under its jaw. Needs cool, shaded, clean water.',
      hint: 'Shaded creeks connected to the river.' });
  }
  {
    const w = habW({ CREEK: 1, POND: 0.5, MARSH: 0.25, RIVER: 0.2 });
    def({ key: 'coho', name: 'Coho salmon', sci: 'Oncorhynchus kisutch', iucn: 'LC', group: 'Fish', move: 'swim',
      speed: 1.8, hr: 3, max: 30, sources: ['S'], mig: 0, breed: [], life: 3, special: 'salmon',
      // coho need cool water: streamside shade matters
      suit: (W, i) => w[W.habitat[i]] * (W.connected[i] ? 1 : 0) * Math.max(0, Math.min(1, (W.waterQ[i] - 0.34) / 0.35)),
      sprite: { kind: 'fish', cohoSculpt: true, size: 20, color: '#c8403a', coho: true, spots: '#2a2a1a', head: '#3a5a3a' },
      desc: 'Returns each fall from the Pacific to spawn in the creek of its birth, then dies, feeding the whole forest.',
      hint: 'A shaded creek with open fish passage to the river. Watch for them in October.' });
  }
  // (last in the list, after the fish, so the species saved before it keep their numbers)
  {
    const w = habW({ FARM: 1, MEADOW: 0.9, DEVELOPED: 0.7, RIPARIAN: 0.5, SHRUB: 0.4, INVASIVE: 0.3, YOUNG_FOREST: 0.3, MATURE_FOREST: 0.15 });
    def({ key: 'crow', name: 'American crow', sci: 'Corvus brachyrhynchos', iucn: 'LC', group: 'Birds', move: 'fly',
      nestType: 'platform', // (a stick nest high in a tall tree)
      speed: 2.8, hr: 40, max: 10, groupSize: [3, 6], sources: ['N', 'E', 'S', 'W'], mig: 0.5, breed: [1, 2], litter: [2, 4], life: 7,
      // (a crow walks rather than hops, and mobs a hawk rather than fleeing it: sim/mobbing.js)
      mobs: ['hawk', 'owl', 'eagle'], mobsOnWing: true, flightStyle: 'steady', // (rowing steadily, never a finch's bounds)
      hops: false, restless: false, fearsHunters: false,
      suit: (W, i) => w[W.habitat[i]] * near(W.distPerch[i], 8, 0.35),
      sprite: { kind: 'songbird', birdSculpt: 'crow', billShape: 'corvid', posture: 0.22, legH: 0.3, headR: 0.17, headLong: 1.15, bodyR: [0.44, 0.24, 0.22], span: 0.78, size: 17, color: '#1c1c20', breast: '#1c1c20', head: '#18181c', bill: '#202024', beak: 0.24, legs: '#1c1c1e', tailLength: 0.45 },
      desc: 'Walks the fields in noisy family parties, eating grubs, grain, eggs and carrion. Old farmland\'s most familiar bird.',
      hint: 'Open fields and pasture with trees nearby to roost in.' });
  }

  return {
    groups: ['Mammals', 'Birds', 'Amphibians & reptiles', 'Fish'],
    names: {
      vole: ["Townsend's vole", "Townsend's voles"], rabbit: ['brush rabbit', 'brush rabbits'],
      squirrel: ['Douglas squirrel', 'Douglas squirrels'], deer: ['black-tailed deer', 'black-tailed deer'],
      elk: ['Roosevelt elk', 'Roosevelt elk'], beaver: ['beaver', 'beavers'], otter: ['river otter', 'river otters'],
      raccoon: ['raccoon', 'raccoons'], coyote: ['coyote', 'coyotes'], bobcat: ['bobcat', 'bobcats'],
      bear: ['black bear', 'black bears'], cougar: ['cougar', 'cougars'], bat: ['little brown bat', 'little brown bats'],
      robin: ['American robin', 'American robins'], hummingbird: ['rufous hummingbird', 'rufous hummingbirds'],
      meadowlark: ['western meadowlark', 'western meadowlarks'], jay: ["Steller's jay", "Steller's jays"],
      woodpecker: ['pileated woodpecker', 'pileated woodpeckers'], heron: ['great blue heron', 'great blue herons'],
      kingfisher: ['belted kingfisher', 'belted kingfishers'], dipper: ['American dipper', 'American dippers'], woodduck: ['wood duck', 'wood ducks'],
      mallard: ['mallard', 'mallards'], hawk: ['red-tailed hawk', 'red-tailed hawks'], crow: ['American crow', 'American crows'],
      owl: ['great horned owl', 'great horned owls'], eagle: ['bald eagle', 'bald eagles'],
      thrush: ["Swainson's thrush", "Swainson's thrushes"], wren: ['Pacific wren', 'Pacific wrens'],
      treefrog: ['Pacific chorus frog', 'Pacific chorus frogs'], redlegged: ['red-legged frog', 'red-legged frogs'],
      newt: ['rough-skinned newt', 'rough-skinned newts'], turtle: ['western pond turtle', 'western pond turtles'],
      gartersnake: ['garter snake', 'garter snakes'], cutthroat: ['cutthroat trout', 'cutthroat trout'],
      coho: ['coho salmon', 'coho salmon'],
    },
    shy: {
      elk: 0.85, cougar: 1, bear: 0.8, bobcat: 0.8, deer: 0.45, coyote: 0.5, otter: 0.6, beaver: 0.35,
      heron: 0.6, eagle: 0.6, owl: 0.5, woodpecker: 0.35, hawk: 0.3, turtle: 0.6, woodduck: 0.4,
      kingfisher: 0.3, dipper: 0.2, meadowlark: 0.4, squirrel: 0.1, rabbit: 0.25, vole: 0.1, jay: 0.1, wren: 0.2,
      thrush: 0.25, redlegged: 0.3, newt: 0.2, gartersnake: 0.3, treefrog: 0.1, mallard: 0.05,
      robin: 0, crow: 0.15, raccoon: 0, bat: 0.1, hummingbird: 0.05, cutthroat: 0.2, coho: 0.2,
    },
    // behaviour flags: fruit eaters that spread seed, big animals stopped by fences,
    // dam builders, and browsers that nibble shrubs down
    frugivores: ['robin', 'thrush', 'jay', 'bear'], fenced: ['deer', 'elk'], damBuilders: ['beaver'],
    browsers: { deer: 0.012, elk: 0.02 },
    fishHunters: { otter: 'fish', heron: 'fish-frogs', kingfisher: 'fish', eagle: 'fish' },
  };
}
