// Local first-visit experiment. Remember the cut-off stretch once, before any
// strokes. On Hollis the ditch runs south through the road to the river.
import { F, T, MONTH_NAMES } from '../config.js';

export function creekQuestion(g, url = globalThis.location) {
  if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      new URLSearchParams(url.search).get('creek') !== '1' ||
      g.map !== 'pnw' || g.mode !== 'free' || g.visiting) return null;
  const w = g.world, road = w.feature.indexOf(F.CULVERT), site = road - w.w;
  if (w.terrain[site] !== T.CREEK || w.connected[site]) return null;
  const stretch = [];
  for (let i = 0; i < road - road % w.w; i++) {
    if (w.terrain[i] === T.CREEK && !w.connected[i]) stretch.push(i);
  }
  return { site, stretch };
}

// Sample once per game day, including during a lapse. A run starts in
// the river. Only a live adult on the upstream stretch earns a sighting.
export function observeCoho(g, creek) {
  if (creek.seen || !g.wildlife.salmon.spawners) return;
  const w = g.world;
  for (const a of g.wildlife.agents) {
    if (!a.spawner || a.leaving || a.fromFire || g.catalog.animals[a.sp].special !== 'salmon') continue;
    const x = Math.floor(a.x), y = Math.floor(a.y);
    if (!w.inb(x, y)) continue;
    const i = w.idx(x, y);
    if (w.terrain[i] === T.CREEK && creek.stretch.includes(i)) {
      creek.seen = `${MONTH_NAMES[g.month]}, year ${g.year}`;
      return;
    }
  }
}

export function creekNote(g, { site, stretch, seen }) {
  const w = g.world;
  if (w.terrain[site] !== T.CREEK) return 'The creek bed just above the road has changed.';
  if (!w.connected[site]) return 'The creek just above the road is cut off. Salmon have no way in from the river here.';
  const open = stretch.filter(i => w.terrain[i] === T.CREEK && w.connected[i]).length;
  const reach = open === stretch.length ? 'The whole creek above the road is connected to the river.' :
    `Fish passage above the road is open on ${open} of the original ${stretch.length} creek tiles.`;
  return seen ? `<b>${seen}</b> · An adult coho was spotted above the road. ${reach}`
    : `<b>Salmon have a way in.</b> ${reach} Look for coho in October if the water stays cool and shaded.`;
}
