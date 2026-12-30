// Stills from tools/water-shake.html on one sheet.
// nice -n 15 node tools/water-shake-shots.mjs <out.jpg> <animal:view:seconds[:model[:flat]],...> [across=3]
import { writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, list, across = '3'] = process.argv.slice(2);
const browser = await openBrowser({ label: 'water-shake', software: false, width: 1300, height: 900 });
try {
  await browser.navigate('/tools/water-shake.html?t=0');
  await browser.waitFor('document.body.dataset.ready === "1"', 'the four animals', 60000);
  const shots = list.split(',').map(s => s.split(':'));
  const sheet = await browser.evaluate(`(async shots => { const c = document.createElement('canvas'), n = Math.min(${+across}, shots.length), w = 560, h = 336; c.width = n * w; c.height = Math.ceil(shots.length / n) * h; const x = c.getContext('2d');
    for (const [i, [a, view, t, model, flat]] of shots.entries()) { const m = new Image(); m.src = stillAt(a, view, +t, model || 'close', !!flat); await m.decode(); x.drawImage(m, i % n * w, (i / n | 0) * h, w, h); x.fillStyle = '#000'; x.font = '15px system-ui'; x.fillText([a, view, t + ' s', model || '', flat || ''].join(' '), i % n * w + 8, (i / n | 0) * h + 18); }
    return c.toDataURL('image/jpeg', .88); })(${JSON.stringify(shots)})`);
  browser.assertHealthy();
  await writeFile(out, Buffer.from(sheet.split(',')[1], 'base64'));
} finally { await browser.close(); }
