// nice -n 15 node tools/run-strip.mjs out.jpg map:key[:male] "label|gait|strides a second" ...
// One full stride from the side, eight frames a row, each stamped with its real time.
import { writeFileSync } from 'node:fs';
import { openBrowser } from './browser-session.mjs';
const [out, id, ...rows] = process.argv.slice(2);
const browser = await openBrowser({ label: 'run-strip', software: false, width: 800, height: 600 });
try {
  const shots = [];
  for (const row of rows) {
    const [label, gait, beat] = row.split('|'), images = [];
    for (let i = 0; i < 8; i++) {
      await browser.navigate(`/tools/animal-closeup-review.html?species=${id}&model=close&framing=fit&view=side&pose=run&gait=${gait}&phase=${i * Math.PI / 4}`);
      await browser.waitFor('document.body.dataset.ready === "1"', 'No review frame');
      images.push([await browser.evaluate("document.querySelector('article canvas').toDataURL('image/jpeg',.9)"), (i / 8 / beat).toFixed(2) + ' s']);
    }
    shots.push({ label, images });
  }
  const url = await browser.evaluate(`(async rows => {
    const c = document.createElement('canvas'), W = 200, H = 150, T = 26; c.width = W * 8; c.height = (H + T) * rows.length;
    const x = c.getContext('2d'); x.fillStyle = '#15231f'; x.fillRect(0, 0, c.width, c.height);
    for (const [r, { label, images }] of rows.entries()) {
      x.fillStyle = '#edf2df'; x.font = '16px system-ui'; x.fillText(label, 8, r * (H + T) + 18);
      for (const [i, [src, time]] of images.entries()) {
        const img = new Image(); img.src = src; await img.decode();
        x.drawImage(img, i * W, r * (H + T) + T, W - 2, H - 2);
        x.fillStyle = '#15231f'; x.font = '13px system-ui'; x.fillText(time, i * W + 6, r * (H + T) + T + 16);
      }
    }
    return c.toDataURL('image/jpeg', .85);
  })(${JSON.stringify(shots)})`);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally { await browser.close(); }
