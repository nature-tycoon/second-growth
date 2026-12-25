// Review boards for a bird whose male looks different: OLD_ROOT=<checkout with the old model> node tools/robin-studio/pair-board.mjs map:key PACKET
// Pair.png (references, old and new of both), PairFace.png, PairLevels.png and PairWings.png. References: side quarter rear front .png for the male, hen.png for the female.
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [id, dir] = process.argv.slice(2), key = id.split(':')[1], ref = n => ({ src: 'data:image/png;base64,' + readFileSync(`${dir}/${n}.png`).toString('base64') });
const { flap } = (await import(`../../js/render3d/animals/${key}.js`))[key].rig, up = (Math.PI / 2 / flap).toFixed(3), down = (Math.PI * 1.5 / flap).toFixed(3);
const blank = { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' };
const open = root => openBrowser({ label: 'pair-board', software: false, width: 1200, height: 900, pixelRatio: 2, ...(root ? { root } : {}) });
const shots = async (b, sex, model, qs) => { const out = []; for (const q of qs) { await b.navigate(`/tools/animal-closeup-review.html?species=${id}${sex}&model=${model}&${q}`); await b.waitFor('document.body.dataset.ready === "1"', 'review page'); out.push({ src: await b.evaluate(`document.querySelector('article canvas').toDataURL('image/jpeg',.92)`) }); } return out; };
const fit = ['side', 'quarter', 'rear', 'front'].map(v => `view=${v}&framing=fit`), face = ['side', 'quarter', 'front'].map(v => `view=${v}&framing=head`), M = ':male', F = '';
const [b, o] = await Promise.all([open(), open(process.env.OLD_ROOT)]);
const save = async (name, rows, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(rows, w, h))).split(',')[1], 'base64'));
try {
  const oldM = await shots(o, M, 'close', [...fit, ...face]), oldF = await shots(o, F, 'close', [...fit, ...face]);
  await save('Pair', [{ label: 'Male: reference', images: ['side', 'quarter', 'rear', 'front'].map(ref) }, { label: 'Before', images: oldM.slice(0, 4) }, { label: 'New', images: await shots(b, M, 'close', fit) },
    { label: 'Female: reference', images: [ref('hen'), blank, blank, blank] }, { label: 'Before', images: oldF.slice(0, 4) }, { label: 'New', images: await shots(b, F, 'close', fit) }], 400, 290);
  await save('PairFace', [{ label: 'Before', images: oldM.slice(4) }, { label: 'New', images: await shots(b, M, 'close', face) }, { label: 'Before', images: oldF.slice(4) }, { label: 'New', images: await shots(b, F, 'close', face) }], 440, 330);
  const lv = [fit[0], fit[1], `${fit[1]}&fly=1&phase=${up}`], rows = [];
  for (const [m, label] of [['close', 'Close'], ['detail', 'Usual'], ['far', 'Far (drawn when small)']]) rows.push({ label, images: [...await shots(b, M, m, lv.slice(1)), ...await shots(b, F, m, lv.slice(1))] });
  await save('PairLevels', rows, 420, 315);
  const wing = p => ['side', 'quarter', 'rear'].map(v => `view=${v}&framing=fit&fly=1&phase=${p}`);
  await save('PairWings', [{ label: 'Wing up', images: await shots(b, M, 'close', wing(up)) }, { label: 'Level', images: await shots(b, M, 'close', wing(0)) }, { label: 'Wing down', images: await shots(b, M, 'close', wing(down)) }], 440, 330);
  console.log('errors', b.errors.length + o.errors.length);
} finally { await Promise.all([b.close(), o.close()]); }
