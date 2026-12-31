// node tools/model-loading-browser-check.mjs
// The game's own page downloads its models as needed (js/render3d/models.js, 0080): a farm opens with its own
// animals drawn, one whose model fails to download is left undrawn without an error and drawn once it
// arrives, and another map never downloads the Northwest's.
import assert from 'node:assert/strict';
import { openBrowser, pause } from './browser-session.mjs';

const browser = await openBrowser({ label: 'model-loading', everyModel: false });
const { send, evaluate, waitFor } = browser, asked = new Set();
// The outgoing farm can still warm a coat between navigate() and the
// next document taking over. Attribute requests to the page that made them.
let loader;
browser.on(m => {
  if (m.method !== 'Network.requestWillBeSent') return;
  const { type, loaderId, request } = m.params;
  if (type === 'Document' && request.url === browser.origin + '/') { loader = loaderId; asked.clear(); }
  if (loaderId === loader) asked.add(new URL(request.url).pathname.slice(1));
});
const open = async map => {
  await evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({ quality: 'fast', qualityChosen: true, shadows: false, autosave: false, music: false, nature: false, analytics: false, v: 2 }));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({ map: '${map}', mode: 'free', difficulty: 'standard', runSeed: 7 }))`);
  const previous = loader;
  await browser.navigate('/');
  await waitFor('!!window.secondGrowth && !document.querySelector("#loading-screen:not(.done)")', `${map} opens`);
  assert.ok(loader && loader !== previous && asked.has('js/main.js'), 'recording the new farm’s requests');
};
const models = () => [...asked].filter(f => /-data\.js$|^assets\/(elk|otter|bear|beaver|bobcat|coyote|cougar|raccoon)\//.test(f) && !/(rockpile|deadwood|nests|beaverdam|built|fallstone)-data/.test(f));
try {
  await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*heron-data.js*'] });
  await open('pnw');
  const missing = await evaluate(`(async () => { const M = await import('/js/render3d/models.js'), g = secondGrowth.game;
    return [M.asNeeded, g.wildlife.agents.map(a => g.catalog.animals[a.sp]).filter(d => { try { M.animalModels(d).forEach(M.model); } catch { return true; } }).map(d => d.key)]; })()`);
  assert.deepEqual(missing, [true, []], 'the animals already here have their models when the farm opens');
  // a heron arrives, and its model can't be fetched; the guide asks for its portrait meanwhile
  const heron = `secondGrowth.renderer.actors.pose.get(window.heron.id)`;
  await evaluate(`(() => { const { game: g, renderer: r } = secondGrowth, i = g.world.idx(40, 30); g.world.terrain[i] = 0; g.speed = 0;
    window.heron = g.wildlife.spawn(g.catalog.animal.heron, 40, 30, { silent: true, age: 600 }); r.centerOn(40.5, 30.5); r.zoom = 3; r.updateCamera(); })()`);
  await pause(1500);
  assert.equal(await evaluate(`!!${heron}`), false, 'not drawn before its model is here');
  assert.ok(await evaluate(`import('/js/ui/thumbnails.js').then(t => t.animalThumb('heron').startsWith('data:image'))`), 'its picture falls back');
  await send('Network.setBlockedURLs', { urls: [] });
  await waitFor(`!!${heron}?.visible`, 'drawn once its model has arrived', 30000);
  await waitFor(`import('/js/render3d/models.js').then(M => secondGrowth.game.catalog.animals.filter(Boolean).every(d => M.arrived(d)))`, 'the rest of the map\'s animals arrive during play', 60000);
  const real = browser.errors.filter(e => !/heron-data|ERR_BLOCKED|Failed to load resource|did not load yet/.test(e));
  assert.deepEqual(real, [], 'no other errors');
  console.log('PASS a Northwest farm opens with its own animals, and a late model is waited for');

  await open('amazon'); await pause(8000);
  assert.deepEqual(models(), [], 'the Amazon downloads none of the Northwest\'s models');
  browser.assertHealthy();
  console.log('PASS another map downloads none of them');
} finally { await browser.close(); }
