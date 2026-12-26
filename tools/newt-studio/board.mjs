// Before / reference / new pictures side by side: node tools/newt-studio/board.mjs PACKET TAG
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [dir, tag] = process.argv.slice(2), data = f => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64') });
const b = await openBrowser({ label: 'newt-board', software: true, width: 800, height: 600 }), shot = (m, v, t = tag) => data(`newt-${m}-${v}-${t}.jpg`), live = (n, o = '') => data(`Live${n}${o}.png`);
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
try {
  const views = ['side', 'quarter', 'rear'], faces = ['headside', 'head', 'front'], land = ['Sit', 'Walk', 'Swim'];
  await save('Comparison', [{ label: 'Before', images: views.map(v => shot('close', v, 'original')) }, { label: 'Gemini reference', images: views.map(v => data(`${v}.png`)) }, { label: 'New, close', images: views.map(v => shot('close', v)) }], 480, 300);
  await save('FaceReview', [{ label: 'Before', images: faces.map(v => shot('close', v, 'original')) }, { label: 'Gemini reference', images: [{ ...data('side.png'), crop: [960, 200, 340, 255] }, { ...data('quarter.png'), crop: [900, 220, 360, 270] }, { ...data('front.png'), crop: [400, 150, 544, 408] }] }, { label: 'New, in game', images: faces.map(v => shot('close', v)) }], 480, 360);
  await save('Levels', [{ label: 'Close: 4,200 triangles', images: ['side', 'quarter'].map(v => shot('close', v)) }, { label: 'Usual: 1,400', images: ['side', 'quarter'].map(v => shot('detail', v)) }, { label: 'Distant: 600', images: ['side', 'quarter'].map(v => shot('far', v)) }], 480, 360);
  await save('InGame', [{ label: 'Before, on the map', images: land.map(n => live(n, '-old')) }, { label: 'New, on the map', images: land.map(n => live(n)) }], 640, 400);
  const face = { ...data('side.png'), crop: [960, 200, 340, 255] };
  await save('Review', [{ label: 'Before', images: [shot('close', 'side', 'original'), shot('close', 'quarter', 'original'), shot('close', 'headside', 'original'), live('Walk', '-old'), live('Swim', '-old')] }, { label: 'Gemini reference', images: [data('side.png'), data('quarter.png'), face, data('top.png'), data('front.png')] }, { label: 'New', images: [shot('close', 'side'), shot('close', 'quarter'), shot('close', 'headside'), live('Walk'), live('Swim')] }, { label: 'New: on land, usual, distant, face, rear', images: [live('Sit'), shot('detail', 'quarter'), shot('far', 'quarter'), shot('close', 'front'), shot('close', 'rear')] }], 480, 300);
} finally { await b.close(); }
