// The static homepage switches fresh game captures and their captions.
// It never imports the simulation or touches player saves.
// A short fade when a picture changes, skipped for reduced motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const fadeIn = image => { if (!calm.matches && image.animate) image.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 450, easing: 'ease' }); };
// The floating header turns solid once the page has scrolled past the top of the hero.
const header = document.querySelector('.home .header');
if (header) {
  const menu = header.querySelector('.menu-toggle');
  const close = () => menu.setAttribute('aria-expanded', 'false');
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true')));
  document.addEventListener('click', event => { if (!menu.contains(event.target)) close(); });
  header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { close(); menu.focus(); }
  });
  header.addEventListener('focusout', event => { if (!header.contains(event.relatedTarget)) close(); });
  const solid = () => header.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', solid, { passive: true });
  solid();
}
const choices = [...document.querySelectorAll('.map-choice')];
const fields = {
  name: document.querySelector('#map-name'),
  region: document.querySelector('#map-region'),
  habitat: document.querySelector('#map-habitat'),
  copy: document.querySelector('#map-copy'),
  species: document.querySelector('#map-species'),
};
const mapImage = document.querySelector('#map-image');
// "Play this landscape" opens the game's start screen on the chosen map (?map=…).
const mapPlay = document.querySelector('#map-play'), mapPlayName = document.querySelector('#map-play-name');
for (const choice of choices) {
  choice.addEventListener('click', () => {
    for (const button of choices) button.setAttribute('aria-pressed', String(button === choice));
    for (const [key, element] of Object.entries(fields)) element.textContent = choice.dataset[key];
    document.querySelector('.explore-land').href = choice.dataset.page;
    mapImage.src = choice.dataset.image;
    fadeIn(mapImage);
    mapImage.alt = choice.dataset.alt;
    mapImage.parentElement.dataset.momentLayout = choice.dataset.momentLayout;
    document.querySelector('#map-image-label').textContent = choice.dataset.name;
    document.querySelector('#moment-title').textContent = choice.dataset.momentTitle;
    document.querySelector('#moment-description').textContent = choice.dataset.momentDescription;
    document.querySelector('.map-panel').dataset.landscape = choice.dataset.map;
    if (mapPlay) { mapPlay.href = choice.dataset.play; mapPlayName.textContent = choice.dataset.name; }
  });
}
// Fetch the other landscape images once the explorer nears the
// viewport (or on hover), so switching never shows an empty panel.
const preloaded = new Set();
const preload = src => { if (!preloaded.has(src)) { preloaded.add(src); new Image().src = src; } };
const preloadAll = () => choices.forEach(c => preload(c.dataset.image));
for (const choice of choices) choice.addEventListener('pointerenter', () => preload(choice.dataset.image));
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); preloadAll(); }
  }, { rootMargin: '600px 0px' });
  observer.observe(document.querySelector('.explorer'));
} else preloadAll();
// Before/after creek slider. Pointer drag anywhere on the picture; the
// range input underneath keeps it usable from the keyboard.
const compare = document.querySelector('.compare');
if (compare) {
  const range = compare.querySelector('.compare-range');
  const before = compare.querySelector('.compare-tag.before'), after = compare.querySelector('.compare-tag.after');
  const set = value => {
    const pos = Math.max(0, Math.min(100, value));
    compare.style.setProperty('--pos', pos + '%'); range.value = Math.round(pos);
    // Hide a label once its picture is mostly covered.
    before.style.opacity = pos < 28 ? 0 : 1; after.style.opacity = pos > 72 ? 0 : 1;
  };
  const fromPointer = event => { const box = compare.getBoundingClientRect(); set((event.clientX - box.left) / box.width * 100); };
  let dragging = false, touched = false;
  compare.addEventListener('pointerdown', event => { touched = dragging = true; compare.setPointerCapture(event.pointerId); fromPointer(event); });
  compare.addEventListener('pointermove', event => { if (dragging) fromPointer(event); });
  for (const type of ['pointerup', 'pointercancel']) compare.addEventListener(type, () => { dragging = false; });
  range.addEventListener('input', () => { touched = true; set(Number(range.value)); });
  // Once, when it first comes into view, sweep across to show it can be dragged.
  if (!calm.matches && 'IntersectionObserver' in window) {
    const hint = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio > 0.6)) return;
      hint.disconnect();
      const start = performance.now();
      const step = now => {
        if (touched) return;
        const t = Math.min(1, (now - start) / 1800);
        set(50 + Math.sin(t * Math.PI * 2) * 30 * (1 - t));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
    hint.observe(compare);
  }
}
const firstLook = document.querySelector('.first-look');
firstLook?.addEventListener('toggle', () => {
  const clip = firstLook.querySelector('video');
  if (!firstLook.open) clip.pause();
  else clip.poster = 'review-media/first-fence.jpg';
});
// ------------------------------------------------------------ game footage
// Every clip is real game footage (review-media/video/, see video-provenance.json). Nothing
// downloads until the page has loaded, nothing plays with reduced motion or Save-Data (the posters
// stand in), and every clip pauses off-screen and in a background tab.
const connection = navigator.connection || {};
const quiet = calm.matches || connection.saveData || /(^|-)2g$/.test(connection.effectiveType || '');
const probe = document.createElement('video');
// WebM is smaller; MP4 (H.264) plays everywhere, Safari included.
const pick = (mp4, webm) => probe.canPlayType('video/webm; codecs="vp9"') === 'probably' ? webm : mp4;
// Fetch the time-lapse only on request. Keep the same slider position on return.
const film = document.querySelector('.creek-film');
if (film) {
  const toggle = document.querySelector('.film-toggle');
  const caption = document.querySelector('.sequence-description');
  const trial = document.querySelector('.trial'), tryButton = document.querySelector('.trial-toggle');
  const original = caption.textContent, watch = toggle.textContent, start = tryButton.textContent;
  const steps = [
    ['first-fence', 'Black-tailed deer are waiting beyond the farm fence.', 'Open the fence'],
    ['first-deer', 'The deer are in. Downstream, a culvert blocks the salmon run.', 'Remove the culvert'],
    ['creek-open', 'The crossing is clear. Now the stream needs shade.', 'Plant both banks'],
    ['creek-planted', 'The young trees are in. Will they fill the gaps?', 'Let two years pass'],
    ['creek-later', 'The trees have grown in. Try it yourself on a fresh farm.', 'Play again'],
  ];
  let step = 0;
  function showStep() {
    const [image, message, action] = steps[step];
    const picture = trial.querySelector('img');
    picture.src = 'review-media/' + image + '.jpg';
    picture.alt = message;
    trial.querySelector('p').textContent = message;
    trial.querySelector('button').textContent = action;
    trial.querySelector('.visit-result').hidden = step !== steps.length - 1;
    fadeIn(picture);
  }
  trial.querySelector('button').addEventListener('click', () => {
    step = (step + 1) % steps.length;
    showStep();
  });
  function display(view) {
    film.hidden = view !== film;
    trial.hidden = view !== trial;
    compare.hidden = view !== compare;
    toggle.textContent = film.hidden ? watch : '↔ Compare years';
    tryButton.textContent = trial.hidden ? start : '↔ Compare years';
    caption.textContent = view === trial ? 'Guided preview · Your game starts fresh.' :
      view === film ? 'Two game years pass in 11 seconds.' : original;
    if (view === trial) {
      showStep();
      trial.querySelector('button').focus({preventScroll:true});
    }
    if (view !== compare) view.scrollIntoView({block:'nearest', behavior:calm.matches ? 'instant' : 'smooth'});
    if (view !== film) return film.pause();
    if (!film.src) film.src = pick(film.dataset.mp4, film.dataset.webm);
    film.play().catch(() => {}); // Native controls remain available.
  }
  toggle.hidden = tryButton.hidden = false;
  tryButton.addEventListener('click', () => display(trial.hidden ? trial : compare));
  toggle.addEventListener('click', () => display(film.hidden ? film : compare));
  film.addEventListener('error', () => {
    toggle.hidden = true;
    if (!film.hidden) {
      display(compare);
      caption.textContent = 'Time-lapse unavailable. ' + original;
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) film.pause(); }).observe(film.parentElement);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) film.pause(); });
}
const afterLoad = fn => document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true });
const play = video => { if (!document.hidden) video.play().catch(() => {}); };
// Each clip sits over a lazy-loaded picture of its first frame (a poster attribute would download
// straight away, before the hero). The video fades in once it has a frame to show. With reduced
// motion it stays on top with its controls, the picture as its poster once that has loaded.
const overPicture = (video, picture, quietly) => {
  if (quietly) {
    const setPoster = () => { video.poster = picture.currentSrc || picture.src; };
    if (picture.complete && picture.naturalWidth) setPoster(); else picture.addEventListener('load', setPoster, { once: true });
    video.controls = true; video.classList.add('on'); video.removeAttribute('aria-hidden'); video.removeAttribute('tabindex');
    video.setAttribute('aria-label', picture.alt);
  } else video.addEventListener('loadeddata', () => video.classList.add('on'));
};
// Play while on screen (and the tab is showing), pause otherwise.
// (share: how much of it must be on screen; the reel asks for half, so a grid of clips plays only the
// rows in view, not six videos at once on a slow laptop)
function whileVisible(video, onShow = play, share = 0.15) {
  let seen = false;
  const update = () => seen && !document.hidden ? onShow(video) : video.pause();
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => { seen = entries.some(e => e.isIntersecting && e.intersectionRatio >= share); update(); }, { threshold: [share] }).observe(video);
  else seen = true;
  document.addEventListener('visibilitychange', update);
  update();
}

// Hero: the creek flyover behind the title. Its camera moves one way, so instead of a hard cut at
// the end it fades back to the still underneath (the clip's first frame) and starts again.
const hero = document.querySelector('.hero-video');
if (hero && !quiet) {
  const tall = matchMedia('(max-width: 720px) and (orientation: portrait)');
  const load = () => {
    const kind = tall.matches ? 'tall' : 'wide';
    if (hero.dataset.kind === kind) return;
    hero.dataset.kind = kind;
    hero.classList.remove('on');
    hero.src = pick(hero.dataset[kind + 'Mp4'], hero.dataset[kind + 'Webm']);
    hero.preload = 'auto';
    if (!hero.dataset.watched) { hero.dataset.watched = 1; whileVisible(hero); } else play(hero);
  };
  hero.addEventListener('playing', () => hero.classList.add('on'));
  hero.addEventListener('timeupdate', () => { if (hero.duration - hero.currentTime < 0.8) hero.classList.remove('on'); });
  hero.addEventListener('ended', () => { hero.currentTime = 0; play(hero); });
  afterLoad(load);
  tall.addEventListener?.('change', load);
}

// "From the map to the forest floor". With a mouse on a wide screen, scrolling plays the descent
// (the clip has a keyframe every half second so seeking stays quick). Elsewhere it simply plays
// while on screen, and with reduced motion it waits for the player's own Play.
const descent = document.querySelector('.descent');
if (descent) {
  // (the two beats the clip is cut around: the overhead view, then eye level. The other cards only show
  // while scrolling plays it, where they pass by one after another)
  const video = descent.querySelector('video'), beats = [...descent.querySelectorAll('.descent-beats li:not(.more)')];
  overPicture(video, descent.querySelector('.descent-poster'), quiet);
  const beat = progress => beats.forEach((li, i) => li.classList.toggle('on', i === (progress < 0.5 ? 0 : 1)));
  const source = () => { if (!video.src) { video.src = pick(video.dataset.mp4, video.dataset.webm); video.preload = 'auto'; } };
  if (quiet) { video.src = pick(video.dataset.mp4, video.dataset.webm); video.addEventListener('timeupdate', () => beat(video.currentTime / video.duration)); }
  else if (matchMedia('(pointer: fine) and (min-width: 721px)').matches) {
    descent.classList.add('scrub');
    const track = descent.querySelector('.descent-track');
    // One seek at a time: when it lands, seek again if the reader has scrolled on meanwhile.
    let progress = 0, frame = 0, wanted = 0, misses = 0, looping = false;
    const seek = () => {
      if (looping || !video.duration || video.seeking) return;
      const target = progress * (video.duration - 0.05);
      if (Math.abs(video.currentTime - target) > 0.02) video.currentTime = wanted = target;
    };
    // A server that can't answer byte ranges (an old tools/serve.py) can't seek: every seek lands back
    // at the start. Then just play the clip on a loop, so it never sits frozen on its first frame.
    video.addEventListener('seeked', () => {
      if (wanted > 0.5 && video.currentTime < 0.1 && ++misses >= 2) {
        looping = true; video.loop = true; whileVisible(video);
        return;
      }
      seek();
    });
    video.addEventListener('loadedmetadata', seek);
    const onScroll = () => {
      frame = 0;
      const box = track.getBoundingClientRect();
      progress = Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
      beat(progress);
      seek();
    };
    addEventListener('scroll', () => { frame ||= requestAnimationFrame(onScroll); }, { passive: true });
    // Fetch it as the section nears, so the first scroll already moves the picture.
    afterLoad(() => {
      if (!('IntersectionObserver' in window)) return source();
      const near = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { near.disconnect(); source(); } }, { rootMargin: '150% 0px' });
      near.observe(descent);
    });
    onScroll();
  } else {
    video.loop = true;
    video.addEventListener('timeupdate', () => beat(video.currentTime / video.duration));
    afterLoad(() => whileVisible(video, v => { source(); play(v); }));
  }
}

// Keystone moments: each clip plays while at least half of it is on screen.
for (const video of document.querySelectorAll('.moment-clip video')) {
  const source = () => { if (!video.src) { video.src = pick(video.dataset.mp4, video.dataset.webm); video.preload = 'auto'; } };
  overPicture(video, video.parentElement.querySelector('img'), quiet);
  if (quiet) video.src = pick(video.dataset.mp4, video.dataset.webm);
  else afterLoad(() => whileVisible(video, v => { source(); play(v); }, 0.5));
}

// Feedback, newsletter and ratings talk to the Worker in server/ (contract: docs/backend-setup.md, Part 2).
// Cole's Worker address, no trailing slash; the same value as BACKEND_URL in js/backend.js. When you set it,
// also add it to connect-src in index.html's Content-Security-Policy. While it is empty the feedback form
// opens an email instead, the newsletter form stays hidden and no ratings show.
const BACKEND_URL = 'https://second-growth-api.secondgrowth.workers.dev';
const MIN_RATINGS = 20;
const SUPPORT = 'info@secondgrowth.earth';
const MESSAGES = {
  invalid_email: 'That email doesn’t look right. Please check it.',
  empty: 'Please write a message or pick a rating.',
  rate_limited: 'Too many tries. Please wait a minute and try again.',
  network: 'Couldn’t reach the server. Please try again, or email ' + SUPPORT + '.',
};
const say = (form, text, state) => { const p = form.querySelector('.form-status'); p.textContent = text; p.dataset.state = state || ''; };
const send = async (path, body) => {
  try {
    const r = await fetch(BACKEND_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.ok ? { ok: true } : { ok: false, error: j.error || 'server_error' };
  } catch { return { ok: false, error: 'network' }; }
};
// Submit handler shared by both forms: `build` returns the body, or a string to show instead of sending.
const wire = (form, path, build, thanks) => {
  form.hidden = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const body = build(new FormData(form));
    if (typeof body === 'string') return say(form, body, 'error');
    const button = form.querySelector('button[type=submit]');
    button.disabled = true; say(form, 'Sending…');
    const result = await send(path, { ...body, website: form.elements.website.value });
    button.disabled = false;
    if (result.ok) { form.reset(); say(form, thanks, 'ok'); }
    else say(form, MESSAGES[result.error] || 'Something went wrong on our side. Please try again, or email ' + SUPPORT + '.', 'error');
  });
};

const feedbackForm = document.querySelector('[data-backend-form=feedback]');
if (feedbackForm) {
  const build = data => {
    const message = String(data.get('message') || '').trim(), rating = Number(data.get('rating')) || null, contact = String(data.get('contact') || '').trim();
    if (!message && !rating) return MESSAGES.empty;
    return { message, rating, contact: contact || undefined, source: 'website' };
  };
  if (BACKEND_URL) wire(feedbackForm, '/feedback', build, 'Thank you. Your message reached Cole.');
  else {
    // No backend yet: the same form opens the visitor's email app with their words in it.
    feedbackForm.hidden = false;
    feedbackForm.addEventListener('submit', event => {
      event.preventDefault();
      const body = build(new FormData(feedbackForm));
      if (typeof body === 'string') return say(feedbackForm, body, 'error');
      const text = [body.message, body.rating ? `\nRating: ${body.rating}/5` : ''].join('');
      location.href = `mailto:${SUPPORT}?subject=${encodeURIComponent('Second Growth feedback')}&body=${encodeURIComponent(text)}`;
      say(feedbackForm, 'Your email app should open with the message ready to send.');
    });
  }
}
const signupForm = document.querySelector('[data-backend-form=subscribe]');
if (signupForm && BACKEND_URL) wire(signupForm, '/subscribe', data => {
  const email = String(data.get('email') || '').trim();
  return /^\S+@\S+\.\S+$/.test(email) ? { email, source: 'website' } : MESSAGES.invalid_email;
}, 'Thank you. You’re on the list.');

// Ratings: the real average from the game once there are enough of them, plus quotes Cole picks in quotes.json.
const ratings = document.querySelector('#ratings');
if (ratings && BACKEND_URL) {
  const stats = fetch(BACKEND_URL + '/ratings').then(r => r.json()).catch(() => null);
  const picked = fetch('quotes.json').then(r => r.json()).catch(() => null);
  Promise.all([stats, picked]).then(([s, q]) => {
    const enough = s && s.ok && s.count >= MIN_RATINGS && s.average;
    const quotes = ((q && q.quotes) || []).filter(x => x && typeof x.text === 'string' && x.text.trim());
    if (!enough && !quotes.length) return;
    const line = ratings.querySelector('.ratings-line');
    if (enough) line.textContent = `Players rate it ${s.average}/5 from ${s.count} ratings.`; else line.remove();
    const list = ratings.querySelector('.ratings-quotes');
    for (const x of quotes) {
      const li = document.createElement('li'), p = document.createElement('q');
      p.textContent = x.text.trim(); li.append(p);
      if (x.name) { const c = document.createElement('cite'); c.textContent = '— ' + x.name; li.append(c); }
      list.append(li);
    }
    if (!quotes.length) list.remove();
    ratings.hidden = false;
  });
}
