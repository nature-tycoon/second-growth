// Stills of a stag thrashing from tools/elk-studio/thrash.html, on one sheet.
// nice -n 15 node tools/antler-thrash-shots.mjs <out.jpg> [animal=elk] [plant=fir] [view:seconds after his head starts down,...] [columns=3]
import { writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, animal = 'elk', plant = 'fir', list = 'side:0.8,side:1.6,side:2.4,quarter:1.6,front:1.6,back:1.6,head:1.2,head:2,game:1.6', cols = 3] = process.argv.slice(2);
const browser = await openBrowser({ label: 'antler-thrash', software: false, width: 1200, height: 900 });
try {
  await browser.navigate(`/tools/elk-studio/thrash.html?animal=${animal}&plant=${plant}&t=0`);
  await browser.waitFor('document.body.dataset.ready || document.body.dataset.failed', 'the stag and his tree', 40000);
  const failed = await browser.evaluate('document.body.dataset.failed || ""'); if (failed) throw new Error(failed);
  const shots = list.split(',').map(s => s.split(':'));
  const sheet = await browser.evaluate(`(async shots => { const c = document.createElement('canvas'), n = Math.min(${+cols}, shots.length), w = ${+cols < 3 ? 780 : 520}, h = w * 720 / 1100 | 0; c.width = n * w; c.height = Math.ceil(shots.length / n) * h; const x = c.getContext('2d');
    for (const [i, [view, t]] of shots.entries()) { const m = new Image(); m.src = thrashAt(+t, view); await m.decode(); x.drawImage(m, i % n * w, (i / n | 0) * h, w, h); x.fillStyle = '#000'; x.font = '16px system-ui'; x.fillText(view + ' ' + t + ' s', i % n * w + 8, (i / n | 0) * h + 20); }
    return c.toDataURL('image/jpeg', .9); })(${JSON.stringify(shots)})`);
  browser.assertHealthy();
  await writeFile(out, Buffer.from(sheet.split(',')[1], 'base64'));
} finally { await browser.close(); }
