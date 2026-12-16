// Headless check of the session-replay sample in js/analytics.js (docs/posthog-player-perf.md, "Replays"):
// only first visits on computers can be picked, a pick records only once PostHog has loaded, and any sign
// of strain (slow perf_sample, a step down in quality, a strain notice) or four minutes stops it.
// Runs js/analytics.js against a fake PostHog; nothing is sent anywhere.
// Usage: node tools/replay-sample-check.mjs
import assert from 'node:assert/strict';

const store = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = store();
globalThis.sessionStorage = store();
globalThis.location = { hostname: 'secondgrowth.earth', search: '', href: 'https://secondgrowth.earth/play/' };
globalThis.history = { replaceState() {}, state: null };
globalThis.navigator ??= {};
globalThis.document = { createElement: () => ({}), getElementsByTagName: () => [{ parentNode: { insertBefore() {} } }] };
globalThis.window = globalThis;
window.addEventListener = () => {};
// timers are held here, not run: the three-minute stop is fired by hand below
const timers = [];
globalThis.setTimeout = (fn, ms) => timers.push({ fn, ms });
globalThis.clearTimeout = () => {};

let n = 0;
async function fresh() {
  // each case gets its own copy of analytics.js (module state) and a new tab (sessionStorage)
  delete window.posthog; sessionStorage.clear();
  const A = await import(`../js/analytics.js?case=${++n}`);
  assert.equal(A.initAnalytics(), true, 'analytics starts on the live host');
  const config = window.posthog._i[0][1];
  const log = [];
  const fake = {
    registered: {}, recording: false,
    capture: (event, props) => log.push([event, props]),
    register(p) { Object.assign(this.registered, p); },
    startSessionRecording() { this.recording = true; },
    stopSessionRecording() { this.recording = false; },
  };
  // The real library (array.js) calls `loaded` from inside init, before it swaps window.posthog from
  // the loader's stand-in to itself (until 2026-12-15 this fake swapped first, so it missed that every
  // replay picked on the loading screen was asked of the stand-in, threw, and never recorded).
  return { A, config, log, fake, load: () => { config.loaded(fake); window.posthog = fake; } };
}
const events = log => log.map(e => e[0]);

// The init never starts recording on its own.
{
  const { config } = await fresh();
  assert.equal(typeof window.posthog.startSessionRecording, 'undefined', "the loader's stand-in can't record: replays must go to the library `loaded` hands over");
  assert.equal(config.disable_session_recording, true, 'recording off unless started');
  assert.ok(!config.session_recording?.captureCanvas, 'the 3D view is never filmed');
}

// Picked first visit on a computer: starts once the library has loaded, stops on a slow sample.
{
  const { A, log, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '1');
  load();
  A.maybeReplay({ firstVisit: true, touch: false, weak: false });
  assert.equal(fake.registered.replay_group, 'recorded');
  assert.equal(fake.recording, true, 'recording started');
  assert.ok(events(log).includes('replay_started'));
  A.track('perf_sample', { fps: 59, target_fps: 60, slow_frames_pct: 2 });
  assert.equal(fake.recording, true, 'a smooth sample keeps it going');
  A.track('perf_sample', { fps: 50, target_fps: 60, slow_frames_pct: 2 });
  assert.equal(fake.recording, false, 'a slow sample stops it');
  assert.deepEqual(log.at(-1)[0], 'replay_stopped'); assert.equal(log.at(-1)[1].reason, 'slow');
  const ps = log.filter(e => e[0] === 'perf_sample');
  assert.equal(ps.length, 2, 'perf_sample itself is still sent');
}

// Four minutes on, it stops by itself (from the loading screen, so the film fits in).
{
  const { A, log, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '1'); load();
  A.maybeReplay({ firstVisit: true, touch: false, weak: false });
  const t = timers.at(-1);
  assert.equal(t.ms, 240000);
  t.fn();
  assert.equal(fake.recording, false);
  assert.equal(log.at(-1)[1].reason, 'time');
}

// Picked before PostHog finished loading: waits for it.
{
  const { A, log, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '1');
  window.posthog.register = () => {}; // the loader's stand-in queues calls
  A.maybeReplay({ firstVisit: true, touch: false, weak: false });
  assert.equal(fake.recording, false);
  load();
  assert.equal(fake.recording, true, 'starts when the library arrives, on the instance `loaded` gives (window.posthog is still the stand-in then)');
  assert.ok(events(log).includes('replay_started'), 'replay_started sent through the library');
  A.track('perf_sample', { fps: 20, target_fps: 60, slow_frames_pct: 30 });
  assert.equal(fake.recording, false, 'and a slow sample stops it there too');
}

// Each strain sign stops it; a step back up in quality does not.
for (const [event, props, stops] of [
  ['auto_quality', { reason: 'room' }, false], ['auto_quality', { reason: 'slow' }, true],
  ['software_render_notice', {}, true], ['battery_hint', {}, true], ['quality_hint', {}, true], ['webgl_context_lost', {}, true],
  ['perf_sample', { fps: 30, target_fps: 30, slow_frames_pct: 12 }, true], ['perf_sample', { fps: 29, target_fps: 30, slow_frames_pct: 3 }, false],
  ['perf_sample', { target_fps: 60 }, true], // no reading: assume the worst
]) {
  const { A, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '1'); load();
  A.maybeReplay({ firstVisit: true, touch: false, weak: false });
  A.track(event, props);
  assert.equal(fake.recording, !stops, `${event} ${JSON.stringify(props)} ${stops ? 'stops' : 'keeps'} recording`);
}

// Never picked: touch screens, weak chips, returning players. Not picked: control group, no recording.
for (const opts of [{ firstVisit: true, touch: true, weak: false }, { firstVisit: true, touch: false, weak: true }, { firstVisit: false, touch: false, weak: false }]) {
  const { A, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '1'); load();
  A.maybeReplay(opts);
  assert.equal(fake.recording, false, `no recording for ${JSON.stringify(opts)}`);
  assert.equal(fake.registered.replay_group, undefined, 'not in either group');
}
{
  const { A, fake, load } = await fresh();
  sessionStorage.setItem('sg-replay', '0'); load();
  A.maybeReplay({ firstVisit: true, touch: false, weak: false });
  assert.equal(fake.recording, false);
  assert.equal(fake.registered.replay_group, 'control');
}

// About four tabs in five are picked; the rest are the control.
{
  let picked = 0;
  for (let i = 0; i < 200; i++) {
    sessionStorage.clear();
    const { A, fake, load } = await fresh();
    load(); A.maybeReplay({ firstVisit: true, touch: false, weak: false });
    if (fake.recording) picked++;
  }
  assert.ok(picked > 140 && picked < 185, `about four in five picked (${picked} of 200)`);
}

console.log('replay-sample-check: ok');
