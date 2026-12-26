// Film a frog sitting, hopping and swimming, before and new: node tools/treefrog-studio/motion.mjs OUTDIR [key] [strip]
// WALK=1 for a newt. strip: only the leap and the kick, twelve moments each, in Leap.jpg and Kick.jpg.
import { openBrowser } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [out, key = 'treefrog', only] = process.argv.slice(2), b = await openBrowser({ label: 'frog-motion', software: false, width: 1280, height: 800 });
try {
  await b.navigate(`/tools/treefrog-studio/motion.html?key=${key}${process.env.WALK ? '&walk=1' : ''}`); await b.waitFor('document.body.dataset.ready === "1"', 'Motion page did not draw');
  const save = (f, url) => writeFileSync(`${out}/${f}`, Buffer.from(url.slice(url.indexOf('base64,') + 7), 'base64'));
  save('Leap.jpg', await b.evaluate('strip(false)')); save('Kick.jpg', await b.evaluate('strip(true)'));
  if (!only) {
    const r = await b.evaluate('film()', 60000), file = 'Motion.' + (r.type.includes('mp4') ? 'mp4' : 'webm'); save(file, r.url); r.stills.forEach((s, i) => save(`Motion-${i}.jpg`, s));
    console.log(file, r.type, 'worst frame ms', r.worst, 'fps', r.fps);
  }
  console.log('errors', b.errors.length, b.errors[0] || '');
} finally { await b.close(); }
