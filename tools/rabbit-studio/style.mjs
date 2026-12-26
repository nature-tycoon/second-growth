// The rabbit beside approved animals, same light and camera: node tools/rabbit-studio/style.mjs
import { openBrowser } from '../browser-session.mjs'; import { board } from '../wildlife-board.mjs'; import { writeFileSync } from 'node:fs';
const b = await openBrowser({ label: 'Rabbit style', software: false, width: 1200, height: 900, pixelRatio: 1 });
try {
  const cols = [];
  for (const [label, sp] of [['Rabbit', 'pnw:rabbit'], ['Vole', 'pnw:vole'], ['Squirrel', 'pnw:squirrel'], ['Bobcat', 'pnw:bobcat'], ['Cougar', 'pnw:cougar']]) {
    const images = [];
    for (const q of ['view=side&framing=fit', 'view=quarter&framing=fit', 'view=quarter&framing=head', 'view=front&framing=head']) { await b.navigate(`/tools/animal-closeup-review.html?species=${sp}&model=close&${q}`); await b.waitFor('document.body.dataset.ready==="1"', 'studio'); images.push({ src: await b.evaluate("document.querySelector('article canvas').toDataURL()") }); }
    cols.push({ label, images });
  }
  writeFileSync('tools/release-output/rabbit-studio/Style.png', Buffer.from((await b.evaluate(board(cols, 320, 240))).split(',')[1], 'base64'));
  console.log('errors', b.errors.length);
} finally { await b.close(); }
