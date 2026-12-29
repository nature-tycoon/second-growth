// Stills of the black bear's back rub from tools/bear-studio/rub.html, on one sheet.
// nice -n 15 node tools/bear-rub-shots.mjs <out.jpg> [tree=maple] [model=close] [view:seconds,...]
import { writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, tree = 'maple', model = 'close', list = 'side:0,side:1.6,side:2,side:4,side:4.5,side:5,quarter:4,front:4,back:4'] = process.argv.slice(2);
const browser = await openBrowser({ label: 'bear-rub', software: false, width: 1200, height: 900 });
try {
  await browser.navigate(`/tools/bear-studio/rub.html?tree=${tree}&model=${model}&t=0`);
  await browser.waitFor('document.body.dataset.ready === "1"', 'the bear and its tree', 60000);
  const shots = list.split(',').map(s => s.split(':'));
  const sheet = await browser.evaluate(`(async shots => { const c = document.createElement('canvas'), n = Math.min(3, shots.length), w = 520, h = 340; c.width = n * w; c.height = Math.ceil(shots.length / n) * h; const x = c.getContext('2d');
    for (const [i, [view, t]] of shots.entries()) { const m = new Image(); m.src = rubAt(+t, view); await m.decode(); x.drawImage(m, i % n * w, (i / n | 0) * h, w, h); x.fillStyle = '#000'; x.font = '16px system-ui'; x.fillText(view + ' ' + t + ' s', i % n * w + 8, (i / n | 0) * h + 20); }
    return c.toDataURL('image/jpeg', .88); })(${JSON.stringify(shots)})`);
  browser.assertHealthy();
  await writeFile(out, Buffer.from(sheet.split(',')[1], 'base64'));
} finally { await browser.close(); }
