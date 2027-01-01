import { meadowNote } from '../sim/beaver-ponds.js';
import { weakGpu } from '../performance.js';
import { wallowNote } from '../sim/wallows.js';
import { dormancyStatus } from '../data/animal-dormancy.js';
import { roostingNow } from '../data/animal-activity.js';
import { trait } from '../data/animal-kinds.js';
// DOM interface: top bar, tool palette, inspector, notifications, minimap and modal screens.

import { T, F, FEATURE_NAMES, MONTH_NAMES, DIFFICULTY, DAYS_PER_YEAR, isWater, money, moneyShort, clamp, lifeAge } from '../config.js';
import { music } from '../audio/music.js';
import { sampleSoundLand } from '../audio/land.js';
import { rutSounds } from '../audio/rut-events.js';
import { waterSlaps } from '../audio/water-slap.js';
import { mobCalls } from '../audio/mob-calls.js';
import { mobbed } from '../sim/mobbing.js';
import { thunderSounds } from '../audio/thunder.js';
import { flightCalls } from '../audio/flight-calls.js';
import { MUSIC_LICENSE } from '../audio/tracks.js';
import { SOUND_CREDITS } from '../audio/sounds.js';
import { LAYER_NAMES } from '../data/plants.js';
import { many, isMaleVariant, animalDef } from '../data/animals.js';
import { passageGuide } from '../sim/bird-passage.js';
import { redListName, wikiUrl } from '../data/red-list.js';
import { CATEGORIES, PLANT_TABS, BRUSH_SIZES, listPrice } from '../tools.js';
import { guardOffer, barkOffer } from '../sim/tree-guard.js';
import { nestStatus } from '../sim/bird-nests.js';
import { plantSuit, plantLimits } from '../sim/plants.js';
import { disturbanceTileNote } from '../sim/disturbance.js';
import { speciesPresent } from '../sim/goals.js';
import { speciesCounts, speciesColor, densestSpot } from '../sim/animal-density.js';
import { campaignOn, currentChapter, unlockedTools, chapterOfTool, goalMet, campaignVisitorHint } from '../sim/campaign.js';
import { Game, PENDING_KEY } from '../game.js';
import { BIOMES, BIOME_LIST } from '../biome.js';
import { worldMap } from './worldmap.js';
import { LANG_MAPS, lang, langFor, storedLang, saveLang, langWithin, tr } from '../i18n.js';
import { makePostcard, download } from './postcard.js';
import { openEcoReport } from './eco-report.js';
import { ICONS } from './icons.js';
import { settings, saveSettings, resetSettings } from '../settings.js';
import { Undo } from '../undo.js';
import { ToolActions } from '../tool-actions.js';
import { SaveControls } from './save-controls.js';
import { SessionAnalytics } from './session-analytics.js';
import { Cinematics } from './cinematics.js';
import { Watch } from './watch.js';
import { creekNote } from './creek-question.js';
import { Opening } from './opening.js';
import { IntroFilm } from './intro.js';
import { Timelapse } from './timelapse.js';
import { animalThumb, plantThumb, iconThumb, thumbSrc, fillThumbs } from './thumbnails.js';
import { arrived } from '../render3d/models.js';
import { wildlifeDiagnostics } from '../sim/wildlife-diagnostics.js';
import { saves } from '../saves.js';
import { CHALLENGE_TOOL_ADVICE, pressureTileNotes } from '../sim/ecological-pressure.js';
import { openShare } from './share.js';
import { track, setAnalyticsEnabled, sendFeedback, feedbackPossible, loadState } from '../analytics.js';
import { watchForOffer, updatesInto, newsletterAvailable } from './newsletter.js';
import { otherPlacesReady, otherPlacesShown, openOtherPlaces, watchOtherPlacesNote } from './other-places.js';

export { animalThumb, plantThumb } from './thumbnails.js';

const $ = sel => document.querySelector(sel);
// A phone or tablet (no mouse), and a screen too short for the full layout.
const TOUCH = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
const COMPACT = () => innerHeight <= 520;
const CREEK_HINT = 'sg-creek-bend-hint'; // (the creek tool's one-time "swing wider" hint, per device)
const CUT_MARK_MS = 120000; // (how long a fresh flood cut shows on the minimap)
const STORY_OFFERED = 'sg-story-offered'; // (offered once per device, after the first Free Play goal)
// A first visit's opening minutes (docs/ideas/2026-11-21-first-minutes/s2.md): what the simulation
// announces on its own is held back this long (alarms go to the journal only, good news one at a
// time), and the Story offer waits for a pause, the menu, or this long without a click or key.
const PORTRAIT_WARM_DELAY_MS = 30e3, PORTRAIT_REST_MS = 1500; // (see warmPortraits)
// The one line over the farm when the first visit's intro film gives way to it (ui/intro.js)
const INTRO_LINE = 'The forest stops at the fence. Bring it back.', INTRO_LINE_MS = 3200;
const QUIET_MS = 5 * 60e3, QUIET_GAP_MS = 45e3, STORY_IDLE_MS = 25e3;
// After the time-lapse the next goal stands out this long (renderGoalTracker), and the simulation's
// routine news waits in the journal meanwhile; the Story offer keeps this far from the Other places note.
const GOAL_SPOT_MS = 10e3, STORY_GAP_MS = 60e3;
const ALARMS = new Set(['warn', 'fire', 'flood', 'bad']);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pct = v => Math.round(v * 100) + '%';
// Only touch the page when something actually changed: every write is a DOM mutation, and the
// browser restyles and lays out the panels again for each one.
const setText = (e, v) => { v = String(v); if (e && e.textContent !== v) e.textContent = v; };
const setHTML = (e, html) => { if (!e || e._html === html) return false; e._html = html; e.innerHTML = html; return true; };
const setAttr = (e, k, v) => { v = String(v); if (e && e.getAttribute(k) !== v) e.setAttribute(k, v); };

// ---------------------------------------------------------------- text helpers
function moistWord(lo, hi) {
  const w = v => v < 0.3 ? 'dry' : v <= 0.66 ? 'moist' : v < 0.88 ? 'wet' : 'standing water';
  const a = w(lo), b = w(hi);
  return a === b ? a : `${a} to ${b}`;
}
function lightWord(lo, hi) {
  if (lo >= 0.5) return 'full sun';
  if (hi <= 0.75) return 'shade';
  if (lo <= 0.1) return 'sun or deep shade';
  return 'sun or part shade';
}
function seasonText(months) {
  if (!months) return null;
  return `${MONTH_NAMES[months[0]]} to ${MONTH_NAMES[months[months.length - 1]]}`;
}

// ---------------------------------------------------------------- UI
// The names of the money panel's rows (a map can rename one: biome.incomeNames), and what raises each income.
const INCOME = {
  grant: 'Monthly grant', reward: 'Goal and chapter rewards', discovery: 'New species bonuses', visitors: 'Visitor donations',
  palms: 'Palm fruit sold to the mill', fruit: 'Fruit-tree harvest', coop: "The co-op's share of its sales", salvage: 'Salvage', other: 'Other',
};
const INCOME_TIPS = {
  grant: 'Grows with ecosystem health and the number of species here.', reward: 'Paid once for each goal or chapter finished.',
  visitors: 'More with longer trails, blinds, a visitor center and a good rating.',
  palms: 'Falls as the palms are felled, shaded by young trees, and get old.', fruit: 'Fruit trees in season, less what the wildlife eats.',
  coop: 'A fifth of its milk and fish sales. Shade trees in the pasture and mangroves on the coast raise them.',
};
const SPENDING = {
  land: 'Landscape work', plants: 'Planting', features: 'Habitat', remove: 'Clearing and removal', wildlife: 'Reintroductions',
  visitors: 'Trails and facilities', upkeep: 'Trail upkeep', work: 'Other work',
};

// small icons for the inspect panel's action pills
const PILL = {
  habitat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 14 5.2 8 8.4 2 5.2Z M2 8.4 8 11.6 14 8.4 M2 11.2 8 14.4 14 11.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  guide: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h7.5a2 2 0 0 1 2 2v9H5a2 2 0 0 1-2-2z M5 11.5h7.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9 M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  watch: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4" width="9" height="8" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 7 14.5 5v6l-4-2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  follow: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.8" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/></svg>',
};

// The map overlays, grouped as the picker and the top bar's dropdown show them, each with a one-line hint.
const OVERLAY_GROUPS = [
  ['Land', [['habitat', 'Habitat types', 'What grows where'], ['elevation', 'Elevation', 'Hollows hold water, rises stay dry'],
    ['moisture', 'Moisture', 'Wet and dry ground'], ['soil', 'Soil health', 'Worn out to rich'], ['light', 'Sunlight', 'Shade under the trees']]],
  ['Water', [['flood', 'Flood risk', 'Where floodwater reaches'], ['fish', 'Fish passage', 'Water fish can reach, and how clean']]],
  ['Wildlife', [['animals', 'Where animals are', 'Every animal, right now'], ['species', 'Species habitat', 'Where one species could live'],
    ['disturb', 'Visitor disturbance', 'Busy trails scare shy animals']]],
];

export class UI {
  constructor(game, renderer) {
    this.game = game;
    this.renderer = renderer;
    this.state = {
      cat: 'inspect', tool: null, plantTab: 'mixes', brushR: 1, overlay: 'none', overlaySpecies: null, densitySpecies: null,
      hover: null, previewTiles: null, inspect: null,
      clean: false, // a keystone moment or photo mode: no brush, previews, overlays or selection markers
    };
    this.journal = []; this.cutMarks = [];
    this.lastTop = 0; this.lastInfo = 0; this.lastMini = 0;
    this.toastCount = 0;
    this.dismissedBanners = {};
    this.quiet = null; this.storyPending = false; this.lastInput = performance.now();
    for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, () => { this.lastInput = performance.now(); }, { capture: true, passive: true });
    this.newCats = new Set(); // tool categories a chapter just unlocked (they glow until opened)
    this.undo = new Undo(game);
    this.actions = new ToolActions(game, { undo: this.undo });
    this.saving = new SaveControls(game, {
      openModal: (...args) => this.modal(...args), closeModal: () => this.closeModal(),
      setSpeed: speed => this.setSpeed(speed), afterRestore: () => this.afterNewGame(),
    });
    this.analytics = new SessionAnalytics(game, renderer, () => ({
      open_panel: this.modalOpen ? this.lastModal : null, last_panel: this.lastModal || null, tool: this.state.tool || null, category: this.state.cat || null,
    }));
    this.cinematics = new Cinematics(game, renderer, this.state, {
      isBusy: () => this.modalOpen || this.photo || this.timelapse?.on, isPhoto: () => !!this.photo || !!this.watch?.on, // (after a moment, the view stays clean in either)
      setSpeed: speed => this.setSpeed(speed), setFollow: agent => { this.follow = agent; },
      postcardText: title => this.postcardText(title),
    });
    this.watch = new Watch(game, renderer, this);
    this.opening = new Opening(this);
    this.timelapse = new Timelapse(this);
    this.buildToolbar();
    this.bindTopbar();
    this.minimap = $('#minimap');
    this.minimap.width = 400; this.minimap.height = 300;
    this.bindMinimap();
    game.on('notify', n => this.toast(n));
    game.on('moment', m => this.playMoment(m));
    // (a time-lapse, and MOMENT_HOLD_MS after it, keep keystone moments waiting: they queue or retry, never drop, so the cinematic never lands on the lapse's hand-back)
    game.canPlayMoment = () => !this.moment && !this.modalOpen && !this.photo && !this.timelapse?.on && performance.now() >= (this.momentHoldUntil ?? 0) && performance.now() - (this.momentEnded ?? -1e9) >= 25000;
    game.on('reset', () => { this.moment?.end(false); this.undo.clear(); this.journal = []; this.cutMarks = []; this.dismissedBanners = {}; this.bannerKey = null; this.closeInfo(); this.buildToolbar(); this.refreshTop(true); this.renderQuest(true); });
    game.on('chapter', e => this.onChapterDone(e));
    game.on('guardOffer', j => { if (!this.timelapse?.on) this.offerGuards(j); }); // (in the time-lapse, it stops there first: ui/timelapse.js)
    watchForOffer(this, game, () => !!currentChapter(game)); // (a guided chapter is on screen)
    watchOtherPlacesNote(this); // (once per device, at the first new year played through: ui/other-places.js)
    // the first goal's follow-up ("watch it grow"), once its grant has had a moment on screen
    game.on('goal', goal => { if (goal.done) setTimeout(() => this.firstGoalNote(goal), 6000); });
    // a chapter objective ticked: say so where the eye is, not only in the folded tracker
    game.on('objective', ({ objective }) => { this.toast({ text: `Objective done: ${objective.desc}`, kind: 'goal', date: game.dateString() }); this.renderQuest(true); });
    game.on('month', () => {
      if (this.state.cat !== 'inspect') this.renderToolPanel();
      this.refreshWildlifeGuide?.();
    });
    game.on('creek-cut', at => this.cutMarks.push({ ...at, until: performance.now() + CUT_MARK_MS })); // (a quiet ring on the minimap: 0054)
    game.on('event', kind => {
      // (a flood cut a creek's bend: undo puts the whole height grid back, which would take the new
      // channel's heights back from under it, so the strokes before it can't be undone: 0054)
      if (kind === 'creek-cut') this.undo.clear();
      if (kind === 'fire' || kind === 'flood') {
        if (this.quietNow() || this.timelapse.on) { this.dismissedBanners[kind] = true; this.bannerKey = null; return; } // (no banner or pause in a first visit's opening minutes, or in the time-lapse: it plays out)
        delete this.dismissedBanners[kind]; this.bannerKey = null;
        if (settings.pauseOnEvents && game.speed) this.setSpeed(0);
      }
    });
    this.analytics.bind();
    game.on('tool', stroke => this.onToolAction(stroke));
    this.applySettings();
    this.saving.bind();
    this.warmPortraits();
    this.renderer.warmAnimals?.(game);
    setTimeout(() => this.renderer.warmHidden?.(), 4000); // (eye level's own shaders)
    setTimeout(() => this.renderer.warmRemains?.(game), 2500); // (once the first frames have settled)
    void music.prepare();
    const wake = () => { void music.start(); };
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('keydown', wake, true);
  }

  refreshSaveStatus() { this.saving.refresh(); }

  onToolAction(stroke) {
    // Shade and moisture reach beyond the stroke, including scripted UI actions.
    if (stroke.count) this.renderer.markTileDirty();
    this.refreshUndo();
    this.renderInfo();
    if (stroke.tool.cat === 'visitors') this.renderToolPanel();
    if (stroke.stoppedShort) this.creekBendHint();
  }

  // The creek tool stopped short of the cursor because the turn was too tight (0054): said once per device.
  creekBendHint() {
    try { if (localStorage.getItem(CREEK_HINT)) return; localStorage.setItem(CREEK_HINT, '1'); } catch { if (this.creekHinted) return; }
    this.creekHinted = true;
    this.toast({ text: 'Creeks bend gently: swing the stroke wider.', kind: 'info', date: this.game.dateString() });
  }

  // Render the field-guide portraits one at a time in idle moments, so the guide opens instantly.
  // They wait out the first half minute: each is a shader compile and a read back from the
  // graphics chip, and on a weak laptop the queue starting at 1.5 s held the opening at 3-5 frames
  // a second (s7.md). A portrait asked for sooner (the guide, an animal's panel) is drawn on the spot.
  // Not on a phone, where each is a hitch in play: the guide draws its own when opened (0081).
  warmPortraits() {
    if (TOUCH) return;
    // (this map's: another map chosen meanwhile has other species, and asking it for these threw)
    const catalog = this.game.catalog, queue = catalog.animals.map(a => a.key);
    const idle = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 250);
    const step = () => {
      if (!queue.length || this.game.catalog !== catalog) return;
      // (one is a long task on a weak chip, so never just after a click or key: one that lands on a
      // press holds its paint back, INP 0059; the guide draws any not ready after its own paint)
      if (performance.now() - (this.lastInput ?? 0) < 3000) { setTimeout(() => idle(step), 1000); return; }
      if (!arrived(catalog.animal[queue[0]])) { setTimeout(() => idle(step), 2000); return; } // (its model is still downloading)
      animalThumb(queue.shift(), catalog);
      setTimeout(() => idle(step), PORTRAIT_REST_MS);
    };
    // (counted from the end of loading, which can itself take half a minute there)
    const loaded = () => { const l = document.getElementById('loading-screen'); return !l || l.classList.contains('done'); };
    const wait = () => loaded() ? setTimeout(() => idle(step), PORTRAIT_WARM_DELAY_MS) : setTimeout(wait, 1000);
    wait();
  }

  snapshot() { return this.analytics.snapshot(); }
  analyticsContext() { this.analytics.updateContext(); }
  get session() { return this.analytics.session; }

  applySettings() {
    this.game.invasives = settings.invasives; // (read by the plants: see updatePlants)
    if (settings.notifications === 'hidden') $('#toasts').replaceChildren();
    // Menu blur is decorative, and it blurs the moving 3D view again every frame: off on Fast and on
    // any weak graphics chip (whatever its Detail), where the panels go solid paper (styles.css).
    document.body.classList.toggle('menu-effects-off', settings.quality === 'fast' || settings.quality === 'light' || weakGpu(this.renderer?.gpuName?.()));
    // the renderer asks for a lighter Detail level when this computer can't keep up, and a
    // sharper one again once it has had room for a while (see Renderer.autoQuality)
    this.renderer.onQuality ??= (quality, fps, reason, measured = {}) => {
      // (measured: the slower frames' processor and GPU ms that decided it, and on a step up whether
      // the frame rate was held to 30: see Renderer.autoQuality)
      track('auto_quality', { from: settings.quality, to: quality, fps, reason, ...measured });
      const name = { high: 'Sharp', balanced: 'Balanced', fast: 'Fast', light: 'Light' }[quality];
      settings.quality = quality; settings.autoQualityAt = Date.now();
      if (quality === 'fast') settings.slowFps = fps;
      if (reason === 'undo') settings.autoUpFailedAt = Date.now();
      saveSettings(); this.applySettings();
      if (reason === 'slow') this.game.notify(`The game was running slowly on this computer, so Detail is now ${name}. You can change it back in Settings.`, 'info');
      else if (reason === 'room') this.game.notify(`The game has been running smoothly, so Detail is back up to ${name}.`, 'info');
      else this.game.notify(`That was too much for this computer, so Detail is back to ${name}.`, 'info');
    };
    // a Detail level the player chose is never changed, but if it runs very slowly for a minute the
    // game says once that Fast would be smoother (see Renderer.autoQuality)
    this.renderer.onSlowChosen ??= (fps, measured = {}) => {
      if (settings.fastHintAt) return;
      settings.fastHintAt = Date.now(); saveSettings();
      track('quality_hint', { quality: settings.quality, fps, ...measured });
      const name = { cinematic: 'Cinematic', high: 'Sharp', balanced: 'Balanced' }[settings.quality] || settings.quality;
      this.game.notify(`The game is running at about ${fps} frames a second on ${name} here. Detail: Fast in Settings would make it much smoother.`, 'warn'); // ('warn': said once, so it must not be filtered out)
    };
    this.renderer.onCinematic ??= () => this.syncCinematic();
    this.renderer.applySettings(settings);
    this.game.autosave = settings.autosave;
    this.refreshSaveStatus();
    music.set({ music: settings.music, nature: settings.nature, muted: settings.muted, musicVol: settings.musicVolume, natureVol: settings.natureVolume });
    $('#btn-sound')?.classList.toggle('muted', !!settings.muted);
  }
  toggleMute() {
    settings.muted = !settings.muted;
    saveSettings(); this.applySettings();
    track('setting_changed', { setting: 'muted', value: settings.muted });
  }

  // ------------------------------------------------------------ top bar
  bindTopbar() {
    document.querySelectorAll('#speed button').forEach(b => b.addEventListener('click', () => this.setSpeed(+b.dataset.speed)));
    $('#stat-score').addEventListener('click', () => this.openReport());
    $('#stat-money').addEventListener('click', () => this.openMoney());
    $('#stat-species').addEventListener('click', () => this.openGuide());
    $('#stat-visitors').addEventListener('click', () => this.openVisitors());
    $('#mini-toggle').addEventListener('click', () => document.body.classList.toggle('mini-collapsed', $('#minimap-wrap').classList.toggle('collapsed')));
    $('#btn-goals').addEventListener('click', () => this.openGoals());
    $('#btn-journal').addEventListener('click', () => this.openJournal());
    $('#btn-menu').addEventListener('click', () => this.openMenu());
    $('#btn-settings').addEventListener('click', () => this.openSettings());
    $('#btn-sound').addEventListener('click', () => this.toggleMute());
    window.addEventListener('resize', () => this.fitTopbar());
    // Visible on every device; Shift retains a quick quarter-turn on desktop.
    document.querySelectorAll('#view-ctrls [data-v^=rot]').forEach(b => b.addEventListener('click', e => {
      if (!this.modalOpen) this.renderer.rotate(b.dataset.v === 'rotl' ? -1 : 1, e.shiftKey ? 90 : 15);
    }));
    $('#view-ctrls [data-v=watch]').addEventListener('click', () => { if (!this.modalOpen) this.watch.start(); });
    const viewCtrls = $('#view-ctrls'), fold = $('#view-ctrls [data-v=fold]'), setFolded = on => {
      viewCtrls.classList.toggle('collapsed', on);
      fold.setAttribute('aria-expanded', String(!on));
      fold.title = on ? 'Show the camera buttons: rotate and Watch' : 'Hide the camera buttons';
      fold.setAttribute('aria-label', fold.title);
    };
    setFolded(settings.viewCtrlsFolded);
    fold.addEventListener('click', () => {
      settings.viewCtrlsFolded = !settings.viewCtrlsFolded;
      saveSettings();
      setFolded(settings.viewCtrlsFolded);
      placeViewCtrls();
    });
    // (on desktop the rotate buttons sit just under the tool bar, which changes height with the
    // tools unlocked and the window: see #view-ctrls in styles.css)
    // (a window too short for the whole tool bar and the pair stacked under it puts them beside it)
    const toolbar = $('#toolbar'), placeViewCtrls = () => {
      const box = toolbar.getBoundingClientRect();
      // (room for the buttons stacked: four of them, or just View when folded)
      const room = settings.viewCtrlsFolded ? 96 : 300;
      document.documentElement.style.setProperty('--view-ctrls-room', `${room - 14}px`);
      document.body.classList.toggle('view-ctrls-beside', box.top + toolbar.scrollHeight + room > innerHeight);
      document.documentElement.style.setProperty('--toolbar-bottom', `${Math.round(box.bottom)}px`);
    };
    new ResizeObserver(placeViewCtrls).observe(toolbar);
    window.addEventListener('resize', placeViewCtrls);
    const fs = $('#btn-fullscreen'), root = document.documentElement;
    if (TOUCH && (root.requestFullscreen || root.webkitRequestFullscreen)) {
      fs.classList.remove('hidden');
      fs.addEventListener('click', () => {
        const on = document.fullscreenElement || document.webkitFullscreenElement;
        if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else {
          const req = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
          req?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
        }
      });
    }
    // short screens start with the minimap folded away
    if (COMPACT()) { $('#minimap-wrap').classList.add('collapsed'); document.body.classList.add('mini-collapsed'); }
    $('#btn-trees').addEventListener('click', () => this.toggleTrees());
    // blur after picking so WASD goes back to moving the camera instead of scrolling the list
    $('#overlay').addEventListener('change', e => { this.setOverlay(e.target.value); e.target.blur(); });
    $('#btn-overlay').addEventListener('click', () => this.openOverlayPicker()); // (phones, and narrow top bars: the menu as a button)
    // "Where animals are": a legend row shows just that species (tap it again for every animal)
    $('#legend').addEventListener('click', e => {
      if (e.target.closest('[data-overlay-off]')) { this.setOverlay('none'); return; }
      const row = e.target.closest('[data-density]');
      if (!row) return;
      const sp = row.dataset.density === '' ? null : +row.dataset.density;
      this.state.densitySpecies = sp === this.state.densitySpecies ? null : sp;
      // and the camera glides to where most of the chosen species are
      const spot = this.state.densitySpecies != null && densestSpot(this.game.world, this.game.wildlife.agents, this.state.densitySpecies);
      if (spot) { this.follow = null; this.renderer.flyTo(spot.x, spot.y, this.renderer.zoom, 1.2); }
      this.renderLegend();
      this.drawMinimap(false);
    });
  }
  setSpeed(s) { this.startPause = false; document.body.classList.remove('choosing-map'); this.game.speed = s; this.refreshTop(true); this.watch?.showPace(); }
  // Touch screens: touching the map folds the tool panel down to its title, so the map has room.
  tuckToolPanel() {
    const st = this.state;
    if (!TOUCH || !COMPACT() || st.cat === 'inspect' || st.toolCollapsed || $('#toolpanel').classList.contains('hidden')) return;
    st.toolCollapsed = true;
    this.renderToolPanel();
  }
  // If the top bar still doesn't fit, fold away lower-priority pieces one step at a time.
  fitTopbar() {
    const bar = $('#topbar');
    if (!bar) return;
    for (let k = 1; k <= 6; k++) bar.classList.remove('tight-' + k);
    for (let k = 1; k <= 6 && bar.scrollWidth > bar.clientWidth + 1; k++) bar.classList.add('tight-' + k);
  }
  toggleTrees() {
    this.renderer.fadeTrees = !this.renderer.fadeTrees;
    $('#btn-trees').classList.toggle('on', this.renderer.fadeTrees);
  }
  habitatShown(k) { return this.state.overlay === 'species' && this.state.overlaySpecies === k; }
  setOverlay(v, species = null) {
    if (v === 'species' && species == null) species = this.state.overlaySpecies ?? (this.game.catalog.animal.deer ?? this.game.catalog.animals[0]).index;
    this.state.overlay = v;
    if (species != null) this.state.overlaySpecies = species;
    $('#overlay').value = v;
    $('#btn-overlay')?.classList.toggle('on', v !== 'none');
    if (v === 'species') {
      const opt = $('#overlay option[value="species"]');
      opt.textContent = 'Habitat for: ' + this.game.catalog.animals[this.state.overlaySpecies].name;
      this.game.wildlife.computeSuitability();
    }
    this.renderLegend();
  }

  refreshTop(force = false) {
    const g = this.game;
    $('#stat-visitors').hidden = !!g.mapDefinition.noVisitors;
    const now = performance.now();
    if (!force && now - this.lastTop < 250) return;
    this.lastTop = now;
    if (force && !this.fitOnce) { this.fitOnce = true; document.fonts?.ready.then(() => this.fitTopbar()); }
    const m = $('#stat-money');
    const mt = g.sandbox ? '∞' : moneyShort(g.money);
    if (m.textContent !== mt) { m.textContent = mt; this.fitTopbar(); }
    m.classList.toggle('low', !g.sandbox && g.money < 2000);
    setAttr(m, 'title', g.sandbox ? 'Sandbox: unlimited money.' : `Conservation budget: ${money(g.money)}. Tap to see where the money comes from.`);
    setText($('#stat-season'), g.seasonName());
    setText($('#stat-date'), `${MONTH_NAMES[g.month]} ${g.dayOfMonth * 3 - 2}, Year ${g.year}`);
    setText($('#stat-date-short'), `${MONTH_NAMES[g.month].slice(0, 3)} ${g.dayOfMonth * 3 - 2} · Y${g.year}`); // (phones)
    this.refreshUndo();
    const scene = g.weather + g.season;
    if (scene !== this.lastScene) { this.lastScene = scene; music.setScene(g.weather, g.season); }
    // the soundscape follows the land around the camera (about once a second)
    const nowT = performance.now();
    if (force || !this.landAt || nowT - this.landAt > 1000) { this.landAt = nowT; music.setLand(this.landSound()); }
    const wIcon = g.weather === 'clear' && (this.renderer.night || 0) > 0.4 ? 'moon' : { clear: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow' }[g.weather] || 'sun';
    const we = $('#stat-weather');
    if (we.dataset.w !== wIcon) { we.innerHTML = ICONS[wIcon]; we.dataset.w = wIcon; }
    document.querySelectorAll('#speed button, #watch .w-speed button').forEach(b => {
      const selected = +b.dataset.speed === g.speed;
      b.classList.toggle('on', selected);
      setAttr(b, 'aria-pressed', String(selected));
    });
    const sc = Math.round(g.cache.score?.total ?? 0);
    setText($('#score-num'), sc);
    const ring = $('#score-ring');
    if (ring.dataset.sc !== String(sc)) {
      ring.dataset.sc = sc;
      ring.style.strokeDashoffset = 94.25 * (1 - sc / 100);
      ring.style.stroke = sc < 25 ? '#c07a2a' : sc < 55 ? '#8aa83a' : '#3f8a4e';
    }
    setText($('#species-num'), speciesPresent(g));
    const v = g.visitors;
    setText($('#visitor-num'), v.monthly.toLocaleString());
    setText($('#visitor-stars'), v.facilities().parking ? '★'.repeat(Math.round(v.rating)) + '☆'.repeat(5 - Math.round(v.rating)) : 'no trailhead');
    this.renderBanner();
    const open = this.game.catalog.goals.filter(x => !g.goalsDone[x.key]).length;
    setHTML($('#btn-goals'), `<span class="gl">Goals</span><span class="badge">${this.game.catalog.goals.length - open}/${this.game.catalog.goals.length}</span>`);
    this.renderQuest();
  }

  renderBanner() {
    const g = this.game, b = $('#banner');
    // Dismiss the event, not its current tile count: spreading water/fire must not reopen it.
    if (!g.events.fireTiles) delete this.dismissedBanners.fire;
    if (!g.events.floodTiles) delete this.dismissedBanners.flood;
    const fire = this.dismissedBanners.fire || g.events.routine ? 0 : g.events.fireTiles; // (a routine savanna grass fire has no banner: 0035)
    const flood = this.dismissedBanners.flood ? 0 : g.events.floodTiles;
    const crown = fire && g.events.severe && g.events.heat > 0.3;
    const key = `${fire}|${flood}|${crown}`;
    if (key === this.bannerKey) return;
    this.bannerKey = key;
    if (!fire && !flood) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    b.className = 'panel ' + (fire ? 'fire' : 'flood');
    b.innerHTML = fire
      ? `<span class="bi">${ICONS.fire}</span><span><b>${crown ? 'Crown fire' : 'Wildfire'}</b>: ${fire} tiles burning</span><button class="btn secondary" data-b="go">Show me</button><button class="btn" data-b="crew">Fire crew</button>`
      : `<span class="bi">${ICONS.rain}</span><span><b>Flood</b>: ${flood} tiles underwater. Trails through it are closed.</span><button class="btn secondary" data-b="go">Show me</button>`;
    b.insertAdjacentHTML('beforeend', '<button type="button" class="notice-close" data-b="dismiss" aria-label="Dismiss warning" title="Dismiss warning">×</button>');
    b.querySelector('[data-b=dismiss]').addEventListener('click', () => {
      this.dismissedBanners[fire ? 'fire' : 'flood'] = true;
      this.bannerKey = null; this.renderBanner();
    });
    b.querySelector('[data-b=go]').addEventListener('click', () => {
      const w = g.world, arr = fire ? w.fire : w.flood;
      let sx = 0, sy = 0, n = 0;
      for (let i = 0; i < w.n; i++) if (arr[i]) { sx += i % w.w; sy += (i / w.w) | 0; n++; }
      if (n) this.renderer.centerOn(sx / n + 0.5, sy / n + 0.5);
      if (!fire && this.state.overlay !== 'flood') this.setOverlay('flood'); // make the floodwater easy to see
    });
    b.querySelector('[data-b=crew]')?.addEventListener('click', () => { this.state.cat = ''; this.openCategory('remove'); this.selectTool('firecrew'); });
  }

  // ------------------------------------------------------------ toolbar & tool panel
  buildToolbar() {
    const bar = $('#toolbar');
    bar.innerHTML = '';
    CATEGORIES.forEach((c, n) => {
      // a group with nothing unlocked yet in the campaign still shows, dimmed, so players know it's
      // coming (its tools say which chapter opens them); a group with no tools here at all is hidden
      const open = c.key === 'inspect' || this.toolsFor(c.key, true, true).length > 0;
      const exists = open || (this.toolsFor(c.key, false, true).length > 0 && !(this.game.catalog.definition.noVisitors && c.key === 'visitors'));
      const b = el('button', (open ? '' : exists ? 'locked' : 'hidden') + (this.newCats?.has(c.key) ? ' fresh' : ''), `${ICONS[c.icon]}<span>${c.name}</span>`);
      b.dataset.cat = c.key;
      b.title = c.desc;
      b.addEventListener('click', () => this.openCategory(c.key));
      bar.appendChild(b);
      if (n === 0) bar.appendChild(el('div', 'sep'));
    });
    // take back the last thing a tool did (also Ctrl+Z / ⌘Z)
    bar.appendChild(el('div', 'sep'));
    const u = el('button', 'undo undo-btn', `${ICONS.undo}<span>Undo</span>`);
    u.id = 'btn-undo';
    u.addEventListener('click', () => this.undoLast());
    bar.appendChild(u);
    // (on a phone the toolbar scrolls, so Undo also sits by the thumbstick, always in reach)
    if (!$('#btn-undo-float')) {
      const f = el('button', 'undo-btn', ICONS.undo);
      f.id = 'btn-undo-float';
      f.addEventListener('click', () => this.undoLast());
      document.body.appendChild(f);
    }
    this.markToolbar();
    this.refreshUndo();
  }
  // the Undo button says what it would take back, and is dimmed when there's nothing to undo
  refreshUndo() {
    const c = this.undo.last;
    for (const b of document.querySelectorAll('.undo-btn')) {
      b.disabled = !c;
      b.title = c ? `Undo: ${c.tool.name} (${c.count} ${c.count === 1 ? 'tile' : 'tiles'}). Ctrl+Z` : 'Nothing to undo. Tool work can be undone for a month.';
    }
  }
  undoLast() {
    const r = this.undo.undo(this.renderer);
    if (!r) { this.game.notify('Nothing to undo. Work with a tool can be undone for about a month.', 'info'); this.refreshUndo(); return; }
    const m = r.cost > 0 ? `, and ${money(r.cost)} came back` : r.cost < 0 ? `, and the ${money(-r.cost)} it raised went back` : '';
    this.game.notify(`Undid ${r.tool.name.toLowerCase()} on ${r.count} ${r.count === 1 ? 'tile' : 'tiles'}${m}.`, 'info');
    track('undo', { tool: r.tool.key, tiles: r.count, map: this.game.map });
    this.refreshUndo(); this.refreshTop(true); this.renderInfo();
    if (r.tool.cat === 'visitors') this.renderToolPanel();
  }
  markToolbar() {
    document.querySelectorAll('#toolbar [data-cat]').forEach(b => {
      const selected = b.dataset.cat === this.state.cat;
      b.classList.toggle('on', selected);
      setAttr(b, 'aria-pressed', String(selected));
    });
  }
  openCategory(cat) {
    const st = this.state;
    if (cat === st.cat && cat !== 'inspect' && !$('#toolpanel').classList.contains('hidden')) {
      // Closing the list ends editing. Only an explicitly folded panel keeps a tool in hand.
      if (st.toolCollapsed) { st.toolCollapsed = false; this.renderToolPanel(); }
      else this.openCategory('inspect');
      return;
    }
    st.cat = cat;
    if (this.newCats?.delete(cat)) document.querySelector(`#toolbar [data-cat=${cat}]`)?.classList.remove('fresh');
    this.markToolbar();
    if (cat === 'inspect') { st.tool = null; $('#toolpanel').classList.add('hidden'); return; }
    if (cat === 'plants' && !this.toolsFor('plants', true).length) st.plantTab = PLANT_TABS.find(t => this.tabOpen(t.key))?.key || 'mixes';
    const list = this.toolsFor(cat, true);
    if (!list.length) st.tool = null; // (nothing unlocked here yet: the panel shows what's coming)
    else if (!st.tool || this.game.catalog.tools[st.tool].cat !== cat || !this.isOpen(st.tool)) this.selectTool(list[0].key, false);
    st.toolCollapsed = false;
    this.renderToolPanel();
    $('#toolpanel').classList.remove('hidden');
  }
  // Tools in a category (the current plant tab only, unless allTabs); openOnly skips campaign-locked ones.
  toolsFor(cat, openOnly = false, allTabs = false) {
    let list = Object.values(this.game.catalog.tools).filter(t => t.cat === cat && !this.game.catalog.definition.hideTools?.includes(t.key)); // (tools a map has no use for, like a pond on the seabed)
    if (cat === 'plants' && !allTabs) list = list.filter(t => t.sub === this.state.plantTab);
    if (openOnly) list = list.filter(t => this.isOpen(t.key));
    return list;
  }
  isOpen(key) { if (this.game.catalog.definition.noVisitors && this.game.catalog.tools[key]?.cat === 'visitors') return false; if (this.game.catalog.definition.hideTools?.includes(key)) return false; const u = unlockedTools(this.game); return !u || u.has(key); }
  tabOpen(sub) { return Object.values(this.game.catalog.tools).some(t => t.sub === sub && this.isOpen(t.key)); }
  selectTool(key, rerender = true) {
    const t = this.game.catalog.tools[key];
    if (!this.isOpen(key)) return;
    this.state.tool = key;
    // each tool category remembers the last brush size you used with it
    this.state.brushR = t.brush ? (settings.brushSizes[t.cat] ?? t.size) : 0;
    if (rerender) this.renderToolPanel();
  }
  setBrush(r) {
    const t = this.game.catalog.tools[this.state.tool];
    this.state.brushR = r;
    if (t && t.brush) { settings.brushSizes[t.cat] = r; saveSettings(); }
    this.renderToolPanel();
  }
  renderToolPanel() {
    const st = this.state, panel = $('#toolpanel');
    if (st.cat === 'inspect') return;
    const cat = CATEGORIES.find(c => c.key === st.cat);
    // Selection and monthly updates rebuild the DOM. Keep the current list's
    // viewport; another category, plant tab or map starts with its own top row.
    const view = `${this.game.map}|${st.cat}|${st.cat === 'plants' ? st.plantTab : ''}`;
    const sameList = this.toolPanelView === view;
    const gridScroll = sameList ? panel.querySelector('.tool-grid')?.scrollTop || 0 : 0;
    const panelScroll = sameList ? panel.scrollTop : 0;
    const descScroll = sameList && this.toolPanelTool === st.tool ? panel.querySelector('.tool-desc')?.scrollTop || 0 : 0;
    this.toolPanelView = view;
    this.toolPanelTool = st.tool;
    panel.innerHTML = '';
    const head = el('div', 'tp-head', `<div class="tp-actions">
      <button class="tp-collapse" aria-expanded="${!st.toolCollapsed}" title="${st.toolCollapsed ? 'Show tools' : 'Fold list and keep using this tool'}">${st.toolCollapsed ? 'Tools' : 'Fold'}</button>
      <button class="tp-done" title="Return to Inspect (Esc)">Done</button>
    </div><h2>${cat.name}</h2><p>${this.game.catalog.definition.categoryDesc?.[cat.key] || cat.desc}</p>`);
    head.querySelector('.tp-collapse').addEventListener('click', () => { st.toolCollapsed = !st.toolCollapsed; this.renderToolPanel(); });
    head.querySelector('.tp-done').addEventListener('click', () => this.openCategory('inspect'));
    panel.appendChild(head);
    panel.classList.toggle('collapsed', !!st.toolCollapsed);
    if (st.toolCollapsed) {
      const t = this.game.catalog.tools[st.tool];
      if (t) head.querySelector('h2').textContent = t.name;
      return;
    }
    if (st.cat === 'plants') {
      const tabs = el('div', 'tabs');
      for (const t of PLANT_TABS) {
        if (!this.tabOpen(t.key)) continue;
        const b = el('button', t.key === st.plantTab ? 'on' : '', this.game.catalog.definition.plantTabs?.[t.key] || t.name); // (the reef calls its trees hard corals)
        b.addEventListener('click', () => {
          st.plantTab = t.key;
          const first = this.toolsFor('plants', true)[0];
          this.selectTool(first.key);
        });
        tabs.appendChild(b);
      }
      panel.appendChild(tabs);
    }
    const grid = el('div', 'tool-grid');
    for (const t of this.toolsFor(st.cat)) {
      const open = this.isOpen(t.key), ch = open ? -1 : chapterOfTool(t.key, this.game);
      const price = listPrice(this.game, t);
      const card = el('button', 'tool-card' + (t.key === st.tool ? ' on' : '') + (open && !this.game.sandbox && price > this.game.money ? ' poor' : '') + (open ? '' : ' locked'));
      card.setAttribute('aria-pressed', String(t.key === st.tool));
      const costTxt = !open ? (ch < 0 ? 'Later' : `Chapter ${ch + 1}`) : t.costFor ? 'varies' : price ? money(price) + (t.brush ? '/tile' : '') : 'free';
      card.innerHTML = `<img src="${iconThumb(t.icon, this.game.catalog)}" alt="">${open ? '' : `<span class="lock">${ICONS.lock}</span>`}<div class="nm">${t.name}</div><div class="cost">${costTxt}</div>`;
      // (a few tools aren't part of any chapter and open when the campaign is finished)
      const chName = this.game.catalog.chapters[ch]?.title; // (a tool a chapter on another map unlocks has no chapter here)
      card.title = open ? t.desc : ch < 0 || !chName ? 'Unlocks when you finish the campaign' : `Unlocks in Chapter ${ch + 1}: ${chName}`;
      card.addEventListener('click', () => {
        if (open) {
          const refocus = card.matches(':focus-visible');
          this.selectTool(t.key);
          if (refocus) panel.querySelector('.tool-card.on')?.focus({ preventScroll: true });
        } else this.game.notify(ch < 0 || !chName ? `${t.name} unlocks when you finish the campaign.` : `${t.name} unlocks in Chapter ${ch + 1}, "${chName}". Finish this chapter's goals to get there.`, 'info');
      });
      grid.appendChild(card);
    }
    panel.appendChild(grid);
    const t = this.game.catalog.tools[st.tool];
    if (t) {
      const d = el('div', 'tool-desc');
      let html = `<b>${t.name}</b>`;
      html += `<details class="tool-notes"${st.toolNotesOpen ? ' open' : ''}><summary>Details and conditions</summary><div class="tool-notes-body">`;
      if (t.species && t.species.length === 1) {
        const p = this.game.catalog.plant[t.species[0]];
        html += `<div class="sci">${p.sci} · ${p.kindName || this.game.catalog.definition.layerNames?.[p.layer] || LAYER_NAMES[p.layer]}</div>`;
      }
      html += `<div>${t.desc}</div>`;
      if (this.game.diff.ecology && CHALLENGE_TOOL_ADVICE[t.key] && !this.game.catalog.definition.look.underwater) html += `<div>${CHALLENGE_TOOL_ADVICE[t.key]}</div>`;
      if (t.species) {
        const sp = [...new Set(t.species)].map(k => this.game.catalog.plant[k]); // (a mix can weight one species by listing it twice)
        if (sp.length === 1) {
          const p = sp[0];
          // (under the sea: no moisture, and light is how bright the water is; the "soil builder" is the algae that cements rubble)
          html += this.game.catalog.definition.look.underwater && !p.cay
            ? `<div class="prefs"><span>☀ ${p.light[0] >= 0.5 ? 'bright, shallow water' : p.light[0] <= 0.15 ? 'bright or shaded water' : 'bright or part-shaded water'}</span>${p.nfix ? '<span>cements rubble</span>' : ''}</div>`
            : `<div class="prefs"><span>💧 ${moistWord(p.moist[0], p.moist[1])}</span><span>☀ ${lightWord(p.light[0], p.light[1])}</span>${p.soil > 0.15 ? `<span>needs rich soil</span>` : ''}${p.nfix ? '<span>fixes nitrogen</span>' : ''}</div>`;
        } else html += `<div class="prefs">${sp.map(p => `<span>${p.name}</span>`).join('')}</div>`;
      }
      if (t.cat === 'visitors') {
        const v = this.game.visitors, f = v.facilities();
        v.network();
        html += `<div class="prefs"><span>${f.parking ? `${v.net.length} trail tiles connected to a trailhead` : 'No trailhead parking yet'}</span></div>`;
      }
      if (t.animal) {
        const a = this.game.catalog.animal[t.animal];
        html += `<div class="prefs"><span>Needs: ${a.hint}</span></div>`;
      }
      html += '</div></details>';
      if (t.brush) {
        html += `<div class="brush">Brush <span class="bsz"></span></div>`;
      } else if (t.cat !== 'wildlife') html += `<div class="small" style="margin-top:6px">${TOUCH ? 'Tap' : 'Click'} a tile to place.</div>`;
      else html += `<div class="small" style="margin-top:6px">${TOUCH ? 'Tap' : 'Click'} where you'd like to release them.</div>`;
      d.innerHTML = html;
      const notes = d.querySelector('.tool-notes');
      notes.addEventListener('toggle', () => { st.toolNotesOpen = notes.open; });
      if (t.brush) {
        const wrap = d.querySelector('.bsz');
        BRUSH_SIZES.forEach(r => {
          const b = el('button', r === st.brushR ? 'on' : '', `<span style="width:${4 + r * 2.5}px;height:${4 + r * 2.5}px"></span>`);
          b.title = `Radius ${r}  ([ and ] keys)`;
          b.addEventListener('click', () => this.setBrush(r));
          wrap.appendChild(b);
        });
      }
      panel.appendChild(d);
      d.scrollTop = descScroll;
    }
    grid.scrollTop = gridScroll;
    panel.scrollTop = panelScroll;
  }
  nudgeBrush(dir) {
    const t = this.game.catalog.tools[this.state.tool];
    if (!t || !t.brush) return;
    const k = BRUSH_SIZES.indexOf(this.state.brushR);
    this.setBrush(BRUSH_SIZES[clamp(k + dir, 0, BRUSH_SIZES.length - 1)]);
  }

  // ------------------------------------------------------------ info panel
  // Jump the camera to one of this species' animals; calling again cycles through them.
  locateAnimal(def) {
    const list = this.game.wildlife.agents.filter(a => a.sp === def.index && !a.leaving);
    if (!list.length) return false;
    this.locateIdx = ((this.locateIdx ?? -1) + 1);
    if (this.locateKey !== def.key) { this.locateKey = def.key; this.locateIdx = 0; }
    const a = list[this.locateIdx % list.length];
    if (this.modalOpen) this.closeModal();
    const r = this.renderer;
    if (r.zoom < 2.2) r.zoom = 2.2;
    r.centerOnAnimal(a);
    this.inspectAgent(a);
    // In portrait on a phone the full inspector covers the screen's centre.
    // Keep its compact header available while giving the located animal room.
    const panel = $('#infopanel'), box = panel.getBoundingClientRect();
    if (TOUCH && box.left < innerWidth / 2 && box.right > innerWidth / 2 && box.top < innerHeight / 2 && box.bottom > innerHeight / 2) {
      this.infoMin = true; this.renderInfo();
    }
    r.frameGoal = this.animalFrame(); r.animalFraming = true;
    this.follow = a;
    return true;
  }

  // Keep a clicked animal in view until the player moves the camera (see Input.update).
  followAnimal(a) {
    if (this.follow === a) return;
    this.renderer.glideToAnimal(a);
    this.renderer.frameGoal = this.animalFrame(); this.renderer.animalFraming = true;
    this.follow = a;
  }

  animalFrame() {
    if (!TOUCH) return { x: 0.5, y: 0.5 };
    const panel = $('#infopanel'), box = panel.getBoundingClientRect();
    const toolbar = $('#toolbar').getBoundingClientRect(), topbar = $('#topbar').getBoundingClientRect();
    const left = toolbar.right + 12;
    // Frame the animal in the open map beside the full inspector, rather than
    // behind it or its edge. Recomputed while following for rotation/collapse.
    const right = box.width > 0 && box.height > 0 && !panel.classList.contains('hidden') && !panel.classList.contains('min') ? box.left - 16 : innerWidth - 12;
    return { x: clamp((left + right) / 2 / innerWidth, 0.2, 0.8),
      y: clamp((topbar.bottom + 20 + innerHeight - 24) / 2 / innerHeight, 0.3, 0.7) };
  }

  closeInfo() {
    this.follow = null;
    this.state.inspect = null;
    this.game.selectedAgent = null;
    $('#infopanel').classList.add('hidden');
  }
  inspectTile(i) {
    this.follow = null;
    this.game.flags.inspected = true;
    this.game.selectedAgent = null;
    this.state.inspect = { i };
    this.renderInfo();
  }
  inspectAgent(a) {
    this.game.flags.inspected = true;
    if (this.follow && this.follow !== a) this.follow = null;
    this.game.selectedAgent = a;
    this.state.inspect = { agent: a.id };
    this.renderInfo();
  }
  renderInfo() {
    const panel = $('#infopanel');
    const ins = this.state.inspect;
    if (!ins) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    panel.classList.toggle('min', !!this.infoMin);
    const existingMini = panel.querySelector('.minimize');
    if (existingMini) { setText(existingMini, this.infoMin ? '+' : '−'); setAttr(existingMini, 'title', tr(this.infoMin ? 'Expand' : 'Collapse')); }
    if (ins.agent) {
      const a = this.game.wildlife.findAgent(ins.agent);
      // (a kill, or a death where it stood, leaves a carcass with its id: see Input.trackFollow)
      const body = !a && this.game.wildlife.carcasses.find(c => c.id === ins.agent);
      const gone = !body ? ['Gone', "This animal has moved on, or didn't make it."]
        : body.by != null ? ['Killed', 'A hunter caught this animal. Its carcass lies here while it\'s eaten, then breaks down.']
        : ['Died', 'This animal died here. Its carcass lies here while scavengers eat it, then breaks down.'];
      if (!a) { if (!setHTML(panel, `<button class="close">×</button><h3>${gone[0]}</h3><p class="info-desc">${gone[1]}</p>`)) return; }
      else if (!setHTML(panel, this.agentHTML(a))) return;
    } else if (!setHTML(panel, this.tileHTML(ins.i))) return;
    panel.querySelector('.close')?.addEventListener('click', () => this.closeInfo());
    const mini = el('button', 'minimize', this.infoMin ? '+' : '−');
    mini.title = this.infoMin ? 'Expand' : 'Collapse';
    mini.addEventListener('click', () => { this.infoMin = !this.infoMin; this.renderInfo(); });
    panel.prepend(mini);
    panel.classList.toggle('min', !!this.infoMin);
    panel.querySelectorAll('[data-guide]').forEach(b => b.addEventListener('click', () => this.openGuide('animals', b.dataset.guide)));
    panel.querySelectorAll('[data-overlay]').forEach(b => b.addEventListener('click', () => { // (a toggle: a second press hides it again)
      const k = +b.dataset.overlay;
      this.setOverlay(this.habitatShown(k) ? 'none' : 'species', k);
      this.renderInfo();
    }));
    panel.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => this.locateAnimal(this.game.catalog.animal[b.dataset.next])));
    panel.querySelector('[data-watch]')?.addEventListener('click', () => {
      const a = this.game.wildlife.findAgent(ins.agent);
      if (a && !this.modalOpen) this.watch.watchAnimal(a);
    });
    panel.querySelector('[data-follow]')?.addEventListener('click', () => {
      const a = this.game.wildlife.findAgent(ins.agent);
      if (!a) return;
      this.renderer.zoom = Math.max(2.2, this.renderer.zoom);
      this.renderer.centerOnAnimal(a);
      this.renderer.frameGoal = this.animalFrame(); this.renderer.animalFraming = true;
      this.follow = a;
    });
  }
  // What an animal is doing, in a few words (the inspector's Status line, and watch mode's caption).
  agentStatus(a, def = animalDef(a, this.game.catalog)) {
    const hunt = { creep: 'Stalking prey', rush: 'Chasing prey', circle: 'Circling over prey', ease: 'Giving up the chase', climb: 'Climbing for another dive', leave: 'Giving up the chase' }[a.hunt?.phase] || 'Hunting';
    const birdStatus = { trunk: 'Pecking at a tree trunk', forage: 'Pecking for food', perch: 'Resting on a perch', preen: 'Preening feathers', bathe: 'Bathing at the water’s edge', nest: 'Visiting a nest site', fruit: 'Eating fruit in a treetop', rest: 'Resting', soar: a.bird?.carcass != null ? 'Circling down to a carcass' : 'Soaring over open ground' }[a.bird?.kind];
    // A bird keeps move='fly' on foot. A takeoff can interrupt a wading path.
    const travelStatus = a.move === 'fly' && a.flying ? 'Flying'
      : a.state === 'walk' && a.wade ? 'Wading' : a.birdGround ? 'Hopping between feeding spots'
      : a.move === 'tree' && ['monkey', 'orangutan'].includes(def.sprite.kind) ? 'Climbing through the canopy' : 'Wandering';
    const fishStyle = def.behavior.fishing?.style;
    const fishStatus = a.fishing?.phase === 'dive' ? (fishStyle === 'plunge' || fishStyle === 'dive' ? 'Diving for a fish' : fishStyle === 'dip' ? 'Dipping at the surface for a fish' : 'Swooping on a fish')
      : a.fishing?.phase === 'under' ? 'Under the water after a fish' : a.fishing?.phase === 'surface' ? 'Surfaced empty-billed' : a.fishing?.phase === 'touch' ? 'Snatching at the surface'
      : a.fishing?.phase === 'rise' ? 'Rising from the water' : fishStyle === 'dive' && a.fishing?.phase === 'watch' ? 'Watching the sea for fish from high up'
      : a.fishing?.phase === 'go' ? 'Heading out to fish' : def.move === 'fly' ? 'Watching the water for fish' : 'Fishing';
    const grouped = def.familyHerd && (a.herdOf != null && a.herdOf !== a.id || this.game.wildlife.agents.some(c => c !== a && (c.herdOf === a.id || c.mom === a.id)));
    const familyStatus = a.mom != null ? (a.follow ? 'Following mother' : 'With a family herd') : grouped ? (isMaleVariant(def, a) ? 'With a bachelor group' : 'With a family herd') : null;
    return a.gate && !a.gate.entering ? 'Waiting at the forest edge, beyond the fence' : a.gate ? 'Coming in through the gap in the fence' : a.leaving ? 'Leaving the property' : dormancyStatus(a) || (roostingNow(a, def, this.renderer?.nightOut) ? 'Roosting until dusk' : null) || (a.fromFire && a.state === 'fly' ? 'Fleeing the fire' : a.state === 'hunt' ? hunt : a.state === 'flee' ? (a.play ? 'Playing' : a.fromFire ? 'Fleeing the fire' : 'Running from danger')
      : a.state === 'forage' ? ({ grass: 'Grazing', browse: 'Browsing leaves', leaves: 'Eating canopy leaves', fruit: 'Eating fruit', seeds: 'Foraging for seeds', insects: 'Catching insects', nectar: 'Feeding on nectar', seagrass: 'Grazing seagrass', sponge: 'Feeding on sponges', coral: 'Picking at coral', algae: 'Grazing algae', sediment: 'Deposit feeding', plankton: 'Feeding on plankton', dung: 'Feeding on dung', cleaning: 'Cleaning a reef fish', cleaned: 'Visiting a cleaning station' }[a.forage?.food] || 'Foraging') : a.forageGoal != null ? 'Moving to a feeding spot'
      : a.mob ? (a.mob.phase === 'trail' ? 'Chasing a bird of prey' : a.mob.phase === 'home' ? 'Flying' : 'Mobbing a bird of prey') : a.state !== 'hunt' && mobbed(this.game.wildlife, a) ? 'Being mobbed'
      : a.slap ? (a.slap.phase === 'go' ? 'Hurrying to the water' : a.slap.phase === 'raise' ? 'Slapping its tail: danger is near' : a.slap.phase === 'heed' ? 'On the alert' : 'Diving from danger') : a.state === 'shake' ? 'Shaking off water'
      : a.bask ? (a.bask.phase === 'rest' ? 'Basking in the sun' : a.bask.phase === 'climb' ? 'Climbing onto a log' : a.bask.phase === 'go' || a.bask.phase === 'line' ? 'Off to a log to bask' : 'Slipping into the water')
      : a.state === 'thrash' ? (a.thrash?.shrub ? 'Thrashing a shrub with his antlers' : 'Thrashing a sapling with his antlers') : a.thrash ? 'Off to rub his antlers' : a.state === 'slide' ? 'Sliding down the bank' : a.slide ? 'Off to slide down a bank'
      : a.state === 'rub' ? 'Rubbing its back on a tree' : a.rub ? 'Off to a rubbing tree' : a.state === 'stash' ? (a.acorn?.phase === 'bury' ? 'Burying an acorn' : 'Picking an acorn') : a.acorn?.phase === 'carry' ? 'Carrying an acorn to bury' : a.acorn ? 'Off to an oak for acorns'
      : a.state === 'primate' ? 'Eating fruit' : a.fruitGoal ? 'Looking for fruit' : a.state === 'play' ? 'Playing' : a.cache === 'bury' && a.move === 'ground' ? 'Burying a nut' : a.cache === 'dig' && a.move === 'ground' ? 'Foraging on the ground' : a.state === 'fish' ? fishStatus : a.state === 'carry' ? (a.carry?.low ? 'Dragging a fish to the bank' : a.carry?.phase === 'mantle' ? 'Mantling over its catch' : 'Carrying its catch to a perch') : a.state === 'feed' ? (a.prey ? 'Eating its catch' : 'Feeding') : a.drinkT > 0 ? 'Drinking' : a.state === 'spar' ? (a.sparStyle === 'necking' ? 'Necking with a rival male' : def.sprite.male?.antlers ? 'Clashing antlers with a rival' : 'Sparring with a rival')
      : a.greet != null && def.sprite.male?.antlers && isMaleVariant(def, a) ? 'Approaching a rival' : a.socialWith != null ? 'Watching an approaching neighbour' : a.bugleT > 0 ? 'Bugling' : a.haremOf != null ? 'In a bull’s harem' : this.game.wildlife.agents.some(c => c.haremOf === a.id) ? 'Guarding his harem' : a.greetT > 0 ? 'Greeting a neighbour' : a.alertT > 0 ? 'On the alert' : familyStatus || nestStatus(a, this.game) || birdStatus || (a.state === 'walk' || a.state === 'fly' ? travelStatus : a.state === 'idle' && a.restUntil > a.age ? (a.move === 'tree' ? 'Resting in the treetops' : a.restPose === 'lie' ? (trait(def, 'rests') === 'cud' ? 'Lying down, chewing the cud' : 'Lying down') : a.restPose === 'doze' ? 'Dozing on three legs' : a.restPose === 'flat' ? 'Lying flat, asleep' : 'Resting') : 'Resting / foraging'));
  }
  agentHTML(a) {
    const def = animalDef(a, this.game.catalog), st = this.game.wildlife.state[a.sp];
    if (a.passing) return `<button class="close">×</button>
      <div class="animal-hero"><img src="${animalThumb(def.key, this.game.catalog)}"><div><h3>${def.name}</h3><div class="small"><i>${def.sci}</i></div></div></div>
      <div class="kv"><span class="k">Status</span><span>Flying through</span><span class="k">Flock</span><span>${this.game.wildlife.flyovers.filter(b => b.flock === a.flock).length} birds</span></div>
      <p class="info-desc">This bird is passing over the map. It does not live on the property or count toward its resident population.</p>
      <div class="info-actions"><button type="button" class="primary" data-watch title="Watch this animal: the camera follows it, at watch pace">${PILL.watch}Watch</button><button type="button" data-follow>${PILL.follow}Follow bird</button><button type="button" data-guide="${def.key}">${PILL.guide}Field guide</button></div>
      <p class="info-desc">${def.desc}</p>`;
    const ageY = lifeAge(a) / 120;
    const status = this.agentStatus(a, def);
    const ageTxt = ageY < 1 ? `${Math.max(1, Math.round(ageY * 12))} months` : `${ageY.toFixed(1)} years`;
    // (translated one by one: joined to the status they'd be a whole string no dictionary holds)
    const tags = [a.spawner && 'spawning run', a.juvenile && 'juvenile', isMaleVariant(def, a) && (def.sprite.maleName || 'adult male')].filter(Boolean).map(t => ` (${tr(t)})`).join('');
    return `<button class="close">×</button>
      <div class="animal-hero"><img src="${animalThumb(def.key, this.game.catalog, isMaleVariant(def, a))}"><div><h3>${def.name}</h3><div class="small"><i>${def.sci}</i></div></div></div>
      <div class="info-actions"><button type="button" class="primary" data-watch title="Watch this animal: the camera follows it, at watch pace">${PILL.watch}Watch</button><button type="button" class="${this.habitatShown(def.index) ? 'on' : ''}" data-overlay="${def.index}" aria-pressed="${this.habitatShown(def.index)}" title="${this.habitatShown(def.index) ? 'Hide its habitat on the map' : 'Show where its habitat is on the map'}">${PILL.habitat}${this.habitatShown(def.index) ? 'Hide habitat' : 'Habitat'}</button>${st.pop > 1 ? `<button type="button" data-next="${def.key}" title="Jump to another ${def.name.toLowerCase()}">${PILL.next}Find next</button>` : ''}<button type="button" data-guide="${def.key}" title="Open the field guide">${PILL.guide}Guide</button></div>
      <div class="kv"><span class="k">Status</span><span>${tr(status)}${tags}</span>
      <span class="k">Age</span><span>${ageTxt}</span>
      <span class="k">Population</span><span>${st.pop} here · room for ${Math.floor(st.K)}</span></div>
      <p class="info-desc">${def.desc}</p>
      <div class="section-title">Needs</div><p class="info-desc">${def.hint}</p>
      ${this.wildlifeDiagnosticHTML(def)}`;
  }
  wildlifeDiagnosticHTML(def) {
    const d = wildlifeDiagnostics(this.game, def);
    return `<div class="section-title">Wildlife status</div><p class="info-desc st ${d.tone === 'info' ? '' : d.tone}"><b>${d.status}</b></p>
      ${d.rows.map(row => `<div class="need"><span class="st ${row.tone === 'info' ? '' : row.tone}" aria-hidden="true">${row.tone === 'good' ? '●' : row.tone === 'warn' ? '▲' : '•'}</span><span><b>${row.title}</b><br>${row.text}</span></div>`).join('')}`;
  }
  tileHTML(i) {
    const g = this.game, w = g.world;
    const x = i % w.w, y = (i / w.w) | 0;
    const h = w.habitat[i], hi = this.game.catalog.habitatInfo[h];
    const t = w.terrain[i];
    const bar = (v, col = 'var(--moss)') => `<div class="bar"><i style="width:${pct(clamp(v, 0, 1))};background:${col}"></i></div>`;
    let html = `<button class="close">×</button><h3><span class="chip" style="background:${hi.color}"></span>${hi.name}</h3>
      <div class="small">Tile ${x}, ${y} · ${this.game.catalog.terrainNames[t]}</div>`;
    const creek = this.opening?.creek;
    if (creek?.site === i && g.mode === 'free') html += `<p class="q-tip">${creekNote(g, creek)}</p>`;
    const sk = w.struct[i];
    if (sk >= 0) {
      const s = w.structures[sk], d = this.game.catalog.structures[s.type];
      html += `<p class="info-desc"><b>${d.name}.</b> ${d.roost && !d.permanent ? `Bats and owls roost in it. You can demolish it for ${money(d.removeCost - d.salvage)}${d.salvage ? ` (after ${money(d.salvage)} salvage)` : ''}, but it takes their roost away.` : `Remove it with the Demolish tool for ${money(d.removeCost - d.salvage)}${d.salvage ? ` (after ${money(d.salvage)} salvage)` : ''}.`}</p>`;
      return html;
    }
    const sea = this.game.catalog.definition.look.underwater, depth = sea ? sea.level - w.tileH(x, y) : 0; // (on the reef: how deep the water is)
    html += `<div class="kv">
      ${sea ? '' : `<span class="k">Moisture</span>${bar(w.moist[i], '#4d8fc0')}`}
      <span class="k">${sea ? 'Reef surface' : 'Soil health'}</span>${bar(w.soil[i], '#8a6a3a')}
      <span class="k">Sunlight</span>${bar(1 - w.canopy[i], '#e0b02a')}
      ${sea ? `<span class="k">Depth</span><span>${depth > 0 ? `${Math.max(1, Math.round(depth * 1.6))} m at low tide` : 'Above the waterline'}</span>` : `<span class="k">Elevation</span><span>${Math.round(180 + w.tileH(x, y) * 40)} ft</span>`}
      ${w.disturb[i] > 0.05 ? `<span class="k">Disturbance</span>${bar(w.disturb[i], '#d0703a')}` : ''}`;
    if (isWater(t)) {
      html += `<span class="k">Water quality</span>${bar(w.waterQ[i], '#5ab0a0')}
        <span class="k">Fish access</span><span>${w.connected[i] ? '<span class="st good">Connected to the river</span>' : '<span class="st bad">Cut off from the river</span>'}</span>`;
      if (t === T.CREEK) html += `<span class="k">For ${this.game.catalog.definition.text.creekFish}</span><span>${w.waterQ[i] > 0.43 ? '<span class="st good">Cool and shaded</span>' : '<span class="st warn">Too sunny and warm. Plant shrubs and trees along the banks.</span>'}</span>`;
    }
    html += `</div>`;
    const waterNote = g.water?.note(i);
    if (waterNote) html += `<div class="info-desc">${waterNote}</div>`;
    for (const n of [meadowNote(g, i), wallowNote(g, i)]) if (n) html += `<div class="info-desc">${n}</div>`; // (0034)
    const note = this.game.catalog.definition.tileNote?.(this.game, i);
    if (note) html += `<div class="info-desc">${note}</div>`;
    for (const pressure of pressureTileNotes(g, i)) html += `<div class="info-desc">${pressure}</div>`;
    if (w.fire[i]) html += `<div class="info-desc st bad"><b>On fire!</b> Use the Fire crew tool to put it out.</div>`;
    else if (w.flood[i]) html += `<div class="info-desc"><b>Flooded</b> for another ${w.flood[i]} days.</div>`;
    else if (w.scorch[i] > 0) html += `<div class="info-desc">Burned recently. The ash will feed new growth.</div>`;
    const f = w.feature[i];
    if (f) html += `<div class="section-title">Feature</div><div class="info-desc">${f === F.DAM && (w.marks[i] & 4) ? 'Canal block: it holds the water back, so the peat upstream stays wet' : f === F.FENCE && this.game.catalog.definition.text.fenceName ? this.game.catalog.definition.text.fenceName : FEATURE_NAMES[f]}${f === F.CULVERT ? `: blocks ${this.game.catalog.definition.text.culvertBlocks}. Demolish it to reopen the creek.` : f === F.DAM && !(w.marks[i] & 4) ? '. Beavers keep it up; left untended it washes out within a year or two. Demolish it to drain the pond.' : f === F.FENCE ? `: blocks ${this.game.catalog.definition.text.fenceBlocks}.` : ''}</div>`;
    const layers = [[w.ground[i], w.groundG[i]], [w.shrub[i], w.shrubG[i]], [w.tree[i], w.treeG[i]]];
    const rows = layers.filter(l => l[0]).map(([id, gg]) => {
      const p = this.game.catalog.plants[id];
      const s = plantSuit(w, i, p);
      const lim = plantLimits(w, i, p);
      const cls = s >= 0.55 ? 'good' : s >= 0.3 ? 'warn' : 'bad';
      const word = s >= 0.55 ? 'Thriving' : s >= 0.3 ? 'Getting by' : 'Struggling';
      const extra = p.layer === 2 && w.treeAge[i] ? ` · ${(w.treeAge[i] / 120).toFixed(0)} yrs` : '';
      return `<div class="plant-row"><img src="${plantThumb(p.key, this.game.catalog)}"><div style="flex:1"><div class="nm">${p.name}${p.invasive ? ' <span class="st bad">(invasive)</span>' : ''}</div>
        <div class="st ${cls}">${word}${lim.length && s < 0.55 ? ': ' + lim.join(', ') : ''} · ${pct(gg)} grown${extra}</div></div></div>`;
    });
    html += `<div class="section-title">Plants</div>` + (rows.length ? rows.join('') : `<div class="info-desc">Nothing growing here${t === T.PASTURE && !this.game.catalog.definition.sandBed ? ' but tired pasture grass' : ''}.</div>`);
    if (w.understory[i]) html += `<div class="info-desc">Waiting under the canopy for a gap: a young ${this.game.catalog.plants[w.understory[i]].name} (${pct(w.understoryG[i])} grown).</div>`; // (0028 §3)
    const rot = disturbanceTileNote(g, i); // (0028 §4: root rot in the soil)
    if (rot) html += `<div class="info-desc">${rot}</div>`;
    // animals nearby
    const near = g.wildlife.agents.filter(a => Math.abs(a.x - x - 0.5) < 2 && Math.abs(a.y - y - 0.5) < 2);
    if (near.length) {
      const names = [...new Set(near.map(a => this.game.catalog.animals[a.sp].name))];
      html += `<div class="section-title">Nearby</div><div class="info-desc">${names.join(', ')}</div>`;
    }
    return html;
  }

  // ------------------------------------------------------------ per-frame
  frame(dt = 0) {
    if (this.introBegin) { const how = this.introBegin; this.introBegin = null; this.beginPlay(this.game.mode, true, how !== 'failed'); }
    this.watch.frame(dt);
    this.opening.frame();
    if (this.introP && this.panelOpen()) this.clearIntroLine();
    this.timelapse.frame();
    if (this.storyPending) this.maybeOfferStory();
    this.refreshTop();
    rutSounds(this.game, this.renderer, music, this.renderer.time);
    waterSlaps(this.renderer, music);
    mobCalls(this.game, this.renderer, music);
    flightCalls(this.game, this.renderer, music);
    thunderSounds(this.renderer, music);
    const now = performance.now();
    if (this.state.inspect && now - this.lastInfo > 600) { this.lastInfo = now; this.renderInfo(); }
    if (now - this.lastMini > 120) { this.lastMini = now; this.drawMinimap(now - this.lastMiniFull > 1500); }
    if (this.state.overlay === 'animals' && now - (this.lastLegend || 0) > 1000) { this.lastLegend = now; this.renderLegend(); }
  }

  // ------------------------------------------------------------ toasts & journal
  toast(n) {
    this.journal.unshift(n);
    if (this.journal.length > 120) this.journal.pop();
    if (settings.notifications === 'hidden' || n.journal) return; // (n.journal: the journal only, no pop-up)
    // "important only": routine updates skip the pop-up but stay in the journal
    if (settings.notifications === 'important' && (n.kind === 'info' || n.kind === 'season') && !n.loc) return;
    if (this.holdInFirstMinutes(n)) return;
    const box = $('#toasts');
    const icon = { good: 'good', warn: 'warn', discover: 'star', goal: 'star', season: 'leaf', info: 'info', fire: 'fire', flood: 'rain' }[n.kind] || 'info';
    const t = el('div', `toast ${n.kind}` + (n.loc ? ' clickable' : ''), `<span class="ti">${ICONS[icon]}</span><span class="toast-text">${n.text}</span>${n.action ? `<button type="button" class="btn toast-act">${n.action.label}</button>` : ''}${n.also ? `<button type="button" class="btn secondary toast-act toast-also">${n.also.label}</button>` : ''}<button type="button" class="notice-close" aria-label="Dismiss notification" title="Dismiss notification">×</button>`);
    t.querySelector('.notice-close').addEventListener('click', e => { e.stopPropagation(); t.remove(); n.onClose?.(); });
    t.querySelector('.toast-act:not(.toast-also)')?.addEventListener('click', e => { e.stopPropagation(); t.remove(); n.action.run(); });
    t.querySelector('.toast-also')?.addEventListener('click', e => { e.stopPropagation(); n.also.run(); }); // (a second offer: the notice itself stays)
    if (n.loc) t.addEventListener('click', () => {
      this.follow = null;
      const lx = n.loc.x ?? 0, ly = n.loc.y ?? 0;
      this.renderer.centerOn(lx, ly);
      if (n.loc.id && this.game.wildlife.agents.includes(n.loc)) this.inspectAgent(n.loc);
    });
    // a plain note: tap to read it all, tap again to put it away
    else t.addEventListener('click', () => {
      const text = t.querySelector('.toast-text');
      if (!t.classList.contains('open') && text.scrollHeight > text.clientHeight + 2) { t.classList.add('open'); return; }
      if (n.sticky) { t.classList.remove('open'); return; } // (a prompt goes by its buttons only: a tap that misses one must not lose it)
      t.classList.add('fade'); setTimeout(() => t.remove(), 500);
    });
    // Compact screens show just the first notice. Keep the planting choice
    // reachable when routine news arrives, while alarms still go first.
    const invitation = this.timelapse?.invite;
    if (COMPACT() && invitation?.parentNode === box && !ALARMS.has(n.kind) && !n.sticky) invitation.after(t);
    else box.prepend(t);
    // keep the land in view (everything is in the journal): routine notes go first, so a warning
    // isn't pushed off the screen by two bits of news that came in just after it
    if (n.sticky) t.classList.add('sticky'); // (a prompt waiting on the player: ui/opening.js)
    const room = 2 + (this.opening?.followOffer ? 1 : 0); // (the follow offer can stay for minutes: it takes no one's place)
    while (box.children.length > room) {
      const kids = [...box.children], routine = kids.slice(1).reverse().find(c => /\b(info|season|good)\b/.test(c.className));
      const old = routine || [...kids].reverse().find(c => !c.classList.contains('sticky') && c !== t);
      if (!old) break;
      old.remove();
    }
    const life = n.life || (n.kind === 'discover' || n.kind === 'goal' || n.kind === 'fire' || n.kind === 'flood' ? 10000 : n.kind === 'warn' ? 8000 : 5500);
    if (life !== Infinity) setTimeout(() => { if (!t.isConnected) return; t.classList.add('fade'); setTimeout(() => t.remove(), 600); if (n.sticky) n.onClose?.(); }, life); // (a prompt left to time out counts as closed)
    return t;
  }

  quietNow() {
    if (this.quiet && performance.now() > this.quiet.until) this.quiet = null;
    return !!this.quiet;
  }
  // A first visit's opening minutes: the simulation runs as usual, but what it says on its own
  // (n.sim: floods, fires, invasives, warnings) stays in the journal, and its good news pops up one
  // at a time. Replies to the player (a refused stroke, an undo), goals, tips and offers still show.
  // Tree guards, offered once after beavers first cut a tree the player planted (sim/tree-guard.js;
  // flags.guardOffered also opens the tool in the campaign). The button puts the tool in hand.
  offerGuards(j) {
    const g = this.game, w = g.world, tool = g.catalog.tools.guard;
    if (!tool) return;
    if (campaignOn(g)) this.buildToolbar(); // (the Habitat group may only now have a tool open)
    if (this.state.cat === 'features') this.renderToolPanel();
    this.toast({ text: (g.flags.guardWhy === 'bark' ? barkOffer : guardOffer)(listPrice(g, tool)), // (squirrels, not beavers, may have brought it: sim/bark-stripping.js)
      kind: 'info', date: g.dateString(), life: 24000, loc: { x: j % w.w + 0.5, y: Math.floor(j / w.w) + 0.5 },
      action: { label: 'Tree guard', run: () => { this.state.cat = ''; this.openCategory('features'); this.selectTool('guard'); } } });
  }

  holdInFirstMinutes(n) {
    if (n.sim && !ALARMS.has(n.kind) && n.kind !== 'goal' && !n.action && this.goalSpotOn()) return true; // (the next goal has the screen for a moment after the time-lapse; it's in the journal)
    if (!n.sim || n.kind === 'goal' || n.action || !this.quietNow()) return false;
    const now = performance.now(), q = this.quiet;
    if (!ALARMS.has(n.kind) && now - q.lastSoft >= QUIET_GAP_MS) { q.lastSoft = now; return false; }
    q.held++;
    return true;
  }

  // ------------------------------------------------------------ minimap
  bindMinimap() {
    let down = false;
    const go = e => {
      this.follow = null;
      const r = this.minimap.getBoundingClientRect();
      const w = this.game.world;
      this.renderer.centerOn((e.clientX - r.left) / r.width * w.w, (e.clientY - r.top) / r.height * w.h);
    };
    this.minimap.addEventListener('mousedown', e => { down = true; go(e); });
    window.addEventListener('mousemove', e => { if (down) go(e); });
    window.addEventListener('mouseup', () => { down = false; });
  }
  drawMinimap(full) {
    const g = this.game, w = g.world, c = this.minimap, ctx = c.getContext('2d');
    const sx = c.width / w.w, sy = c.height / w.h;
    if (full || !this.miniImg) {
      this.lastMiniFull = performance.now();
      if (!this.miniImg) { this.miniImg = document.createElement('canvas'); this.miniImg.width = c.width; this.miniImg.height = c.height; }
      const m = this.miniImg.getContext('2d');
      for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
        const i = w.idx(x, y);
        m.fillStyle = this.game.catalog.habitatInfo[w.habitat[i]].color;
        m.fillRect(x * sx, y * sy, sx + 0.5, sy + 0.5);
      }
    }
    ctx.drawImage(this.miniImg, 0, 0);
    // (with "Where animals are" on, each species gets its own colour, and a chosen one stands out)
    const byKind = this.state.overlay === 'animals' && !this.state.clean, pick = byKind ? this.state.densitySpecies : null;
    if (byKind) { ctx.fillStyle = 'rgba(18,26,18,0.62)'; ctx.fillRect(0, 0, c.width, c.height); } // (darken the land so the dots read)
    ctx.fillStyle = 'rgba(255,250,230,0.9)';
    for (const a of g.wildlife.agents) {
      if (a.x < 0 || a.y < 0 || a.x > w.w || a.y > w.h) continue;
      if (!byKind) { ctx.fillRect(a.x * sx - 1.5, a.y * sy - 1.5, 3, 3); continue; }
      if (a.leaving || (pick != null && a.sp !== pick)) {
        if (pick == null) continue;
        ctx.fillStyle = 'rgba(255,250,230,0.35)'; ctx.fillRect(a.x * sx - 1, a.y * sy - 1, 2, 2); continue;
      }
      const r = pick != null ? 2.5 : 1.75;
      ctx.fillStyle = speciesColor(a.sp); ctx.fillRect(a.x * sx - r, a.y * sy - r, 2 * r, 2 * r);
    }
    if (g.events.fireTiles || g.events.floodTiles) {
      for (let i = 0; i < w.n; i++) {
        if (!w.fire[i] && !w.flood[i]) continue;
        ctx.fillStyle = w.fire[i] ? '#ff5a1e' : 'rgba(90,150,200,0.85)';
        ctx.fillRect((i % w.w) * sx, ((i / w.w) | 0) * sy, sx + 0.5, sy + 0.5);
      }
    }
    const now = performance.now();
    this.cutMarks = this.cutMarks.filter(m => m.until > now);
    for (const m of this.cutMarks) { // (a fresh flood cut: a ring that breathes, then goes)
      ctx.strokeStyle = `rgba(255,255,255,${(0.55 + 0.4 * Math.sin(now / 350)).toFixed(2)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.x * sx, m.y * sy, 7 + 2 * Math.sin(now / 350), 0, 7); ctx.stroke();
    }
    const vp = this.renderer.viewportPolygon();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    vp.forEach(([x, z], k) => { const px = x * sx, py = z * sy; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath(); ctx.stroke();
  }

  // ------------------------------------------------------------ legend
  renderLegend() {
    const lg = $('#legend'), mode = this.state.overlay;
    if (mode === 'none') { lg.classList.add('hidden'); return; }
    lg.classList.remove('hidden');
    const grad = (cols, a, b) => `<div class="grad" style="background:linear-gradient(90deg,${cols.join(',')})"></div><div class="ends"><span>${a}</span><span>${b}</span></div>`;
    const note = t => `<div class="lg-note">${t}</div>`;
    let html = '';
    if (mode === 'habitat') {
      const counts = this.game.world.stats.counts || [];
      html = '<b>Habitat types</b>' + this.game.catalog.habitatInfo.map((h, k) => counts[k] ? `<div class="row"><span class="chip" style="background:${h.color}"></span>${h.name}<span class="small" style="margin-left:auto">${counts[k]}</span></div>` : '').join('');
    }
    else if (mode === 'moisture') html = '<b>Moisture</b>' + grad(['#d9b36a', '#8fc07a', '#2f6fa8'], 'dry', 'saturated');
    else if (mode === 'soil') html = '<b>Soil health</b>' + grad(['#c8b89a', '#8a6a3a', '#3a2614'], 'worn out', 'rich');
    else if (mode === 'light') html = '<b>Sunlight at ground level</b>' + grad(['#1c2a3a', '#6a8a6a', '#f2e08a'], 'deep shade', 'full sun');
    else if (mode === 'elevation') html = '<b>Elevation</b>' + grad(['#2f6a5a', '#c8c07a', '#f4f0e8'], 'low (wetter)', 'high (drier)');
    else if (mode === 'disturb') html = '<b>Visitor disturbance</b>' + grad(['#f2e08a', '#e0843a', '#b8302a'], 'a little', 'a lot') + note('Shy species avoid busy trails. Screening shrubs and viewing blinds help.');
    else if (mode === 'flood') html = '<b>Flood risk</b><div class="row"><span class="chip" style="background:#1f6bf2"></span>Underwater right now</div><div class="row"><span class="chip" style="background:#3380d9"></span>Floods most winters</div><div class="row"><span class="chip" style="background:#8cc7f2"></span>Only in a big flood</div>' + note('Marshes, ponds and beaver dams soak up floodwater and shrink these zones.');
    else if (mode === 'fish') html = '<b>Fish passage</b><div class="row"><span class="chip" style="background:#c83c32"></span>Cut off from the river</div>' + grad(['#d88a4a', '#e8d86a', '#5ad0a0'], 'connected, poor', 'connected, clean & shaded');
    else if (mode === 'animals') html = this.animalsLegendHTML();
    else if (mode === 'species') {
      const def = this.game.catalog.animals[this.state.overlaySpecies];
      html = `<b>Where ${many(def)} could live</b>` + grad(['#c8584a', '#e8c85a', '#4ac86a'], 'poor', 'ideal') + note(def.hint);
    }
    const list = lg.querySelector('.density-list'), top = list ? list.scrollTop : 0;
    // (the first bold line is the title, set beside a × that turns the overlay off)
    lg.innerHTML = html.replace(/^<b>(.*?)<\/b>/, '<div class="lg-head"><b>$1</b><button class="lg-off" data-overlay-off title="Turn the overlay off">×</button></div>');
    if (list) { const l2 = lg.querySelector('.density-list'); if (l2) l2.scrollTop = top; }
  }
  // Each species on the map: its minimap colour, how many there are, and the change over the past year
  // (from the monthly census in game.history).
  animalsLegendHTML() {
    const g = this.game, animals = g.catalog.animals, pick = this.state.densitySpecies;
    const now = speciesCounts(g.wildlife.agents, animals.length);
    const past = g.history.find(h => h.pops && h.day >= g.day - DAYS_PER_YEAR - 1);
    const total = now.reduce((s, c) => s + c, 0);
    const rows = animals.filter(d => now[d.index] || d.index === pick).sort((a, b) => now[b.index] - now[a.index]).map(d => {
      const k = d.index, was = past?.pops?.[k];
      const ch = was == null ? '' : now[k] - was;
      const trend = ch === '' ? '' : `<span class="trend ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}" title="${tr('Change since a year ago (or since counts began)')}">${ch > 0 ? '+' : ch < 0 ? '−' : '±'}${Math.abs(ch)}</span>`;
      return `<div class="row pick${k === pick ? ' on' : ''}" data-density="${k}"><span class="chip" style="background:${speciesColor(k)}"></span>${d.name}<span class="small count">${now[k]}</span>${trend}</div>`;
    }).join('');
    const sub = pick == null ? tr('Darker means more animals. Tap a species to show only it.') : `${tr('Showing only')} ${many(animals[pick])}. ${tr('Tap it again to show all.')}`;
    return `<b>${tr('Where animals are')}</b><div class="small" style="margin:2px 0 4px">${sub}</div>`
      + `<div class="row pick${pick == null ? ' on' : ''}" data-density=""><span class="chip all"></span>${tr('All animals')}<span class="small count">${total}</span></div>`
      + `<div class="density-list">${rows || `<div class="small">${tr('No animals live here yet.')}</div>`}</div>`
      + (past ? '' : `<div class="small" style="margin-top:4px">${tr('Yearly changes show once a month of records builds up.')}</div>`);
  }

  // ------------------------------------------------------------ modals
  // (replaced by each modal's own close; before the first one, as on a first visit that goes
  // straight into Free Play, there is nothing to close)
  closeModal() {}
  modal(title, bodyHTML, { narrow = false, foot = null, onClose = null, dismissible = true } = {}) {
    const root = $('#modal-root');
    root.innerHTML = '';
    const back = el('div', 'modal-back');
    const m = el('div', 'modal glass-menu' + (narrow ? ' narrow' : '')); // (every dialog is sage glass)
    m.innerHTML = `<div class="modal-head"><h2>${title}</h2><button class="x" title="Close (Esc)"${dismissible ? '' : ' hidden'}>×</button></div><div class="modal-body">${bodyHTML}</div>` + (foot ? `<div class="modal-foot">${foot}</div>` : '');
    back.appendChild(m);
    root.appendChild(back);
    const opened = performance.now(), panel = title.replace(/<[^>]+>/g, '');
    const close = (force = false) => {
      if (!dismissible && !force) return;
      // how long a panel was read before closing it (the welcome, the mode choice, a chapter's story)
      if (this.modalOpen && root.contains(m)) track('panel_closed', { panel, seconds: Math.round((performance.now() - opened) / 1000) });
      root.innerHTML = ''; this.modalOpen = false; if (onClose) onClose();
      // The initial selector requires an explicit Start/Continue action to close.
      if (this.startPause && !this.modalOpen) this.setSpeed(1);
    };
    m.querySelector('.x').addEventListener('click', () => close());
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    this.modalOpen = true;
    this.closeModal = close;
    this.lastModal = title.replace(/<[^>]+>/g, '');
    track('panel_opened', { panel: this.lastModal });
    return m;
  }

  // a species' Red List label and Wikipedia link, under its name in the field guide (red-list.js)
  speciesRef(def) {
    const status = redListName(def), url = wikiUrl(def);
    if (!status && !url) return '';
    return `<div class="species-ref">${status ? `<span class="redlist rl-${def.iucn}" title="Global IUCN Red List status">${status}</span>` : ''}${url ? `<a href="${url}" target="_blank" rel="noopener" title="Read about it on Wikipedia (opens a new tab)">Wikipedia<span aria-hidden="true"> ↗</span></a>` : ''}</div>`;
  }

  openGuide(tab = 'animals', key = null) {
    const g = this.game;
    const wl = g.wildlife;
    wl.computeSuitability();
    const m = this.modal('Field Guide', `<div class="tabs" style="padding:0 0 8px"><button data-tab="animals">Wildlife</button><button data-tab="plants">Plants</button></div><div class="guide"><div class="guide-list"></div><div class="guide-detail"></div></div>`, { onClose: () => { this.refreshWildlifeGuide = null; } });
    const list = m.querySelector('.guide-list'), detail = m.querySelector('.guide-detail');
    const counts = {};
    const w = g.world;
    for (let i = 0; i < w.n; i++) for (const id of [w.ground[i], w.shrub[i], w.tree[i]]) if (id) counts[id] = (counts[id] || 0) + 1;

    const showAnimal = def => {
      this.refreshWildlifeGuide = () => {
        if (!m.isConnected) { this.refreshWildlifeGuide = null; return; }
        showAnimal(def); // Wildlife.monthly() already refreshed the capacity fields.
      };
      const st = wl.state[def.index];
      const known = st.discovered || def.intro;
      m.querySelectorAll('.gcard').forEach(c => c.classList.toggle('on', c.dataset.key === def.key));
      const needs = [];
      if (def.season) needs.push(['info', `Migratory: here from ${seasonText(def.season)}.`]);
      if (def.sources.length && !(def.intro && def.mig === 0)) needs.push(['info', `Arrives from ${[...new Set(def.sources.map(s => this.game.catalog.definition.text.edges[s]))].join(', ')}.`]);
      if (def.intro) needs.push(['info', `Can be reintroduced (${money(def.intro)}) from the Wildlife tools.`]);
      detail.innerHTML = `<div class="hero-wrap"><img class="hero" ${thumbSrc('a', def.key, this.game.catalog)}${known ? '' : ' style="filter:brightness(0) opacity(.35);background:none"'}></div>
        <h3>${known ? def.name : 'Not yet seen'}</h3><div class="small"><i>${known ? def.sci : def.group}</i></div>
        ${known ? this.speciesRef(def) : ''}
        <p class="info-desc">${known ? def.desc : 'Something that might live here someday. The clue below says what it needs.'}</p>
        <div class="section-title">Habitat needs</div><p class="info-desc">${def.hint}</p>
        ${this.wildlifeDiagnosticHTML(def)}
        ${needs.map(([c, t]) => `<div class="need"><span class="st ${c === 'info' ? '' : c}">${c === 'good' ? '●' : c === 'warn' ? '▲' : '•'}</span><span>${t}</span></div>`).join('')}
        <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">${st.pop > 0 ? `<button class="btn" id="g-find">Find on map${st.pop > 1 ? ` (${st.pop})` : ''}</button>` : ''}<button class="btn ${st.pop > 0 ? 'secondary' : ''}" id="g-show">Show suitable habitat on map</button></div>`;
      detail.querySelector('#g-show').addEventListener('click', () => { this.closeModal(); this.setOverlay('species', def.index); });
      detail.querySelector('#g-find')?.addEventListener('click', () => this.locateAnimal(def));
    };
    // Birds that only fly over: no habitat to build for them, but worth knowing when to look up.
    const passing = passageGuide(g);
    const overhead = def => wl.flyovers.filter(a => a.key === def.key);
    const showPassing = ({ def, seasons }) => {
      this.refreshWildlifeGuide = null;
      m.querySelectorAll('.gcard').forEach(c => c.classList.toggle('on', c.dataset.key === def.key));
      const now = overhead(def).length;
      detail.innerHTML = `<div class="hero-wrap"><img class="hero" ${thumbSrc('a', def.key, this.game.catalog)}></div>
        <h3>${def.name}</h3><div class="small"><i>${def.sci}</i></div>
        ${this.speciesRef(def)}
        <p class="info-desc">${def.desc}</p>
        <div class="kv"><span class="k">Passes over</span><span>${seasons.map(s => this.game.catalog.definition.climate.seasons[s]).join(', ')}</span>
        <span class="k">Overhead now</span><span>${now ? `${now} birds` : 'None'}</span></div>
        <p class="info-desc">Flocks cross the property on their way somewhere else. They don't live here, so they don't count toward your species.</p>
        ${now ? '<div style="margin-top:10px"><button class="btn" id="g-follow">Follow a bird</button></div>' : ''}`;
      detail.querySelector('#g-follow')?.addEventListener('click', () => {
        const a = overhead(def)[0];
        if (!a) return;
        this.closeModal();
        const r = this.renderer;
        r.zoom = Math.max(2.2, r.zoom);
        r.centerOnAnimal(a);
        this.inspectAgent(a);
        r.frameGoal = this.animalFrame(); r.animalFraming = true;
        this.follow = a;
      });
    };
    const showPlant = p => {
      this.refreshWildlifeGuide = null;
      const sea = !!this.game.catalog.definition.look.underwater;
      m.querySelectorAll('.gcard').forEach(c => c.classList.toggle('on', c.dataset.key === p.key));
      detail.innerHTML = `<img class="hero" ${thumbSrc('p', p.key, this.game.catalog)}><h3>${p.name}</h3><div class="small"><i>${p.sci}</i> · ${p.kindName || this.game.catalog.definition.layerNames?.[p.layer] || LAYER_NAMES[p.layer]}</div>
        <p class="info-desc">${p.desc}</p>
        <div class="kv">${sea ? '' : `<span class="k">Water</span><span>${moistWord(p.moist[0], p.moist[1])}</span>`}
        <span class="k">Light</span><span>${lightWord(p.light[0], p.light[1])}</span>
        ${sea ? '' : `<span class="k">Soil</span><span>${p.soil >= 0.35 ? 'rich, forest soil' : p.soil >= 0.15 ? 'decent soil' : 'any, even worn out'}</span>`}
        <span class="k">Growth</span><span>${p.grow >= 0.015 ? 'fast' : p.grow >= 0.005 ? 'moderate' : 'slow'}</span>
        <span class="k">On the farm</span><span>${counts[p.id] || 0} tiles</span></div>
        ${p.nfix ? `<div class="need"><span class="st good">●</span><span>${sea ? 'Cements loose rubble together, so corals can settle on it.' : 'Fixes nitrogen and improves soil.'}</span></div>` : ''}
        ${p.invasive ? `<div class="need"><span class="st bad">▲</span><span>${this.game.catalog.tools.pull.name === 'Pull invasives' ? 'Invasive. Remove with Pull invasives, or shade it out with trees.' : sea ? `A nuisance. Clear it with ${this.game.catalog.tools.pull.name}.` : `Invasive. Remove with ${this.game.catalog.tools.pull.name}, or shade it out with trees.`}</span></div>` : ''}`;
    };
    const renderList = tab => {
      m.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      list.innerHTML = '';
      if (tab === 'animals') {
        // the same count as the top bar and the Ecosystem Report: wild species with animals here (livestock is not wildlife)
        const wildMax = this.game.catalog.animals.filter(a => !a.domestic).length;
        list.appendChild(el('div', 'small guide-tally', `${speciesPresent(g)} of ${wildMax} wild species here now`));
        for (const grp of this.game.catalog.animalGroups) {
          list.appendChild(el('div', 'guide-group', grp));
          const grid = el('div', 'guide-grid');
          for (const def of this.game.catalog.animals.filter(a => a.group === grp)) {
            const st = wl.state[def.index];
            const known = st.discovered || def.intro;
            const c = el('div', 'gcard' + (known ? '' : ' unknown'), `<img ${thumbSrc('a', def.key, this.game.catalog)}><div class="nm">${known ? def.name : '???'}</div><div class="pop ${st.pop ? 'here' : ''}">${st.pop ? st.pop + (def.domestic ? ' kept (livestock)' : ' here') : known ? 'not here' : 'undiscovered'}</div>`);
            c.dataset.key = def.key;
            if (st.pop) {
              const pin = el('button', 'locate', ICONS.pin);
              pin.title = `Show me on the map${st.pop > 1 ? ' (click again in the panel for the next one)' : ''}`;
              pin.addEventListener('click', e => { e.stopPropagation(); this.locateAnimal(def); });
              c.appendChild(pin);
              c.title = 'Click for details, double-click to find on the map';
              c.addEventListener('dblclick', () => this.locateAnimal(def));
            }
            c.addEventListener('click', () => showAnimal(def));
            grid.appendChild(c);
          }
          list.appendChild(grid);
        }
        if (passing.length) {
          list.appendChild(el('div', 'guide-group', 'Passing birds'));
          const grid = el('div', 'guide-grid');
          for (const p of passing) {
            const n = overhead(p.def).length;
            const c = el('div', 'gcard', `<img ${thumbSrc('a', p.def.key, this.game.catalog)}><div class="nm">${p.def.name}</div><div class="pop ${n ? 'here' : ''}">${n ? 'overhead now' : 'passing through'}</div>`);
            c.dataset.key = p.def.key;
            c.addEventListener('click', () => showPassing(p));
            grid.appendChild(c);
          }
          list.appendChild(grid);
        }
        const pass = key && passing.find(p => p.def.key === key);
        if (pass) showPassing(pass);
        else showAnimal(key && this.game.catalog.animal[key] || this.game.catalog.animals.find(a => wl.state[a.index].pop) || this.game.catalog.animals[0]);
      } else {
        const sea = !!this.game.catalog.definition.look.underwater;
        for (let layer = 0; layer < 3; layer++) {
          list.appendChild(el('div', 'guide-group', (this.game.catalog.definition.plantTabs ? [this.game.catalog.definition.plantTabs.ground, this.game.catalog.definition.plantTabs.shrub, this.game.catalog.definition.plantTabs.tree] : ['Groundcover', 'Shrubs', 'Trees'])[layer]));
          const grid = el('div', 'guide-grid');
          for (const p of this.game.catalog.plants.filter(q => q && q.layer === layer)) {
            const c = el('div', 'gcard', `${p.invasive ? `<span class="inv-badge">${sea ? 'Nuisance' : 'Invasive'}</span>` : ''}<img ${thumbSrc('p', p.key, this.game.catalog)}><div class="nm">${p.name}</div><div class="pop ${counts[p.id] ? 'here' : ''}">${counts[p.id] ? counts[p.id] + ' tiles' : 'none yet'}</div>`);
            c.dataset.key = p.key;
            c.addEventListener('click', () => showPlant(p));
            grid.appendChild(c);
          }
          list.appendChild(grid);
        }
        showPlant(key ? this.game.catalog.plant[key] : this.game.catalog.plants[1]);
      }
    };
    // (thumbnails not drawn yet come after the paint: thumbnails.js fillThumbs; the detail's first)
    const fill = () => { fillThumbs(detail, this.game.catalog); fillThumbs(list, this.game.catalog); };
    m.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { key = null; renderList(b.dataset.tab); fill(); }));
    list.addEventListener('click', () => fillThumbs(detail, this.game.catalog));
    renderList(tab); fill();
  }

  openGoals() {
    const g = this.game;
    let camp = '';
    if (campaignOn(g)) {
      camp = '<div class="section-title" style="margin-top:0">Campaign</div>' + this.game.catalog.chapters.map((c, k) => {
        const state = k < g.campaign.chapter ? 'done' : k === g.campaign.chapter ? 'now' : 'later';
        const goals = state === 'now' ? `<div class="ch-goals">${c.goals.map(o => `<div class="need"><span class="st ${goalMet(g, o) ? 'good' : ''}">${goalMet(g, o) ? '✓' : '•'}</span><span>${o.desc} <span class="small">(${o.prog(g)})</span></span></div>`).join('')}</div>` : '';
        return `<div class="goal chapter ${state}"><div class="check">${state === 'done' ? '✓' : k + 1}</div><div><div class="gn">${c.title}</div>${state === 'later' ? '<div class="gd">Locked</div>' : state === 'done' ? '<div class="gd">Complete</div>' : goals}</div><div class="gr">${money(this.game.goalReward(c.reward))}</div></div>`;
      }).join('') + '<div class="section-title">Milestone grants</div>';
    }
    const html = camp + this.game.catalog.goals.map(goal => {
      const done = !!g.goalsDone[goal.key];
      return `<div class="goal ${done ? 'done' : ''}"><div class="check">${done ? '✓' : ''}</div><div><div class="gn">${goal.name}</div><div class="gd">${goal.desc}</div><div class="gp">${done ? 'Completed' : goal.prog(g)}</div></div><div class="gr">${money(this.game.goalReward(goal.reward))}</div></div>`;
    }).join('');
    this.modal('Restoration Goals', `<p class="info-desc" style="margin-top:0">The ${this.game.catalog.definition.funder || 'land trust'} pays a grant for each milestone. Monthly funding also grows with your ecosystem health score and the number of species living here.</p>${html}`, { narrow: true });
  }

  // Where the money comes from and where it goes: last month, and since the start.
  budgetHTML() {
    const g = this.game, last = g.lastLedger, all = g.stats.ledger || { in: {}, out: {} };
    const side = (k, names, always) => {
      const keys = [...new Set([...always, ...Object.keys(last?.[k] || {}), ...Object.keys(all[k] || {})])].filter(x => names[x] || all[k]?.[x]);
      keys.sort((a, b) => (all[k]?.[b] || 0) - (all[k]?.[a] || 0));
      const sum = o => keys.reduce((t, x) => t + (o?.[x] || 0), 0);
      const row = x => `<span class="k">${names[x] || 'Other'}${INCOME_TIPS[x] && k === 'in' ? `<small>${this.game.catalog.definition.incomeTips?.[x] || INCOME_TIPS[x]}</small>` : ''}</span><span>${last ? money(last[k]?.[x] || 0) : '-'}</span><span>${money(all[k]?.[x] || 0)}</span>`;
      return { html: keys.map(row).join(''), last: last ? sum(last[k]) : 0, all: sum(all[k]) };
    };
    const inc = side('in', { ...INCOME, ...(this.game.catalog.definition.incomeNames || {}) }, ['grant', ...(this.game.catalog.definition.noVisitors ? [] : ['visitors']), ...(this.game.catalog.definition.income || [])]);
    const out = side('out', SPENDING, []);
    const head = t => `<span class="k mh">${t}</span><span class="mh">Last month</span><span class="mh">Since the start</span>`;
    return `<div class="ledger">${head('Money in')}${inc.html}<span class="k tot">Total in</span><span class="tot">${money(inc.last)}</span><span class="tot">${money(inc.all)}</span>
      ${head('Money out')}${out.html || '<span class="k">Nothing spent yet</span><span></span><span></span>'}<span class="k tot">Total out</span><span class="tot">${money(out.last)}</span><span class="tot">${money(out.all)}</span>
      <span class="k tot">Net</span><span class="tot ${inc.last - out.last < 0 ? 'neg' : ''}">${inc.last - out.last < 0 ? '-' : '+'}${money(Math.abs(inc.last - out.last))}</span><span class="tot ${inc.all - out.all < 0 ? 'neg' : ''}">${inc.all - out.all < 0 ? '-' : '+'}${money(Math.abs(inc.all - out.all))}</span></div>`;
  }
  openMoney() {
    const g = this.game;
    this.modal('Money', `<p class="info-desc" style="margin-top:0">${g.sandbox ? 'This is a sandbox farm: money is unlimited and nothing is counted. ' : ''}You have ${money(g.money)}. ${g.lastLedger ? 'Last month' : 'At the end of each month this shows last month'}, and everything since the start, by where it came from.</p>${this.budgetHTML()}`, { narrow: true });
    track('panel_opened', { panel: 'money', map: g.map });
  }

  // The Ecosystem Report: overview, deep dives and badges (ui/eco-report.js, decision 0031)
  openReport(view) { return openEcoReport(this, view); }

  openJournal() {
    const rows = this.journal.map(n => `<div class="journal-row"><span class="d">${n.date}</span><span>${n.text}</span></div>`).join('') || '<p class="info-desc">Nothing yet.</p>';
    this.modal('Field Journal', rows, { narrow: true });
  }

  // The overlay menu as a list (on a phone, or wherever the top bar has no room for the dropdown)
  openOverlayPicker() {
    const cur = this.state.overlay;
    const label = (v, t) => v === 'species' ? $('#overlay option[value="species"]').textContent : t;
    const item = ([v, t, hint]) => `<button class="btn ${v === cur ? '' : 'secondary'}" data-v="${v}"><b>${label(v, t)}</b><small>${hint}</small></button>`;
    const m = this.modal('Map overlay', `<div class="overlay-pick">
      <button class="btn ${cur === 'none' ? '' : 'secondary'} overlay-off" data-v="none"><b>No overlay</b></button>
      <div class="menu-groups">${OVERLAY_GROUPS.map(([g, list]) => `<div class="menu-group"><div class="section-title">${g}</div><div class="menu-list">${list.map(item).join('')}</div></div>`).join('')}</div></div>`, {});
    m.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { this.setOverlay(b.dataset.v); this.closeModal(); }));
  }

  openMenu() {
    const places = otherPlacesReady(this);
    const item = (a, label, hint = '', primary = false) => `<button class="btn ${primary ? '' : 'secondary'}" data-a="${a}"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</button>`;
    const story = this.game.mode !== 'campaign' && this.game.catalog.definition.campaign
      ? item('story', this.storyPending ? 'Story mode: a guided start' : 'Story mode', 'Guided chapters, on this farm', this.storyPending) : '';
    const m = this.modal('Menu', `<div class="menu-groups">
      <div class="menu-group"><div class="section-title">Look around</div><div class="menu-list">
        ${item('watch', 'Watch wildlife', 'The camera follows the animals')}
        ${item('lapse', 'Time-lapse', 'Watch 10 years go by')}
        ${item('photo', 'Photo mode')}
        ${item('trees', this.renderer.fadeTrees ? 'Show trees normally' : 'See through trees')}
        ${item('overlay', 'Map overlay')}
      </div></div>
      <div class="menu-group"><div class="section-title">Your farm</div><div class="menu-list">
        ${item('guide', 'Field guide')}
        ${item('journal', 'Field journal')}
        ${item('save', 'Save game')}
        ${item('share', 'Share this farm')}
        ${story}
        ${item('new', 'New game', 'Campaign or free play')}
        <details class="menu-more"><summary>More</summary><div class="menu-list">
          ${item('backups', 'Restore an earlier save')}
          ${places ? item('places', 'Other places to restore') : ''}
        </div></details>
      </div></div>
      <div class="menu-group"><div class="section-title">Help</div><div class="menu-list">
        ${item('help', 'How to play', 'Controls and a good first year')}
        ${item('settings', 'Settings', 'Sound, graphics, gameplay')}
        ${item('feedback', 'Feedback & contact', newsletterAvailable() ? 'Send feedback or get updates by email' : 'Send feedback, or email info@secondgrowth.earth')}
        <details class="menu-more"><summary>More</summary><div class="menu-list">
          ${item('intro', 'Watch the intro film')}
        </div></details>
      </div></div></div>`, {});
    if (places) otherPlacesShown(this, 'menu');
    m.querySelector('[data-a=places]')?.addEventListener('click', () => openOtherPlaces(this, 'menu'));
    // (the waiting Story offer is made here too: opening the menu is a pause)
    const offered = this.storyPending && this.markStoryOffered('menu');
    m.querySelector('[data-a=story]')?.addEventListener('click', () => {
      track('story_offer_taken', { map: this.game.map, from: 'menu' });
      if (offered) { this.closeModal(); this.startStoryHere(); } else this.openModeChoice(true);
    });
    m.querySelector('[data-a=help]').addEventListener('click', () => this.openIntro(false));
    m.querySelector('[data-a=intro]').addEventListener('click', () => this.watchIntro('menu'));
    m.querySelector('[data-a=overlay]').addEventListener('click', () => this.openOverlayPicker());
    m.querySelector('[data-a=settings]').addEventListener('click', () => this.openSettings());
    m.querySelector('[data-a=guide]').addEventListener('click', () => this.openGuide());
    m.querySelector('[data-a=journal]').addEventListener('click', () => this.openJournal());
    m.querySelector('[data-a=trees]').addEventListener('click', () => { this.toggleTrees(); this.closeModal(); });
    m.querySelector('[data-a=feedback]').addEventListener('click', () => this.openFeedback());
    m.querySelector('[data-a=share]').addEventListener('click', () => openShare(this));
    m.querySelector('[data-a=photo]').addEventListener('click', () => { this.closeModal(); this.togglePhoto(); });
    m.querySelector('[data-a=watch]').addEventListener('click', () => { this.closeModal(); this.watch.start(); });
    m.querySelector('[data-a=lapse]').addEventListener('click', () => { this.closeModal(); this.timelapse.start('menu'); });
    m.querySelector('[data-a=save]').addEventListener('click', event => this.saving.manualSave(event.currentTarget));
    m.querySelector('[data-a=backups]').addEventListener('click', () => this.openSaveRecovery());
    m.querySelector('[data-a=new]').addEventListener('click', () => this.openModeChoice(true));
  }

  // After the first goal: watch the seeds grow. In Free Play, the first time on this device, the
  // story is offered too (new players start in Free Play rather than at a mode choice), but not
  // now: players left within seconds of an offer made straight after a goal. It waits for a pause,
  // the menu, or a while without input (maybeOfferStory).
  firstGoalNote(goal) {
    const g = this.game;
    if (g.mode === 'free' && g.catalog.definition.campaign && !this.storyPending) {
      try { this.storyPending = !localStorage.getItem(STORY_OFFERED); } catch { /* storage unavailable */ }
    }
    this.toast({ text: goal.done, kind: 'tip', date: g.dateString(), life: 9000 });
  }
  markStoryOffered(from) {
    this.storyPending = false; this.storyOfferedAt = performance.now();
    try { localStorage.setItem(STORY_OFFERED, '1'); } catch { /* storage unavailable */ }
    track('story_offered', { map: this.game.map, from });
    return true;
  }
  maybeOfferStory() {
    const g = this.game, now = performance.now();
    if (g.mode !== 'free' || this.modalOpen || this.moment || this.photo || this.watch?.on || this.opening.running || this.timelapse.busy) return; // (not over the opening's prompts or the time-lapse)
    if (this.goalSpotOn() || now - (this.otherPlacesNoteAt ?? -1e9) < STORY_GAP_MS) return; // (not over the next goal after the time-lapse, nor next to the Other places note)
    const paused = g.speed === 0, idle = now - this.lastInput >= STORY_IDLE_MS;
    if (!paused && !idle) return;
    this.markStoryOffered(paused ? 'pause' : 'idle');
    this.toast({ text: 'Want a guided start? Story mode teaches restoration one chapter at a time, right here on this farm.', kind: 'tip', date: g.dateString(),
      life: 16000, action: { label: 'Story mode', run: () => { track('story_offer_taken', { map: g.map }); this.startStoryHere(); } } });
  }
  // Taking the Story offer: Chapter 1 starts on this farm as it stands. It used to open the mode
  // choice, which started a new farm (asking twice) and threw away what the player had planted.
  startStoryHere() {
    const g = this.game;
    g.mode = 'campaign'; g.campaign = { chapter: 0 };
    this.analyticsContext?.();
    this.openCategory('inspect'); // (the tool in hand may belong to a later chapter)
    this.buildToolbar();
    this.renderQuest(true);
    if (g.autosave !== false) void g.save();
    this.openChapter(0);
  }

  openSaveRecovery() { return this.saving.openRecovery(); }

  syncCinematic() {
    const panel = document.querySelector('[data-cinematic]');
    if (!panel) return;
    panel.hidden = settings.quality !== 'cinematic';
    const state = this.renderer.cinematicStatus;
    const text = {
      loading: 'Loading Cinematic effects…',
      full: 'Cinematic reduces effects if the game slows down.',
      reduced: 'Some effects are off to keep the game smooth.',
      off: 'Using Sharp for smoother play.',
      failed: 'Cinematic effects could not load. Using Sharp.',
      lost: 'Using Sharp after a graphics interruption.',
    }[state];
    panel.querySelector('[role=status]').textContent = text ? tr(text) : '';
    panel.querySelector('button').hidden = !['reduced', 'off', 'failed', 'lost'].includes(state);
  }

  openSettings(tab = this.settingsTab || 'audio') {
    this.settingsTab = tab;
    const g = this.game;
    const toggle = (key, name, desc) => `<label class="set-row"><span><b>${name}</b><small>${desc}</small></span><input type="checkbox" data-s="${key}" ${settings[key] ? 'checked' : ''}></label>`;
    const choice = (key, name, desc, opts, value = settings[key]) => `<label class="set-row"><span><b>${name}</b><small>${desc}</small></span><select data-s="${key}">${opts.map(([v, t]) => `<option value="${v}" ${value === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    const slider = (key, name, desc, min = 0.4, max = 2.5, fmt = v => v.toFixed(1) + '×') => `<label class="set-row"><span><b>${name}</b><small>${desc}</small></span><span class="set-slide"><input type="range" min="${min}" max="${max}" step="${(max - min) / 20}" data-s="${key}" value="${settings[key]}" data-fmt="${fmt === pctFmt ? 'pct' : 'x'}"><output>${fmt(settings[key])}</output></span></label>`;
    const pctFmt = v => Math.round(v * 100) + '%';
    // rarely used options fold under a "More" line so the everyday ones stay in view (kept open if you opened it last)
    const more = (id, body, label = 'More options') => `<details class="set-more" data-more="${id}" ${this.settingsMore?.[id] ? 'open' : ''}><summary>${label}</summary>${body}</details>`;
    const TABS = {
      audio: ['Audio', `
        ${toggle('muted', 'Mute everything', 'Also the speaker button in the top bar, or press M.')}
        ${toggle('music', 'Lo-fi music', 'Relaxed lo-fi tracks, shuffled. Streamed one at a time.')}
        ${slider('musicVolume', 'Music volume', '', 0, 1, pctFmt)}
        ${more('audio', `<div class="set-row now-playing"><span><b>Now playing</b><small class="np-title">${music.nowPlaying ? `${music.nowPlaying.title} · ${music.nowPlaying.artist}` : 'Starts when you begin playing'}</small></span><button type="button" class="btn secondary np-skip">Next track</button></div>`, 'Now playing')}
        ${toggle('nature', 'Nature sounds', 'Local wildlife, water, wind and insects, following each map’s seasons and time of day.')}
        ${slider('natureVolume', 'Nature volume', '', 0, 1, pctFmt)}
        <details class="audio-credits">
        <summary>Sound credits and licenses</summary>
        <p class="small" style="margin:4px 2px 10px">Music by <a href="https://freemusicarchive.org/music/holiznacc0/" target="_blank" rel="noopener">HoliznaCC0</a>, released into the public domain under ${MUSIC_LICENSE}.</p>
        <p class="small" style="margin:4px 2px 0">Wildlife and environment recordings are trimmed and mixed for the game; each clip retains its source license.</p>
        <p class="small" style="margin:4px 2px 0">${SOUND_CREDITS.map(c => `${c.what}: ${c.by}, <a href="${c.source}" target="_blank" rel="noopener">recording source</a> · ${c.licenseUrl ? `<a href="${c.licenseUrl}" target="_blank" rel="noopener">${c.license}</a>` : c.license}.`).join(' ')}</p>
        </details>`],
      game: ['Gameplay', `
        <div class="section-title" style="margin-top:0">Difficulty on this farm</div>
        <div class="seg" data-seg="difficulty">${Object.entries(DIFFICULTY).map(([k, d]) => `<button data-d="${k}" class="${k === (g.difficulty || 'standard') ? 'on' : ''}">${d.name}</button>`).join('')}</div>
        <p class="small diff-desc">${g.diff.desc} Grants ×${g.diff.grants}, costs ×${g.diff.costs}, fire and flood ×${g.diff.disasters}.</p>
        ${toggle('autosave', 'Autosave', 'Save every 30 seconds, at the end of each month, and when you leave the tab.')}
        <p class="small">Progress stays in this browser on this device. Clearing site data removes it.</p>
        ${toggle('pauseOnEvents', 'Pause on wildfire or flood', 'Stop the clock so you can respond.')}
        ${choice('notifications', 'Notifications', 'All updates stay in the field journal, even when pop-ups are hidden.', [['all', 'Show everything'], ['important', 'Important only'], ['hidden', 'Hide pop-ups']])}
        ${more('game', `${toggle('moments', 'Keystone moments', 'The camera flies to big natural events with a title card. Off: you get a notification instead, and can click it to look.')}
        ${toggle('invasives', 'Invasive species', 'Invasive plants seed in from the neighbours and spread. Off: no new ones take root; any already on the land stay until you clear them.')}`)}`],
      graphics: ['Graphics', `
        ${choice('quality', 'Detail', 'Choose Cinematic for extra detail on powerful computers or Light for smoother play on slower ones.', [['cinematic', 'Cinematic'], ['high', 'Sharp'], ['balanced', 'Balanced'], ['fast', 'Fast'], ['light', lang === 'es' ? 'Ligera' : 'Light']])}
        <div data-cinematic hidden>
          <p class="small" role="status"></p>
          <button class="btn secondary" type="button" hidden>Retry Cinematic</button>
          ${toggle('cinematicAtmosphere', 'Soft shadows and ground detail', 'Softer edges and shade under animals, plants and rocks.')}
          ${toggle('cinematicPlants', 'Wetland plants', 'Cattails and irises sway on their stems.')}
          ${toggle('cinematicCamera', 'Scenic views in Watch', 'Pause over shorelines and clearings when Shuffle is on.')}
        </div>
        ${toggle('shadows', 'Shadows', 'Trees and buildings cast soft shadows.')}
        ${toggle('weather', 'Rain and snow', 'Falling rain and snow over the view.')}
        ${toggle('dayCycle', 'Time of day', 'The light drifts from midday through golden hour and dusk to dawn every few minutes.')}
        ${more('graphics', `${choice('fps', 'Frame rate', 'Auto runs at 30 frames a second on phones, on battery or with Light detail, and 60 otherwise.', [['auto', 'Auto'], ['60', 'Smooth (60)'], ['30', 'Battery saver (30)']])}
        ${toggle('wind', 'Wind in the plants', 'Grass, shrubs and treetops sway.')}
        ${toggle('decay', 'Carcass decay', 'A kill is eaten and rots down to bones, which scatter and disappear over a few weeks. Off: it lies whole, then fades away.')}`)}`],
      controls: ['Controls', `
        ${slider('panSpeed', 'Camera pan speed', 'WASD and arrow keys.')}
        ${slider('zoomSpeed', 'Zoom speed', 'Mouse wheel and + / − keys.')}
        <p class="small">The rotation arrows turn the view by 15°. Q / E do the same. Hold Shift for a 90° turn.</p>
        ${toggle('brushPreview', 'Show brush preview', 'Before you plant, the ground under the brush shows green where the seed will take and red where it won’t.')}
        <div class="small" style="margin-top:10px">Brush sizes are remembered for each tool group.</div>`],
      privacy: ['Privacy', `
        ${toggle('analytics', 'Share anonymous play data', 'Which tools get used, progress, and game performance, and on some first visits a short recording of the page (never the 3D view or anything typed). No cookies. Turn off to stop sharing play data.')}
        <p class="small"><a href="https://secondgrowth.earth/privacy/" target="_blank" rel="noopener">${tr('What we collect and how to ask for deletion')}</a></p>`],
    };
    const nav = Object.entries(TABS).map(([k, [name]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${name}</button>`).join('');
    const m = this.modal('Settings', `<div class="settings-wrap"><nav class="settings-nav">${nav}</nav><div class="settings">${TABS[tab][1]}</div></div>`,
      { foot: '<button class="btn secondary" data-a="reset">Restore defaults</button><button class="btn" data-a="done">Done</button>',
        onClose: () => { const back = this.afterSettings; this.afterSettings = null; back?.(); } }); // (opened from the start menu: back to it)
    m.classList.add('settings-modal');
    const syncLight = () => {
      for (const input of m.querySelectorAll('[data-s="shadows"], [data-s="wind"]')) {
        input.disabled = settings.quality === 'light';
        input.checked = !input.disabled && settings[input.dataset.s];
      }
    };
    syncLight();
    this.syncCinematic();
    m.querySelector('[data-cinematic] button')?.addEventListener('click', () => this.renderer.applySettings(settings, true));
    m.querySelectorAll('.set-more').forEach(d => d.addEventListener('toggle', () => { (this.settingsMore ||= {})[d.dataset.more] = d.open; }));
    m.querySelectorAll('.settings-nav [data-tab]').forEach(b => b.addEventListener('click', () => this.openSettings(b.dataset.tab)));
    m.querySelector('.np-skip')?.addEventListener('click', () => { music.start(); if (music.nowPlaying) music.skip(); else music.syncPlayback(); });
    if (!this.npHooked) { this.npHooked = true; music.onTrack(t => document.querySelectorAll('.np-title').forEach(e => { e.textContent = `${t.title} · ${t.artist}`; })); }
    m.querySelectorAll('[data-s]').forEach(inp => {
      const key = inp.dataset.s;
      inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
        settings[key] = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? +inp.value : inp.value;
        if (inp.type === 'range') inp.nextElementSibling.textContent = inp.dataset.fmt === 'pct' ? pctFmt(settings[key]) : settings[key].toFixed(1) + '×';
        if (key === 'analytics') { setAnalyticsEnabled(settings.analytics); if (settings.analytics) this.analyticsContext(); }
        else if (inp.type !== 'range') track('setting_changed', { setting: key, value: settings[key] });
        if (key === 'quality') { settings.qualityChosen = true; syncLight(); this.syncCinematic(); } // (the player's choice: never lowered for them)
        // back up from Fast on a computer that already struggled: say what to expect
        if (key === 'quality' && settings.quality !== 'fast' && settings.quality !== 'light' && settings.slowFps) {
          g.notify(`This computer ran at about ${settings.slowFps} frames a second before Detail went to Fast, so expect some lag. If it gets slow, the game lowers the resolution and turns shadows off on its own.`, 'warn');
        }
        saveSettings();
        this.applySettings();
      });
    });
    m.querySelectorAll('[data-seg=difficulty] [data-d]').forEach(b => b.addEventListener('click', () => {
      g.difficulty = b.dataset.d;
      g.wildlife.computeSuitability();
      track('setting_changed', { setting: 'difficulty', value: g.difficulty });
      this.openSettings('game');
      if (this.state.cat !== 'inspect') this.renderToolPanel();
    }));
    m.querySelector('[data-a=done]').addEventListener('click', () => this.closeModal());
    m.querySelector('[data-a=reset]').addEventListener('click', () => { resetSettings(); setAnalyticsEnabled(settings.analytics); this.analyticsContext(); this.applySettings(); this.openSettings(tab); });
  }

  openFeedback() {
    const faces = ['😞', '😕', '😐', '🙂', '😍'];
    const m = this.modal('Contact', `<div class="feedback">
      <p class="info-desc" style="margin-top:0">Second Growth is a work in progress, and every note gets read. What's fun, what's confusing, what broke?</p>
      <div class="section-title">How are you liking it?</div>
      <div class="fb-rate">${faces.map((f, k) => `<button type="button" data-r="${k + 1}" title="${k + 1} of 5">${f}</button>`).join('')}</div>
      <div class="section-title">Your thoughts</div>
      <textarea class="ph-mask" rows="6" maxlength="4000" placeholder="I wish I could… / I got stuck when… / The best part was…"></textarea>
      <label class="fb-contact"><span class="small">Want a reply? Leave an email or Reddit username (optional)</span><input type="text" class="ph-mask" maxlength="200"></label>
      <div class="small fb-status"></div>
      ${newsletterAvailable() ? '<div class="fb-updates" style="margin-top:14px"></div>' : ''}
      <div class="small" style="margin-top:6px">Prefer email? Write to <a href="mailto:info@secondgrowth.earth">info@secondgrowth.earth</a>. <a href="https://secondgrowth.earth/privacy/" target="_blank" rel="noopener">${tr('Privacy')}</a>.</div>
      </div>`, { narrow: true, foot: '<button class="btn secondary" data-a="cancel">Cancel</button><button class="btn" data-a="send">Send</button>' });
    let rating = 0;
    m.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
      rating = +b.dataset.r;
      m.querySelectorAll('[data-r]').forEach(o => o.classList.toggle('on', o === b));
    }));
    const ta = m.querySelector('textarea'), status = m.querySelector('.fb-status');
    const upd = m.querySelector('.fb-updates'); if (upd) updatesInto(upd);
    setTimeout(() => ta.focus(), 30);
    m.querySelector('[data-a=cancel]').addEventListener('click', () => this.closeModal());
    const sendBtn = m.querySelector('[data-a=send]');
    sendBtn.addEventListener('click', async () => {
      const message = ta.value.trim(), contact = m.querySelector('.fb-contact input').value.trim();
      if (!message && !rating) { status.textContent = 'Pick a face or write a few words first.'; return; }
      if (!feedbackPossible()) { status.textContent = 'Feedback can\'t be sent from this copy of the game. Please email us instead, below.'; return; }
      sendBtn.disabled = true; status.textContent = 'Sending…';
      const { ok, error } = await sendFeedback({ rating: rating || null, message, contact: contact || null, map: this.game.map, ...this.snapshot() });
      sendBtn.disabled = false;
      // keep what they wrote if it didn't go through, so they can copy it elsewhere
      if (!ok) { status.innerHTML = error === 'rate_limited' ? 'Too many tries. Your note is still here: please wait a minute and send it again.' : 'That didn\'t go through (an ad blocker or a lost connection can stop it). Your note is still here: please try again, or email it to us below.'; return; }
      this.closeModal();
      this.game.notify('Thanks for the feedback! It really helps.', 'good');
    });
  }

  afterNewGame() {
    this.refreshSaveStatus();
    this.analyticsContext?.();
    if (this.session) this.session.day0 = this.game.day;
    const sub = document.querySelector('#topbar .subtitle, .subtitle');
    if (sub) sub.textContent = `${this.game.catalog.definition.farm} restoration`;
    this.renderer.resetView();
    this.setOverlay('none');
    this.openCategory('inspect');
    this.buildToolbar();
    this.renderQuest(true);
    this.homeScreenHint();
  }
  // iPhone Safari can't go full screen, but a home-screen launch drops the browser bars. Suggest it
  // (a few times, once per visit) to landscape players who still have the bars.
  homeScreenHint() {
    if (this.hintedHomeScreen || !/iPhone|iPod/.test(navigator.userAgent)) return;
    this.hintedHomeScreen = true;
    let shown = 0;
    try { shown = +localStorage.getItem('sg-homescreen-hint') || 0; } catch (e) { /* storage unavailable */ }
    if (shown >= 3) return;
    setTimeout(() => {
      const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
      // (inside itch's frame the launch mode can't be read, so also check whether the page already fills the screen)
      const bars = innerHeight < Math.min(screen.width, screen.height) - 8;
      if (standalone || !bars || innerWidth < innerHeight) return;
      try { localStorage.setItem('sg-homescreen-hint', shown + 1); } catch (e) { /* storage unavailable */ }
      this.game.notify('For a full screen experience, add the game to your home screen: tap Share, then Add to Home Screen.', 'tip');
    }, 4000);
  }

  // ------------------------------------------------------------ campaign
  // Pick Campaign or Free Play. replacing = start over on a new farm (after a confirm).
  openModeChoice(replacing, pick = null, diffPick = null) {
    let diff = diffPick || this.game.difficulty || 'standard', map = pick || this.game.map;
    // the picker reads in the language the chosen map will be played in, so a student who taps
    // Español can read the choices right away
    const shownLang = () => (LANG_MAPS[map] ? langFor(map) : 'en');
    const savedYear = id => Math.floor((saves.summary(id)?.day || 0) / DAYS_PER_YEAR) + 1;
    const m = this.modal('How do you want to play?', `<div class="section-title" style="margin-top:0">Map</div>
      ${worldMap(BIOME_LIST, map)}<button class="btn map-resume" data-a="resume" hidden></button><div class="map-pick"></div>
      <div class="lang-pick" hidden><div class="section-title">Language · Idioma</div>
      <div class="seg" data-seg="lang"><button data-l="en">English</button><button data-l="es">Español</button></div></div>
      <div class="section-title">Difficulty</div>
      <div class="seg" data-seg="diff">${Object.entries(DIFFICULTY).map(([k, d]) => `<button data-d="${k}" class="${k === diff ? 'on' : ''}">${d.name}</button>`).join('')}</div>
      <p class="small diff-desc">${DIFFICULTY[diff].desc}</p>
      
      <div class="mode-head"><div class="section-title">Mode</div><label class="sandbox-row" title="Build anything with no budget, to try things out. Sandbox farms stay out of ratings and the numbers we share."><span><b>Sandbox</b><small>unlimited money</small></span><input type="checkbox" data-sandbox></label></div><div class="modes">
      <button class="mode-card" data-m="free"><b>Free play</b><span>Every tool from the start and no chapters, just the land, the grants and the milestone goals.</span></button>
      <button class="mode-card" data-m="campaign"><b>Campaign</b><span></span></button>
      </div>
      <p class="small replace-note" style="margin:10px 2px 0" hidden>This replaces your saved farm.</p>`, { narrow: true, dismissible: !this.startPause });
    if (this.startPause) m.classList.add('startup-selector');
    const pickerLang = shownLang();
    if (pickerLang !== lang) langWithin(m, pickerLang);
    const FREE_TEXT = m.querySelector('[data-m=free] span').textContent;
    const sandboxBox = m.querySelector('[data-sandbox]');
    const willReplace = () => (replacing || map !== this.game.map) && Game.hasSave(map);
    // playing in a different language than this page is in means reloading into it
    const relang = () => map === this.game.map && langFor(map) !== lang;
    const showMap = () => {
      const b = BIOMES[map], camp = m.querySelector('[data-m=campaign]');
      m.querySelectorAll('[data-map]').forEach(o => o.classList.toggle('on', o.dataset.map === map));
      m.querySelector('.map-pick').innerHTML = `<div class="map-card on"><img src="${b.image}?v=keystone-20261017" alt="${b.region} wildlife scene from Second Growth" width="1800" height="1200" decoding="async"><div><span class="rg">${b.region}</span><b>${b.farm}</b><span class="bl">${b.blurb}</span>${Game.hasSave(b.id) ? `<em>Saved farm, year ${savedYear(b.id)}</em>` : ''}</div></div>`;
      m.querySelectorAll('[data-m]').forEach(o => { delete o.dataset.sure; o.classList.remove('danger'); });
      camp.disabled = !b.campaign;
      camp.querySelector('span').textContent = b.campaign ? `Eight chapters on ${b.farm}. Each one teaches a new part of restoration and unlocks new tools as you go. Best for your first time.` : `No campaign on ${b.farm} yet. Free Play has its own milestone goals for this map.`;
      m.querySelector('[data-m=free] span').textContent = FREE_TEXT;
      m.querySelector('.replace-note').hidden = !willReplace();
      // a map can be played in another language (Nicaragua, in Spanish): the choice is kept for next time
      const langs = LANG_MAPS[map], lp = m.querySelector('.lang-pick');
      lp.hidden = !langs;
      if (langs) lp.querySelectorAll('[data-l]').forEach(o => { o.hidden = !langs.includes(o.dataset.l); o.classList.toggle('on', o.dataset.l === langFor(map)); });
      const resume = m.querySelector('[data-a=resume]');
      resume.hidden = !Game.hasSave(map) || (map === this.game.map && this.game.loaded && !relang());
      resume.textContent = `Continue at ${b.farm} →`;
    };
    showMap();
    m.querySelectorAll('[data-map]').forEach(b => b.addEventListener('click', () => {
      map = b.dataset.map;
      if (shownLang() !== pickerLang) return this.openModeChoice(replacing, map, diff);
      showMap();
    }));
    m.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.l === storedLang() && langFor(map) === b.dataset.l) return;
      saveLang(b.dataset.l);
      track('setting_changed', { setting: 'language', value: b.dataset.l, map });
      this.openModeChoice(replacing, map, diff); // redrawn in the new language
    }));
    m.querySelector('[data-a=resume]').addEventListener('click', event => {
      event.currentTarget.disabled = true;
      void this.continueFarm(map, diff);
    });
    m.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
      diff = b.dataset.d;
      m.querySelectorAll('[data-d]').forEach(o => o.classList.toggle('on', o === b));
      m.querySelector('.diff-desc').textContent = DIFFICULTY[diff].desc;
    }));
    m.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', async () => {
      if (b.disabled) return;
      if (willReplace() && !b.dataset.sure) {
        m.querySelectorAll('[data-m]').forEach(o => { delete o.dataset.sure; o.classList.remove('danger'); });
        b.dataset.sure = 1; b.classList.add('danger'); b.querySelector('span').textContent = 'Click again to replace your saved farm for good.';
        return;
      }
      m.querySelectorAll('[data-m]').forEach(o => { o.disabled = true; });
      this.closeModal(true);
      const sandbox = sandboxBox.checked;
      if (relang()) return this.switchMap({ map, mode: b.dataset.m, difficulty: diff, sandbox });
      await this.startMode(b.dataset.m, replacing, diff, map, undefined, { sandbox });
    }));
  }
  // Continue a saved farm (the start menu, or the mode choice's "Continue at …").
  async continueFarm(map, diff) {
    if (map !== this.game.map || langFor(map) !== lang) return this.switchMap({ map, resume: true });
    const wasStarting = !!this.startPause;
    this.closeModal(true);
    const speed = this.game.speed; this.setSpeed(0);
    if (!await this.game.load(map)) {
      this.setSpeed(wasStarting ? 0 : speed);
      if (wasStarting) {
        this.startPause = true;
        document.body.classList.add('choosing-map');
        this.openModeChoice(true, map, diff);
      }
      this.game.notify('That saved farm could not be opened. Your stored saves have been kept.', 'warn');
      return;
    }
    void saves.requestPersistence();
    track('game_start', { mode: 'continue', map });
    this.afterNewGame();
    this.game.notify(`Welcome back. It's ${this.game.dateString()}.`, 'season');
  }

  // A returning player's start (main.js, when this map has a saved farm): four choices, the rest of
  // the old mode choice (map, mode, difficulty, sandbox, language) one step in under "New farm".
  // Like the mode choice it can't be dismissed: Escape or a click outside never starts an unchosen farm.
  openStartMenu(map = this.game.map) {
    const b = BIOMES[map], year = Math.floor((saves.summary(map)?.day || 0) / DAYS_PER_YEAR) + 1;
    const m = this.modal('Welcome back', `<div class="menu-list start-menu">
      <button class="btn" data-a="resume">Continue at ${b.farm} <span class="small">(year ${year})</span> →</button>
      <button class="btn secondary" data-a="new">New farm (another place, mode or difficulty)</button>
      <button class="btn secondary" data-a="intro">Watch intro</button>
      <button class="btn secondary" data-a="settings">Settings</button></div>`, { narrow: true, dismissible: false });
    m.classList.add('startup-selector');
    m.querySelector('[data-a=resume]').addEventListener('click', event => { event.currentTarget.disabled = true; void this.continueFarm(map); });
    m.querySelector('[data-a=new]').addEventListener('click', () => this.openModeChoice(true, map));
    m.querySelector('[data-a=intro]').addEventListener('click', () => this.watchIntro('start', () => this.openStartMenu(map)));
    m.querySelector('[data-a=settings]').addEventListener('click', () => { this.afterSettings = () => this.openStartMenu(map); this.openSettings(); });
  }

  // "Watch intro" (the start menu, the menu): the film again over the paused farm (ui/intro.js).
  watchIntro(from, after = null) {
    if (this.intro && !this.intro.closed) return;
    $('#modal-root').innerHTML = ''; this.modalOpen = false; // (not closeModal: at the start menu that would start the farm)
    const g = this.game, speed = g.speed;
    g.speed = 0; // (not setSpeed: the start menu's pause stays as it was)
    track('intro_replay', { from, map: g.map });
    this.intro = new IntroFilm();
    this.intro.done.then(() => { g.speed = speed; this.refreshTop(true); after?.(); });
  }

  // Another map means a different cast of plants and animals, so the page reloads into it:
  // every cached model, sprite and thumbnail starts clean. main.js picks up where this left off.
  async switchMap(pending) {
    // the same map in another language: keep the progress only if this game is the saved farm
    const same = pending.map === this.game.map;
    const speed = this.game.speed; this.setSpeed(0);
    if (this.game.saveReady && (same ? this.game.loaded : true) && !await this.game.save({ speed })) {
      this.setSpeed(speed); return; // Keep the current farm open if its save did not commit.
    }
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch {
      this.setSpeed(speed); this.game.notify('This browser could not switch farms. Your current farm is still open.', 'warn'); return;
    }
    track('map_switch', { from: this.game.map, to: pending.map, resume: !!pending.resume });
    location.reload();
  }
  async startMode(mode, fresh, difficulty = 'standard', map = this.game.map, runSeed = Game.randomRunSeed(), { firstVisit = false, sandbox = false } = {}) {
    const g = this.game;
    if (map !== g.map) return this.switchMap({ map, mode, difficulty, sandbox });
    if (fresh) {
      const speed = g.speed; this.setSpeed(0);
      try { await Game.clearSave(map); } catch {
        this.setSpeed(speed); g.notify('The saved farm could not be replaced. Your current farm is still open.', 'warn'); return;
      }
      track('game_restart', this.snapshot()); g.newGame(1987, mode, difficulty, map, runSeed); // (the same land, a new run of weather and fire)
    }
    else { g.mode = mode; g.campaign = { chapter: 0 }; g.difficulty = difficulty; g.money = g.diff.startMoney; }
    if (sandbox) g.flags.sandbox = true; else delete g.flags.sandbox; // (saved with the farm)
    if (firstVisit) loadState.firstVisit = true; // (for first_animal_seen, ui/session-analytics.js)
    this.firstVisit = firstVisit; // (the time-lapse offer: ui/timelapse.js)
    this.quiet = firstVisit ? { until: performance.now() + QUIET_MS, lastSoft: -1e9, held: 0 } : null;
    track('game_start', { mode, fresh, difficulty, map, ...(sandbox ? { sandbox: true } : {}), ...(firstVisit ? { first_visit: true } : {}) });
    this.newCats = new Set();
    this.afterNewGame();
    g.saveReady = true;
    void saves.requestPersistence();
    if (g.autosave !== false) void g.save();
    // A first visit with the intro film playing over it (ui/intro.js) waits, paused at the film's
    // last view, and begins once the film is over (ui.frame: after loading, so the line is seen).
    if (firstVisit && this.intro && !this.intro.closed) {
      this.intro.done.then(how => { this.introBegin = how; });
      return;
    }
    this.beginPlay(mode, firstVisit);
  }
  beginPlay(mode, firstVisit, afterIntro = false) {
    const g = this.game;
    if (this.quiet) this.quiet.until = performance.now() + QUIET_MS; // (the quiet minutes start now)
    if (g.speed === 0) this.setSpeed(1);
    if (mode === 'campaign') this.openChapter(0);
    else if (!afterIntro) g.notify(this.game.catalog.definition.startText, 'season');
    // a first visit starts without any panel to read, so say what to try first (kept up a while)
    // (the opening first: open the farm to the wild, then the planting tip: ui/opening.js)
    if (!firstVisit) return;
    // After the film, one line over the farm it ended on, then the opening's glide to the fence.
    if (afterIntro) { this.introLine(); setTimeout(() => { if (!this.opening.start()) this.plantingTip(); }, INTRO_LINE_MS); }
    else if (!this.opening.start()) this.plantingTip();
  }
  // (never over a panel: not shown with one open, gone as soon as one opens: ui.frame)
  panelOpen() { return this.modalOpen || !!document.querySelector('#toolpanel:not(.hidden), #infopanel:not(.hidden), #legend:not(.hidden)'); }
  introLine() {
    if (this.panelOpen()) return;
    const p = this.introP = document.createElement('p');
    p.className = 'intro-line'; p.setAttribute('role', 'status');
    p.textContent = INTRO_LINE;
    document.body.append(p);
    setTimeout(() => p.classList.add('out'), INTRO_LINE_MS);
    setTimeout(() => { p.remove(); if (this.introP === p) this.introP = null; }, INTRO_LINE_MS + 1200);
  }
  clearIntroLine() {
    const p = this.introP;
    this.introP = null;
    p.style.opacity = getComputedStyle(p).opacity; // (from wherever its entrance has got to)
    p.classList.add('out', 'quick');
    setTimeout(() => p.remove(), 300);
  }
  // A first visit's first planting tip (after the opening, when there is one).
  plantingTip() {
    this.toast({ text: `Try it: open Plant, pick a seed mix and ${TOUCH ? 'drag a finger' : 'drag'} across a field. The brush turns green where seeds will grow.`, kind: 'tip', life: 16000, date: this.game.dateString() });
  }

  // A chapter's introduction: the story, what to do, the goals, and the tools it unlocks.
  openChapter(k, review = false) {
    const g = this.game, c = this.game.catalog.chapters[k];
    if (!c) return;
    if (!review && !(g.campaign.seen ||= {})[c.key]) { g.campaign.seen[c.key] = true; track('chapter_started', { chapter: k + 1, key: c.key, ...this.snapshot() }); }
    const tools = c.unlock.map(key => this.game.catalog.tools[key]).filter(Boolean);
    const shown = tools.filter(t => !t.sub || t.sub === 'mixes').slice(0, 10);
    const extra = tools.length - shown.length;
    const resume = g.speed; this.setSpeed(0);
    const m = this.modal(`Chapter ${k + 1}: ${c.title}`, `<div class="chapter-intro">
      <p class="ch-story">${c.story}</p>
      <div class="section-title">New tools</div>
      <div class="ch-tools">${shown.map(t => `<div class="ch-tool"><img src="${iconThumb(t.icon, this.game.catalog)}" alt=""><span>${t.name}</span></div>`).join('')}${extra > 0 ? `<div class="ch-tool more">+${extra} more plants</div>` : ''}</div>
      <div class="section-title">How</div><p class="info-desc">${c.teach}</p>
      <div class="section-title">Goals</div>${c.goals.map(o => `<div class="need"><span class="st">•</span><span>${o.desc}</span></div>`).join('')}
      <p class="small" style="margin-top:10px">Complete all three for a ${money(this.game.goalReward(c.reward))} grant and Chapter ${k + 2 <= this.game.catalog.chapters.length ? k + 2 : 'the end'}.</p>
      </div>`, { narrow: true, foot: `<button class="btn" data-a="go">Let's go</button>`, onClose: () => this.setSpeed(resume || 1) });
    m.querySelector('[data-a=go]').addEventListener('click', () => this.closeModal());
    if (!review) for (const t of tools) this.newCats.add(t.cat);
    this.buildToolbar();
    if (this.state.cat !== 'inspect') this.renderToolPanel(); // show the newly unlocked tools
    this.questOpen = !COMPACT(); // on small screens the tracker starts folded
    this.renderQuest(true);
  }

  onChapterDone({ done, next, index }) {
    track('chapter_complete', { chapter: index + 1, key: done.key, days_in_chapter: this.game.day - (this.game.campaign.startDay ?? 0), ...this.snapshot() });
    this.game.campaign.startDay = this.game.day;
    this.analyticsContext?.();
    const g = this.game, resume = g.speed;
    this.setSpeed(0);
    this.newCats ||= new Set();
    const body = next
      ? `<p class="ch-story">You finished <b>${done.title}</b>. The land trust sent a <b>${money(this.game.goalReward(done.reward))}</b> grant.</p><p class="info-desc">Next up: <b>Chapter ${index + 2}, ${next.title}</b>, with new tools to learn.</p>`
      : `<p class="ch-story">${this.game.catalog.definition.campaignEnd}</p><p class="info-desc">The land trust sent a final <b>${money(this.game.goalReward(done.reward))}</b> grant.</p>`;
    const m = this.modal(next ? `Chapter ${index + 1} complete!` : 'The valley is restored', `<div class="chapter-done">${body}</div>`, { narrow: true,
      foot: `<button class="btn" data-a="next">${next ? `Start Chapter ${index + 2}` : 'Keep restoring'}</button>`, onClose: () => { if (!next) this.setSpeed(resume || 1); } });
    m.querySelector('[data-a=next]').addEventListener('click', () => {
      this.closeModal();
      if (next) this.openChapter(index + 1);
      else { this.buildToolbar(); this.renderQuest(true); this.setSpeed(resume || 1); }
    });
    this.buildToolbar();
    this.renderQuest(true);
  }

  // The chapter tracker at the top of the screen.
  renderQuest(force = false) {
    const q = $('#quest'), g = this.game, c = currentChapter(g);
    document.body.classList.toggle('campaign', !!c);
    const now = performance.now();
    if (!c) {
      const shown = this.renderGoalTracker(q, force, now);
      document.body.classList.toggle('quest-on', shown);
      if (!shown) q.classList.add('hidden');
      return;
    }
    document.body.classList.add('quest-on');
    if (!force && now - (this.questAt || 0) < 1000) return;
    this.questAt = now;
    const k = g.campaign.chapter, doneN = c.goals.filter(o => goalMet(g, o)).length;
    const hint = campaignVisitorHint(g), helpOpen = this.questHelpChapter === c.key;
    q.classList.remove('hidden');
    q.classList.toggle('open', !!this.questOpen);
    const qhtml = `<button class="q-head" title="${this.questOpen ? 'Hide goals' : 'Show goals'}"><span class="q-ch">Chapter ${k + 1}/${this.game.catalog.chapters.length}</span><b>${c.title}</b><span class="q-n">${doneN}/${c.goals.length}</span><span class="q-caret">${this.questOpen ? '▴' : '▾'}</span></button>` +
      (this.questOpen ? `<div class="q-body">${c.goals.map(o => { const ok = goalMet(g, o); return `<div class="q-goal ${ok ? 'ok' : ''}"><span class="q-box">${ok ? '✓' : ''}</span><span>${o.desc}<small>${o.prog(g)}</small></span></div>`; }).join('')}${hint ? `<p class="q-tip">${hint}</p>` : ''}<button class="q-help" aria-expanded="${helpOpen}" aria-controls="quest-help">${helpOpen ? 'Hide help' : 'Need help? Where and how'}</button>${helpOpen ? `<div id="quest-help" class="q-help-text">${c.teach}</div>` : ''}<button class="q-more">Chapter details</button></div>` : '');
    if (!setHTML(q, qhtml)) return; // unchanged: keep the existing nodes (and their listeners)
    q.querySelector('.q-head').addEventListener('click', () => { this.questOpen = !this.questOpen; this.renderQuest(true); });
    q.querySelector('.q-help')?.addEventListener('click', () => { if (!helpOpen) track('quest_help', { chapter: k + 1, chapter_key: c.key, objectives_done: doneN }); this.questHelpChapter = helpOpen ? null : c.key; this.renderQuest(true); });
    q.querySelector('.q-more')?.addEventListener('click', () => this.openChapter(k, true));
  }

  // Free play's goal tracker, in the chapter tracker's place: once the first goal is done (so the
  // opening stays clear), the next goal is always on screen. On a map with a goal chain (PNW: the
  // cougar the intro promised) it names the chain's next step, and opens to every step with what
  // helps and what the habitat still lacks; elsewhere it shows the next open goal. Returns whether
  // it's showing.
  renderGoalTracker(q, force, now) {
    const g = this.game, goals = g.catalog.goals, done = k => !!g.goalsDone[k];
    if (g.mode !== 'free' || g.visiting || !goals.length || this.opening?.running || this.timelapse?.busy) return false;
    const creek = this.opening?.creek;
    const showGoals = done(goals[0].key);
    if (!showGoals && !creek) return false;
    const chain = g.catalog.definition.goalChain, steps = chain?.steps.map(k => goals.find(x => x.key === k)).filter(Boolean) || [];
    const next = steps.find(x => !done(x.key)), near = goals.find(x => !done(x.key) && !x.chain);
    const head = next || near;
    if (!head) return false;
    if (!force && now - (this.questAt || 0) < 1000) return !q.classList.contains('hidden');
    this.questAt = now;
    const spot = this.goalSpotOn();
    const row = (x, label = '') => { const ok = done(x.key); return `<div class="q-goal ${ok ? 'ok' : ''}"><span class="q-box">${ok ? '✓' : ''}</span><span>${label}<b>${x.name}</b>${ok ? '' : ` · ${money(g.goalReward(x.reward))}`}${ok ? '' : `<span class="q-desc">${x.desc}</span><small>${x.prog(g)}</small>`}</span></div>`; };
    const body = next
      ? steps.map(x => row(x)).join('') + (near ? `<p class="q-tip">Nearer goal: <b>${near.name}</b> (${near.prog(g)}), ${money(g.goalReward(near.reward))}</p>` : '')
      : row(head);
    q.classList.remove('hidden');
    q.classList.toggle('open', !!this.questOpen);
    q.classList.toggle('spot', spot);
    if (spot) this.goalSpotKey = head.key;
    const label = next ? chain.title : 'Next goal';
    const count = next ? `${steps.filter(x => done(x.key)).length}/${steps.length}` : `${goals.filter(x => done(x.key)).length}/${goals.length}`;
    // Let the spotlight finish. After a look (or half a minute), keep
    // the shortcut inside the folded tracker for another visit.
    let check = '';
    if (creek && !spot) {
      creek.until ??= now + 30000;
      if (this.questOpen || now < creek.until) check = '<button class="btn" data-creek>Check fish passage</button>';
    }
    if (!showGoals && !check) return false;
    const goalHTML = !showGoals ? '' : `<button class="q-head" title="${this.questOpen ? 'Hide goal' : 'Show goal'}"><span class="q-ch">${label}</span><b>${head.name}</b><span class="q-n">${count}</span><span class="q-caret">${this.questOpen ? '▴' : '▾'}</span></button>` +
      (this.questOpen ? `<div class="q-body">${check}${body}<button class="q-more">All goals</button></div>`
        : spot ? `<div class="q-body q-spot"><span class="q-desc">${head.desc}</span><small>${head.prog(g)}</small></div>` : '');
    const html = goalHTML + (check && !(showGoals && this.questOpen) ? `<div class="q-body">${check}</div>` : '');
    if (!setHTML(q, html)) return true;
    q.querySelector('[data-creek]')?.addEventListener('click', () => {
      creek.until = 0;
      this.questOpen = false;
      this.renderQuest(true);
      this.openCategory('inspect');
      this.infoMin = false;
      this.inspectTile(creek.site);
      $('#infopanel').scrollTop = 0;
      this.renderer.flyTo(creek.site % g.world.w + 0.5, Math.floor(creek.site / g.world.w) + 0.5, 1.6, 1.2);
    });
    q.querySelector('.q-head')?.addEventListener('click', () => {
      this.questOpen = !this.questOpen;
      if (this.questOpen) track('goal_tracker_opened', { map: g.map, next: head.key });
      this.renderQuest(true);
    });
    q.querySelector('.q-more')?.addEventListener('click', () => this.openGoals());
    return true;
  }

  // After the time-lapse hands back control: the next goal stands out (a glow and its one line of
  // what helps under the head) for GOAL_SPOT_MS, with nothing to press. Folds back on its own.
  spotlightGoal() {
    this.goalSpot = performance.now() + GOAL_SPOT_MS;
    this.renderQuest(true);
    const q = $('#quest');
    if (q.classList.contains('hidden') || !q.classList.contains('spot')) { this.goalSpot = 0; return; } // (no tracker to show: no hold either)
    track('goal_spotlight', { map: this.game.map, next: this.goalSpotKey || null });
  }
  goalSpotOn() { return !!this.goalSpot && performance.now() < this.goalSpot; }

  // Photo mode: everything but the land goes away, the edges of the view soften into a vignette,
  // and a small bar offers to save the picture (with the vignette) to the device.
  togglePhoto() {
    if (this.watch.on) this.watch.stop();
    this.photo = !this.photo;
    this.state.clean = this.photo || !!this.moment;
    document.body.classList.toggle('photo-mode', this.photo);
    if (!this.photoBar) {
      const v = document.createElement('div'); v.id = 'photo-vignette'; document.body.appendChild(v);
      const b = document.createElement('div'); b.id = 'photo-bar';
      b.innerHTML = `<span>${TOUCH ? 'Drag to move · pinch to zoom' : 'Drag to move · scroll to zoom · Q E to turn'}</span>
        <button class="btn secondary" data-a="thennow">Then &amp; now</button><button class="btn" data-a="card">Postcard</button>
        <button class="btn secondary" data-a="snap">Picture</button><button class="btn secondary" data-a="done">Done</button>`;
      document.body.appendChild(b);
      b.querySelector('[data-a=done]').addEventListener('click', () => this.togglePhoto());
      b.querySelector('[data-a=snap]').addEventListener('click', () => {
        download(this.renderer.capture(this.game, this.state), `second-growth-${this.game.map}-year-${this.game.year}.png`);
        track('photo_saved', { map: this.game.map, kind: 'picture' });
      });
      b.querySelector('[data-a=card]').addEventListener('click', async () => {
        const c = await makePostcard({ images: [{ canvas: this.renderer.capture(this.game, this.state, false) }], ...this.postcardText(`Greetings from ${this.game.catalog.definition.farm}`) });
        download(c, `second-growth-${this.game.map}-postcard-year-${this.game.year}.png`);
        track('photo_saved', { map: this.game.map, kind: 'postcard' });
      });
      b.querySelector('[data-a=thennow]').addEventListener('click', () => this.openThenNow());
      this.photoBar = b;
    }
    if (this.photo) track('photo_mode', { map: this.game.map });
  }

  playMoment(moment) { this.cinematics.play(moment); }
  get moment() { return this.cinematics.moment; }
  get momentEnded() { return this.cinematics.momentEnded; }
  set momentEnded(time) { this.cinematics.momentEnded = time; }

  // What the land around the camera sounds like: how bare it is, how alive, how near water.
  landSound() {
    return sampleSoundLand(this.game, this.renderer, this.game.catalog.definition, this.game.catalog.animals);
  }

  postcardText(title) {
    const g = this.game, season = this.game.catalog.definition.climate.seasons?.[g.season] || '';
    return {
      title,
      subtitle: `${this.game.catalog.definition.region} · Year ${g.year}${season ? `, ${season.toLowerCase()}` : ''}`,
      stats: `${speciesPresent(g)} species · ecosystem health ${Math.round(g.cache.score?.total ?? 0)}${g.visitors.total ? ` · ${g.visitors.total.toLocaleString()} visitors` : ''}`,
      stamp: `YEAR ${g.year}`,
    };
  }

  // Then and now: the same view on day one and today, with a slider to wipe between them, and a
  // side-by-side postcard to save.
  openThenNow() {
    const g = this.game;
    const { then, now } = this.renderer.thenAndNow(g, this.state);
    const o = document.createElement('div'); o.id = 'thennow';
    o.innerHTML = `<div class="tn-stage" style="--x:50%">
        <img class="tn-now" alt="Today" src="${now.toDataURL('image/jpeg', 0.9)}">
        <div class="tn-then"><img alt="Day one" src="${then.toDataURL('image/jpeg', 0.9)}"></div>
        <div class="tn-handle"><span>⟷</span></div>
        <span class="tn-tag tn-l">Day one</span><span class="tn-tag tn-r">Year ${g.year}</span>
      </div>
      <div class="tn-bar"><span>Drag to compare</span><button class="btn" data-a="card">Save postcard</button><button class="btn secondary" data-a="close">Close</button></div>`;
    document.body.appendChild(o);
    const stage = o.querySelector('.tn-stage');
    const set = e => { const r = stage.getBoundingClientRect(); stage.style.setProperty('--x', `${Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100))}%`); };
    let down = false;
    stage.addEventListener('pointerdown', e => { down = true; stage.setPointerCapture(e.pointerId); set(e); });
    stage.addEventListener('pointermove', e => { if (down) set(e); });
    stage.addEventListener('pointerup', () => { down = false; });
    const close = () => { o.remove(); window.removeEventListener('keydown', key, true); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', key, true);
    o.querySelector('[data-a=close]').addEventListener('click', close);
    o.querySelector('[data-a=card]').addEventListener('click', async () => {
      const c = await makePostcard({ images: [{ canvas: then, label: 'Day one' }, { canvas: now, label: `Year ${g.year}` }], ...this.postcardText(`${this.game.catalog.definition.farm}, then and now`) });
      download(c, `second-growth-${g.map}-then-and-now-year-${g.year}.png`);
      track('photo_saved', { map: g.map, kind: 'then_and_now' });
    });
    track('then_and_now', { map: g.map, game_year: g.year });
  }

  togglePanels() {
    this.panelsHidden = !this.panelsHidden;
    document.body.classList.toggle('panels-hidden', this.panelsHidden);
  }

  openVisitors() {
    const g = this.game, v = g.visitors, f = v.facilities();
    const seen = v.seenLast.map(k => this.game.catalog.animals[k].name);
    const tips = [];
    if (!f.parking) tips.push('Build a <b>trailhead parking</b> lot beside a road (Visitors tab), then run a trail out from it.');
    if (f.parking && v.net.length < 40) tips.push('Longer trails bring more visitors. Loop them past water, meadows and old trees.');
    if (!f.center && f.parking) tips.push('A <b>visitor center</b> nearly doubles what each visitor gives.');
    if (f.blinds < 2) tips.push('<b>Viewing blinds</b> let people watch wildlife without scaring it off.');
    const shy = this.game.catalog.animals.filter(a => a.shy >= 0.5).sort((a, b) => b.shy - a.shy).slice(0, 5).map(a => a.name);
    tips.push(`Shy animals (${shy.join(', ')}) avoid busy trails. Keep some of the land quiet.`);
    const stars = n => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
    // where the stars come from, and the single biggest thing to fix
    let breakdown = '';
    if (f.parking && v.parts) {
      const gap = [...v.parts].sort((a, b) => ((b.max - b.pts) - (a.max - a.pts)) || (a.pts - b.pts))[0];
      breakdown = `<h4 style="margin-top:16px">Where the rating comes from</h4>` + v.parts.map(p => {
        const neg = p.pts < 0, w = neg ? Math.min(1, -p.pts / 1.2) : p.max ? p.pts / p.max : 0;
        return `<div class="srow"><span>${p.name}</span><div class="bar"><i class="${neg ? 'neg' : ''}" style="width:${pct(clamp(w, 0, 1))}"></i></div><span class="v">${neg ? '' : '+'}${p.pts.toFixed(1)}</span></div>`;
      }).join('') + `<div class="small" style="margin-top:4px">Every preserve starts at 0.5 stars.</div>` +
        (gap && gap.max - gap.pts > 0.15 ? `<div class="need" style="margin-top:8px"><span class="st warn">▲</span><span><b>Biggest gain:</b> ${gap.tip}</span></div>` : '');
    }
    this.modal('Visitors', `<div class="report">
      <div><h4>Last month</h4><div class="kv" style="grid-template-columns:150px 1fr">
        <span class="k">Visitors</span><span>${v.monthly.toLocaleString()}</span>
        <span class="k">Rating</span><span class="stars">${stars(v.rating)} <span class="small">${v.rating.toFixed(1)}</span></span>
        <span class="k">Donations</span><span>${money(v.income)}</span>
        <span class="k">Trail upkeep</span><span>${v.upkeep ? '-' : ''}${money(v.upkeep)}</span>
        <span class="k">Total visitors</span><span>${v.total.toLocaleString()}</span>
        <span class="k">Connected trail</span><span>${v.net.length} tiles</span>
        <span class="k">Facilities</span><span>${f.parking} parking · ${f.center} visitor center${f.center === 1 ? '' : 's'} · ${f.blinds} blind${f.blinds === 1 ? '' : 's'} · ${f.boardwalk} boardwalk tiles</span></div>
        ${breakdown}
        <h4 style="margin-top:16px">Seen from the trails</h4><p class="info-desc">${seen.length ? seen.join(', ') : 'Nothing yet.'}</p></div>
      <div><h4>How to grow visits</h4>${tips.map(t => `<div class="need"><span class="st">•</span><span>${t}</span></div>`).join('')}</div></div>`, { narrow: false });
  }

  openIntro(first = true, hasSave = false, onClose = null) {
    // first visit: every place pinned on a world map, so the choice is obvious at a glance
    const maps = first ? `${worldMap(BIOME_LIST)}<p class="small wm-cap">${['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][BIOME_LIST.length - 1] || BIOME_LIST.length} places to bring back. Tap a pin to pick one, or start right here at ${this.game.catalog.definition.farm}.</p>` : '';
    const body = `<div class="intro">${maps}
      ${this.game.catalog.definition.story}
      <h3>How nature works here</h3>
      <ul>${this.game.catalog.definition.rules.map(r => `<li>${r}</li>`).join('')}</ul>
      <h3>Controls</h3>
      <ul>
        ${TOUCH ? `<li>Move the map with the <b>thumbstick</b> at the bottom left or with <b>two fingers</b>, and <b>pinch</b> to zoom. Tap View for rotation and Watch.</li>
        <li>Pick a tool on the left, then <b>drag one finger</b> to brush it across the land, or tap to place things or inspect a tile or animal. With Inspect, one finger moves the map too.</li>
        <li>Touch the map to fold the list. Tap Tools to reopen it or Done to inspect again.</li>
        <li>For the most room, use full screen (the corner button at the top) or add the game to your home screen.</li>` : ''}
        <li${TOUCH ? ' hidden' : ''}>Pick a tool on the left, then <b>click and drag</b> to brush it across the land. <kbd>[</kbd> <kbd>]</kbd> change brush size.</li>
        <li${TOUCH ? ' hidden' : ''}><b>Move:</b> right-drag or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>. <b>Zoom:</b> scroll. <b>Rotate:</b> <kbd>Q</kbd> <kbd>E</kbd> (hold <kbd>Shift</kbd> for a big turn).</li>
        <li${TOUCH ? ' hidden' : ''}><b>Time:</b> <kbd>Space</kbd> pauses, <kbd>1</kbd>–<kbd>3</kbd> set speed, <kbd>0</kbd> slows to watch pace.</li>
        <li${TOUCH ? ' hidden' : ''}><b>Views:</b> <kbd>T</kbd> see through trees, <kbd>Tab</kbd> hide the panels, <kbd>P</kbd> photo mode, <kbd>C</kbd> watch wildlife (<kbd>F</kbd> there for eye level).</li>
        <li>Use <b>Inspect</b> to click any tile or animal. The <b>Overlay</b> menu shows moisture, soil, sunlight, fish passage, or where a species could live.</li>
      </ul>
      <h3>A good first year</h3>
      <ul>${this.game.catalog.definition.firstYear.map(r => `<li>${r}</li>`).join('')}</ul></div>`;
    const foot = first
      ? (hasSave ? `<button class="btn secondary" data-a="new">New game</button><button class="btn" data-a="continue">Continue restoration</button>`
        : `<button class="btn" data-a="start">Start restoring</button>`)
      : `<button class="btn" data-a="close">Back to the farm</button>`;
    const m = this.modal(first ? 'Welcome to Second Growth' : 'How to play', body, { narrow: true, foot, onClose });
    const btn = a => m.querySelector(`[data-a=${a}]`);
    btn('close')?.addEventListener('click', () => this.closeModal());
    btn('continue')?.addEventListener('click', async event => {
      event.currentTarget.disabled = true;
      this.closeModal();
      this.setSpeed(0);
      track('game_start', { mode: 'continue', saved_mode: this.game.mode, map: this.game.map, difficulty: this.game.difficulty, game_year: this.game.year });
      if (!await this.game.load()) {
        this.game.notify('The saved farm could not be opened. Your stored saves have been kept.', 'warn');
        this.openModeChoice(true); return;
      }
      void saves.requestPersistence();
      this.afterNewGame();
      this.game.notify(`Welcome back. It's ${this.game.dateString()}.`, 'season');
    });
    btn('new')?.addEventListener('click', () => this.openModeChoice(true));
    // first visit: the farm is already generated, so just choose how to play it
    btn('start')?.addEventListener('click', () => this.openModeChoice(false));
    m.querySelectorAll('.wm-pin').forEach(b => b.addEventListener('click', () => this.openModeChoice(hasSave, b.dataset.map)));
  }
}
