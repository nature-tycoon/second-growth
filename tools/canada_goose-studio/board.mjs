// The goose's review sheets: node tools/canada_goose-studio/board.mjs PACKET STILLS OUTDIR   (STILLS holds flock.mjs' pictures: pnw-still-*.jpg and, of the old model, before-pnw-still-*.jpg)
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [dir, stills, out] = process.argv.slice(2), UP = 'fly=1&phase=0.785', DOWN = 'fly=1&phase=2.356', GLIDE = 'fly=1&phase=0';
const file = (f, crop) => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(f).toString('base64'), crop });
const ref = (f, crop) => file(`${dir}/${f}.png`, crop), old = v => file(`${dir}/canada_goose-close-${v}-original.jpg`), live = (n, crop) => file(`${stills}/${n}.jpg`, crop);
const b = await openBrowser({ label: 'goose-board', software: false, width: 1200, height: 900, pixelRatio: 2 });
const shot = async (model, q) => { await b.navigate(`/tools/animal-closeup-review.html?species=pnw:canada_goose&model=${model}&${q}`); await b.waitFor('document.body.dataset.ready === "1"', 'review page'); return { src: await b.evaluate(`document.querySelector('article canvas').toDataURL('image/jpeg',.92)`) }; };
const all = async (model, qs) => { const r = []; for (const q of qs) r.push(await shot(model, q)); return r; };
const save = async (name, cols, w, h) => writeFileSync(`${out}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
const fit = (v, q = '') => `view=${v}&framing=fit&${q}`, heads = ['side', 'quarter', 'front'].map(v => `view=${v}&framing=head`);
try {
  await save('Comparison', [
    { label: 'Reference', images: [ref('flight'), ref('flightside'), ref('side'), ref('quarter')] },
    { label: 'Before, in game', images: [live('before-pnw-still-flock'), live('before-pnw-still-close'), old('side'), old('quarter')] },
    { label: 'New, in game', images: [live('pnw-still-flock'), live('pnw-still-close'), ...await all('close', [fit('side'), fit('quarter')])] }], 520, 390);
  await save('Face', [{ label: 'Reference', images: [ref('side', [790, 0, 220, 165]), ref('quarter', [755, 0, 220, 165]), ref('front', [582, 0, 180, 135])] }, { label: 'Before', images: ['headside', 'head', 'front'].map(old) }, { label: 'New, in game', images: await all('close', heads) }], 480, 360);
  await save('Levels', await Promise.resolve([['Close', 'close'], ['Usual', 'detail'], ['Far (drawn when small on screen)', 'far']]).then(async L => { const r = []; for (const [label, m] of L) r.push({ label, images: await all(m, [fit('side', GLIDE), fit('quarter', UP), fit('rear', DOWN), fit('above', GLIDE)]) }); return r; }), 480, 360);
  const beat = []; for (const [label, p] of [['Wings up', UP], ['Gliding', GLIDE], ['Wings down', DOWN]]) beat.push({ label, images: await all('close', ['side', 'quarter', 'rear', 'below'].map(v => fit(v, p))) });
  await save('Wingbeat', beat, 480, 360);
} finally { await b.close(); }
