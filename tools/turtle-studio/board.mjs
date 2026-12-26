// Before / reference / new pictures side by side: node tools/turtle-studio/board.mjs PACKET TAG
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [dir, tag] = process.argv.slice(2), data = f => ({ src: `data:image/${f.endsWith('g') && f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64') });
const b = await openBrowser({ label: 'turtle-board', software: true, width: 800, height: 600 });
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
try {
  const views = ['side', 'quarter', 'rear'];
  await save('Comparison', [{ label: 'Before', images: views.map(v => data(`turtle-close-${v}-original.jpg`)) }, { label: 'Gemini reference', images: views.map(v => data(`${v}.png`)) }, { label: 'New, close', images: views.map(v => data(`turtle-close-${v}-${tag}.jpg`)) }], 480, 300);
  await save('FaceReview', [{ label: 'Gemini reference', images: [{ ...data('side.png'), crop: [980, 190, 300, 225] }, { ...data('quarter.png'), crop: [900, 210, 300, 225] }, { ...data('front.png'), crop: [522, 220, 300, 225] }] }, { label: 'Blender sculpt', images: ['side', 'quarter', 'front'].map(v => data(`coat-head${v}.png`)) }, { label: 'In game, close', images: ['headside', 'head', 'front'].map(v => data(`turtle-close-${v}-${tag}.jpg`)) }], 480, 360);
  await save('Levels', [{ label: 'Close: walking, golden light, game zoom', images: ['walk', 'golden', 'game'].map(v => data(`turtle-close-${v}-${tag}.jpg`)) }, { label: 'Usual: side, quarter, game zoom', images: ['side', 'quarter', 'game'].map(v => data(`turtle-detail-${v}-${tag}.jpg`)) }], 480, 360);
} finally { await b.close(); }
