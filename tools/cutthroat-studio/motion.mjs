// Film the fish moving, before and new: node tools/cutthroat-studio/motion.mjs OUTDIR [key]
import { openBrowser } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [out, key = 'cutthroat'] = process.argv.slice(2), b = await openBrowser({ label: 'fish-motion', software: false, width: 1280, height: 800 });
try {
  await b.navigate(`/tools/cutthroat-studio/motion.html?key=${key}`); await b.waitFor('document.body.dataset.ready === "1"', 'Motion page did not draw');
  const r = await b.evaluate('film()', 60000), save = (f, url) => writeFileSync(`${out}/${f}`, Buffer.from(url.slice(url.indexOf('base64,') + 7), 'base64'));
  const file = 'Motion.' + (r.type.includes('mp4') ? 'mp4' : 'webm'); save(file, r.url); r.stills.forEach((s, i) => save(`Motion-${i}.jpg`, s));
  console.log(file, r.type, 'worst frame ms', r.worst, 'fps', r.fps, 'errors', b.errors.length, b.errors[0] || '');
} finally { await b.close(); }
