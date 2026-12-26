// Core constants shared by every module.

export const MAP_W = 120;
export const MAP_H = 90;
export const TILE = 32;          // world units per tile
export const SPR = 64;           // sprite pixels per tile (sprites are pre-rendered at 2x)
export const BORDER = 14;        // decorative tiles drawn around the property

export const DAYS_PER_MONTH = 10;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;

// Month 0 is March so that the game (and year 1) starts in spring.
export const MONTH_NAMES = ['March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December', 'January', 'February'];
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const seasonOfMonth = m => Math.floor(m / 3);

// How much plants grow and spread in each month (March..February).
export const GROWTH_BY_MONTH = [0.75, 1.0, 1.0, 0.9, 0.65, 0.55, 0.6, 0.4, 0.15, 0.04, 0.04, 0.3];
export const SPREAD_BY_MONTH = [0.3, 0.5, 0.8, 1.0, 1.2, 1.3, 1.3, 1.0, 0.4, 0.05, 0.05, 0.1];
// Seasonal wetness offset: soggy winters, dry summers.
export const MOIST_BY_MONTH = [0.07, 0.05, 0.0, -0.05, -0.12, -0.15, -0.08, 0.02, 0.09, 0.12, 0.12, 0.1];

// Game days per real second at each speed setting: pause, normal, fast, fastest, then watch.
// (normal speed: a year takes about 2¾ minutes.) Watch pace (index 4, last so older saves keep
// their numbers) slows the calendar to a year in about 46 minutes (a month in just under 4), so a
// season's work, a nest or a brood on the water, lasts long enough to sit and watch. Compare speeds by their values
// here, not by index.
export const SPEEDS = [0, 0.72, 3, 8, 0.13 / 3];
export const WATCH_PACE = 4;
// How fast animals (and visitors) live at each speed, in game days per real second. It matches the
// calendar except at watch pace, where the days crawl and the animals move at about 60% of the
// normal pace: calmer than normal, which reads a little hurried, but not the slow motion of moving
// at the calendar's pace (see 0021).
export const ANIMAL_SPEEDS = [0, 0.72, 3, 8, 0.45];
// An animal's age in calendar days, for its stage of life (grown, old, independent). a.age runs on
// the animals' own clock, the base for their behaviour timers; a.lag is how far that clock has run
// ahead of the calendar at watch pace, so animals don't grow old faster while you watch.
export const lifeAge = a => a.age - (a.lag || 0);

// Terrain
export const T = {
  PASTURE: 0, FIELD: 1, SOIL: 2, GRAVEL: 3, MUD: 4,
  MARSH: 5, POND: 6, CREEK: 7, RIVER: 8, ROAD: 9, DUFF: 10, TRAIL: 11,
};
export const TERRAIN_NAMES = ['Old pasture', 'Plowed field', 'Loosened soil', 'Gravel', 'Mud',
  'Shallow marsh', 'Pond', 'Creek', 'River', 'Farm road', 'Forest floor', 'Nature trail'];
export const isWater = t => t === T.MARSH || t === T.POND || t === T.CREEK || t === T.RIVER;
export const isDeepWater = t => t === T.POND || t === T.CREEK || t === T.RIVER;

// Tile features
export const F = {
  NONE: 0, SNAG: 1, LOG: 2, ROCKS: 3, BRUSH: 4, NESTBOX: 5,
  FENCE: 6, CULVERT: 7, DAM: 8, BOARDWALK: 9, BLIND: 10, STUMP: 11, DIKE: 12,
};
// world.marks bit for a snag, log, rock pile or brush pile the player placed: Demolish takes only those
// out (tools.js naturalFeature). 16 and 32 are the beaver pool's (sim/animals.js).
export const PLACED = 64;
// world.marks bit for gravel people laid (a farmyard, a pull-out, riprap): Demolish takes up only that,
// never natural beach, gravel bars, kopjes or rubble (tools.js demolish); Fill & grade levels but keeps both. Set by the map's generator and
// copied onto a loaded save from a freshly generated world (game.js), so older saves get it too.
export const LAID = 128;
// featureAge of natural F.ROCKS that loosening the soil turned up (tools.js): drawn as a small heap of stones
export const STONES = 1;
export const FEATURE_NAMES = ['', 'Snag (standing dead tree)', 'Fallen log', 'Rock pile', 'Brush pile',
  'Nest box', 'Old fence', 'Road culvert', 'Beaver dam', 'Boardwalk', 'Wildlife viewing blind', 'Tree stump (rots away over a few years)', 'Shrimp pond dike (Demolish it to let the tide back in)'];

// Terrain height: tiles are 1 unit wide, heights are in "levels".
export const LEVEL = 0.3;        // scene units per height level

// Habitat classes (computed from terrain + vegetation)
export const H = {
  BARE: 0, FARM: 1, INVASIVE: 2, MEADOW: 3, SHRUB: 4, YOUNG_FOREST: 5,
  MATURE_FOREST: 6, RIPARIAN: 7, MARSH: 8, POND: 9, CREEK: 10, RIVER: 11, DEVELOPED: 12,
};
export const HABITAT_INFO = [
  { name: 'Bare ground', color: '#a88b62' },
  { name: 'Degraded farmland', color: '#c9b77a' },
  { name: 'Invasive thicket', color: '#8a3b5c' },
  { name: 'Native meadow', color: '#b8cf5a' },
  { name: 'Shrubland', color: '#6f9e4a' },
  { name: 'Young forest', color: '#3f8a4e' },
  { name: 'Mature forest', color: '#1f5a36' },
  { name: 'Riparian thicket', color: '#4fa383' },
  { name: 'Marsh', color: '#6fb3a1' },
  { name: 'Pond', color: '#3d7fa6' },
  { name: 'Creek', color: '#58a6c9' },
  { name: 'River', color: '#2f6690' },
  { name: 'Structures & roads', color: '#8c8680' },
];

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
// Difficulty scales the land trust's money, what things cost, how often fire and flood come,
// and how hard the neighbours' invasive seeds press in.
export const DIFFICULTY = {
  // arrivals: how readily new wildlife finds the restored habitat
  relaxed:     { name: 'Relaxed', startMoney: 45000, grants: 1.5, costs: 0.75, disasters: 0.5, invasives: 0.6, arrivals: 0.85,
                 desc: 'More money, cheaper work, fewer fires and floods, and invasive weeds spread more slowly. Just enjoy the valley coming back.' },
  standard:    { name: 'Standard', startMoney: 30000, grants: 1, costs: 1, disasters: 1, invasives: 1, arrivals: 0.5,
                 desc: 'The intended balance: money is tight, wildlife takes its time to return, and visitors become your main income.' },
  challenging: { name: 'Challenging', startMoney: 22000, grants: 0.75, costs: 1.25, disasters: 1.5, invasives: 1.4, arrivals: 0.35, ecology: true,
                 desc: 'Wildlife can browse seedlings and deplete prey populations. Shelter helps prey survive, predators need successful hunts, and young plants face drought and competing grass, alongside tighter budgets and more disasters.' },
};
// Big balances in a short form for tight spaces ($2.08M, $152k).
export const moneyShort = n => {
  const a = Math.abs(n), sign = n < 0 ? '-$' : '$';
  if (a >= 1e6) return sign + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
  if (a >= 1e5) return sign + Math.round(a / 1e3) + 'k';
  return money(n);
};
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
