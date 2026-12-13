// Player preferences, kept in the browser separately from the saved farm.

const KEY = 'second-growth-settings';

export const DEFAULTS = {
  shadows: true,
  quality: 'high',     // cinematic (manual only) | high | balanced | fast | light
  cinematicPlants: true, cinematicWater: true, cinematicAtmosphere: true, cinematicCamera: true,
  fps: 'auto',         // frame rate: auto (30 on phones and on battery, else 60) | 60 | 30
  qualityChosen: false, // the player picked a Detail level themselves (so it's never lowered for them)
  slowFps: null,       // the frame rate when the game last stepped Detail down for this computer
  autoQualityAt: 0,    // when the game last changed Detail itself (Date.now), down or back up
  autoUpFailedAt: 0,   // when a step back up proved too much (no more tries for a day)
  fastHintAt: 0,       // when the game suggested Fast to a player whose chosen Detail ran slowly (said once)
  softwareHintAt: 0,   // when the game said the browser draws without the graphics chip (said once: ui/perf-notices.js)
  batteryHintAt: 0,    // when the game said plugging in would be smoother after a slow spell on battery (said once)
  wind: true,          // plants sway in the breeze
  weather: true,       // rain and snow drawn over the view
  dayCycle: true,      // the light moves through golden hour, dusk and dawn
  decay: true,         // kills are drawn eaten down to bones that scatter and go (off: they lie whole and fade)
  panSpeed: 1,
  zoomSpeed: 1,
  autosave: true,
  pauseOnEvents: false, // pause the clock when a wildfire or flood starts
  invasives: true,     // invasive plants arrive from the neighbours and spread (off: none take; those already here stay)
  moments: true,       // keystone moments take the camera with a title card (off: just a notification)
  analytics: true,     // share anonymous play data to help improve the game
  muted: false,        // quick mute from the top bar (M)
  music: true, musicVolume: 0.45,     // lo-fi background music
  nature: true, natureVolume: 0.6,    // rain, birds and water
  notifications: 'all', // 'all', 'important' or 'hidden'; every update stays in the journal
  brushSizes: {},      // last brush radius used with each tool
  brushPreview: true,  // planting brushes tint the ground green where the seed takes, red where it's refused (input.js)
  viewCtrlsFolded: false, // the camera buttons (rotate, Watch) folded into one View button
  v: 2,                // settings version (see load)
};

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    // phones and tablets start on the Fast setting so the game stays smooth and cool. Before
    // version 2 they started on Balanced, which was too much for most phones, so those saved
    // settings move to Fast once.
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const old = touch && (d.v || 1) < 2 ? { quality: 'fast' } : {};
    if (d.quality === 'cinematic' && d.qualityChosen !== true) d.quality = touch ? 'fast' : DEFAULTS.quality;
    return { ...DEFAULTS, ...(touch ? { quality: 'fast', viewCtrlsFolded: true } : {}), ...d, ...old, v: DEFAULTS.v, brushSizes: { ...(d.brushSizes || {}) } };
  } catch (e) {
    return { ...DEFAULTS, brushSizes: {} };
  }
}

export const settings = load();

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
}

export function resetSettings() {
  const brushes = settings.brushSizes;
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  Object.assign(settings, DEFAULTS, touch ? { quality: 'fast' } : {}, { brushSizes: brushes });
  saveSettings();
}
