// Map: the Hollis farm, a worn-out dairy farm in a Cascade foothill valley, Washington.

import buildPnwPlants from '../data/plants-pnw.js';
import buildPnwAnimals from '../data/animals-pnw.js';
import { PNW_GOALS, PNW_CHAIN } from '../sim/goals.js';
import { generateFarm, pnwBorderCell, pnwNorthCreek, pnwNorthKeep } from '../world.js';

export default {
  id: 'pnw',
  name: 'Cascade foothills',
  farm: 'Hollis Farm',
  region: 'Pacific Northwest',
  blurb: 'A worn-out dairy farm in a Washington valley: salmon creek, conifer forest, winter floods and summer fires.',
  campaign: true,
  campaignEnd: 'You finished the campaign. The Hollis farm is a living valley again, and every tool is yours. Keep going as long as you like: the old forest is still growing up, and the salmon are still coming home.',
  image: 'assets/maps/pnw.jpg',
  pinLabel: 'n', // (its name on the world map sits above the pin)
  lat: 46.6, lon: -122.9, // where the pin sits on the world map
  plants: buildPnwPlants,
  animals: buildPnwAnimals,
  goals: PNW_GOALS,
  goalChain: PNW_CHAIN, // (the long goal shown on screen in free play: the cougar, nearer steps first)
  // keystone moments for the chain's steps (fired by moments.js when the animal really does it)
  moments: {
    owlHunt: {
      title: 'An owl over the meadow',
      text: 'A great horned owl has left its roost in your young trees to hunt the meadow. Voles live in the grass you planted, and the trees beside it give the owl a perch to watch from. Meadow next to forest is where hunters find their food.',
    },
    elkCreek: {
      title: 'Elk at the creek',
      text: 'Roosevelt elk have come down to the creek. With the fence gone they can move between the forest and the meadows, and the water ties their range together. Elk were hunted out of these valleys a century ago; this herd chose to come back.',
    },
    cougarHunt: {
      title: 'The cougar returns',
      text: 'A cougar is stalking through the forest you grew. It hunts from cover, so it needs trees that join up, and deer and elk enough to feed it. Its presence keeps the deer moving, so streamside plants can recover. The valley has its top predator again.',
    },
  },
  generate: generateFarm,
  stones: 0.05, // the odds loosening the soil turns up stones on a tile (0035): glacial outwash and till: the valley floor is full of cobbles
  clay: 0.5, // how well the soil holds standing water through the wet months (0034 wallows): the damp ground lies on compacted till, a hardpan; the outwash drains
  borderCell: pnwBorderCell,
  fencedCreek: true, // (its ditch comes in at the north fence, held shut to arrivals while the fence stands: waterGapClosed, 0053)
  northCreekKeep: pnwNorthKeep,
  northCreek: pnwNorthCreek, // (its creek carried on through the drawn land beyond the north fence, outsideCreek)
  northCreekHalf: 0.72, // (drawn that wide beyond the fence: as wide as its ditch draws on the farm, about 1.4 tiles; offmap-creek-check)
  // (old pasture is Townsend's vole country, and a red-tailed hawk hunts it; American crows work
  // the open fields from the trees round them: the common animals of worn-out farmland)
  startWildlife: [['vole', 14, 90, 14, 10], ['robin', 3, 25, 24, 6], ['raccoon', 1, 33, 22, 4], ['mallard', 2, 93, 37, 2], ['treefrog', 5, 93, 37, 4],
    ['hawk', 1, 36, 4, 2], ['crow', 5, 37, 6, 3]], // (the hawk starts at the forest edge by the opening's fence spot, in that first picture: 0053)
  startText: 'Spring, Year 1. The farm is quiet: voles in the old pasture, a hawk hunting them, crows on the fields and a pair of mallards on the stock pond. Let\'s change that.',
  story: `<p><b>Your great-aunt left you the old Hollis farm</b>: 180 acres of tired pasture and plowed fields in a Cascade foothill valley, bordered by second-growth forest to the north and east and a salmon river to the south. The land trust will fund your work. Your job is to give it back to the wild.</p>`,
  rules: [
    'You don\'t buy animals or upgrades. <b>You build habitat</b>, and wildlife follows its own rules: it wanders in from the surrounding forest, river and farms when there\'s room, raises young, hunts, and moves on when there isn\'t enough.',
    '<b>Plants follow succession.</b> Pioneers like red alder, lupine and fireweed heal worn-out soil. Later, shade-loving cedar and hemlock take over. Every plant has water, light and soil needs.',
    '<b>Water ties it all together.</b> Ponds, marshes and creeks raise soil moisture nearby. Shaded, connected creeks let salmon return. Beavers will build dams and flood new wetlands on their own.',
    '<b>Invasives</b> (blackberry, Scotch broom, reed canarygrass) spread from the neighbors. Pull them, then shade them out.',
    '<b>The land has shape.</b> Hollows stay wet, ridges drain dry. Raise and lower ground to make new niches.',
    '<b>Disturbance is natural.</b> Summer wildfires race through dry grass and broom; winter floods spill over the low ground. Wetlands soak up floods and burned meadows bounce back.',
    '<b>Money is tight.</b> Grants grow with ecosystem health, and visitors on your trails pay their way, but crowds push shy wildlife away.',
  ],
  firstYear: [
    'Demolish the <b>culvert</b> where the river road crosses the ditch, then plant <b>streamside shrubs</b> and <b>pioneer trees</b> along the creek to shade it.',
    'Dig a <b>marsh</b> or two, loosen the plowed fields and sow <b>meadow mix</b>.',
    'Pull out the east and north <b>boundary fences</b> so deer can find you.',
    'When you can afford it, put a <b>trailhead parking</b> lot by the road and a trail into your best habitat.',
  ],

  // Months run March..February.
  // How strongly herds of grazers and browsers hold woody seedlings back in the grass they use
  // (sim/grazing.js): elk and deer keep the valley's meadows open where they feed.
  grazing: 1,
  recruitment: { cndd: 0.3 }, // (0028 §3: conspecific negative density dependence; stronger in the tropics)
  // Patch disturbance (0028 §4, sim/disturbance.js). Months run March..February.
  // Winter gales off the Pacific throw trees on soaked ground, and laminated root rot, a native
  // fungus, kills Douglas-firs in slowly spreading patches that other trees then hold for decades.
  disturbance: {
    storms: [{ name: 'A winter windstorm', months: [7, 8, 9, 10, 11], perYear: 1.5, patch: [6, 500], severity: 0.8 }],
    pathogen: { host: ['fir'], perYear: 2, spread: 0.03, kill: 0.1,
      news: 'Root rot. Laminated root rot, a native fungus in the soil, is killing Douglas-firs here. It spreads slowly from root to root through the firs, leaving a growing patch of dead and fallen trees. Hemlock, redcedar, alder and maple resist it, so they take the patch over, and fir comes back decades later once the fungus dies out in the old roots.',
      note: 'Laminated root rot is in the roots here. It kills Douglas-firs and spreads to the firs beside them. Other trees resist it, so this patch will grow up in hemlock, redcedar and hardwoods for a generation.' },
  },
  climate: {
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
    rain: [0.45, 0.35, 0.3, 0.2, 0.08, 0.08, 0.2, 0.45, 0.6, 0.65, 0.65, 0.55],
    growth: [0.75, 1.0, 1.0, 0.9, 0.65, 0.55, 0.6, 0.4, 0.15, 0.04, 0.04, 0.3],
    spread: [0.3, 0.5, 0.8, 1.0, 1.2, 1.3, 1.3, 1.0, 0.4, 0.05, 0.05, 0.1],
    moist: [0.07, 0.05, 0.0, -0.05, -0.12, -0.15, -0.08, 0.02, 0.09, 0.12, 0.12, 0.1],
    snow: { months: [9, 10, 11], chance: m => (m === 10 ? 0.4 : 0.25) },
    fireMonths: [4, 5, 6],
    floodMonths: [8, 9, 10, 11, 0],
    tips: [
      'Spring: seeds germinate and migrant birds return. A great time to plant.',
      'Summer: dry weather. Plants grow slower and streams get warm without shade.',
      'Autumn: berries ripen, leaves turn, and coho salmon run in October if they can get upstream.',
      'Winter: rain soaks the valley. Most plants rest, but owls and eagles are busy.',
    ],
    fireCause: ['A dry lightning strike', 'A stray campfire spark'],
  },
  // seeds drifting in from each side of the property
  seedRain: {
    N: ['fir', 'hemlock', 'cedar', 'alder', 'swordfern', 'salal', 'vinemaple', 'salmonberry'],
    // (the north edge is dry upland, too dry for hemlock and redcedar to take; the moister woods to the east hold them too)
    E: ['alder', 'maple', 'fir', 'hemlock', 'cedar', 'salmonberry', 'snowberry', 'swordfern', 'elderberry'],
    W: ['blackberry', 'blackberry', 'broom', 'canarygrass'],
    S: ['willow', 'cottonwood', 'alder', 'canarygrass', 'dogwood', 'sedge'],
  },
  // and the woods to the north and east rain their trees' seed in all along those edges (0028 §6)
  forestRain: { N: 0.005, E: 0.005 }, // (Cole, 2026-10-23: halved, so the edges fill over 25-30 years and Second growth stays earned)
  windSeeds: ['fireweed', 'cottonwood', 'birch'],
  berrySeeds: ['salmonberry', 'elderberry', 'snowberry', 'rose', 'salal', 'oregongrape', 'blackberry'],
  floodSeeds: ['willow', 'cottonwood', 'sedge', 'canarygrass', 'alder'],
  burnSeeds: ['fireweed', 'fireweed', 'wildrye', 'fescue', 'lupine', 'yarrow'],

  text: {
    edges: { N: 'the forest to the north', E: 'the woods to the east', S: 'the river', W: 'the farms to the west' },
    creekFish: 'salmon', culvertBlocks: 'salmon and trout', fenceBlocks: 'deer and elk',
    flood: 'Winter flood!',
    floodOut: 'Willow and cottonwood seeds love it (and so does reed canarygrass).',
    fireOutRain: 'Watch camas, lupine and fireweed come back strong in the ash.',
    fireOut: 'Burned meadows green up fast; young forest will take years.',
    crownOut: 'Fireweed, lupine and grasses will turn the burn into meadow for years before trees return, and woodpeckers love the snags.',
  },
  look: {
    structures: { barn: 'pnwbarn', house: 'pnwhouse', silo: 'pnwsilo', shed: 'pnwshed', tractor: 'pnwtractor', center: 'pnwcenter' }, // the dairy farm and visitor center modelled in Blender (geometry/sculpted.js, 0073)
    // morning valley mist: the chance a morning has it, by season (0065, valley-mist.js): often, thickest in autumn and winter: the valleys of western Washington and Oregon
    morningMist: [0.35, 0.15, 0.5, 0.4],
    mistTint: [0.44, 0.52, 0.53], // linear RGB, subdued blue-green light in the forest valleys
    skyHaze: 0.15, // the clear-day sky at eye level: clean, cool air (0..1, see SKY_DEEP in scene.js)
    // colour grade: fresh and a touch cool, crisp rather than misty
    grade: { gain: [0.985, 1.0, 1.02], lift: [0.001, 0.002, 0.003], sat: 1.05, contrast: 1.12 },
    pasture: ['#94b157', '#9fad5a', '#a3a25b', '#7f8d60'],
    soil: [0.8, 0.66, 0.5], mud: [0.62, 0.54, 0.42],
    borderMoss: [0.5, 0.56, 0.36], // the old forest's floor round the farm: moss and needles under the conifers (terrain.js)
    water: { pond: [0.3, 0.56, 0.66, 0.82], creek: [0.38, 0.63, 0.7, 0.78], river: [0.28, 0.52, 0.63, 0.86], marsh: [0.46, 0.62, 0.52, 0.55] },
    light: [
      { sun: 0xfff3dc, sunI: 2.65, sky: 0xe4eeff, ground: 0x497552, hemiI: 1.16 },
      { sun: 0xffeccc, sunI: 2.97, sky: 0xf0f0ff, ground: 0x4b794e, hemiI: 1.21 },
      { sun: 0xffe6c4, sunI: 2.65, sky: 0xeee8e0, ground: 0x466e46, hemiI: 1.12 },
      { sun: 0xeaf0ff, sunI: 2.39, sky: 0xdde5f0, ground: 0x505f54, hemiI: 1.16 },
    ],
    // falling leaves, seed fluff and mist (0..1 per season), and the flocks that pass over
    ambience: {
      // bees and butterflies at the flowers (pollinators.js): western tiger swallowtail, mourning cloak, yellow-faced bumblebee
      pollinators: [{ sprite: { kind: 'butterfly', size: 10, color: '#f0cc2a', vein: '#1a1612', spots: '#3a6ad0', tails: true, show: 1, insectSculpt: 'swallowtail' }, w: 2 },
        { sprite: { kind: 'butterfly', size: 9, show: 1, wings: 'eyed', color: '#4a1c1e', vein: '#ecdc94', body: '#1c1210', edge: 0.075,
          rim: { color: '#4a86e8', at: 0.13, r: 0.022, n: 26 },
          under: '#3a2c26', underVein: '#d8c880', insectSculpt: 'mourningcloak' }, w: 1 },
        { sprite: { kind: 'bee', size: 5, color: '#e8c02a', dark: '#1a1612', show: 1.32, insectSculpt: 'yellowfacedbee' }, w: 4 }],
      leaves: [0, 0.05, 1, 0.08], fluff: [0.55, 1, 0.3, 0], mist: [0.3, 0, 0.45, 0.55],
      leafColors: ['#d89a2a', '#c8602a', '#e0b83a', '#a8482a', '#b8903a'],
      flocks: [['geese', 'geese', 'songbirds', 'swallows'], ['swallows', 'songbirds'], ['geese', 'geese', 'songbirds'], ['geese', 'songbirds']],
    },
    tint: ['rgba(255,250,230,0)', 'rgba(255,225,160,0.025)', 'rgba(255,190,120,0.03)', 'rgba(150,175,205,0.05)'],
  },
};
