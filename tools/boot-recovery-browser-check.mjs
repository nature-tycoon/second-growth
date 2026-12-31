// Interrupt real as-needed imports and the first WebGL frame on the game's page.
import assert from 'node:assert/strict';
import { openBrowser, pause } from './browser-session.mjs';

const browser = await openBrowser({ label: 'boot-recovery', everyModel: false, width: 844, height: 390 });
const { send, evaluate, waitFor } = browser;
const requests = [];
browser.on(m => {
  if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
});
const count = file => requests.filter(url => url.includes('/' + file)).length;
async function open(urls, lose = false) {
  await send('Network.setBlockedURLs', { urls });
  await evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({quality:'fast', qualityChosen:true, analytics:false, autosave:false, music:false, nature:false, v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',runSeed:7}));
    sessionStorage.setItem('lose', '${lose}')`);
  requests.length = 0;
  await browser.navigate('/');
}
const ready = '!!window.secondGrowth && (!document.querySelector("#loading-screen") || document.querySelector("#loading-screen.done"))';
const failed = '!!document.querySelector("#loading-screen.failed #loading-retry:not(.hidden)")';
try {
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (sessionStorage.getItem('lose') === 'true') {
      const observer = new MutationObserver(() => {
        if (document.getElementById('loading-status')?.textContent !== 'Catching the light') return;
        observer.disconnect();
        window.loss = secondGrowth.renderer.gl.getContext().getExtension('WEBGL_lose_context');
        loss.loseContext();
      });
      observer.observe(document, { childList:true, subtree:true });
    }` });
  await open(['*broom-data.js*']);
  await waitFor(failed, 'persistent land failure offers retry');
  assert.equal(count('broom-data.js'), 3);
  assert.equal(await evaluate('!!window.secondGrowth'), false);
  console.log('PASS unavailable ground stops after three requests and offers retry');

  // Block only the original URLs. Network.setBlockedURLs matches query strings too.
  browser.on(m => {
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params;
    if (new URL(request.url).search) void send('Fetch.continueRequest', { requestId });
    else void send('Fetch.failRequest', { requestId, errorReason: 'ConnectionReset' });
  });
  await send('Fetch.enable', { patterns: ['*broom-data.js*', '*/hawk.js*'].map(urlPattern => ({ urlPattern })) });
  await open([], true);
  await waitFor('window.secondGrowth?.renderer.contextLost || '+failed, 'interrupt startup');
  assert.ok(await evaluate('window.secondGrowth?.renderer.contextLost'), browser.errors.join(' '));
  await pause(700);
  assert.equal(await evaluate('!!(' + ready + ')'), false);
  await evaluate('loss.restoreContext()');
  await waitFor('('+ready+') || '+failed, 'recover on the same page');
  assert.ok(await evaluate('!!('+ready+')'), browser.errors.join(' '));
  assert.equal(count('broom-data.js'), 2);
  assert.ok(await evaluate('secondGrowth.renderer.gl.info.render.triangles > 0'));
  await evaluate(`import('/js/render3d/models.js').then(async m => {
    await Promise.all(Array.from({length:20}, () => m.loadModels(['hawk'])));
    m.model('hawk');
  })`);
  assert.equal(count('hawk.js'), 2);
  assert.deepEqual(browser.errors.filter(e => !/ERR_BLOCKED|Failed to load resource/.test(e)), []);
  console.log('PASS transient ground and shared hawk requests recover, interrupted first draw waits for restoration');

  await send('Fetch.disable');
  await open([], true);
  await waitFor(failed, 'unrestored context offers retry');
  assert.ok(await evaluate('secondGrowth.renderer.contextLost'));
  console.log('PASS persistent context loss offers retry');
} finally { await browser.close(); }
