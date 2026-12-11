// A browser with 3D graphics switched off (many school Chromebooks: "Error creating WebGL context"):
// the loading screen says so straight away with what to try, load_failed carries reason no_webgl, and
// leaving or reloading the error screen is not counted as loading_left. Also checks a first visit joins
// the replay sample on the loading screen, before the game has loaded (js/analytics.js, maybeReplay).
// Nothing is sent: PostHog is a local stub.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

const b = await openBrowser({ label: 'no-webgl', width: 960, height: 600 });
try {
  await b.send('Page.enable');
  await b.send('Network.enable');
  await b.send('Network.setBlockedURLs', { urls: ['*posthog.com*', '*t.secondgrowth.earth*'] });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings',JSON.stringify({analytics:true,autosave:false,music:false,nature:false,quality:'fast',qualityChosen:true,dayCycle:false,v:2}));
    window.phEvents=[];window.phRegistered={};
    window.posthog={__SV:1,init(){},register(p){Object.assign(window.phRegistered,p);},capture(event,props){window.phEvents.push({event,props});}};
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){return /webgl/.test(kind)?null:get.call(this,kind,...rest);};
  ` });
  await b.navigate('/?ph');
  await b.waitFor('document.getElementById("loading-screen")?.classList.contains("failed")', 'Error screen shows', 30000);
  const r = await b.evaluate(`(()=>({
    status: document.getElementById('loading-status').textContent,
    tip: document.getElementById('loading-tip').textContent,
    retry: !document.getElementById('loading-retry').classList.contains('hidden'),
    failed: window.phEvents.filter(e=>e.event==='load_failed').map(e=>e.props),
    group: window.phRegistered.replay_group,
    loadedGame: window.phEvents.some(e=>e.event==='game_loaded'),
  }))()`);
  assert.equal(r.status, 'This browser could not start 3D graphics');
  assert.match(r.tip, /graphics acceleration/, 'says what to turn on');
  assert.ok(r.retry, 'Try again is offered');
  assert.equal(r.failed.length, 1); assert.equal(r.failed[0].reason, 'no_webgl');
  assert.equal(r.failed[0].stage, 'Preparing the land', 'caught before the landscape is built');
  assert.ok(['recorded', 'control'].includes(r.group), 'a first visit joins the replay sample on the loading screen');
  assert.equal(r.loadedGame, false);
  // hiding or closing the error screen (or Try again's reload) is not leaving a loading game
  await b.evaluate(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))`);
  const left = await b.evaluate(`window.phEvents.filter(e=>e.event==='loading_left').length`);
  assert.equal(left, 0, 'no loading_left from the error screen');
  console.log('PASS no 3D graphics: clear message at once, load_failed no_webgl, no loading_left, replay group set while loading');
} finally { await b.close(); }
