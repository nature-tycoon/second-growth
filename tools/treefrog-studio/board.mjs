// Before / reference / new pictures side by side: node tools/treefrog-studio/board.mjs PACKET TAG [key]
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [dir, tag, key = 'treefrog'] = process.argv.slice(2), data = f => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64') });
const b = await openBrowser({ label: 'frog-board', software: true, width: 800, height: 600 }), shot = (m, v, t = tag) => data(`${key}-${m}-${v}-${t}.jpg`), live = (n, o = '') => data(`Live${n}${o}.png`);
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
try {
  const views = ['side', 'quarter', 'rear'];
  await save('Comparison', [{ label: 'Before', images: views.map(v => shot('close', v, 'original')) }, { label: 'Gemini reference', images: views.map(v => data(`${v}.png`)) }, { label: 'New, close', images: views.map(v => shot('close', v)) }], 480, 300);
  await save('FaceReview', [{ label: 'Gemini reference', images: [{ ...data('side.png'), crop: [790, 90, 360, 270] }, { ...data('quarter.png'), crop: [780, 110, 360, 270] }, { ...data('front.png'), crop: [440, 90, 464, 348] }] }, { label: 'Before', images: ['headside', 'head', 'front'].map(v => shot('close', v, 'original')) }, { label: 'New, in game', images: ['headside', 'head', 'front'].map(v => shot('close', v)) }], 480, 360);
  await save('Levels', [{ label: 'Close: 4,200 triangles', images: ['side', 'quarter'].map(v => shot('close', v)) }, { label: 'Usual: 1,400', images: ['side', 'quarter'].map(v => shot('detail', v)) }, { label: 'Distant: 600', images: ['side', 'quarter'].map(v => shot('far', v)) }], 480, 360);
  await save('InGame', [{ label: 'Before, on the map', images: ['Sit', 'Hop', 'Swim', 'Catch'].map(n => live(n, '-old')) }, { label: 'New, on the map', images: ['Sit', 'Hop', 'Swim', 'Catch'].map(n => live(n)) }], 640, 400);
} finally { await b.close(); }
