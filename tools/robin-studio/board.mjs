// One comparison for review: node tools/robin-studio/board.mjs map:key PACKET. Needs the packet's *-original.jpg, reference and Live*.png pictures.
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [id, dir] = process.argv.slice(2), key = id.split(':')[1];
const flap = (await import(`../../js/render3d/animals/${key}.js`))[key].rig.flap, up = (Math.PI / 2 / flap).toFixed(3), down = (Math.PI * 1.5 / flap).toFixed(3); // (how fast it beats decides when the wing is up or down)
const file = (f, crop) => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64'), crop });
const b = await openBrowser({ label: 'bird-board', software: false, width: 1200, height: 900, pixelRatio: 2 });
const shot = async q => { await b.navigate(`/tools/animal-closeup-review.html?species=${id}&${q}`); await b.waitFor('document.body.dataset.ready === "1"', 'review page'); return { src: await b.evaluate(`document.querySelector('article canvas').toDataURL('image/jpeg',.92)`) }; };
const all = (qs, m) => qs.reduce(async (a, q) => [...await a, await shot(`model=${m}&${q}`)], []);
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
try {
  const views = ['side', 'quarter', 'rear'], fit = views.map(v => `view=${v}&framing=fit`), face = ['side', 'quarter', 'front'].map(v => `view=${v}&framing=head`), old = v => file(`${key}-close-${v}-original.jpg`);
  await save('Comparison', [{ label: 'Reference', images: [...views, 'front'].map(v => file(`${v}.png`)) }, { label: 'Before, in game', images: [...views, 'front'].map(old) }, { label: 'New, in game', images: await all([...fit, 'view=front&framing=head'], 'close') }], 480, 330);
  await save('FaceReview', [{ label: 'Before', images: ['headside', 'head', 'front'].map(old) }, { label: 'Sculpt', images: ['side', 'quarter', 'front'].map(v => file(`coat-head${v}.png`)) }, { label: 'New, in game', images: await all(face, 'close') }], 480, 360);
  const lv = ['view=side&framing=fit', 'view=quarter&framing=fit', 'view=quarter&framing=fit&fly=1&phase=0.785'];
  await save('Levels', [{ label: 'Close', images: await all(lv, 'close') }, { label: 'Usual', images: await all(lv, 'detail') }, { label: 'Far (drawn when small on screen)', images: await all(lv, 'far') }], 480, 360);
  await save('Wingbeat', [{ label: 'Wing up', images: await all([`view=quarter&framing=fit&fly=1&phase=${up}`, `view=rear&framing=fit&fly=1&phase=${up}`], 'close') }, { label: 'Gliding', images: await all(['view=quarter&framing=fit&fly=1&phase=0', 'view=rear&framing=fit&fly=1&phase=0'], 'close') }, { label: 'Wing down', images: await all([`view=quarter&framing=fit&fly=1&phase=${down}`, `view=rear&framing=fit&fly=1&phase=${down}`], 'close') }, { label: 'Wings shut; landing', images: await all(['view=quarter&framing=fit&fly=3.05', 'view=quarter&framing=fit&fly=1.8&pitch=0.5'], 'close') }], 480, 360);
  await save('Live', [{ label: 'On the live map: standing', images: [file('LiveGround.png')] }, { label: 'Flying', images: [file('LiveFly.png')] }, { label: 'Landing', images: [file('LiveLand.png')] }], 640, 480);
} finally { await b.close(); }
