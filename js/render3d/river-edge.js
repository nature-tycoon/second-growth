// The river's banks drawn as one smooth, slightly wandering line (decision 0075), drawing only.
//
// The river is whole tiles, so its waterline ran ruler-straight along a tile row and then jumped a tile sideways.
// Its bed climbs to the land across the tile outside it, so there's a tile of sloping bank for a softer line to
// wander over: the water is ended there (aRibbon, as a creek's is: 0055), and never spreads past where the ground
// already ends it. Tiles, levels, depth and flow don't move.
//
// A bank is one line a column, as the river runs along x on every map. A column with no river, or more than one
// stretch of it, isn't governed. At a mouth (a creek, pond or marsh against the river) the line stands well back,
// so the two waters stay joined.
import { valueNoise } from '../rng.js';
import { RIBBON_K } from './creek-ribbon.js';

const BACK = 0.4, WANDER = 0.5; // (tiles out from the river's own tiles, and how far the line wanders either way)
const BAR = 0.5;                 // (tiles of the river given up to a bar, at most about 0.3)
const MOUTH = 3, CLEAR = 4;      // (columns either side of a mouth over which the line comes back, and how far off it stands)
const SIGMA = 1.7;               // (tiles: how gradually a jump of a tile is taken)
export const RIVER_OPEN = 99;    // (no cut)

// river(tx, ty), wet(tx, ty): over the drawn tiles, TW x TH. Gives near[vx] and far[vx], the two lines (in rows)
// at each corner column, NaN where the river has none.
export function riverEdges(TW, TH, X0, river, wet) {
  const near = new Float32Array(TW + 1).fill(NaN), far = near.slice(), nearOut = near.slice(), farOut = near.slice();
  const top = new Float64Array(TW).fill(NaN), bot = top.slice(), mouthN = new Uint8Array(TW), mouthF = new Uint8Array(TW);
  for (let x = 0; x < TW; x++) {
    let runs = 0, a = -1, b = -1;
    for (let y = 0; y < TH; y++) if (river(x, y)) { if (!y || !river(x, y - 1)) { runs++; a = y; } b = y + 1; }
    if (runs !== 1) continue;
    top[x] = a; bot[x] = b;
    if (a > 0 && wet(x, a - 1)) mouthN[x] = 1;
    if (b < TH && wet(x, b)) mouthF[x] = 1;
  }
  // sign: which way is into the river. The line passes a jump on the river's side of it, over water rather than land
  const line = (edge, mouth, sign, seed, out, open) => {
    const at = x => { const v = edge[Math.max(0, Math.min(TW - 1, x))]; return v * sign; };
    for (let vx = 0; vx <= TW; vx++) {
      let s = 0, n = 0, m = 0;
      for (let k = -6; k <= 5; k++) {
        const x = vx + k, e = Math.max(at(x - 1), at(x), at(x + 1)), g = Math.exp(-((k + 0.5) ** 2) / (2 * SIGMA * SIGMA));
        s += e * g; n += g; // (a column without the river makes this NaN, and the line stops short of it)
        if (x >= 0 && x < TW && mouth[x]) m = Math.max(m, 1 - Math.max(0, Math.abs(k + 0.5) - 1.5) / MOUTH);
      }
      if (open(vx)) continue;
      const wander = (valueNoise(vx + X0, seed, 5.3, seed) - 0.5) * 2.8 + (valueNoise(vx + X0, seed + 40, 2.4, seed + 1) - 0.5) * 1.3;
      // (and here and there a slow curve in, leaving a low bar of the bed's edge)
      const bar = Math.max(0, valueNoise(vx + X0, seed + 80, 10, seed + 2) - 0.35) * BAR;
      m = Math.max(0, Math.min(1, m));
      out[vx] = (s / n - BACK + Math.max(-1, Math.min(1, wander)) * WANDER + bar - CLEAR * m * m * (3 - 2 * m)) * sign;
    }
  };
  const atEdge = v => () => v;
  line(top, mouthN, 1, 611, near, atEdge(false));
  // (a river running off the drawn land's near side has no far bank to draw)
  line(bot, mouthF, -1, 733, far, vx => bot[Math.min(TW - 1, vx)] >= TH || bot[Math.max(0, vx - 1)] >= TH);
  // (the bank's own outermost corners: past them it's other water's, a creek coming down to the mouth)
  for (let vx = 0; vx <= TW; vx++) {
    const a = Math.max(0, vx - 1), b = Math.min(TW - 1, vx);
    nearOut[vx] = Math.min(top[a], top[b]) - 1; farOut[vx] = Math.max(bot[a], bot[b]) + 1;
  }
  return { near, far, nearOut, farOut };
}

// What the water shader takes at a corner (aRibbon, height levels): how far inside the nearer line it lies.
export function riverEdge(e, vx, vy) {
  const one = (line, out, sign) => {
    const y = line[vx]; if (y !== y || (vy - out[vx]) * sign < 0) return RIVER_OPEN;
    const a = line[Math.max(0, vx - 1)], b = line[Math.min(line.length - 1, vx + 1)], slope = a === a && b === b ? (b - a) / 2 : 0;
    return (vy - y) * sign / Math.hypot(1, slope);
  };
  return Math.min(one(e.near, e.nearOut, 1), one(e.far, e.farOut, -1)) * RIBBON_K;
}
