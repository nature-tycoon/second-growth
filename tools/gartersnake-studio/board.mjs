// Before / reference / new pictures side by side: node tools/gartersnake-studio/board.mjs PACKET TAG
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const [dir, tag] = process.argv.slice(2), data = f => ({ src: `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,` + readFileSync(`${dir}/${f}`).toString('base64') });
const b = await openBrowser({ label: 'snake-board', software: true, width: 800, height: 600 }), shot = (m, v, t = tag) => data(`gartersnake-${m}-${v}-${t}.jpg`), live = (n, o = '') => data(`Live${n}${o}.png`);
const save = async (name, cols, w, h) => writeFileSync(`${dir}/${name}.png`, Buffer.from((await b.evaluate(board(cols, w, h))).split(',')[1], 'base64'));
const crop = (m, v, t, c) => ({ ...shot(m, v, t), crop: c }), NEAR = { side: [0, 200, 800, 300], quarter: [0, 200, 800, 300] };
try {
  await save('Review', [
    { label: 'Before', images: [crop('close', 'quarter', 'original', NEAR.quarter), shot('close', 'headside', 'original'), shot('close', 'front', 'original')] },
    { label: 'Gemini reference', images: [data('rear.png'), data('head.png'), data('quarter.png')] },
    { label: 'New', images: [crop('close', 'quarter', tag, NEAR.quarter), shot('close', 'headside'), shot('close', 'front')] }], 520, 320);
  await save('InGame', [{ label: 'New, on the map: land and crawling', images: [live('Sit'), live('Walk')] }, { label: 'Swimming, and a frog in its mouth', images: [live('Swim'), live('Catch')] }], 640, 400);
  await save('Levels', [['Close: 4,200 triangles', 'close'], ['Usual: 1,400', 'detail'], ['Distant: 600', 'far']].map(([label, m]) => ({ label, images: [crop(m, 'side', tag, NEAR.side), crop(m, 'quarter', tag, NEAR.quarter)] })), 520, 200);
} finally { await b.close(); }
