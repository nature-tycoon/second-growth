// The first-visit intro film (docs/ideas/2026-11-21-first-minutes/s9.md; the film is session 8's,
// assets/intro/intro-film.*, filmed from the game: tools/film-intro.mjs).
//
// On half of eligible first visits to the PNW farm it plays over the loading screen while the game loads underneath.
// Its last frame is the live first view (intro-film.json, held by tools/intro-film-check.mjs), so when
// it ends, and the game is ready, it fades straight into the farm. If the game is ready first, the
// game waits for the film; if the film hasn't started (slow network, no codec, an error) by the time
// the game is ready, it is dropped without a word (to the player; intro_failed says why). Skip at any
// moment with the Skip button or Esc. A tap/click anywhere else only pulses the Skip button: 3 of the
// first 4 players skipped at about 2 s (2026-11-23), maybe a stray click, so a skip must be meant.
// Sound is tried first (itch.io's "Run game" click may allow it); where the
// browser refuses, it plays muted with a sound button. Once per device (INTRO_SEEN); "Watch intro"
// in the menus replays it over the paused game.
//
// Events: intro_started { first, ... }, intro_skipped { second, first, how: 'button'|'key', taps },
// intro_finished { first, taps }, intro_failed { first, reason, second, waited_s, buffered_s, size,
// downsized } (reason: no_source, error, play_blocked, play_error, not_ready, stalled), and from
// main.js intro_not_offered { reason } for a first visit that never gets the film (introBlocked).
// taps: stray taps on the film that only pulsed the Skip button.

import { track, loadState } from '../analytics.js';
import { music } from '../audio/music.js';

export const INTRO_SEEN = 'second-growth-intro-seen';
const FILM = 'assets/intro/intro-film';
const FILM_1080 = 'assets/intro/intro-film-1080'; // (about 28 MB to the 720p's 15: big screens on fast connections only)
const FILM_MAP = 'pnw';   // (the film is of the PNW farm, and ends at its first view)
const FADE_MS = 900;
// The film is filmed at 1920×1080 at the start view's zoom (intro-film.json lastFrame, held by
// intro-film-check), then stretched over the window (object-fit in styles.css). The game's zoom is
// pixels per tile, so a window of another size frames the start view wider or closer than the film's
// last frame: filmScale() is how much bigger a tile is drawn in the film than in the game.
const FILM_W = 1920, FILM_H = 1080;
const START_GRACE_MS = 4000; // (the game is ready but the film hasn't started: how long it may still take)
// The title drop, in film seconds (intro-film.json's layers): "Second Growth" fades in as the camera
// starts to rise over the bare farm (the 'rise' layer, 23.2 s), holds through the dissolve to 30 years
// on, and is gone before the last shot (the 'start' layer, 30.2 s) and the line over the farm.
// Drawn here over the video, not baked in, so it is sharp at any size. tools/intro-film-check.mjs
// holds these to the cut.
export const TITLE_IN = 22.9, TITLE_OUT = 27.9; // (0.5 s earlier with the shorter stalk, 2026-11-23)
// When the film may start (film-playback.md): never on a few frames that then freeze. It starts once
// it is all here, or once its download, measured over MEASURE_MS while arriving, will stay ahead of
// playback to the end with MARGIN to spare and MIN_AHEAD seconds in hand, or once the browser stops
// fetching by its own choice (it has plenty). Until then the loading screen stays up. A 1080p that
// wouldn't keep up gives way to the 720p. The film is encoded at constant quality, so its bytes sit
// unevenly in time (the forest overviews in the last 6 s are about two thirds of them): the download
// is judged in bytes, by where they sit (kbBySecond in intro-film.json, written by film-intro.mjs).
// Without that record it is judged in film seconds with FALLBACK_MARGIN.
const MIN_AHEAD = 2, MARGIN = 1.25, FALLBACK_MARGIN = 3, MEASURE_MS = 1000;
const RECORD = 'assets/intro/intro-film.json';
// KB needed to play to film time x (the record's cumulative KB per whole second, interpolated), and back
const kbAt = (p, x) => { const i = Math.max(0, Math.min(p.length - 2, Math.floor(x))); return p[i] + (p[i + 1] - p[i]) * Math.max(0, Math.min(1, x - i)); };
const timeAt = (p, kb) => { let i = 0; while (i < p.length - 2 && p[i + 1] < kb) i++; return i + Math.max(0, Math.min(1, (kb - p[i]) / ((p[i + 1] - p[i]) || 1))); };
// Chromium reports a paused film's buffered time as its bytes spread evenly over its length (1.45 MB of
// 15.5 MB reads as 3.0 s of 31.9, measured), not where they sit in time; Safari and Firefox report the
// film time. (navigator.userAgentData: Chromium's alone)
const evenBuffered = typeof navigator !== 'undefined' && !!navigator.userAgentData;
const bufferedEnd = v => { const b = v.buffered; for (let i = b.length - 1; i >= 0; i--) if (b.start(i) <= v.currentTime + 0.1) return b.end(i); return 0; };

// Does this first visit get the film? Automated browsers (navigator.webdriver: every headless check
// and capture tool) don't get it unless the address asks (?intro=1, tools/intro-browser-check.mjs),
// and neither do Save-Data connections (5 MB). ?intro=0 turns it off. Once per device either way.
// introBlocked says why not ('' when it plays), for intro_not_offered.
export function introBlocked(map) {
  const asked = new URLSearchParams(location.search).get('intro');
  if (asked === '0') return 'off';
  if (map !== FILM_MAP) return 'map';
  if (asked !== '1' && navigator.webdriver) return 'automated';
  if (asked !== '1' && navigator.connection?.saveData) return 'save_data';
  try { return localStorage.getItem(INTRO_SEEN) ? 'seen' : ''; } catch { return 'no_storage'; } // (no storage: it would play on every visit)
}

// Only after introBlocked and the WebGL check. Both arms spend the one automatic
// showing, even if the tab closes during loading. Keep forced previews out of the test.
export function firstIntro(map) {
  if (new URLSearchParams(location.search).get('intro') === '1') return 'film';
  const group = crypto.getRandomValues(new Uint8Array(1))[0] < 128 ? 'film' : 'direct';
  try {
    localStorage.setItem(INTRO_SEEN, group === 'film' ? '1' : 'direct');
  } catch { return null; } // readable but unwritable storage cannot hold an assignment
  loadState.introGroup = group; // this page only, for play_milestone
  track('intro_assigned', { experiment: 'intro_v1', group, map });
  return group;
}

// Which copy of the film: the 1080p only where it would show (drawn at least 600 CSS pixels and 900
// device pixels tall: a laptop or desktop, not a phone) and the connection can afford it (no Save-Data,
// 4G or unknown); the 720p otherwise. The film is drawn 'cover' in landscape and 'contain' upright
// (styles.css), so its drawn height is the larger of the window's height and a 16:9 width, or just
// the 16:9 width upright. Even when it picks the 1080p, the 720p is the fallback source.
export function filmSize({ width = innerWidth, height = innerHeight, dpr = devicePixelRatio || 1, connection = navigator.connection } = {}) {
  const drawn = width > height ? Math.max(height, width * 9 / 16) : width * 9 / 16;
  const big = drawn >= 600 && drawn * dpr >= 900;
  const good = !connection?.saveData && (!connection?.effectiveType || connection.effectiveType === '4g');
  return big && good ? 1080 : 720;
}

// One showing of the film. `first`: a first visit (fades into the waiting farm, held until ready);
// otherwise a replay from a menu. `done` resolves with how it ended: 'finished' | 'skipped' | 'failed'.
export class IntroFilm {
  constructor({ first = false } = {}) {
    this.first = first;
    this.ready = !first;      // (the game behind it: a replay plays over a game already running)
    this.ended = false; this.started = false; this.closed = false;
    this.taps = 0; this.t0 = performance.now();
    this.done = new Promise(resolve => { this.resolve = resolve; });
    // (settles once the film is playing or has gone: main.js keeps the loading screen up until then)
    this.decided = new Promise(resolve => { this.decide = resolve; });
    music.hold?.(true);
    try { if (!localStorage.getItem(INTRO_SEEN)) localStorage.setItem(INTRO_SEEN, '1'); } catch { /* storage unavailable */ }
    this.build();
    this.whenBuffered();
  }

  // Covering the whole view: main.js skips drawing the farm underneath while this is true.
  get covering() { return !this.closed && !this.fading; }

  build() {
    const el = this.el = document.createElement('div');
    el.id = 'intro'; el.className = 'intro';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Intro film. Press Escape or the Skip button to skip.');
    el.innerHTML = `<video playsinline preload="auto" disablepictureinpicture disableremoteplayback></video>
      <div class="intro-bar"><button type="button" class="intro-sound" hidden></button><button type="button" class="intro-skip">Skip <span aria-hidden="true">›</span></button></div>
      <p class="intro-title" aria-hidden="true">Sec<i class="intro-o"></i>nd Growth</p>`;
    const v = this.video = el.querySelector('video');
    // H.264 + AAC MP4 (every browser plays it; the VP9 WebM was dropped: at the same quality it was 2-3x
    // the size, film-playback.md). On a big screen (filmSize) the 1080p first; the 720p after it, so a
    // 1080p that fails, can't play or comes in too slowly (whenBuffered) falls through.
    this.size = filmSize();
    const sources = [[`${FILM}.mp4`, 'video/mp4; codecs="avc1.64001f, mp4a.40.2"']];
    if (this.size === 1080) sources.unshift([`${FILM_1080}.mp4`, 'video/mp4; codecs="avc1.640028, mp4a.40.2"']);
    for (const [src, type] of sources) {
      if (!v.canPlayType(type)) continue;
      const s = document.createElement('source'); s.src = src; s.type = type; v.append(s);
    }
    v.addEventListener('ended', () => { this.ended = true; this.maybeFinish(); });
    const title = el.querySelector('.intro-title');
    v.addEventListener('timeupdate', () => title.classList.toggle('on', v.currentTime >= TITLE_IN && v.currentTime < TITLE_OUT));
    v.addEventListener('playing', () => this.onPlaying(), { once: true });
    // (a <source> that fails: the browser tries the next one, so only the last one's error ends it)
    v.addEventListener('error', e => { if (e.target === v || e.target === v.querySelector('source:last-of-type')) this.fail('error'); }, true);
    this.soundBtn = el.querySelector('.intro-sound');
    this.soundBtn.addEventListener('click', e => { e.stopPropagation(); this.setMuted(!v.muted); });
    const skipBtn = el.querySelector('.intro-skip');
    skipBtn.addEventListener('click', e => { e.stopPropagation(); this.skip('button'); });
    // (a tap anywhere else only points at Skip: the pulse restarts on every tap)
    el.addEventListener('click', () => {
      if (!this.started || this.closed || this.fading) return;
      this.taps++;
      skipBtn.classList.remove('nudge'); void skipBtn.offsetWidth; skipBtn.classList.add('nudge');
    });
    for (const type of ['pointerdown', 'pointerup', 'wheel', 'touchstart', 'contextmenu']) el.addEventListener(type, e => e.stopPropagation(), { passive: true }); // (the camera stays at the film's last view)
    this.onKey = e => {
      if (this.closed || this.fading) return;
      e.stopImmediatePropagation(); // (the game behind it hears no keys while the film plays)
      if (e.key === 'Escape' && e.type === 'keydown') { e.preventDefault(); this.skip('key'); }
    };
    for (const type of ['keydown', 'keyup']) window.addEventListener(type, this.onKey, true);
    document.body.append(el);
    document.documentElement.classList.add('intro-on');
    if (!v.querySelector('source')) this.fail('no_source');
  }

  // Plays once enough of the film is here to play through (the rule above MIN_AHEAD).
  whenBuffered() {
    const v = this.video;
    if (this.closed || !v.querySelector('source')) return;
    // (the record of where each file's bytes sit; small, and fetched beside the film)
    fetch(RECORD).then(r => r.json()).then(j => {
      this.profiles = Object.fromEntries(j.outputs.flatMap(o => o.files).filter(f => f.kbBySecond).map(f => [f.file.split('/').pop(), f.kbBySecond]));
    }).catch(() => {});
    let from = 0, fromEnd = 0, lastEnd = 0, grew = 0;
    const reset = () => { from = 0; lastEnd = 0; };
    v.addEventListener('loadstart', reset);
    // What has arrived, as KB and as playable film time, from the buffered end (see evenBuffered)
    const profile = () => this.profiles?.[(v.currentSrc || '').split('/').pop()];
    const kbOf = (p, end, d) => evenBuffered ? end / d * p[p.length - 1] : kbAt(p, end);
    // Will a download at this speed stay ahead of playback started now, to the end?
    const keepsUp = (end, secs, d) => {
      const p = profile();
      if (!p) { const rate = (end - fromEnd) / secs; return rate / FALLBACK_MARGIN >= 1 || end >= d * (1 - rate / FALLBACK_MARGIN); }
      const have = kbOf(p, end, d), kbs = (have - kbOf(p, fromEnd, d)) / secs / MARGIN;
      for (let t = 1; t <= Math.ceil(d); t++) if (kbAt(p, Math.min(d, t + 1)) > have + kbs * t) return false; // (a second ahead of the playhead)
      return true;
    };
    const look = () => {
      if (this.closed || this.playCalled) { clearInterval(this.buffering); return; }
      const d = v.duration, end = bufferedEnd(v), now = performance.now();
      if (!(d > 0) || v.readyState < 2) return; // (nothing to show yet)
      if (!from) { from = now; fromEnd = end; }
      if (end > lastEnd) { lastEnd = end; grew = now; }
      // (measured while it was still arriving: a paused video's download is capped by the browser,
      // about 4 MB in Chrome, and a pause there isn't a slow connection)
      const span = (grew - from) / 1000, measured = span * 1000 >= MEASURE_MS && end > fromEnd;
      const p = profile(), ahead = p ? timeAt(p, kbOf(p, end, d)) : end; // (film seconds really here)
      const fast = measured && keepsUp(end, span, d), fits = fast && ahead >= MIN_AHEAD;
      // (plenty: the browser has stopped fetching by its own choice, its paused-video cap, or all it
      // will take from a server without byte ranges, about 2 s in Chrome; waiting longer gets no more,
      // so it starts unless what was measured says it can't keep up)
      const idle = v.readyState >= 3 && v.networkState === v.NETWORK_IDLE && ahead >= MIN_AHEAD && now - grew > 600;
      const all = end >= d - 0.3, plenty = idle && (!measured || fits);
      if (all || fits || plenty) { clearInterval(this.buffering); this.play(); return; }
      if (measured && !fast && /-1080\./.test(v.currentSrc) && !this.downsized && (now - grew < 400 || idle)) {
        this.downsized = true; // (the 1080p wouldn't keep up on this connection: the 720p instead)
        v.querySelector('source')?.remove(); v.load();
      }
    };
    this.buffering = setInterval(look, 200);
    v.addEventListener('progress', look);
  }


  // Sound first; muted where the browser refuses (autoplay rules), with the sound button showing.
  async play() {
    this.playCalled = true;
    const v = this.video;
    if (this.closed || !v.querySelector('source')) return;
    v.muted = false;
    try { await v.play(); }
    catch (err) {
      if (this.closed) return;
      if (err?.name !== 'NotAllowedError') { if (err?.name !== 'AbortError') this.fail('play_error'); return; }
      v.muted = true;
      try { await v.play(); } catch { this.fail('play_blocked'); return; }
    }
    this.showSound();
  }

  setMuted(m) { this.video.muted = m; this.showSound(); if (!m && this.video.paused && !this.ended) this.video.play().catch(() => {}); }
  showSound() {
    const b = this.soundBtn, m = this.video.muted;
    b.hidden = false;
    b.classList.toggle('off', m);
    b.innerHTML = m ? '<span aria-hidden="true">🔇</span> Sound on' : '<span aria-hidden="true">🔊</span> Sound off';
    b.setAttribute('aria-pressed', String(!m));
  }

  onPlaying() {
    if (this.closed) return;
    this.started = true;
    this.el.classList.add('playing');
    this.decide();
    track('intro_started', { first: this.first, muted: this.video.muted, size: this.size, played: /-1080\./.test(this.video.currentSrc) ? 1080 : 720, downsized: !!this.downsized });
  }

  // The game behind is drawn and ready (main.js, a first visit).
  gameReady() {
    this.ready = true;
    if (this.closed) return;
    // (not started by now: it isn't coming in time, so the farm opens as it would without it)
    // (not started yet: a fast computer can be ready before the film has buffered its first frames,
    // so it gets a few seconds more, the loading screen still up; after that it isn't coming)
    if (!this.started) {
      this.grace = setTimeout(() => { if (!this.started) this.fail('not_ready'); else this.gameReady(); }, START_GRACE_MS);
      this.video.addEventListener('playing', () => { clearTimeout(this.grace); this.gameReady(); }, { once: true });
      return;
    }
    this.maybeFinish();
    // A film that stalls (a dropped connection) mustn't hold the farm: 6 s without moving, in a
    // visible tab, and it fades out where it is.
    let last = -1, still = 0;
    clearInterval(this.watchdog);
    this.watchdog = setInterval(() => {
      if (this.closed || this.fading) { clearInterval(this.watchdog); return; }
      if (document.hidden || this.ended) return;
      const t = this.video.currentTime;
      still = t === last ? still + 1 : 0; last = t;
      if (still >= 6) { clearInterval(this.watchdog); this.trackFail('stalled'); this.fadeOut('failed'); }
    }, 1000);
  }

  maybeFinish() {
    if (!this.ended || !this.ready || this.closed || this.fading) return;
    track('intro_finished', { first: this.first, taps: this.taps });
    this.fadeOut('finished');
  }

  skip(how) {
    if (this.closed || this.fading) return;
    if (!this.started) { this.fail('skipped_unstarted'); return; }
    track('intro_skipped', { second: Math.round(this.video.currentTime * 10) / 10, first: this.first, how, taps: this.taps });
    // (skipped before the game is ready: the loading screen behind it shows until it is)
    this.fadeOut('skipped', this.ready ? 350 : 0);
  }

  fail(reason) {
    if (this.closed) return;
    this.trackFail(reason);
    this.close('failed'); // (silently: the farm opens as it would without the film)
  }

  // Why the film didn't play (or stopped): what had arrived and how long the player waited for it.
  trackFail(reason) {
    if (this.failSent) return;
    this.failSent = true;
    const v = this.video, r10 = x => Math.round(x * 10) / 10;
    track('intro_failed', { first: this.first, reason, second: r10(v.currentTime || 0), waited_s: r10((performance.now() - this.t0) / 1000),
      buffered_s: r10(bufferedEnd(v)), size: this.size, downsized: !!this.downsized, error: v.error?.code ?? null });
  }

  // The farm underneath gets two frames drawn before the film fades off it (main.js stops drawing
  // it while the film covers the screen).
  fadeOut(how, ms = FADE_MS) {
    this.fading = true;
    this.video.pause();
    // (a first visit's film ended on the start view: the farm opens framed as the film was, then
    // glides to its own start zoom; main.js sets onHandOver)
    if (how === 'finished' && this.first) this.onHandOver?.(this.filmScale(), ms);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      this.el.style.transitionDuration = `${ms}ms`;
      this.el.classList.add('fading');
      setTimeout(() => this.close(how), ms);
    }));
  }

  filmScale() {
    const fit = getComputedStyle(this.video).objectFit === 'contain' ? Math.min : Math.max;
    return fit(window.innerWidth / FILM_W, window.innerHeight / FILM_H);
  }

  close(how) {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.watchdog); clearInterval(this.buffering); clearTimeout(this.grace);
    for (const type of ['keydown', 'keyup']) window.removeEventListener(type, this.onKey, true);
    this.video.pause(); this.video.removeAttribute('src');
    for (const s of this.video.querySelectorAll('source')) s.remove();
    this.video.load(); // (lets the browser drop the download and decoder)
    this.el.remove();
    document.documentElement.classList.remove('intro-on');
    music.hold?.(false);
    this.how = how;
    this.decide(); this.resolve(how);
  }
}
