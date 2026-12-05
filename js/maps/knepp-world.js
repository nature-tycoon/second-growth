// Knepp: a corner of the Southern Block of the Knepp Castle Estate in the Low Weald of West Sussex,
// by the River Adur, as it was in 2001 when the Burrells sold the dairy herd and stopped farming.
// Heavy Weald clay that floods in winter and cracks in summer: arable fields of worn-out clay, a
// ryegrass dairy ley, hedgerows with old oaks standing in them, a straightened stream through a
// culvert to the Adur, marl-pit field ponds, a scrap of ancient wood, and the empty dairy buildings.
// Drawn beyond the fences: the rest of the estate's woods and parkland to the north and east, the
// A24 to the west, and the Adur's water meadows across the river to the south.

import { World, riverRow, generateHeights } from '../world.js';
import { T, F, LAID, clamp } from '../config.js';
import { smoothstep, tileDistance } from './landform.js';
import { smoothCourse, rasterCourse } from './water-shape.js';
import { activeCatalog } from '../data/catalog.js';
import { mulberry32, hash2, valueNoise } from '../rng.js';

// the stream from the north woods down to the Adur, dug straight in the 1960s (its column by row)
export const STREAM = [[72.5, -0.5], [72.5, 24.5], [69.5, 46.5], [66.5, 62.5], [66.5, 100]];
const STREAM_X = y => { // (for the drawn land beyond the north fence: carries straight on north)
  if (y <= 0) return 72;
  for (let k = 0; k < STREAM.length - 1; k++) {
    const [x0, y0] = STREAM[k], [x1, y1] = STREAM[k + 1];
    if (y <= y1) return Math.round(x0 + (x1 - x0) * (y - y0) / (y1 - y0) - 0.5);
  }
  return 66;
};
export const streamX = STREAM_X;
export const TRACK_Y = 39;               // the farm track in from the A24
export const YARD = [42, 33, 58, 44];    // the old dairy's yard
// the fields as the farm left them: [x0, y0, x1, y1, arable?]
export const FIELDS = [
  [3, 3, 40, 30, true],      // Big Field (wheat)
  [44, 3, 66, 28, false],    // the dairy ley north of the yard
  [78, 18, 116, 36, true],   // East Field (maize)
  [80, 44, 116, 64, true],   // Long Field
  [4, 46, 38, 70, false],    // Mill Mead (ley down to the river)
  [42, 50, 60, 70, false],   // Calves' Meadow
];
export const PONDS = [[22, 37, 2.6, 1.8], [96, 10, 3, 2.2], [102, 72, 2.4, 1.8], [52, 26, 2, 1.5]];

export function generateKnepp(seed = 2001, catalog = activeCatalog) {
  const w = new World(undefined, undefined, catalog);
  const rng = mulberry32(seed);
  const W = w.w, Hh = w.h, P = catalog.plant;
  const rr = x => riverRow(x, Hh);
  const rect = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.inb(x, y)) fn(w.idx(x, y), x, y); };
  const set = (i, key, g, years = 0) => { if (w.struct[i] < 0) w.setPlant(i, P[key], g, years * 120); };
  const dry = i => { const t = w.terrain[i]; return t !== T.CREEK && t !== T.RIVER && t !== T.POND && t !== T.ROAD && t !== T.MARSH && w.struct[i] < 0; };

  // Base: the dairy ley over heavy clay. Wet all winter (high base moisture), worn thin by decades of
  // ploughing and fertiliser (low soil health); wetter and richer down on the Adur's floodplain.
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = w.idx(x, y);
    w.variant[i] = Math.floor(hash2(x, y, 7) * 4);
    w.terrain[i] = T.PASTURE;
    w.soil[i] = 0.2 + valueNoise(x, y, 10, 11) * 0.08;
    w.baseMoist[i] = 0.36 + 0.1 * (y / Hh) + valueNoise(x, y, 12, 5) * 0.12;
    const rt = rr(x);
    if (y >= rt) { w.terrain[i] = T.RIVER; continue; }
    if (y >= rt - 9) { w.soil[i] = 0.38; w.baseMoist[i] += 0.12 * (1 - (rt - y) / 10); }
    set(i, 'ryegrass', 0.8 + rng() * 0.2, rng() * 5); // (sown over the years: the plants thin out at different times)
  }

  // Arable fields: bare, ploughed clay, the topsoil worn away.
  for (const [x0, y0, x1, y1, arable] of FIELDS) if (arable) rect(x0, y0, x1, y1, i => {
    if (w.terrain[i] !== T.PASTURE) return;
    w.terrain[i] = T.FIELD; w.clearPlants(i); w.soil[i] = 0.08 + rng() * 0.05;
    // the seed bank: arable weeds and a few native grasses sprouting in the stubble
    if (rng() < 0.05) { const r = rng(); set(i, r < 0.3 ? 'thistle' : r < 0.45 ? 'ragwort' : r < 0.75 ? 'yorkshirefog' : r < 0.9 ? 'bent' : 'oxeye', 0.05 + rng() * 0.1); }
  });

  // The stream, straightened into a ditch, from the north woods down to the Adur.
  for (const [x, y] of rasterCourse(smoothCourse(STREAM))) {
    if (!w.inb(x, y)) continue;
    const i = w.idx(x, y);
    if (w.terrain[i] === T.RIVER) break;
    w.terrain[i] = T.CREEK; w.clearPlants(i);
  }

  // The yard, the track in from the A24 and on east to the barns, and the culvert under it.
  rect(YARD[0], YARD[1], YARD[2], YARD[3], (i, x, y) => {
    if (valueNoise(x, y, 3, 21) > 0.25) { w.terrain[i] = T.GRAVEL; w.marks[i] |= LAID; w.clearPlants(i); }
    w.soil[i] = 0.12;
  });
  rect(0, TRACK_Y, 96, TRACK_Y, (i, x) => {
    if (w.terrain[i] === T.CREEK) { w.feature[i] = F.CULVERT; return; }
    w.terrain[i] = T.ROAD; w.clearPlants(i);
  });
  w.addStructure('house', 44, 35);     // the dairyman's cottage
  w.addStructure('barn', 49, 34);      // the milking parlour
  w.addStructure('silo', 54, 35);      // the silage tower
  w.addStructure('shed', 44, 41);      // the machinery shed
  w.addStructure('tractor', 55, 42);
  w.addStructure('tractor', 30, 18);   // a plough left in Big Field

  // Field ponds: old marl pits, where clay was dug to spread on the fields, now cattle ponds.
  for (const [cx, cy, rx, ry] of PONDS) rect(Math.floor(cx - rx - 2), Math.floor(cy - ry - 2), Math.ceil(cx + rx + 2), Math.ceil(cy + ry + 2), (i, x, y) => {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d <= 1) { w.terrain[i] = T.POND; w.clearPlants(i); } else if (d <= 1.7 && dry(i)) { w.terrain[i] = T.MUD; w.clearPlants(i); } // (poached by cattle)
  });

  // Fences: the estate's boundary (not along the river), and the internal field fences beside the hedges.
  const fence = (x, y, gap = 0) => {
    if (!w.inb(x, y)) return;
    const i = w.idx(x, y);
    if (!dry(i) || w.terrain[i] === T.GRAVEL) return;
    if (gap && rng() < gap) return;
    w.feature[i] = F.FENCE;
  };
  for (let x = 0; x < W; x++) fence(x, 0);
  for (let y = 0; y < Hh - 8; y++) { fence(0, y); fence(W - 1, y); }
  // Hedgerows round each field: hawthorn and blackthorn with dog rose and bramble, cut hard by the
  // flail every year, with a gap here and there and an oak or field maple left standing every so often.
  const hedge = (x, y, gap) => {
    if (!w.inb(x, y)) return;
    const i = w.idx(x, y);
    if (!dry(i) || w.terrain[i] === T.GRAVEL) return;
    fence(x, y, 0.15);
    if (rng() < gap) return;
    const r = rng();
    set(i, r < 0.45 ? 'hawthorn' : r < 0.75 ? 'blackthorn' : r < 0.85 ? 'dogrose' : r < 0.93 ? 'hazel' : 'bramble', 0.85 + rng() * 0.15, 40); // (old hedges, centuries old in places)
    if (w.terrain[i] === T.FIELD) w.terrain[i] = T.PASTURE; // (the hedge bank was never ploughed)
    const h = hash2(x, y, 91);
    if (h < 0.06) set(i, 'oak', 1, 120 + Math.floor(rng() * 180));          // hedgerow oaks, a century or three old
    else if (h < 0.09) set(i, 'fieldmaple', 0.9, 40);
    else if (h < 0.1) set(i, 'ash', 0.9, 50);
  };
  for (const [x0, y0, x1, y1] of FIELDS) {
    for (let x = x0 - 1; x <= x1 + 1; x++) { hedge(x, y0 - 1, 0.08); hedge(x, y1 + 1, 0.08); }
    for (let y = y0; y <= y1; y++) { hedge(x0 - 1, y, 0.08); hedge(x1 + 1, y, 0.08); }
  }
  // A few big oaks left out in the fields (the plough went round them), and two that are dying back.
  for (const [x, y, age] of [[20, 14, 260], [32, 25, 200], [95, 28, 180], [104, 54, 240], [24, 60, 300], [52, 60, 220], [88, 72, 160], [60, 10, 280], [36, 77, 200]]) {
    const i = w.idx(x, y);
    if (w.terrain[i] === T.FIELD) w.terrain[i] = T.PASTURE;
    w.clearPlants(i); set(i, 'oak', 1, age); w.soil[i] = Math.max(w.soil[i], 0.4);
  }
  for (const [x, y] of [[86, 41], [12, 44]]) { const i = w.idx(x, y); if (dry(i)) { w.clearPlants(i); w.feature[i] = F.SNAG; } }

  // The scrap of ancient wood in the north-east corner: oak standards over old hazel and hornbeam
  // coppice, bluebells underneath, holly in the shade, and a ragged edge of bramble and blackthorn.
  const woodC = [108, 6];
  rect(88, 1, W - 2, 16, (i, x, y) => {
    if (!dry(i)) return;
    const d = Math.hypot((x - woodC[0]) / 20, (y - woodC[1]) / 11) + (valueNoise(x, y, 4, 77) - 0.5) * 0.35;
    if (d > 1) return;
    w.terrain[i] = T.DUFF; w.soil[i] = 0.55; w.ground[i] = 0; w.groundG[i] = 0;
    if (d > 0.82) { set(i, rng() < 0.5 ? 'bramble' : 'blackthorn', 0.7 + rng() * 0.3, 8); return; }
    const r = rng();
    if (r < 0.32) set(i, 'oak', 1, 90 + Math.floor(rng() * 160));
    else if (r < 0.48) set(i, 'hornbeam', 0.9 + rng() * 0.1, 50);
    else if (r < 0.54) set(i, 'service', 0.9, 60);
    else if (r < 0.6) set(i, 'ash', 0.9, 50);
    const s = rng();
    if (s < 0.45) set(i, 'hazel', 0.8 + rng() * 0.2, 30); else if (s < 0.55) set(i, 'holly', 0.7, 30);
    if (rng() < 0.7) set(i, 'bluebell', 0.7 + rng() * 0.3, 40);
    if (rng() < 0.05 && !w.feature[i]) w.feature[i] = F.LOG;
  });
  // A shaw: a narrow strip of old wood left along the stream's upper reach.
  for (let y = 1; y < 22; y++) {
    const cx = STREAM_X(y);
    for (const dx of [-3, -2, -1, 1, 2, 3]) {
      const x = cx + dx, i = w.idx(x, y);
      if (!w.inb(x, y) || !dry(i) || w.feature[i]) continue;
      if (Math.abs(dx) <= 2 && rng() < 0.55) set(i, rng() < 0.5 ? 'oak' : rng() < 0.5 ? 'ash' : 'alder', 0.9 + rng() * 0.1, 40 + Math.floor(rng() * 80));
      if (rng() < 0.6) set(i, rng() < 0.4 ? 'hazel' : rng() < 0.7 ? 'hawthorn' : 'holly', 0.7, 15);
      if (Math.abs(dx) <= 2 && rng() < 0.5) set(i, 'bluebell', 0.6, 20);
    }
  }

  // The lower stream: a bare ditch with Himalayan balsam on its banks, and nettle-rough corners.
  for (let y = 22; y < Hh; y++) {
    const cx = STREAM_X(y);
    for (const dx of [-2, -1, 1, 2]) {
      const x = cx + dx; if (!w.inb(x, y)) continue;
      const i = w.idx(x, y);
      if (!dry(i) || w.feature[i] || w.terrain[i] === T.GRAVEL) continue;
      if (Math.abs(dx) === 1 && rng() < 0.3) { w.terrain[i] = T.MUD; w.clearPlants(i); continue; } // (banks trodden in by the dairy herd)
      if (rng() < 0.3) set(i, 'balsam', 0.7 + rng() * 0.3);
      if (rng() < 0.06) set(i, rng() < 0.6 ? 'crackwillow' : 'alder', 0.9, 30);
    }
  }
  // The Adur's bank: a line of old crack willows and alders, balsam spreading along it, and an alder carr in the south-west.
  for (let x = 0; x < W; x++) {
    const rt = rr(x);
    for (let y = rt - 3; y < rt; y++) {
      if (!w.inb(x, y)) continue;
      const i = w.idx(x, y);
      if (!dry(i) || w.feature[i]) continue;
      if (y === rt - 1 && rng() < 0.18) set(i, rng() < 0.55 ? 'crackwillow' : 'alder', 0.9 + rng() * 0.1, 25 + Math.floor(rng() * 40));
      if (rng() < 0.4) set(i, 'balsam', 0.7 + rng() * 0.3);
      else if (rng() < 0.3) set(i, 'meadowsweet', 0.6);
    }
  }
  rect(4, 74, 20, 84, (i, x, y) => {
    if (!dry(i) || y >= rr(x)) return;
    const d = Math.hypot((x - 12) / 8, (y - 80) / 4.5);
    if (d > 1 || rng() > 0.7) return;
    set(i, 'alder', 0.85 + rng() * 0.15, 30); if (rng() < 0.4) set(i, 'sallow', 0.7, 10);
    w.baseMoist[i] = Math.max(w.baseMoist[i], 0.75);
  });
  // Scraps of scrub the flail missed: bramble round the ponds and in the field corners, a patch of
  // thistle and ragwort in the set-aside strip by the track.
  for (const [cx, cy, rx, ry] of PONDS) rect(Math.floor(cx - rx - 3), Math.floor(cy - ry - 3), Math.ceil(cx + rx + 3), Math.ceil(cy + ry + 3), (i, x, y) => {
    const d = ((x - cx) / (rx + 2.5)) ** 2 + ((y - cy) / (ry + 2.5)) ** 2;
    if (d <= 1 && dry(i) && w.terrain[i] !== T.MUD && rng() < 0.35) set(i, rng() < 0.6 ? 'bramble' : 'sallow', 0.6 + rng() * 0.3, 4);
  });
  rect(2, 40, 40, 42, i => { if (dry(i) && w.terrain[i] === T.PASTURE && rng() < 0.5) set(i, rng() < 0.6 ? 'thistle' : 'ragwort', 0.6 + rng() * 0.3); });

  generateHeights(w, FIELDS.map(f => f.slice(0, 4)), wealdLand(w));
  for (const st of w.structures) if (st) w.flattenRect(st.x, st.y, st.w, st.h);
  w.heightDirty = true;
  w.hydroDirty = true;
  return w;
}

// Low Weald (0044): gentle clay vale. The land rises a few metres to the north, in long low swells,
// the stream sits in a shallow valley it has cut, and the Adur's floodplain is flat and low.
function wealdLand(w) {
  const stream = tileDistance(w, i => w.terrain[i] === T.CREEK, 8);
  return {
    drain: true,
    base(x, y, h) {
      const t = clamp((w.h - 6 - y) / (w.h - 6), 0, 1.4);
      let up = 3.2 * smoothstep(0.15, 1.2, t) + valueNoise(x + 30, y + 30, 22, 301) * 1.6 * smoothstep(0.1, 0.6, t);
      if (y < 0) up += -y * 0.12;
      const d = w.inb(x, y) ? stream[w.idx(x, y)] : 255;
      if (d < 8) up -= 0.5 * (1 - d / 8) ** 2 * smoothstep(0, 0.5, t);
      return h * 0.55 + up * smoothstep(2, 12, riverRow(x, w.h) - 1 - y + 2); // (the floodplain stays low)
    },
  };
}

// Around the estate: Knepp's own woods and parkland north and east (oak, hornbeam, hazel, rough grass
// with scrub coming), the A24 beyond a hedge to the west, and across the Adur to the south its water
// meadows, with willows and alders along the bank.
export function kneppBorderCell(x, y, r, r2, world) {
  const P = k => world.catalog.plant[k].id;
  const rt = riverRow(x, world.h);
  if (y >= world.h + 3) {
    const tree = r < 0.22 ? P(r2 < 0.5 ? 'crackwillow' : 'alder') : 0;
    return { t: y === world.h + 3 ? T.MUD : T.PASTURE, tree, g: 0.8 + r2 * 0.2, shrub: r > 0.85 ? P('sallow') : 0, ground: P(r2 < 0.5 ? 'rush' : 'bent') };
  }
  if (y >= rt) return { t: T.RIVER };
  if (x < 0) {
    if (x === -3 || x === -4) return { t: T.ROAD };                                  // the A24
    if (x === -2) return { t: T.PASTURE, shrub: r < 0.7 ? P(r2 < 0.5 ? 'hawthorn' : 'blackthorn') : 0, g: 0.8, tree: hash2(x, y, 5) < 0.1 ? P('oak') : 0, ground: P('bent') };
    if (x === -1) return { t: T.PASTURE, ground: P('bent'), g: 0.9 };
    return { t: T.FIELD };                                                            // the neighbour's farm beyond the road
  }
  // the rest of Knepp, north and east: a patchwork of old woods and rewilding grassland and scrub
  const d = Math.max(-y, x - world.w + 1);
  const wood = valueNoise(x + 200, y + 200, 9, 401) > 0.45 || d > 6;
  if (wood) {
    const tree = r < 0.7 ? P(r2 < 0.55 ? 'oak' : r2 < 0.75 ? 'hornbeam' : r2 < 0.88 ? 'ash' : 'birch') : 0;
    return { t: T.DUFF, tree, g: 0.8 + hash2(x, y, 45) * 0.2, shrub: r > 0.6 ? P(r2 < 0.6 ? 'hazel' : 'holly') : 0, ground: P(hash2(x, y, 46) < 0.5 ? 'bluebell' : 'bracken') };
  }
  const tree = r < 0.06 ? P('oak') : 0;
  const shrub = r > 0.7 ? P(r2 < 0.4 ? 'blackthorn' : r2 < 0.7 ? 'hawthorn' : r2 < 0.85 ? 'sallow' : 'dogrose') : 0;
  return { t: T.PASTURE, tree, g: 0.9, shrub, ground: P(r2 < 0.5 ? 'yorkshirefog' : 'bent') };
}
