// Reference / before / new side by side: node tools/cutthroat-studio/board.mjs PACKET TAG [key]
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [dir, tag, key = 'cutthroat'] = process.argv.slice(2), data = (f, crop) => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64'), ...(crop && { crop }) });
const b = await openBrowser({ label: 'fish-board', software: true, width: 800, height: 600 }), shot = (m, v, t = tag) => data(`${key}-${m}-${v}-${t}.jpg`);
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
try {
  const has = v => existsSync(`${dir}/${v}.png`), views = ['side', 'quarter', 'front', 'rear'].filter(has);   // a reference that could not be made is left out
  await save('Comparison', [{ label: 'Gemini reference', images: views.map(v => data(`${v}.png`)) }, { label: 'Before', images: views.map(v => shot('close', v, 'original')) }, { label: 'New, in game', images: views.map(v => shot('close', v)) }], 560, 340);
  await save('FaceReview', [{ label: 'Gemini reference', images: [data('side.png', [990, 270, 300, 225]), ...(has('quarter') ? [data('quarter.png', [780, 250, 500, 375])] : []), data('front.png', [432, 120, 480, 480])] }, { label: 'New, in game', images: ['headside', ...(has('quarter') ? ['head'] : []), 'front'].map(v => shot('close', v)) }], 560, 420);
  await save('Levels', [{ label: 'Close', images: ['side', 'quarter', 'golden'].map(v => shot('close', v)) }, { label: 'Usual', images: ['side', 'quarter', 'game'].map(v => shot('detail', v)) }, { label: 'Far', images: ['side', 'quarter', 'game'].map(v => shot('far', v)) }], 480, 360);
} finally { await b.close(); }
