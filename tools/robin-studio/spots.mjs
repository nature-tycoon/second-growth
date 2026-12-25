// Page code for live.mjs and film.mjs: where to set the birds down, window.SPOTS, the first one mid-picture. The middle of the
// map, or for a bird that keeps to fast creeks (trait fastWater) or fishes them (billFisher) a stretch of the creek, as it only flies off from anywhere else;
// for one that floats (trait floats), a pond, half of them on the bank; for one that feeds on nectar, flowering shrubs and herbs.
export const SPOTS = `(async () => { const w = window.secondGrowth.game.world, { trait } = await import('/js/data/animal-kinds.js'), { T } = await import('/js/config.js'), cx = w.w >> 1, cy = w.h >> 1;
  let at = Array.from({ length: 14 }, (_, k) => [cx + k % 7 * 2 - 6, cy + (k / 7 | 0) * 3 - 2]), mid = [cx, cy];
  if (trait(window.DEF, 'fastWater') || trait(window.DEF, 'billFisher')) {
    const creek = []; for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.CREEK) creek.push([i % w.w + .5, (i / w.w | 0) + .5]);
    const near = c => creek.filter(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < 8).length;
    mid = creek.reduce((a, c) => { const n = near(c); return n > a[1] ? [c, n] : a; }, [creek[0], -1])[0];
    at = creek.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1])).filter((_, i) => i % 2 === 0).slice(0, 8);
  }
  else if (trait(window.DEF, 'wades')) { // (a wader: in the shallows of the creek, some on the bank)
    const { shallowsFor } = await import('/js/sim/animal-terrain.js'), wet = []; for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.CREEK && shallowsFor(w, i, window.DEF)) wet.push([i % w.w + .5, (i / w.w | 0) + .5]);
    const n = c => wet.filter(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < 8).length; mid = wet.reduce((a, c) => { const k = n(c); return k > a[1] ? [c, k] : a; }, [wet[0] || mid, -1])[0];
    at = wet.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1])).filter((_, i) => i % 5 === 0).slice(0, 6);
  }
  else if (trait(window.DEF, 'floats')) {
    const pond = [], bank = []; for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.POND) pond.push([i % w.w + .5, (i / w.w | 0) + .5]);
    const is = (x, y) => w.terrain[(y | 0) * w.w + (x | 0)] === T.POND, open = c => { let n = 0; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) n += is(c[0] + x, c[1] + y); return n; };
    mid = pond.reduce((a, c) => { const n = open(c); return n > a[1] ? [c, n] : a; }, [pond[0] || mid, -1])[0];
    const away = c => Math.hypot(c[0] - mid[0], c[1] - mid[1]), near = (a, b) => away(a) - away(b);
    for (let y = -7; y < 8; y++) for (let x = -7; x < 8; x++) { const c = [mid[0] + x, mid[1] + y], t = w.terrain[(c[1] | 0) * w.w + (c[0] | 0)]; if (t === T.PASTURE || t === T.MUD) bank.push(c); }
    at = [...pond.sort(near).filter((_, i) => i % 3 === 0).slice(0, 7), ...bank.sort(near).filter((_, i) => i % 3 === 0).slice(0, 6)];
  }
  else if (trait(window.DEF, 'trunkFeed')) { // (the starting map has few big trees: a small stand of grown ones, bare below the crown, to see the trunks)
    const g = window.secondGrowth.game, kinds = ['alder', 'maple'].map(k => g.catalog.plant[k]).filter(Boolean); let n = 0;
    window.TREES = []; for (const [x, y] of at) { const i = w.idx(x | 0, y | 0); if (kinds.length && !w.feature[i] && [T.CREEK, T.POND].every(q => w.terrain[i] !== q)) { w.setPlant(i, kinds[n++ % kinds.length], 1); window.TREES.push(i); } }
  }
  else if (window.DEF.behavior.forage.includes('nectar')) { // (a nectar bird: the bare map turned to its second month, with whatever flowers then)
    const g = window.secondGrowth.game, { DAYS_PER_MONTH } = await import('/js/config.js'); g.day += (((1 - g.month) + 12) % 12) * DAYS_PER_MONTH;
    const open = g.catalog.plants.filter(p => p?.look?.bloom?.includes(1) && !p.invasive && !p.aquatic), shrubs = open.filter(p => p.layer === 1), herbs = open.filter(p => p.layer === 0); let n = 0;
    window.FLOWERS = []; for (let y = cy - 4; y < cy + 6; y++) for (let x = cx - 7; x < cx + 8; x++) { const i = w.idx(x, y); if (w.feature[i] || [T.CREEK, T.POND].includes(w.terrain[i])) continue; n++; if (n % 3 === 0) w.setPlant(i, shrubs[(n / 3 | 0) % shrubs.length], 1); else if (herbs.length) w.setPlant(i, herbs[0], 1); window.FLOWERS.push(i); }
  }
  window.SPOTS = at; window.MID = mid;
  window.TOPUP = () => { for (const i of window.FLOWERS || []) w.nectar[i] = 1; const wl = window.secondGrowth.game.wildlife, V = window.V ||= []; if (V.filter(a => !a.dead && a.state !== 'leave' && Math.hypot(a.x - mid[0], a.y - mid[1]) < 9).length < 8) for (const [x, y] of at) { const a = wl.spawn(window.DEF, x, y, { silent: true, age: 3000 }); if (a) V.push(a); } }; // (on the bare starting map the birds leave one by one)
})()`;
