// Captures the reviewed views of the original and the new vole in one browser session.
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
const out = 'tools/release-output/vole-studio/', packet = 'tools/release-output/wildlife/pnw/vole/', quick = process.argv.includes('--quick');
mkdirSync(out, { recursive: true });
const b = await openBrowser({ label: 'Vole studio', software: false, width: 1200, height: 900, pixelRatio: 1 });
const data = f => 'data:image/' + (f.endsWith('jpg') ? 'jpeg' : 'png') + ';base64,' + readFileSync(f).toString('base64');
const take = async (view, q, model = 'close') => { await b.navigate(`/tools/animal-closeup-review.html?species=pnw:vole&model=${model}&view=${view}&${q}`); await b.waitFor('document.body.dataset.ready==="1"', 'studio'); return { src: await b.evaluate("document.querySelector('article canvas').toDataURL()") }; };
const save = async (name, cols) => writeFileSync(out + name + '.png', Buffer.from((await b.evaluate(board(cols, 360, 270))).split(',')[1], 'base64'));
const all = async (views, q, model) => { const r = []; for (const v of views) r.push(await take(v, q, model)); return r; };
try {
  const face = ['side', 'quarter', 'front'], full = ['side', 'quarter', 'front', 'rear'];
  const crop = [[930, 200, 420, 315], [860, 220, 440, 330], [540, 190, 460, 345]];
  await save('FaceReview', [{ label: 'Reference', images: face.map((v, i) => ({ src: data(packet + v + '.png'), crop: crop[i] })) }, { label: 'Blender sculpt', images: face.map(v => ({ src: data('../coat-head' + v + '.png') })) }, { label: 'In game, close', images: await all(face, 'framing=head') }]);
  await save('Comparison', [{ label: 'Before the pass (also last approved)', images: full.map(v => ({ src: data(packet + `vole-close-${v}-original.jpg`) })) }, { label: 'New, close', images: await all(full, 'framing=fit') }, { label: 'New, usual', images: await all(full, 'framing=fit', 'detail') }]);
  if (!quick) await save('Motion', [{ label: 'Walk, early', images: await all(['side', 'quarter', 'rear'], 'framing=fit&pose=walk&phase=0.6') }, { label: 'Walk, late', images: await all(['side', 'quarter', 'rear'], 'framing=fit&pose=walk&phase=3.6') }, { label: 'Feeding', images: await all(['side', 'quarter', 'rear'], 'framing=fit&pose=graze') }]);
} finally { await b.close(); }
