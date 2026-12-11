import { MAP_RECORDINGS } from './recordings.js';
// Soundscape rules independent of Web Audio, so every map/season can be audited.
// Wildlife voices and ambience use verified field recordings (recordings.js).
// Month numbers follow the game calendar: March = 0, February = 11.
export const CALL_RANGE = { cattle: 42, lion: 64, hyena: 64, elephant: 64, gajah: 64, tiger: 64 };
// Prominent voices use bounded waits instead of a chance that can miss an entire night.
export const PROMINENT_CALLS = {
  moo: { first: [1, 3], repeat: [12, 22], duration: 2.5 },
  lion: { first: [2, 4], repeat: [25, 40], duration: 8.5 },
  hyena: { first: [1, 3], repeat: [16, 28], duration: 4.5 },
  // (elephants are mostly quiet: minutes apart, and `rest` holds even if the camera leaves and comes back)
  elephant: { first: [2, 5], repeat: [150, 300], rest: 150, duration: 5.5 },
  tiger: { first: [3, 6], repeat: [40, 75], duration: 1.6 },
};
// Seconds a bird species rests after a phrase before it can call again, so a map with few
// recorded birds doesn't loop one voice. A lilac-breasted roller calls now and then, not on repeat.
export const BIRD_REST = { roller: [60, 120], dipper: [30, 70] };
export const DEFAULT_BIRD_REST = [6, 14];
export const SOUNDSCAPES = {
  pnw: { birds: { robin: 'robin', wren: 'wren', thrush: 'thrush', meadowlark: 'meadowlark', jay: 'jay', kingfisher: 'rattle', dipper: 'song' },
    seasons: [1, 0.8, 0.35, 0.22], insects: [0, 0.003, 0.001, 0],
    calls: [['treefrog', 'frog', 'wetNight', 0.4, [0, 1, 2, 11]], ['owl', 'owl', 'night', 0.035], ['woodpecker', 'drum', 'day', 0.025]] },
  atlanta: { birds: { cardinal: 'cardinal', wren: 'carolinaWren', chickadee: 'chickadee', bluebird: 'bluebird', goldfinch: 'goldfinch' },
    seasons: [1, 0.85, 0.45, 0.3], insects: [0.001, 0.015, 0.006, 0],
    calls: [['peeper', 'peeper', 'wetNight', 0.65, [0, 1, 11]], ['toad', 'toad', 'wetNight', 0.12, [0, 1, 2]], ['owl', 'barredOwl', 'night', 0.035], ['woodpecker', 'drum', 'day', 0.025]] },
  amazon: { birds: { toucan: 'toucan', macaw: 'parrot', amkingfisher: 'rattle', hoatzin: 'rasp', hermit: 'hummer' },
    seasons: [1, 0.85, 0.85, 1], insects: [0.012, 0.014, 0.012, 0.014],
    calls: [['howler', 'howler', 'dawnDusk', 0.045], ['dartfrog', 'dartfrog', 'dampDay', 0.12]] },
  serengeti: { birds: { weaver: 'weaver', roller: 'rasp' },
    seasons: [1, 0.75, 0.7, 0.9], insects: [0.003, 0.012, 0.009, 0.004],
    // '*' voices are common savanna birds the game doesn't model as animals; they call
    // wherever the range is healthy (more as it recovers). Each stays silent until its
    // recording is in MAP_RECORDINGS (see docs/ideas/2026-11-08-wave2/s7.md).
    calls: [['hyena', 'hyena', 'night', 0.025], ['lion', 'lion', 'night', 0.012], ['hornbill', 'groundHornbill', 'dawnDusk', 0.06], ['hippo', 'hippo', 'water', 0.025], ['zebra', 'zebra', 'anytime', 0.018], ['elephant', 'elephant', 'anytime', 0.015],
      ['*', 'ringDove', 'day', 0.03], ['*', 'woodDove', 'midday', 0.025], ['*', 'francolin', 'dawnDusk', 0.08], ['*', 'starling', 'day', 0.02],
      ['*', 'redbill', 'morning', 0.02], ['*', 'thickKnee', 'night', 0.03]] },
  chinandega: { birds: { motmot: 'motmot', lora: 'parrot', chocoyo: 'parakeet', urraca: 'jay', guaco: 'falcon', hummingbird: 'hummer' },
    seasons: [0.85, 1, 1, 0.85], insects: [0.01, 0.008, 0.01, 0.009],
    calls: [['congo', 'howler', 'dawnDusk', 0.045], ['cattle', 'moo', 'day', 0.025]] },
  sumatra: { birds: { hornbill: 'hornbill', bulbul: 'bulbul', sunbird: 'sunbird', kingfisher: 'rattle', serpenteagle: 'eagle' },
    seasons: [1, 0.9, 1, 1], insects: [0.015, 0.017, 0.014, 0.016],
    calls: [['siamang', 'siamang', 'morning', 0.045], ['barnowl', 'barnOwl', 'night', 0.025], ['flyingfrog', 'treeFrog', 'wetNight', 0.18, [7, 8, 9, 10]], ['gajah', 'elephant', 'anytime', 0.015], ['tiger', 'tiger', 'night', 0.012]] },
  // (only voices with a field recording of the same species: barn owl, raven, cattle. Nightingale,
  // turtle dove and cuckoo want recordings of their own, decision 0002)
  weald: { birds: {},
    seasons: [1, 0.85, 0.4, 0.25], insects: [0, 0.004, 0.0015, 0],
    calls: [['barnowl', 'barnOwl', 'night', 0.03], ['raven', 'raven', 'day', 0.02], ['longhorn', 'moo', 'day', 0.02], ['tauros', 'moo', 'day', 0.015]] },
  reef: { birds: { booby: 'booby', noddy: 'noddy' }, seasons: [0.8, 0.7, 1, 1], insects: [0, 0, 0, 0], calls: [] },
};


export function natureMix(L, weather, season) {
  if (!L || !SOUNDSCAPES[L.map]) return { rain: 0, wind: 0, creek: 0, river: 0, falls: 0, leaves: 0, surf: 0, reef: 0, bugs: 0, cicadas: 0, birds: 0 };
  const P = SOUNDSCAPES[L.map], marine = L.map === 'reef', rain = weather === 'rain', snow = weather === 'snow';
  const cold = (L.map === 'pnw' || L.map === 'atlanta' || L.map === 'weald') && season === 3;
  const day = Math.max(0, 1 - L.night), growth = 0.25 + 0.75 * L.health;
  // Calm weather should leave space between wildlife calls. Trees shelter the low wind
  // bed, and foliage only adds a light rustle instead of a constant broadband rush.
  const breeze = rain ? 1.65 : weather === 'cloud' ? 1 : 0.75;
  const bugs = P.insects[season] * growth * (cold || snow ? 0 : 1) * (rain ? 0.2 : 1);
  return {
    rain: rain ? (marine ? 0.055 : 0.14) : 0, // snowfall has no rain hiss
    wind: (marine ? 0.001 + 0.004 * L.shore : (0.002 + 0.018 * L.bare) * (1 - 0.7 * L.canopy)) * breeze * (1 - 0.2 * L.night),
    creek: marine ? 0 : 0.045 * L.creek * (L.map === 'chinandega' && L.dry ? 0.25 : 1),
    river: marine || L.map === 'chinandega' ? 0 : 0.035 * L.river,
    // a waterfall close by (land.js: near one and zoomed in), over the creek's murmur
    falls: marine ? 0 : 0.11 * (L.falls || 0),
    leaves: marine ? 0 : 0.006 * L.canopy * (rain ? 1.4 : weather === 'cloud' ? 0.8 : 0.5),
    surf: marine ? 0.045 + 0.035 * L.shore : L.map === 'chinandega' ? 0.07 * L.river : 0,
    reef: marine ? (0.008 + 0.015 * L.health) * (1 - L.shore * 0.85) : 0,
    // (the Serengeti's day insects are cicadas, loudest in the midday heat; crickets take over at night)
    bugs: bugs * (L.map === 'chinandega' && L.dry ? day : L.map === 'serengeti' ? 0.8 * L.night : 0.7 + 0.5 * L.night),
    cicadas: L.map === 'serengeti' ? bugs * day * (L.tod >= 0.3 && L.tod < 0.62 ? 1 : 0.4) : 0,
    birds: (snow ? 0 : rain ? 0.18 : 1) * P.seasons[season] * day * (1 + 1.6 * L.dawn) * (0.45 + 0.55 * L.health),
  };
}

export function natureCallRates(L, weather, season) {
  if (!L || !SOUNDSCAPES[L.map] || weather === 'snow') return [];
  const day = 1 - L.night, evening = Math.max(L.night, L.dusk), month = L.month ?? season * 3;
  const activity = { anytime: 1, day, night: evening, dawnDusk: L.dawn + L.dusk * 0.35,
    morning: day * (L.dawn + (L.tod >= 0.07 && L.tod < 0.3 ? 0.7 : 0)),
    midday: day * (L.tod >= 0.3 && L.tod < 0.62 ? 1 : 0), wetNight: evening * L.wet, dampDay: day * L.canopy, water: L.water };
  const rates = SOUNDSCAPES[L.map].calls.filter(([key, , , , months]) => (key === '*' || (L.callPresent ?? L.present).includes(key)) && (!months || months.includes(month)))
    .map(([key, voice, when, rate]) => ({ voice, rate: rate * activity[when] * (key === '*' ? 0.25 + 0.75 * L.health : 1) * (weather === 'rain' ? (when === 'wetNight' ? 1.2 : 0.35) : 1) }));
  return rates.filter(c => c.rate > 0 && MAP_RECORDINGS[L.map]?.calls[c.voice]);
}
