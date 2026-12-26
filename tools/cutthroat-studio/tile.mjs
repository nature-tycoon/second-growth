// Tile pictures into one sheet: node tools/cutthroat-studio/tile.mjs OUT.jpg COLS W H img...   ("-" leaves a gap)
import { openBrowser } from '../browser-session.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [out, cols, w, h, ...imgs] = process.argv.slice(2), b = await openBrowser({ label: 'fish-tile', software: true, width: 400, height: 300 });
try {
  const src = imgs.map(f => f === '-' ? null : `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,` + readFileSync(f).toString('base64'));
  const url = await b.evaluate(`(async (src, C, w, h) => { const c = document.createElement('canvas'); c.width = C * w; c.height = Math.ceil(src.length / C) * h; const g = c.getContext('2d');
    for (const [i, s] of src.entries()) { if (!s) continue; const m = new Image(); m.src = s; await m.decode(); const k = Math.max(w / m.width, h / m.height); g.save(); g.beginPath(); g.rect(i % C * w, (i / C | 0) * h, w, h); g.clip(); g.drawImage(m, i % C * w + (w - m.width * k) / 2, (i / C | 0) * h + (h - m.height * k) / 2, m.width * k, m.height * k); g.restore(); }
    return c.toDataURL('image/jpeg', .9); })(${JSON.stringify(src)}, ${+cols}, ${+w}, ${+h})`);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally { await b.close(); }
