// Film the old garter snake and the new one: node tools/gartersnake-studio/motion.mjs PACKET   (about 40 seconds; Motion.mp4 and a still of each part)
import { openBrowser } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const out = process.argv[2], b = await openBrowser({ label: 'snake-motion', software: false, width: 1280, height: 800 });
try {
  await b.navigate('/tools/gartersnake-studio/motion.html'); await b.waitFor('document.body.dataset.ready === "1"', 'Motion page did not draw');
  const save = (f, url) => writeFileSync(`${out}/${f}`, Buffer.from(url.slice(url.indexOf('base64,') + 7), 'base64'));
  const r = await b.evaluate('film()', 60000), file = 'Motion.' + (r.type.includes('mp4') ? 'mp4' : 'webm'); save(file, r.url); r.stills.forEach((s, i) => save(`Motion-${i}.jpg`, s));
  console.log(file, 'worst frame ms', r.worst, 'fps', r.fps, 'errors', b.errors.length, b.errors[0] || '');
} finally { await b.close(); }
