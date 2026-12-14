// Exercise the production ES modules with inert browser APIs. Never contact PostHog.
import assert from 'node:assert/strict';
import { BACKEND_URL } from '../js/backend.js';

const stored = new Map([['second-growth-settings', JSON.stringify({ analytics: false, v: 2 })]]);
globalThis.localStorage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
const { settings, saveSettings } = await import('../js/settings.js');
assert.equal(settings.analytics, false, 'Stored opt-out is loaded');
let sequence = 0;
async function fixture({ enabled = false, navigator = {}, windowFlags = {}, host = 'secondgrowth.earth', search = '' } = {}) {
  const scripts = [], feedback = [], mail = [];
  settings.analytics = enabled;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigator });
  globalThis.window = { ...windowFlags, addEventListener() {} };
  globalThis.document = {
    createElement: () => ({}),
    getElementsByTagName: () => [{ parentNode: { insertBefore: script => scripts.push(script) } }],
  };
  globalThis.location = { hostname: host, search, href: `https://${host}/play/${search}` };
  // (PostHog capture calls in `feedback`; notes to the Worker, BACKEND_URL, in `mail`)
  globalThis.fetch = async (url, options) => {
    (BACKEND_URL && url.startsWith(BACKEND_URL) ? mail : feedback).push({ url, body: JSON.parse(options.body) });
    return { ok: true, json: async () => ({ ok: true }) };
  };
  // Fresh analytics lifecycle per case; settings remain the actual shared production module.
  const api = await import(`../js/analytics.js?privacy-case=${sequence++}`);
  return { api, scripts, feedback, mail };
}

{
  const { api, scripts, feedback, mail } = await fixture();
  assert.equal(api.initAnalytics(), false);
  const { firstIntro, introBlocked, INTRO_SEEN } = await import('../js/ui/intro.js');
  const analytics = await import('../js/analytics.js');
  assert.equal(analytics.initAnalytics(), false);
  assert.equal(introBlocked('pnw'), '');
  const group = firstIntro('pnw');
  assert.ok(['film', 'direct'].includes(group));
  assert.equal(stored.get(INTRO_SEEN), group === 'film' ? '1' : 'direct');
  assert.equal(introBlocked('pnw'), 'seen', 'both paths use the existing once-only marker');
  assert.equal(window.posthog, undefined, 'assignment respects opt-out');
  stored.delete(INTRO_SEEN);
  navigator.connection = { saveData: true };
  assert.equal(introBlocked('pnw'), 'save_data');
  delete navigator.connection;
  assert.equal(introBlocked('reef'), 'map');
  const write = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('quota'); };
  try { assert.equal(firstIntro('pnw'), null, 'unwritable storage bypasses the test'); }
  finally { localStorage.setItem = write; }
  api.track('disabled'); api.trackExit('disabled'); api.setContext({ map: 'pnw' });
  assert.equal(api.analyticsReady(), false);
  assert.equal(scripts.length, 0, 'Cold opt-out never inserts the SDK');
  assert.equal(feedback.length, 0, 'Opt-out sends no implicit feedback');
  assert.equal((await api.sendFeedback({ message: 'An explicitly submitted note' })).ok, true);
  if (BACKEND_URL) {
    // (with the Worker live, an opted-out player's note is emailed and never reaches PostHog)
    assert.equal(feedback.length, 0, 'Opt-out feedback skips PostHog when the Worker is set');
    assert.equal(mail.length, 1);
    assert.equal(mail[0].body.message, 'An explicitly submitted note');
    assert.equal(mail[0].body.source, 'game');
  } else {
    assert.equal(feedback.length, 1);
    assert.equal(feedback[0].body.event, 'feedback');
    assert.match(feedback[0].body.distinct_id, /^feedback-/);
    assert.equal(feedback[0].body.properties.$process_person_profile, false);
  }
  assert.equal(scripts.length, 0, 'Explicit feedback does not load the SDK');
}
{
  const { api, scripts, feedback } = await fixture();
  api.initAnalytics();
  api.setAnalyticsEnabled(true);
  api.initAnalytics(); api.setAnalyticsEnabled(true);
  assert.equal(scripts.length, 1, 'Lazy opt-in initializes once');
  assert.equal(scripts[0].src, 'https://t.secondgrowth.earth/static/array.js');
  const config = window.posthog._i[0][1];
  assert.equal(config.disable_session_recording, true);
  const event = { event: '$pageview' };
  assert.equal(config.before_send(event), event);
  api.setAnalyticsEnabled(false);
  assert.equal(config.before_send(event), null, 'SDK events are blocked if consent changes during load');
  const queued = window.posthog.length;
  api.track('disabled'); api.trackExit('disabled'); api.setContext({ map: 'reef' });
  assert.equal(window.posthog.length, queued, 'Disabled wrappers do not queue more events or context');
  saveSettings();
  assert.equal(JSON.parse(stored.get('second-growth-settings')).analytics, false);

  // Replace the loader queue as the real SDK does after downloading.
  const calls = [];
  window.posthog = {
    capture: (...args) => calls.push(['capture', ...args]),
    register: (...args) => calls.push(['register', ...args]),
    opt_in_capturing: () => calls.push(['in']), opt_out_capturing: () => calls.push(['out']),
    get_distinct_id: () => 'player-id', get_session_id: () => 'session-id',
  };
  api.setAnalyticsEnabled(true); api.setContext({ map: 'pnw' }); api.track('enabled'); api.trackExit('leaving');
  assert.deepEqual(calls.map(call => call[0]), ['in', 'register', 'capture', 'capture']);
  assert.equal(scripts.length, 1, 'Re-enabling uses the loaded SDK');
  await api.sendFeedback({ message: 'Linked by choice' });
  assert.equal(feedback[0].body.distinct_id, 'player-id');
  api.setAnalyticsEnabled(false);
  const count = calls.length;
  api.track('disabled'); api.trackExit('disabled'); api.setContext({ map: 'reef' });
  assert.equal(calls.length, count, 'Opt-out blocks normal, exit and context calls');
  assert.equal(calls.at(-1)[0], 'out');
  await api.sendFeedback({ message: 'Unlinked after opting out' });
  if (BACKEND_URL) assert.equal(feedback.length, 1, 'After opting out, feedback goes only to the Worker');
  else {
    assert.match(feedback[1].body.distinct_id, /^feedback-/);
    assert.equal(feedback[1].body.properties.$session_id, undefined);
  }
}
for (const privacy of [
  { navigator: { doNotTrack: '1' } }, { navigator: { doNotTrack: 'yes' } },
  { navigator: { msDoNotTrack: '1' } }, { windowFlags: { doNotTrack: '1' } },
  { navigator: { globalPrivacyControl: true } },
]) {
  const { api, scripts } = await fixture({ enabled: true, ...privacy });
  assert.equal(api.initAnalytics(), false);
  api.setAnalyticsEnabled(true);
  assert.equal(scripts.length, 0, 'Browser privacy preference prevents SDK loading');
}
for (const host of ['localhost', '127.0.0.1', '']) {
  const { api, scripts } = await fixture({ enabled: true, host });
  assert.equal(api.initAnalytics(), false);
  assert.equal(api.feedbackPossible(), !!BACKEND_URL); // (a note sent on purpose still reaches the Worker)
  assert.equal(scripts.length, 0, 'Local testing stays quiet');
}
{
  const { api, scripts } = await fixture({ enabled: true, host: 'localhost', search: '?ph' });
  assert.equal(api.initAnalytics(), true);
  assert.equal(api.initAnalytics(), true);
  assert.equal(scripts.length, 1, 'Existing explicit local analytics testing still works');
}
{
  // page_crashed's breadcrumb: only stage, map and two numbers ever leave it, whatever is stored;
  // stale or unreadable ones send nothing, and a cleared one is gone.
  const { api } = await fixture({ enabled: true });
  stored.set('second-growth-crumb', JSON.stringify({ stage: 'Catching the light' + 'x'.repeat(80), map: 'reef', at: Date.now() - 120e3, t0: Date.now() - 150e3, email: 'someone@example.com', name: 'A Player' }));
  const c = api.lastCrash();
  assert.deepEqual(Object.keys(c).sort(), ['map', 'minutes_ago', 'seconds', 'stage'], 'page_crashed carries only stage, map, seconds and minutes_ago');
  assert.ok(c.stage.length <= 40 && c.map === 'reef' && c.seconds === 30 && c.minutes_ago === 2);
  assert.ok(!JSON.stringify(c).includes('@'), 'no stored extra reaches the event');
  stored.set('second-growth-crumb', JSON.stringify({ stage: 'playing', at: Date.now() - 2 * 864e5 }));
  assert.equal(api.lastCrash(), null, 'a breadcrumb over a day old is not sent');
  stored.set('second-growth-crumb', '{not json');
  assert.equal(api.lastCrash(), null, 'an unreadable breadcrumb is not sent');
  api.noteCrumb('Growing the landscape', 'pnw');
  assert.deepEqual(Object.keys(JSON.parse(stored.get('second-growth-crumb'))).sort(), ['at', 'map', 'stage', 't0'], 'the breadcrumb stores only the step, the map and two times');
  globalThis.localStorage.removeItem = key => stored.delete(key);
  api.clearCrumb();
  assert.equal(stored.has('second-growth-crumb'), false, 'clearCrumb removes it');
}
console.log('PASS saved opt-out, lazy/idempotent opt-in, queued-event consent changes, live SDK opt-out, exit/context gates, browser privacy signals, local silence, explicit feedback and the crash breadcrumb (page_crashed sends only stage, map, seconds). No network requests made.');
