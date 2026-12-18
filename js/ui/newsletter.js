// Monthly updates by email: a quiet card that first asks for a one-tap rating, then offers the
// signup, shown after a few minutes of play (at most twice, on any visit), and the same form behind
// "Get updates by email" in the menu. Posts to the Worker's /subscribe (js/backend.js).
// Nothing shows while BACKEND_URL is empty. Timing and why: docs/release-review-2026-12-15.md.

import { backendOn, postBackend } from '../backend.js';
import { tr } from '../i18n.js';
import { track, sendFeedback } from '../analytics.js';

const KEY = 'sg-news';          // 'subscribed' or 'dismissed': never offered again
const SHOWN = 'sg-news-shown';  // how many times the card has shown on this device
const VISITED = 'sg-visited';   // set on a device's first visit; later visits are not "first play"
const MIN_PLAY_S = 8 * 60;      // active play this visit before the card may show
const MAX_SHOWN = 2;            // a card left open and ignored comes back once, on a later visit
// (until 2026-12-15: 20 minutes, year 2, first visit only. 18% of first visits play 30 minutes,
// 39% reach 10, so it showed 28 times in 30 days and got one signup)
const get = k => { try { return localStorage.getItem(k); } catch { return 'x'; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

// A device with saved settings or a saved farm already played before this prompt existed.
const firstPlay = !get(VISITED) && !get('second-growth-settings');
put(VISITED, '1');

const ERRORS = {
  invalid_email: 'That email doesn\'t look right. Please check it.',
  rate_limited: 'Too many tries. Please wait a minute.',
};
export const newsletterAvailable = () => backendOn();
export const subscribed = () => get(KEY) === 'subscribed';

// The form (an email field and a button) inside `box`; `done` runs after a successful signup.
function form(box, source, done) {
  box.innerHTML = `<form class="news-form" novalidate>
    <input type="email" class="ph-mask" maxlength="200" autocomplete="email" placeholder="${tr('you@example.com')}" aria-label="${tr('Email address')}">
    <button class="btn" type="submit">${tr('Subscribe')}</button></form>
    <div class="small news-status" role="status"></div>${ageLine()}`;
  const f = box.querySelector('form'), status = box.querySelector('.news-status'), btn = box.querySelector('button'), input = box.querySelector('input');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const email = input.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { status.textContent = tr(ERRORS.invalid_email); return; }
    btn.disabled = true; status.textContent = tr('Sending…');
    const r = await postBackend('/subscribe', { email, source });
    btn.disabled = false;
    if (!r.ok) { status.textContent = tr(ERRORS[r.error] || 'That didn\'t go through. Please try again in a moment.'); return; }
    put(KEY, 'subscribed'); track('newsletter_subscribed', { source });
    done();
  });
  return input;
}

const NOTE = 'One email a month about what\'s new in Second Growth. Unsubscribe from any email.';
const AGE = 'For players 13 and older, or ask a parent first.';
const PRIVACY = 'Privacy';
const ageLine = () => `<div class="small news-age">${tr(AGE)} <a href="https://secondgrowth.earth/privacy/" target="_blank" rel="noopener">${tr(PRIVACY)}</a></div>`;

const FACES = ['😞', '😕', '😐', '🙂', '😍'];

// The card, appended to the notifications stack (not a modal): first "How's it going?" with five
// faces, a tap sends the rating (the same path as the Contact page), then the signup. Returns it.
export function offerCard(ui) {
  const box = document.getElementById('toasts');
  if (!box) return null;
  const c = document.createElement('div');
  c.className = 'toast news-card';
  const dismiss = () => { put(KEY, get(KEY) || 'dismissed'); c.classList.add('fade'); setTimeout(() => c.remove(), 500); };
  c.innerHTML = `<div class="news-body"><b>${tr('How\'s it going so far?')}</b>
    <div class="fb-rate news-rate">${FACES.map((f, k) => `<button type="button" data-r="${k + 1}" title="${k + 1} ${tr('of 5')}" aria-label="${k + 1} ${tr('of 5')}">${f}</button>`).join('')}</div>
    <a href="#" class="small news-more">${tr('Tell us more')}</a></div>
    <button type="button" class="notice-close" aria-label="${tr('Dismiss')}" title="${tr('Dismiss')}">×</button>`;
  let rated = 0;
  c.querySelector('.notice-close').addEventListener('click', () => { track('newsletter_dismissed', { rated: !!rated }); dismiss(); });
  c.querySelector('.news-more').addEventListener('click', e => { e.preventDefault(); track('rating_card_more'); ui.openFeedback?.(); });
  const signup = () => {
    const body = c.querySelector('.news-body');
    body.innerHTML = `<b>${tr(rated >= 4 ? 'Glad you like it! Want monthly updates?' : 'Thanks! Want monthly updates?')}</b>
      <span class="small">${tr(NOTE)}</span><div class="news-slot"></div>`;
    form(body.querySelector('.news-slot'), 'game', () => {
      body.innerHTML = `<b>${tr('Thanks! You\'re on the list.')}</b>`;
      setTimeout(dismiss, 3500);
    });
  };
  c.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
    if (rated) return;
    rated = +b.dataset.r;
    track('rating_card', { rating: rated });
    // the same feedback path as the Contact page: emailed to Cole and counted in the average
    void sendFeedback({ rating: rated, message: '', contact: null, map: ui.game?.map, from: 'card', ...(ui.snapshot?.() || {}) }).catch(() => {});
    signup();
  }));
  box.appendChild(c);
  const shown = (+get(SHOWN) || 0) + 1; put(SHOWN, String(shown));
  track('newsletter_shown', { first_play: firstPlay, shown });
  return c;
}

// Counts active play time this visit and offers the card at a natural pause: at least 8 minutes
// played, never in a modal, a moment, watch mode or the guided first chapter, at most MAX_SHOWN
// times on a device. Checked once a game month.
export function watchForOffer(ui, game, inTutorial) {
  if (!backendOn() || get(KEY) || (+get(SHOWN) || 0) >= MAX_SHOWN) return;
  let played = 0, shown = false;
  const tick = setInterval(() => { if (!document.hidden && game.speed > 0) played += 5; }, 5000);
  game.on('month', () => {
    if (shown || played < MIN_PLAY_S) return;
    if (ui.modalOpen || ui.photo || ui.watch?.on || ui.moment || inTutorial()) return;
    shown = true; clearInterval(tick);
    offerCard(ui);
  });
}

// The same signup inside another panel (the Contact page): a heading and the form in `slot`.
export function updatesInto(slot) {
  slot.innerHTML = `<div class="section-title">${tr('Get updates by email')}</div><p class="small" style="margin:0 0 6px">${tr(NOTE)}</p><div class="news-slot"></div>`;
  const inner = slot.querySelector('.news-slot'), thanks = () => { inner.innerHTML = `<p><b>${tr('Thanks! You\'re on the list.')}</b></p>`; };
  if (subscribed()) { inner.innerHTML = `<p><b>${tr('You\'re on the list. Thanks!')}</b></p>`; return; }
  form(inner, 'game', thanks);
}
