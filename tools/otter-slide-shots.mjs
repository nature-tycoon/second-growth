// Stills of the slide on the review page's bank. nice -n 15 node tools/otter-slide-shots.mjs <out folder> [model] [flat]
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser-session.mjs';
const [out, model = 'close', flat] = process.argv.slice(2); await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'otter-slide-shots', software: false, width: 1280, height: 800 });
try {
  await browser.navigate('/tools/otter-slide.html?t=0&near=1');
  await browser.waitFor('document.body.dataset.ready === "1"', 'the otter', 60000);
  for (const [view, t] of [['side', 0.45], ['side', 0.68], ['side', 0.8], ['side', 0.95], ['side', 1.1], ['side', 1.3], ['side', 1.9], ['quarter', 0.95], ['front', 0.95], ['back', 0.95], ['top', 0.95], ['quarter', 1.3]])
    await writeFile(`${out}/${view}-${t}.jpg`, Buffer.from((await browser.evaluate(`stillAt('${view}', ${t}, '${model}', ${!!flat})`)).split(',')[1], 'base64'));
  for (const m of ['close', 'usual', 'far']) console.log(m, JSON.stringify(await browser.evaluate(`measure('${m}')`)));
  browser.assertHealthy();
} finally { await browser.close(); }
