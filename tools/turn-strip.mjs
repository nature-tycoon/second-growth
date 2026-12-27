// nice -n 15 node tools/turn-strip.mjs out.jpg map:key [--before=<folder of an older checkout>]
// A quarter turn on the spot as the game draws it, eight frames a row, each stamped with its real time. With
// --before, the older checkout's turn is the top row. The older folder needs this tool's animal-closeup-review.html.
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser } from './browser-session.mjs';
register('./three-loader.mjs', import.meta.url);
const args = process.argv.slice(2), [out, id] = args, [map, key] = id.split(':'), before = args.find(a => a.startsWith('--before='))?.slice(9);
const FPS = 60, FRAMES = 8, EVERY = 9, rows = [];
for (const [label, root] of [...(before ? [['Before', resolve(before)]] : []), [before ? 'After' : key, process.cwd()]]) {
  const from = path => import(pathToFileURL(resolve(root, 'js', path)).href);
  const [{ Game }, { buildSpecies }, { gait }, { turnBody }, { adultAnimalScale }] = await Promise.all(['game.js', 'render3d/fauna.js', 'render3d/actors-ground.js', 'render3d/actors-common.js', 'render3d/animal-scale.js'].map(from));
  const pack = await from('render3d/animals/turn-bend.js').then(m => m.packTurn, () => q => q); // (a checkout from before the head led)
  const game = new Game(); game.newGame(1987, 'free', 'standard', map); game.speed = 1;
  const def = game.catalog.animal[key], mo = buildSpecies(def).motion, a = { id: 1, state: 'idle', move: 'ground', run: 0, phase: 0, x: 0, y: 0, heading: Math.PI / 2 }, st = { yaw: 0, gait: 0, fly: 0, px: 0, py: 0 };
  const c = { game, a, def, st, mo, sc: adultAnimalScale(def.sprite), k: 6 / FPS, frameDt: 1 / FPS, time: 0, flying: false, swimming: false, afloat: false, cling: null, perchSite: null, snagTop: null, moving: false }, poses = [];
  for (let f = 0; f <= (FRAMES - 1) * EVERY; f++) {
    if (f % EVERY === 0) poses.push(`&yaw=${st.yaw}&gait=${st.gait}&phase=${st.legPhase ?? 0}&turn=${pack(st.turnQ || 0, st.lead || 0)}`);
    a.phase += 0.72 / FPS * 6 * (def.sprite.beat ?? 1); turnBody(c); gait(c);
  }
  const browser = await openBrowser({ label: 'turn-strip', root, software: false, width: 800, height: 600 }), images = [];
  try {
    for (const [i, pose] of poses.entries()) {
      await browser.navigate(`/tools/animal-closeup-review.html?species=${id}&model=close&framing=fit&view=quarter&pose=walk${pose}`);
      await browser.waitFor('document.body.dataset.ready === "1"', 'No review frame');
      images.push([await browser.evaluate("document.querySelector('article canvas').toDataURL('image/jpeg',.9)"), (i * EVERY / FPS).toFixed(2) + ' s']);
    }
    rows.push({ label, images });
    if (label !== 'Before') writeFileSync(out, Buffer.from((await browser.evaluate(`(async rows => {
      const c = document.createElement('canvas'), W = 190, H = 142, T = 22; c.width = W * ${FRAMES}; c.height = (H + T) * rows.length;
      const x = c.getContext('2d'); x.fillStyle = '#15231f'; x.fillRect(0, 0, c.width, c.height);
      for (const [r, { label, images }] of rows.entries()) {
        x.fillStyle = '#edf2df'; x.font = '15px system-ui'; x.fillText(label, 8, r * (H + T) + 16);
        for (const [i, [src, time]] of images.entries()) {
          const img = new Image(); img.src = src; await img.decode();
          x.drawImage(img, i * W, r * (H + T) + T, W - 2, H - 2);
          x.fillStyle = '#15231f'; x.font = '12px system-ui'; x.fillText(time, i * W + 6, r * (H + T) + T + 14);
        }
      }
      return c.toDataURL('image/jpeg', .8);
    })(${JSON.stringify(rows)})`)).split(',')[1], 'base64'));
  } finally { await browser.close(); }
}
