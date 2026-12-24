// Page code for live.mjs and film.mjs: where to set the birds down, window.SPOTS, the first one mid-picture. The middle of the
// map, or for a bird that keeps to fast creeks (trait fastWater) or fishes them (billFisher) a stretch of the creek, as it only flies off from anywhere else.
export const SPOTS = `(async () => { const w = window.secondGrowth.game.world, { trait } = await import('/js/data/animal-kinds.js'), { T } = await import('/js/config.js'), cx = w.w >> 1, cy = w.h >> 1;
  let at = Array.from({ length: 14 }, (_, k) => [cx + k % 7 * 2 - 6, cy + (k / 7 | 0) * 3 - 2]), mid = [cx, cy];
  if (trait(window.DEF, 'fastWater') || trait(window.DEF, 'billFisher')) {
    const creek = []; for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.CREEK) creek.push([i % w.w + .5, (i / w.w | 0) + .5]);
    const near = c => creek.filter(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < 8).length;
    mid = creek.reduce((a, c) => { const n = near(c); return n > a[1] ? [c, n] : a; }, [creek[0], -1])[0];
    at = creek.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1])).filter((_, i) => i % 2 === 0).slice(0, 8);
  }
  window.SPOTS = at; window.MID = mid; })()`;
