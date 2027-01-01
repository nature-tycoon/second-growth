// The isometric 3D view: an orthographic camera over a lit, shadowed heightmap diorama.
// A transparent 2D canvas on top carries weather and labels.

import { easeAnimalTarget, followHeight } from './animal-camera.js';
import { drawGuide } from './guide.js';
import { EyeCamera, EYE_FAR, EYE_FOG_NEAR, WATER_FAR } from './eye-camera.js';
import { EyeSky } from './eye-sky.js';
import { Lightning } from './lightning.js';
import { BASE_PPU, perspectiveScale } from './actor-view.js';
import * as THREE from 'three';
import { focus, withFocusFade } from './focus.js';
import { drawLookThrough } from './look-through.js';
import { treeTrunk, trunkRadius } from '../sim/ground-obstacles.js';
import { canopyTile } from './canopy-support.js';
import { treeHeight } from './tree-stature.js';
import { TREE_SHAPES } from './geometry/tree-shapes.js';
import { snow, updateSnow, withSnowTops } from './snow.js';
import { sky, haze, sea, withClouds } from './atmosphere.js';
import { ValleyMist } from './valley-mist.js';
import { lightingBalance } from './lighting.js';
import { Ambience } from './ambience.js';
import { Backdrop, screenColor } from './backdrop.js';
import { activeCatalog } from '../data/catalog.js';
import { BORDER, LEVEL, T, H, isWater, clamp, SPEEDS } from '../config.js';
import { animalDef, isMale } from '../data/animals.js';
import { trait } from '../data/animal-kinds.js';
import { pluckTug } from './eating-pose.js';
import { Terrain, buildAtlas, waterSurfaceY } from './terrain.js';
import { Flora, windGust, floraVersion } from './flora.js';
import { Pollinators } from './pollinators.js';
import { shakeSpray } from './animals/water-shake.js';
import { footfallMesh, kickDust, splash, updateFootfalls } from './footfall.js';
import { WaterLife } from './water-life.js';
import { slapSplash } from './animals/tail-slap-pose.js';
import { slideSplash } from './actors-slide.js';
import { baskSplash } from './actors-bask.js';
import { Actors } from './actors.js';
import { sharePortraitModels } from './portraits.js';
import { SeaSurface } from './sea.js';
import { building, diveBoat, JETTY_BOAT } from './geometry/buildings.js';
import { hash2, mulberry32 } from '../rng.js';
import { Border } from '../world.js';
import { skyRim } from './animals/animal-material.js';
import { dipPoint } from './animals/neck-dip.js';
import { FrameCpuStats, CPU_STAGES, DRAW_PARTS, DRAW_REPORTED, slowFrameMs, CHECK_SHADERS, GpuTimer, FrameGapStats, weakGpu } from '../performance.js';
import { RELEASE } from '../release.js';
import { updateHydrology, updateEnvironment } from '../sim/environment.js';
import { GpuPacing } from './gpu-pacing.js';
import { animalDensity } from '../sim/animal-density.js';

const EL = THREE.MathUtils.degToRad(34);

// Each map's colour grade, folded into the tone-mapping step every material already runs (so it
// costs no extra render pass): gain and lift per channel, saturation, and a gentle contrast curve.
function installGrade(grade = {}) {
  const v = a => `vec3(${a.map(x => x.toFixed(4)).join(', ')})`;
  const g = { gain: [1, 1, 1], lift: [0, 0, 0], sat: 1, contrast: 1, ...grade };
  const code = `vec3 CustomToneMapping( vec3 color ) {
    color = NeutralToneMapping( color );
    color = color * ${v(g.gain)} + ${v(g.lift)};
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = mix( vec3( l ), color, ${g.sat.toFixed(4)} );
    color = 0.2 * pow( max( color, vec3( 0.0 ) ) / 0.2, vec3( ${g.contrast.toFixed(4)} ) );
    return saturate( color );
  }`;
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[\s\S]*$/, code);
  return g; // (backdrop.js screenColor runs the same grade for the sky behind the land)
}

// Time of day, on its own slow clock (real minutes, not game days): a long day, a warm golden
// hour with long shadows, a brief moonlit night (about 10 seconds at normal speed), and a rosy dawn back into day. It never gets
// properly dark, so the land stays readable. Each key: [position in the cycle, sun strength,
// sun colour, how much of it, sky colour, how much of it, sun elevation in degrees, sweep].
const DAY_CYCLE = 360;
// where a session opens without the intro film (main.js): late afternoon, so golden hour builds
// over the first minute rather than two minutes of flat midday light (aesthetics plan, item 5)
export const LATE_START = 0.66;
const NIGHT_PACE = [1.5, 1.5, 2.6, 4, 1]; // how much faster the dark hours pass, at each game speed (paused: the clock stops, normal, fast, fastest, watch)
// how fast the whole cycle runs at each game speed: at watch pace a day takes about 18 minutes,
// night as unhurried as the day, so a sunset, dusk and dawn play out while the animals live them
const DAY_PACE = [1, 1, 1, 1, 1 / 3];
const TOD = [
  [0.0, 0.66, 0xffb89a, 0.5, 0xf0c8c0, 0.16, 12, -0.9],    // dawn
  [0.05, 0.9, 0xffe0b8, 0.25, 0xf4e4d4, 0.08, 30, -0.6],
  [0.12, 1, 0xffffff, 0, 0xffffff, 0, 52, -0.25],           // day
  [0.7, 1, 0xffffff, 0, 0xffffff, 0, 54, 0.3],
  // golden hour: a low sun lights flat ground at a glancing angle, so it shines stronger and warmer
  // to keep the land glowing rather than dim (about three quarters of midday on open ground)
  [0.79, 1.55, 0xffb46a, 0.55, 0xffd6a6, 0.22, 22, 0.75],  // golden hour
  [0.855, 1.1, 0xff9e64, 0.5, 0xf2c2b0, 0.24, 11, 0.95],   // sunset (warm, not muddy)
  [0.895, 0.4, 0x7a8ae8, 0.7, 0x7a8ad8, 0.42, 6, 1.0],     // night (moonlit)
  [0.935, 0.42, 0x94a0f0, 0.55, 0xa0a0e0, 0.36, 7, -1.0],  // before dawn
  [1.0, 0.66, 0xffb89a, 0.5, 0xf0c8c0, 0.16, 12, -0.9],
];
const todCol = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
function timeOfDay(u) {
  let k = 0;
  while (k < TOD.length - 2 && TOD[k + 1][0] <= u) k++;
  const a = TOD[k], b = TOD[k + 1], t = (u - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t);
  const L = (i) => a[i] + (b[i] - a[i]) * s;
  todCol[0].setHex(a[2]).lerp(todCol[1].setHex(b[2]), s);
  todCol[2].setHex(a[4]).lerp(todCol[3].setHex(b[4]), s);
  return { sun: L(1), sunCol: todCol[0], sunAmt: L(3), skyCol: todCol[2], skyAmt: L(5), el: L(6), sweep: L(7) };
}
const LAND_MELT = 7; // tiles over which the land's far edge melts into the haze (atmosphere.js uMelt)
// the animals' sky rim at play zoom (animal-material.js skyRim): a faint outline on the side turned
// from the sun, so an animal reads against the grass; 0 turns it off
const SKY_RIM = 6;
// the melt's colour: how far it leans from the haze toward the ground's bounce light (hemi.groundColor
// x LIFT), and toward the light's own colour in proportion to the hour's warmth (tod.sunAmt)
const MELT_LAND = 0.25, MELT_LAND_LIFT = 1.5, MELT_SUN = 0.8, MELT_NIGHT = 0.45;
// The washes the 2D layer once painted over the whole view, now the light's own tint (haze.uLightTint,
// atmosphere.js): each is the old wash's colour and strength over a mid-tone, turned into a multiplier
// on the diffuse light (washInto). Season: look.tint; the savanna's dry-season glare; the golden hour
// in the sun's colour; and the night, a darker, bluer light (was a navy veil). Tune here.
// water at golden hour: how much sharper (shininess) and stronger (specular) its highlights get; a
// low sun ahead already turns a creek to a bright sheet, so sharper breaks it into glints rather than
// brighter.
const WATER_GLINT = [1.5, 0.15];
// (WASH_SEASON scales the map's look.tint and the glare: as light they read stronger than as a wash)
const WASH_SEASON = 0.6, WASH_GLARE = [236 / 255, 216 / 255, 180 / 255, 0.015], WASH_GOLD = 0.045;
const WASH_NIGHT = [12 / 255, 20 / 255, 44 / 255, 0.12], WASH_NIGHT_REF = 0.35;
// how a wash of colour c (sRGB 0..1) at strength a would shift a surface of brightness ref, as a
// multiplier on its linear light, folded into t (a Color)
function washInto(t, r, g, b, a, ref = 0.5) {
  if (!(a > 0)) return t;
  const m = c => Math.pow(Math.max(0.05, 1 - a + a * c / ref), 2.2);
  t.r *= m(r); t.g *= m(g); t.b *= m(b);
  return t;
}
// The eye-level sky's colours (linear), before the time of day and the weather tint and dim them:
// overhead and at the horizon on a clear day, and the grey of an overcast and a stormy sky.
const SKY_TOP = new THREE.Color(0.15, 0.34, 0.76), SKY_LOW = new THREE.Color(0.6, 0.71, 0.84);
// A clear day under a high sun: the deep blue overhead that air scatters (Rayleigh) and the paler,
// milkier band at the horizon. SKY_BLUE is how far toward them (0..1); a map's look.skyHaze
// (0 dry and clear .. 1 humid) holds the blue back and whitens the horizon.
const SKY_DEEP = new THREE.Color(0.025, 0.12, 0.56), SKY_PALE = new THREE.Color(0.66, 0.75, 0.86), SKY_MILK = new THREE.Color(0.74, 0.78, 0.82);
const SKY_BLUE = 0.7;
const GREY = new THREE.Color(0.5, 0.53, 0.56), STORM = new THREE.Color(0.25, 0.27, 0.3);
const nightFogRGB = [0, 0, 0];
const skyTint = new THREE.Color(), skyGrey = new THREE.Color(), skyTop = new THREE.Color(), skyLow = new THREE.Color();
const NO_MOVE = { fwd: 0, side: 0, turn: 0, run: false };
// Plant regions rebuilt per frame after a day's growth or a new season (see Flora.rebuild): at least
// one, and more while the frame's plant work stays under FLORA_FRAME_MS. Regions are 24 tiles across
// (Flora's chunkSize), so a slow computer's one region a frame stays a short pause (decision 0038).
const FLORA_REGIONS_PER_FRAME = 1, FLORA_FRAME_MS = 4;
// At top speed (SPEEDS[3], 8 game days a second) the day's water and flood redraw at most every
// TOP_WATER_MS rather than every game day (performance review 2026-11-26, item 6): a water rebuild
// costs up to 35 ms on a wet map. Drawing only: the simulation still runs every day. A slower speed,
// a pause or a player's edit catches up at once.
const TOP_WATER_MS = 500;
// a phone or tablet (no mouse)
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;

// The trunks standing close in front of the tracked animal (within 3 tiles, nearest first: x, z,
// radius, the top of the bare trunk), for
// look-through.js: the animal drawn through cover passes behind them. Not the one it clings to.
// Beyond the farm's edge the border forest's trunks count too, read from the sites flora drew
// (flora.treeSites, keyed by canopyTile): without them an animal followed in the old forest beyond
// the fence showed faintly through every trunk in front of it, as if the trees were glass (Cole,
// intro film 2026-11-26: "trees aren't translucent in the game for animals").
const lookFound = [];
function lookTrunks(w, pose, V, flora, border) {
  const out = focus.uLookTrunks.value;
  lookFound.length = 0;
  if (!w?.tree) { for (const v of out) v.set(0, 0, 0, 0); return; }
  const found = lookFound;
  const cx = pose.center.x, cz = pose.center.z, x0 = Math.floor(cx), z0 = Math.floor(cz);
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const x = x0 + dx, z = z0 + dz;
    let t, p, ground, scale;
    if (x < 0 || z < 0 || x >= w.w || z >= w.h) {
      const key = border && flora ? canopyTile(w, border, x, z) : null, site = key == null ? null : flora.treeSites.get(key);
      p = site?.plant != null && w.catalog.plants[site.plant];
      const base = p ? trunkRadius(p) : 0;
      if (!(base > 0)) continue;
      const [tx, ty, tz, sx, sy] = site.transform;
      t = [tx, tz, base * sx]; ground = ty; scale = sy;
    } else {
      t = treeTrunk(w, x, z);
      if (!t) continue;
      p = w.catalog.plants[w.tree[w.idx(x, z)]]; ground = w.heightAt(t[0], t[1]) * LEVEL; scale = t[2] / trunkRadius(p);
    }
    if (pose.trunk && Math.hypot(t[0] - pose.trunk[0], t[1] - pose.trunk[1]) < .01) continue;
    const ox = t[0] - cx, oz = t[1] - cz;
    if (ox * V.x + oz * V.z <= 0) continue; // (behind it)
    // up to where its crown begins (the bare bole; above it, its leaves are cover like any other)
    const shape = TREE_SHAPES[p.look.type] || {};
    const top = ground + treeHeight(p) * scale * (shape.trunkH ?? shape.base ?? .45);
    found.push([ox * ox + oz * oz, t[0], t[1], t[2] * .9, top]); // (a little inside the base: trunks taper)
  }
  found.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < out.length; i++) { const f = found[i]; if (f) out[i].set(f[1], f[2], f[3], f[4]); else out[i].set(0, 0, 0, 0); }
}

export class Renderer {
  constructor(canvas, { preserveDrawingBuffer = false, catalog = activeCatalog } = {}) {
    this.catalog = catalog;
    this.canvas = canvas;
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer });
    this.gl.debug.checkShaderErrors = CHECK_SHADERS;
    // (the frame's triangle and draw counts add up every pass drawn in it, reset at the top of draw:
    // three.js resets them in each render call, so the lens's and tree-card passes after the main
    // view left perf_sample reading 0 triangles and 1-10 draws)
    this.gl.info.autoReset = false;
    // (submit: the gl.render call alone, part of render. The rest of render is getting the frame
    // ready, plants above all, so a slow laptop shows which side of the hand-off holds it up.)
    this.cpuPerf = new FrameCpuStats([...CPU_STAGES, 'submit']);
    this.drawPerf = new FrameCpuStats(DRAW_REPORTED, 'draw');
    this.gapPerf = new FrameGapStats(); // (where a frame's time goes outside the game's work: refreshes missed, idle, a late call)
    this.gpuTimer = new GpuTimer(this.gl.getContext());
    document.addEventListener('visibilitychange', () => {
      if (this.perf) this.perf.last = performance.now(); this.cpuSkipNext = true;
      if (this.cinematic) { this.resWin = null; this.cinematicSlow = 0; }
    });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); // allow the browser and Three.js to restore the context
      this.contextLost = true; this.pacing = null; // (fences go with the old context)
      if (this.quality === 'cinematic') this.stopCinematic('lost');
      this.onContextLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false; this.pacing = null;
      this.perf = null;
      this.cpuPerf.reset(); this.cpuSkipNext = true;
      this.gpuTimer = new GpuTimer(this.gl.getContext()); // (the old timer's queries went with the old context)
      this.flora.impostors?.restore(); // (the baked tree pictures went with it too)
      this.flora.setZoom(this.flora.zoom ?? 1, true);
      this.onContextRestored?.();
      if (this.quality === 'cinematic') this.onCinematic?.(this.cinematicStatus);
    });
    this.gl.setPixelRatio(this.dpr);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.grade = installGrade(this.catalog.definition.look.grade);
    this.gl.toneMapping = THREE.CustomToneMapping;
    this.gl.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    // The scene itself never moves. Recomposing its matrix each frame made three.js recompute every
    // child's world matrix too; now only the children that move (matrixAutoUpdate, the default) do,
    // and the plant meshes, fixed at the origin (plant-view.js atOrigin), are left as they are.
    this.scene.matrixAutoUpdate = false;
    // Haze, for watch mode's eye-level view only (see setEyeLevel). It is always there but pushed out
    // of reach in the usual view, so switching to eye level doesn't recompile every material.
    this.scene.fog = new THREE.Fog(0x9fb2a4, 1e5, 2e5);
    this.eye = new EyeCamera(); this.eyeAgent = null; this.eyeOn = false; this.eyeWalk = false; this.eyeLook = { yaw: 0, pitch: 0 };
    this.eyeSky = new EyeSky(this.scene); this.lightning = new Lightning(this.scene); this.bufSize = new THREE.Vector2();
    this.eyeWx = { storm: 0, snow: 0, near: EYE_FOG_NEAR, far: EYE_FAR };
    // the zoom whose plant models eye level draws: the finest on Balanced and High, the in-between ones
    // on Fast (the finest doubled the triangles there)
    this.eyeDetail = 1.6;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 300);
    this.target = new THREE.Vector3(40, 1, 32);
    this.frame = { x: 0.5, y: 0.5 }; this.frameGoal = { x: 0.5, y: 0.5 }; // (see updateCamera)
    this.az = Math.PI / 4; this.azTarget = this.az;
    this.zoom = 1;
    this.hemi = new THREE.HemisphereLight(0xe4eeff, 0x5f6e3c, 1.25);
    this.sun = new THREE.DirectionalLight(0xfff3dc, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.atlas = buildAtlas(this.catalog);
    this.terrain = new Terrain(this.scene, this.atlas);
    this.footfalls = footfallMesh(this.terrain.noise); this.scene.add(this.footfalls);
    this.waterLife = new WaterLife(this.scene, this.terrain); // (rings, wakes, white water, floating leaves)
    // far crowns as baked cards (decision 0042): quarter-size pictures (about 11 MB of graphics
    // memory instead of 43 per page) on phones, tablets, weak graphics and screens without Retina,
    // where a far crown is under 64 device pixels
    const smallCards = TOUCH || this.dpr <= 1 || weakGpu(this.gpuName());
    this.flora = new Flora(this.scene, { catalog: this.catalog, impostors: smallCards ? { cell: 64, size: 1024 } : {} });
    this.lightingDepth = true;
    this.actors = new Actors(this.scene, this.flora);
    this.actors.fauna.prepare = mesh => this.prepareModel(mesh);
    sharePortraitModels(this.actors.fauna); // (field-guide portraits reuse the models built here)
    this.actors.terrain = this.terrain; // (for the drawn water surface)
    this.seaSurface = new SeaSurface(this.scene);
    this.structMat = withClouds(withSnowTops(withFocusFade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), 1.1));
    this.smoothStructMat = withClouds(withSnowTops(withFocusFade(new THREE.MeshLambertMaterial({ vertexColors: true })), 1.1)); // (Blender-built ones: rounded, not faceted)
    this.structs = new Map();
    this.time = 0;
    this.lastDay = -1; this.lastFlora = 0; this.editDirty = false;
    this._fade = false;
    // 2D overlay
    this.ui = document.createElement('canvas');
    this.ui.id = 'fx';
    this.ui.className = 'ph-no-capture'; // never filmed by session replays (it redraws every frame)
    document.body.insertBefore(this.ui, canvas.nextSibling);
    this.ux = this.ui.getContext('2d');
    this.pollinators = new Pollinators(); this.weatherParticles = [];
    this.valleyMist = new ValleyMist(); // (morning mist in the hollows on calm, clear mornings: 0065)
    this.ambience = new Ambience();
    this.backdrop = new Backdrop(); this.backStops = [[0, 0, 0], [0, 0, 0]];
    this.lightTarget = { sun: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color() };
    this.todClock = DAY_CYCLE * 0.45; // start in the afternoon, so the first evening comes after a couple of minutes
    this.v3 = new THREE.Vector3();
    this.resize();
  }

  // Graphics preferences from the settings menu.
  applySettings(s, retryCinematic = false) {
    if (s.quality === 'cinematic' && s.qualityChosen !== true) s = { ...s, quality: TOUCH ? 'fast' : 'high' };
    const switched = this.quality !== s.quality;
    if (switched && this.quality === 'cinematic') this.stopCinematic();
    const lite = s.quality === 'light', fast = lite || s.quality === 'fast';
    this.quality = s.quality; this.qualityChosen = !!s.qualityChosen;
    this.qualityAt = s.autoQualityAt || 0; this.upFailedAt = s.autoUpFailedAt || 0; // (see autoQuality)
    this.slowHinted = !!s.fastHintAt;
    // (every setting comes through here, the volume sliders included: only a change to the
    // detail or shadows starts the automatic resolution over)
    const gfx = `${s.quality}|${s.shadows}`, fresh = gfx !== this.gfx || retryCinematic;
    this.gfx = gfx;
    if (fresh) { this.sun.castShadow = !lite && !!s.shadows; this.shadowsDropped = false; this.chosenSlow = 0; } // (a new level gets its own minute before the Fast hint)
    // Fast: a smaller shadow map (it's redrawn every frame)
    const shadowRes = fast ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== shadowRes) {
      this.sun.shadow.mapSize.set(shadowRes, shadowRes);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    // Fast on a computer keeps the screen's own sharpness, up to 1.5 pixels a point: at a fixed one
    // pixel a point, a laptop scaled to 125 or 150% (or a Mac's 2x screen) was visibly blurry, and the
    // lighter models and shadows are most of what makes Fast fast. The automatic resolution lowers
    // it only on a computer that is still too slow (and takes the step back if it didn't help).
    // Phones keep one pixel a point.
    const cap = { cinematic: 2, high: 2, balanced: 1.5, fast: TOUCH ? 1 : 1.5, light: 1 }[s.quality] ?? 2;
    this.baseDpr = Math.max(1, Math.min(cap, window.devicePixelRatio || 1));
    // (Fast on a phone: far plant models from its opening zoom, as many device pixels a tile as a
    // 1.5x laptop at 0.5, decision 0022. Computers wait for sharper tree pictures on 1x screens.)
    this.flora.setFarBelow(lite || (fast && TOUCH) ? 0.75 : 0.5, lite ? 0.75 : 0.5);
    // the view adjusts its resolution to keep up (see autoResolution); it starts afresh whenever
    // the settings change
    this.autoRes = true;
    if (fresh) { this.resScale = 1; this.resWin = null; this.roomFor = 0; this.resStart = null; this.peakFps = 0; this.resTried = null; this.resNoGain = false; this.slowN = 0; this.resCeil = null; this.resCeilUntil = 0; this.raisedAt = null; this.raisedFrom = null; }
    this.dpr = this.baseDpr * this.resScale;
    this.gl.setPixelRatio(this.dpr);
    this.windOn = !lite && !!s.wind;
    this.dayCycleOn = s.dayCycle !== false;
    this.actors.decayOn = s.decay !== false;
    this.weatherOn = !!s.weather;
    this.cloudsOn = !!s.weather && !fast; // cloud shadows cost a little on every pixel
    this.light = fast;
    this.terrain.setFast(fast, lite);
    if (this.flora.setLight(fast)) this.floraPending = true;
    this.resize();
    if (this.quality === 'cinematic') {
      this.cinematicSettings = s;
      if (switched || retryCinematic) return this.startCinematic();
      if (this.cinematic) this.configureCinematic(this.cinematic.full);
      return this.cinematicReady;
    }
  }

  // The selected level stays Cinematic even when the picture has fallen back to Sharp.
  // Only selection or a deliberate retry can turn the extras back on (decision 0071).
  loadCinematic() { return import('./cinematic.js'); }
  startCinematic() {
    if (this.contextLost) return this.stopCinematic('lost');
    this.stopCinematic('loading');
    const pending = this.loadCinematic().then(({ Cinematic }) => {
      if (this.cinematicReady !== pending) return; // switched away, lost the context or tried again
      // A slow download can outlast the initial measurement. Keep the normal
      // resolution recovery running if even Sharp already needed help.
      if (this.resScale < 0.999 || this.shadowsDropped) return this.stopCinematic('off');
      this.cinematic = new Cinematic(this);
      this.resWin = null;
      this.configureCinematic(true);
    }).catch(error => {
      if (this.cinematicReady === pending) this.stopCinematic('failed', error);
    });
    return this.cinematicReady = pending;
  }
  configureCinematic(full) {
    try {
      if (this.cinematic.configure(this.cinematicSettings, full)) {
        if (this.flora.setWetStems?.(this.cinematic.groups.plants)) this.floraPending = true;
        this.cinematicSlow = 0;
        this.resWin = null;
        const status = full ? 'full' : 'reduced';
        if (status !== this.cinematicStatus) { this.cinematicStatus = status; this.onCinematic?.(status); }
      }
    } catch (error) { this.stopCinematic('failed', error); }
  }
  stopCinematic(status = null, error = null) {
    this.cinematicReady = null; this.cinematicSlow = 0;
    const active = this.cinematic;
    this.cinematic = null;
    if (active && this.flora.setWetStems?.(false)) this.floraPending = true;
    try { active?.dispose(); } catch (e) { console.error('Cinematic cleanup failed', e); }
    if (error) console.error('Cinematic effects failed', error);
    this.cinematicStatus = status;
    this.onCinematic?.(status);
  }

  // The first frame in two loading steps (main.js), so the bar moves instead of sitting near the end:
  // the land, plants and animals built (a draw that stops short of the shadows and the drawing),
  // then every shader the scene uses compiled at once, in the background where the browser can
  // (KHR_parallel_shader_compile). Drawn without this, the first frame compiled its 20-odd programs
  // one after another, seconds on Windows and Chromebook graphics (docs/posthog-review-2026-11.md).
  // The sun's shadow programs still compile in the first draw (three.js can't warm those).
  prepareFirstFrame(game, ui) {
    const F = this.actors.fauna;
    this.preparing = F.opening = true;
    try { this.draw(game, ui, 0); } finally { this.preparing = F.opening = false; }
    this.perf = null; // (the real first frame starts the frame timing)
  }
  async warmShaders(onProgress = () => {}, limitMs = 30000) {
    const gl = this.gl, t0 = performance.now(), parallel = !!gl.extensions.get('KHR_parallel_shader_compile');
    // Warm both plant programs here so the first selection or snowfall doesn't stall play.
    const programs = new Set();
    const remember = m => {
      const program = gl.properties.get(m).currentProgram;
      if (program) programs.add(program);
    };
    this.compileShown(remember);
    // Each program is finished here, as its first draw would (getUniforms waits for it and reads its
    // uniforms): with the extension once the browser says it's compiled, so they all compile at once;
    // without it one after another, in slices so the bar still moves.
    let left = [...programs];
    while (left.length && !this.contextLost && performance.now() - t0 < limitMs) {
      const slice = performance.now(), waiting = [];
      for (const p of left) {
        if ((parallel && !p.isReady()) || performance.now() - slice > 50) waiting.push(p);
        else p.getUniforms();
      }
      left = waiting;
      onProgress(1 - left.length / programs.size);
      if (left.length) await new Promise(resolve => setTimeout(resolve, parallel ? 30 : 0));
    }
  }
  // Starts compiling the shaders of everything shown (programs already built are reused).
  // Only what is shown: three.js's compile walks hidden things too (eye level's sky, lightning, ...),
  // about ten more programs that would only lengthen the wait. (Its lights still come from the scene.)
  compileShown(remember) {
    const shown = [];
    this.scene.traverseVisible(o => {
      if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) shown.push(o);
    });
    const compile = objects => this.gl.compile({ traverse: f => objects.forEach(f), traverseVisible() {} }, this.camera, this.scene);
    const materials = compile(shown);
    if (!remember) return;
    materials.forEach(remember);
    const plants = shown.filter(o => o.material.setPlainPlant);
    for (const o of plants) o.material.setPlainPlant(true);
    if (plants.length) compile(plants).forEach(remember);
  }

  // Kills' skeletons and their shader, prepared in idle moments (see Actors.warmRemains).
  warmRemains(game) { this.actors.warmRemains(game, this.gl, this.camera, this.scene, () => `${this.gl.shadowMap.enabled}:${this.sun.castShadow}`); }
  // The animals on the farm, finished behind the loading screen (see Actors.readyResidents).
  readyResidents(game, onProgress) { return this.actors.readyResidents(game, onProgress); }
  // Every animal kind's models and shader, prepared in idle moments (see Actors.warmAnimals).
  warmAnimals(game) { this.actors.warmAnimals(game, { ahead: !TOUCH }); }
  // What only eye level draws (its sky, rain and snow, nests), and lightning: hidden until then, so the loading
  // screen leaves their shaders out. Compiled here in the background, one at a time, before anyone looks.
  warmHidden() {
    if (!this.gl.compileAsync) return;
    const waiting = [...this.eyeSky.meshes(), ...this.actors.nests.meshes()], seen = new Set();
    const step = async () => {
      let mesh; do mesh = waiting.shift(); while (mesh && seen.has(mesh.material));
      if (!mesh) return;
      seen.add(mesh.material);
      if (!this.contextLost) await this.gl.compileAsync(mesh, this.camera, this.scene).catch(() => {});
      setTimeout(step, 400);
    };
    void step();
  }
  // One animal model made ready to draw (Fauna.settle): its coat sent to the graphics chip, then its shader
  // compiled with that coat on, in the background where the browser can.
  async prepareModel(mesh) {
    const coat = await mesh.material.userData.coatReady;
    if (this.contextLost) return;
    if (coat?.isTexture) this.gl.initTexture(coat);
    if (this.gl.compileAsync) await this.gl.compileAsync(mesh, this.camera, this.scene);
  }

  // Phones and older laptops vary enormously, so the view sets its own resolution: it steps down
  // while the frame rate is low and creeps back up once there's room again, never above the
  // setting. As a last resort it turns shadows off for the rest of the session.
  // - It waits out the first seconds (loading, the first plant builds) before judging anything.
  // - It reads the slower frames (the 75th-percentile gap over two seconds): a new day's repaint
  //   is one hitch and doesn't count, but a view where most frames drag does, even when the
  //   typical one looks fine.
  // - A phone held to 30 frames a second (low power mode) isn't pushed down for running at 30,
  //   and "room to spare" means close to the fastest it has run, so it can climb back up.
  // - If stepping down doesn't make it any faster, pixels weren't the problem (the processor is):
  //   the steps are undone and it stops trading sharpness for nothing. A descent is judged as a
  //   whole, down to the floor, not step by step: frames come in whole screen refreshes, so held
  //   to 30 the rate jumps 30 -> 20 -> 15 and one 15% step often shows no gain on its own. Judged
  //   per step, slow laptops and Chromebooks undid the first step and never lowered it again
  //   (docs/posthog-review-2026-12.md; tools/auto-resolution-check.mjs).
  // - The second after a change isn't measured (its buffers are reallocated: a long frame).
  // - It never goes below one pixel per screen point on a phone; a computer can go a little
  //   lower (built-in graphics on older laptops) before the shadows go.
  autoResolution() {
    if (!this.autoRes || (this.cinematic && document.hidden)) {
      if (this.cinematic) { this.cinematicSlow = 0; this.resWin = null; }
      return;
    }
    const now = performance.now(), A = this.resWin;
    this.resStart ??= now;
    // a long gap means the game was in the background: start counting afresh (and so after a change)
    if (!A || now - A.last > 3000 || (this.cinematic && now - A.last >= 2000) || now < (this.resQuietUntil ?? 0)) {
      if (this.cinematic) this.cinematicSlow = 0;
      this.resWin = { t0: now, last: now, gaps: [] }; return;
    }
    A.gaps.push(now - A.last); A.last = now;
    if (now - A.t0 < 2000) return;
    this.resWin = { t0: now, last: now, gaps: [] };
    if (now - this.resStart < 6000) return;
    const g = A.gaps.sort((a, b) => a - b), fps = 1000 / Math.max(1, g[Math.floor(g.length * 0.75)]);
    // Give each tier two consecutive bad windows. Keep a steady 30 and never trade
    // sharpness for extra effects. Once they're off the usual protections still apply.
    if (this.cinematic) {
      this.cinematicSlow = fps < 28 ? this.cinematicSlow + 1 : 0;
      if (this.cinematicSlow >= 2) {
        if (this.cinematic.full) this.configureCinematic(false);
        else this.stopCinematic('off');
      }
      return;
    }
    this.peakFps = Math.min(120, Math.max(this.peakFps || 0, fps));
    const min = Math.min(1, (TOUCH ? 1 : 0.7) / this.baseDpr), peak = this.peakFps;
    let sc = this.resScale;
    // (a screen that tops out near 30 is held there: only a real stumble below that counts)
    const slow = fps < (peak > 27 && peak < 35 ? 24 : 26);
    // judge the descent so far against where it started: faster, or no longer slow, keeps it; still
    // as slow steps on down; at the floor and no faster, pixels weren't it: back to the start for good
    const from = this.resTried;
    if (from) {
      if (fps >= from.fps * 1.1 || !slow) this.resTried = null;
      else if (sc > min + 0.005) { this.setRes(Math.max(min, sc * 0.85)); return; }
      else { this.resTried = null; this.resNoGain = true; this.setRes(from.sc); return; }
    }
    this.slowN = slow ? (this.slowN || 0) + 1 : 0;
    // too slow right after a step up: that step was one too far, so go straight back to where it
    // kept up and don't climb past it for two minutes (shaving the ceiling a hair at a time kept it
    // cycling between a slow and a smooth scale every few seconds; kept for good, a laptop plugged
    // back in never got its sharpness back)
    if (now > (this.resCeilUntil ?? 0)) this.resCeil = null;
    if (slow && now - (this.raisedAt ?? -1e9) < 12000 && this.raisedFrom != null) {
      this.resCeil = this.raisedFrom; this.resCeilUntil = now + 120000; this.raisedAt = null; this.slowN = 0;
      this.setRes(this.raisedFrom);
    } else if (slow && this.slowN >= 2 && !this.resNoGain && sc > min + 0.005) {
      this.resTried = { fps, sc }; this.slowN = 0;
      this.setRes(Math.max(min, sc * 0.85));
    } else if (fps >= peak * 0.9 && sc < Math.min(1, this.resCeil ?? 1)) {
      this.roomFor += 2;
      if (this.roomFor >= 6) { this.roomFor = 0; this.raisedAt = now; this.raisedFrom = sc; this.setRes(Math.min(1, this.resCeil ?? 1, sc * 1.12)); }
    } else {
      this.roomFor = 0;
      if (fps < 20 && (sc <= min + 0.005 || this.resNoGain) && this.sun.castShadow) { this.sun.castShadow = false; this.shadowsDropped = true; }
    }
  }
  // On a computer that can't keep up (a few frames a second on many older laptops' built-in
  // graphics), step Detail down to Fast, then Light after a slow minute. Only while the player
  // hasn't chosen a Detail level themselves; it waits out loading, and needs three slow
  // three-second spells in a row, so a busy moment doesn't count.
  // Once the computer has room again (plugged back in, low power mode off, other apps closed),
  // it steps back up one level at a time, Light to Fast to Balanced to Sharp, but rarely:
  // - only after a minute of play in a row near 60 frames a second, at full resolution with
  //   shadows on (a paused game draws faster than a running one, so paused time doesn't count),
  // - and at least three minutes after its last change to Detail, this session or an earlier one.
  //   (The 50-frame bar is what keeps it honest: in PostHog, no computer the game had moved to
  //   Fast held 50 there, so the waits only decide how soon a computer that recovered gets back.)
  // - Each step up is on trial for two minutes: slow spells in that time put it straight back,
  //   and it doesn't try again for a day. (Running slow later in the session, after a step up,
  //   drops it to Fast as usual and counts as a failed try too.)
  // - A frame rate held to 30 (Auto on a laptop running on battery, or the setting) can't show 50, so there room is judged by the work itself: the slower frames' processor work and
  //   the GPU's time both within 16 ms, half the 33 ms a frame has at 30, for the same minute.
  //   Without a GPU timer that can't be judged, so it stays put, except on Apple chips (Safari's
  //   included), where the GPU timer is ignored and the processor's work alone decides: under Chrome it reads 3-9 ms with
  //   nothing drawn, so 10-16 ms where the chip's own work is 5-8 (fps-plan section 8), and a
  //   reading over 16 now and then broke the minute in a row. The two-minute trial still undoes it.
  // - On a screen of 1.5 pixels a point or less Sharp and Balanced draw the same picture, so the
  //   step up from Fast goes straight to Sharp there.
  // - A level the player chose is never changed. But if they chose Sharp or Balanced and it runs
  //   under 20 frames a second for a minute in a row, it says once (ever: settings.fastHintAt)
  //   that Fast would be smoother (onSlowChosen, ui.js). Phones too.
  // (Goal, Cole 2026-11-22: as many players as possible at a sharp 30 frames a second;
  // docs/ideas/2026-11-22-creeks-fps/fps-plan.md.)
  autoQuality(game) {
    if (!this.onQuality) return;
    if (this.qualityChosen ? this.quality === 'light' || this.quality === 'fast' || this.slowHinted || !this.onSlowChosen : TOUCH) return;
    const now = performance.now(), A = this.qWin;
    this.qStart ??= now;
    const timer = this.gpuTimer;
    if (!A || now - A.last > 3000) { this.qSlow = 0; this.qWin = { t0: now, last: now, gaps: [] }; this.qWork = []; if (timer) timer.recent = []; return; }
    A.gaps.push(now - A.last); A.last = now;
    if (now - A.t0 < 3000) return;
    this.qWin = { t0: now, last: now, gaps: [] };
    const work = this.qWork || [], gpu = timer?.ext ? timer.recent : [];
    this.qWork = []; if (timer) timer.recent = [];
    if (now - this.qStart < 8000) return;
    const g = A.gaps.sort((a, b) => a - b), fps = 1000 / Math.max(1, g[Math.floor(g.length * 0.75)]);
    const p75 = v => v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.75)] : null;
    const workMs = p75(work), gpuMs = p75(gpu);
    this.qLast = { work_ms: workMs == null ? null : +workMs.toFixed(1), gpu_ms: gpuMs == null ? null : +gpuMs.toFixed(1) };
    if (this.qualityChosen) {
      this.chosenSlow = fps < 20 ? (this.chosenSlow || 0) + 1 : 0;
      if (this.chosenSlow >= 20) { this.chosenSlow = 0; this.slowHinted = true; this.onSlowChosen(Math.round(fps), this.qLast); }
      return;
    }
    const trial = this.qTrial;
    if (trial) {
      this.qBad = fps < 26 ? (this.qBad || 0) + 1 : 0;
      if (this.qBad >= 3) { this.qTrial = null; this.qBad = 0; this.qStart = null; this.onQuality(trial.from, Math.round(fps), 'undo', this.qLast); }
      else if (now - trial.at > 120000) this.qTrial = null;
      return;
    }
    // Give Fast a full minute of slow play, including time for automatic
    // resolution to settle. Pauses and smooth windows break the streak.
    const onFast = this.quality === 'fast';
    this.qSlow = fps < 20 && this.quality !== 'light' && (!onFast || game?.speed > 0) ? (this.qSlow || 0) + 1 : 0;
    if (this.qSlow >= (onFast ? 20 : 3)) {
      this.qSlow = 0; this.qGood = 0; this.qStart = null;
      this.onQuality(onFast ? 'light' : 'fast', Math.round(fps), this.qRaised ? 'undo' : 'slow', this.qLast);
      return;
    }
    const flat = (window.devicePixelRatio || 1) <= 1.5;
    const up = { light: 'fast', fast: flat ? 'high' : 'balanced', balanced: 'high' }[this.quality];
    const capped = (this.frameCap?.().target_fps ?? 60) <= 30;
    // (held to 30 and keeping up, with both sides of the frame done in half the time it has)
    const apple = /\bApple\b/.test(this.gpuName() || '');
    const roomy = fps >= 50 || (capped && fps >= 27 && workMs != null && workMs <= 16 && (apple || (gpuMs != null && gpuMs <= 16)));
    const room = up && game?.speed > 0 && roomy && this.resScale >= 0.999 && !this.shadowsDropped;
    this.qGood = room ? (this.qGood || 0) + 1 : 0;
    const wall = Date.now();
    if (this.qGood >= 20 && wall - (this.qualityAt || 0) >= 180000 && wall - (this.upFailedAt || 0) >= 86400000) {
      this.qGood = 0; this.qStart = null;
      this.qTrial = { from: this.quality, at: now };
      this.qRaised = true;
      this.onQuality(up, Math.round(fps), 'room', { ...this.qLast, capped, base_dpr: window.devicePixelRatio || 1, ...(capped && apple ? { gpu_ignored: true } : null) });
    }
  }
  setRes(sc) {
    this.resQuietUntil = performance.now() + 1000; // (see autoResolution)
    this.resScale = sc; this.dpr = this.baseDpr * sc;
    this.gl.setPixelRatio(this.dpr); this.resize();
  }

  // Dissolve cover between the camera and the selected animal, easing in and out.
  updateFocus(game, dt) {
    const sel = this.eyeOn ? this.eyeAgent : game.selectedAgent, st = sel && this.actors.pose.get(sel.id);
    const pose = st?.visible ? st : null, ft = !pose && this.focusTile;
    // at eye level the line of sight runs from the animal back to the eye: the grass and leaves along
    // it, close in front of the lens, part the same way
    if (this.eyeOn && pose) focus.uViewDir.value.copy(this.eye.pos).sub(pose.center).normalize();
    else this.camera.getWorldDirection(focus.uViewDir.value).negate();
    focus.uCamUp.value.setFromMatrixColumn((this.eyeOn ? this.eye.camera : this.camera).matrixWorld, 1).normalize();
    const amt = focus.uFocusAmt;
    amt.value += ((pose || ft ? 1 : 0) - amt.value) * Math.min(1, dt * 7);
    if (pose) {
      // stay right on the animal (easing behind it, the gap trailed a walking animal: a mushroom it
      // had passed went on being opened), and hold one size for it: climbing between trees of
      // different heights or switching animals glides the size rather than jumping it
      const e = this.focusFor === sel.id ? Math.min(1, dt * 10) : 1;
      this.focusFor = sel.id;
      focus.uFocus.value.copy(pose.center);
      // how much wider than the animal the gap through cover nearer the camera grows (Cole: it was
      // too wide; it was 0.85 to 1.45 tiles whatever the animal)
      let radius = pose.branch ? clamp(.05 + pose.h * .3, .06, .25) : clamp(.05 + pose.h * .35, .06, .3);
      let span = 0, body = 0, reach = 0;
      let bottom = -Math.max(pose.h, pose.foot || 0) * .6, back = -.08 * radius, front = .08 * radius, top = pose.center.y + Math.max(pose.h, .12) * .5;
      const invD = this.eyeOn ? 1 / Math.max(0.05, this.eye.pos.distanceTo(pose.center)) : 0;
      const V = focus.uViewDir.value, U = focus.uCamUp.value;
      if (pose.revealBounds && pose.revealMatrix) {
        // A downhill body can sit below its foot plane. Protect only leaves
        // below its projected silhouette, and clear cover through its full
        // depth rather than stopping at the centre of the animal.
        const point = this.focusCorner ||= new THREE.Vector3(), bounds = pose.revealBounds;
        top = -Infinity;
        for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
          point.set(x, y, z).applyMatrix4(pose.revealMatrix);
          top = Math.max(top, point.y);
          point.sub(focus.uFocus.value);
          const along = point.dot(V), height = point.dot(U);
          bottom = Math.min(bottom, height - .025); back = Math.min(back, along - .025); front = Math.max(front, along + .025);
          if (pose.branch) span = Math.max(span, Math.sqrt(Math.max(0, point.lengthSq() - along * along)));
          body = Math.max(body, Math.sqrt(Math.max(0, point.lengthSq() - along * along)) / Math.max(.05, 1 - along * invD));
          reach = Math.max(reach, point.length());
        }
      }
      if (!body) body = reach = Math.max(pose.h, pose.foot || 0, .12) * .6;
      // the meal it holds or eats (a hawk's fish on a branch, a snake's catch: drawCatch in
      // actors-common.js) is part of it for the lens: without this the bird showed through the
      // leaves eating nothing (Cole, 2026-11-22)
      const meal = pose.meal;
      if (meal?.r > 0) {
        const point = this.focusCorner ||= new THREE.Vector3(), r = meal.r;
        point.set(meal.x, meal.y, meal.z).sub(focus.uFocus.value);
        const along = point.dot(V), height = point.dot(U), across = Math.sqrt(Math.max(0, point.lengthSq() - along * along));
        bottom = Math.min(bottom, height - r - .025); back = Math.min(back, along - r - .025); front = Math.max(front, along + r + .025);
        body = Math.max(body, (across + r) / Math.max(.05, 1 - along * invD));
        reach = Math.max(reach, point.length() + r);
      }
      // the gap's core: the body's outline across the screen (its box's corners, a little inside them,
      // which a body rarely fills); and how far in front of it cover is seen through rather than
      // opened (look-through.js): its own size and a little more
      focus.uFocusBodyR.value += (body * .85 + .03 - focus.uFocusBodyR.value) * e;
      focus.uLookNear.value += (reach * 1.2 + .15 - focus.uLookNear.value) * e;
      if (this.eyeOn) radius = clamp(this.eye.size * .5, 0.06, 0.25); // (close to the lens, a narrower gap does)
      focus.uFocusR.value += (radius - focus.uFocusR.value) * e; // keep foliage around a climber's supporting limbs
      focus.uFocusBottom.value = bottom; focus.uFocusBack.value = back;
      focus.uFocusFoot.value = pose.y;
      focus.uFocusHalfW.value = Math.max(pose.h * 0.55, (pose.foot || 0) * 0.55, span);
      focus.uFocusFront.value = Math.max(front, focus.uFocusHalfW.value); // (its depth, or half its size across if more)
      focus.uFocusInvD.value = invD;
      // at eye level cover is seen through, faintly, over most of the way back to the eye, and only
      // what is near the lens opens: a gap cut through a bush a little in front of the animal showed
      // it, and any animal beside it, whole, as if in front of the leaves (Cole, 2026-11-14). (At
      // most 2.5 tiles: look-through.js knows the trunks within 3 tiles of it.)
      const see = invD ? Math.max(focus.uLookNear.value, Math.min(2.5, .75 * (1 / invD - focus.uFocusFront.value))) : focus.uLookNear.value;
      focus.uLookD.value += (see - focus.uLookD.value) * e;
      // (the creek, river or pond surface over it while the eye is above that, in every view (watch
      // mode's follow shot from above too): look-through.js leaves what's under it to the water. Never
      // the reef's sea, where the lens shows fish through coral. Nor an animal wholly under the
      // surface, a fish or a diver: it is seen faintly through the water, as through leaves (Cole,
      // 2026-11-27: a followed fish was lost in the Amazon's murky river). Only one that breaks the
      // surface keeps its underwater part to the water, or it looked to swim on top.)
      const water = this.terrain && this.seaY == null ? this.terrain.waterAt?.(sel.x, sel.y) : NaN;
      const eyeY = this.eyeOn ? this.eye.pos.y : this.camera.position.y;
      // (wholly under: its box's top below the surface, by a hair (a piranha swims barely under it);
      // and it must stay on the new side for a moment before the lens turns, easing, so a fish at the
      // surface or a boto coming up to breathe doesn't flicker)
      const wet = Number.isFinite(water) && eyeY > water;
      const under = wet && top < water - pose.h * .03;
      this.lookUnderT = under === this.lookUnder ? 0 : (this.lookUnderT || 0) + dt;
      const switched = this.focusFor !== this.lookUnderFor; // (a new animal: no hold, no easing)
      if (switched || this.lookUnderT > .4) { this.lookUnder = under; this.lookUnderT = 0; this.lookUnderFor = this.focusFor; }
      focus.uLookUnder.value = switched ? +this.lookUnder : focus.uLookUnder.value + ((this.lookUnder ? 1 : 0) - focus.uLookUnder.value) * Math.min(1, dt * 4);
      focus.uLookWater.value = wet ? water : -1e9;
      if (pose.trunk) focus.uFocusTrunk.value.set(pose.trunk[0], pose.trunk[1], pose.trunk[2]); else focus.uFocusTrunk.value.z = -1;
      lookTrunks(this.world, pose, V, this.flora, game.border);
    } else if (ft) { // (a spot on the ground, not an animal: a moment about a plant)
      focus.uFocus.value.set(ft.x, this.world.heightAt(ft.x, ft.y) * LEVEL + 0.35, ft.y);
      focus.uFocusR.value = 1.3;
      focus.uFocusFoot.value = focus.uFocus.value.y - 0.35; focus.uFocusHalfW.value = 0.3;
      focus.uFocusBottom.value = -.3; focus.uFocusBack.value = -.08 * focus.uFocusR.value; focus.uFocusFront.value = .3;
      focus.uFocusBodyR.value = .3; focus.uLookD.value = focus.uLookNear.value = .3;
      focus.uFocusTrunk.value.z = -1;
      focus.uFocusInvD.value = 0;
      focus.uLookWater.value = -1e9; focus.uLookUnder.value = 0;
    }
  }

  get fadeTrees() { return this._fade; }
  set fadeTrees(v) { this._fade = v; this.flora.setFade(v); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.vw = w; this.vh = h;
    this.gl.setSize(w, h, false); // (the CSS in styles.css stretches both canvases over the window)
    this.ui.width = Math.floor(w * this.dpr); this.ui.height = Math.floor(h * this.dpr);
    this.ambience?.resize(w, h);
    this.updateCamera();
  }

  // ------------------------------------------------------------------ camera
  get ppu() { return BASE_PPU * this.zoom; }
  viewDir() { return new THREE.Vector3(Math.sin(this.az) * Math.cos(EL), Math.sin(EL), Math.cos(this.az) * Math.cos(EL)); }
  right() { return new THREE.Vector3(Math.cos(this.az), 0, -Math.sin(this.az)); }
  forward() { return new THREE.Vector3(-Math.sin(this.az), 0, -Math.cos(this.az)); }

  updateCamera() {
    const c = this.camera, hw = this.vw / 2 / this.ppu, hh = this.vh / 2 / this.ppu;
    // the camera's target sits at this point on screen (the middle, unless a keystone moment's
    // title card needs the subject framed beside it): fractions of the width and height from top-left
    const fr = this.frame;
    c.left = -fr.x * 2 * hw; c.right = (1 - fr.x) * 2 * hw; c.top = fr.y * 2 * hh; c.bottom = -(1 - fr.y) * 2 * hh;
    c.position.copy(this.target).addScaledVector(this.viewDir(), 120);
    c.up.set(0, 1, 0);
    c.lookAt(this.target);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    // keep the shadow map fitted to what's on screen
    this.fitShadow(Math.max(hw, hh) * (1.35 + 2 * Math.max(Math.abs(fr.x - 0.5), Math.abs(fr.y - 0.5))) + 3);
  }
  // The sun's shadow box: s scene units either side of the camera's target.
  fitShadow(s) {
    const sc = this.sun.shadow.camera;
    sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 160;
    sc.updateProjectionMatrix();
    this.sun.position.copy(this.target).add(this.sunOffset || new THREE.Vector3(-30, 55, 20));
    this.sun.target.position.copy(this.target);
    this.sun.target.updateMatrixWorld();
  }

  clampCam() {
    if (!this.world) return;
    const w = this.world;
    this.target.x = clamp(this.target.x, -BORDER + 4, w.w + BORDER - 4);
    this.target.z = clamp(this.target.z, -BORDER + 4, w.h + BORDER - 4);
    this.target.y = w.heightAt(clamp(this.target.x, 0, w.w), clamp(this.target.z, 0, w.h)) * LEVEL;
  }
  centerOn(tx, ty, height = null) {
    this.target.x = tx; this.target.z = ty; this.clampCam();
    if (height != null) this.target.y = height;
    this.animalCentered = height != null;
    this.updateCamera();
  }
  centerOnAnimal(a) {
    this.fly = null; this.zoomGoal = null; this.followGlide = null;
    this.followAgent = a;
    this.followPoseId = null; if (this.followH) this.followH.y = null;
    const pose = this.actors.pose.get(a.id);
    if (pose?.visible) { this.centerOn(pose.center.x, pose.center.z, pose.center.y); this.followPoseId = a.id; }
    else this.centerOn(a.x, a.y); // next draw computes its fresh pose, even if offscreen
  }
  // Start following a clicked animal: glide over to it rather than jump, keeping the zoom.
  glideToAnimal(a) {
    this.fly = null;
    this.followGlide = { id: a.id, t: 0 };
  }
  // Keep a carcass in view: a followed animal that was killed (Input.trackFollow), eased over from
  // where its body was standing.
  followCarcass(c, dt) {
    if (this.eyeOn) return;
    this.fly = null; this.followGlide = null;
    const w = this.world, ground = w.heightAt(clamp(c.x, 0, w.w), clamp(c.y, 0, w.h)) * LEVEL;
    easeAnimalTarget(this.target, (this.carcassAt ||= new THREE.Vector3()).set(c.x, ground, c.y), dt);
    this.animalCentered = true; this.updateCamera();
  }
  updateAnimalCamera(dt = 1 / 60) {
    const pose = this.followAgent && this.actors.pose.get(this.followAgent.id);
    if (!pose?.visible) return;
    const glide = this.followGlide, fh = this.followH ||= { y: null, vy: 0 };
    if (glide && glide.id !== this.followAgent.id) this.followGlide = null;
    else if (glide) {
      glide.t += dt;
      this.target.lerp(pose.center, Math.min(1, dt * 7));
      this.animalCentered = true; this.updateCamera();
      if (glide.t > 0.8 || this.target.distanceToSquared(pose.center) < 1e-4) this.followGlide = null;
      this.followPoseId = this.followAgent.id;
      fh.y = this.target.y; fh.vy = 0;
      return;
    }
    if (pose.branchPoint && this.followPoseId === this.followAgent.id) {
      easeAnimalTarget(this.target, pose.center, dt);
      this.animalCentered = true; this.updateCamera();
      fh.y = this.target.y; fh.vy = 0;
    } else {
      // (across and along the ground it stays right on the animal; its height is eased, so a fish
      // nosing over the reef or a bird's small corrections don't jog the view: followHeight)
      // (and a new animal, or one that's jumped a tile or more since the last frame, say back on
      // screen somewhere else, is centred outright)
      const c = pose.center;
      if (this.followPoseId !== this.followAgent.id || !(Math.abs(c.x - fh.x) < 1 && Math.abs(c.z - fh.z) < 1)) fh.y = null;
      fh.x = c.x; fh.z = c.z;
      this.centerOn(c.x, c.z, followHeight(fh, c.y, dt));
    }
    this.followPoseId = this.followAgent.id;
  }
  groundCamera() {
    if (!this.animalCentered) return;
    // Return the target to the terrain along the same line of sight. Moving
    // away from a canopy animal must not jump the whole view down to its tile.
    const p = this.screenToTile(this.frame.x * this.vw, this.frame.y * this.vh);
    this.target.set(p.fx, this.heightAtScene(p.fx, p.fy), p.fy);
    this.animalCentered = false;
    this.updateCamera();
  }
  resetView() {
    const v = this.catalog.definition.startView;
    this.zoom = v?.zoom ?? 0.62; this.az = this.azTarget = v?.az ?? Math.PI / 4;
    this.centerOn(v ? v.x : this.world ? this.world.w * 0.36 : 44, v ? v.y : this.world ? this.world.h * 0.42 : 38);
  }
  panBy(dx, dy) {
    this.groundCamera();
    const u = 1 / this.ppu;
    this.target.addScaledVector(this.right(), -dx * u);
    this.target.addScaledVector(this.forward(), dy * u / Math.sin(EL));
    this.clampCam(); this.updateCamera();
  }
  groundPoint(sx, sy) {
    const r = this.ray(sx, sy);
    const t = (this.target.y - r.o.y) / r.d.y;
    return r.o.clone().addScaledVector(r.d, t);
  }
  // smooth: glide there over a few frames (mouse wheel); otherwise jump (pinch, keys)
  zoomAt(sx, sy, f, smooth = false) {
    if (smooth) {
      const from = this.zoomGoal != null && this.zoomSet === this.zoom ? this.zoomGoal : this.zoom;
      this.zoomGoal = clamp(from * f, 0.16, 4.5); this.zoomAnchor = [sx, sy]; this.zoomSet = this.zoom;
      return;
    }
    this.zoomGoal = null;
    this.groundCamera();
    const before = this.groundPoint(sx, sy);
    this.zoom = clamp(this.zoom * f, 0.16, 4.5);
    this.updateCamera();
    const after = this.groundPoint(sx, sy);
    this.target.x += before.x - after.x; this.target.z += before.z - after.z;
    this.clampCam(); this.updateCamera();
  }
  // Two fingers twisted: the view turns by `rad` round the ground between them, which stays put.
  twistAt(sx, sy, rad) {
    this.groundCamera();
    const before = this.groundPoint(sx, sy);
    this.az = this.azTarget = this.az + rad;
    this.updateCamera();
    const after = this.groundPoint(sx, sy);
    this.target.x += before.x - after.x; this.target.z += before.z - after.z;
    this.clampCam(); this.updateCamera();
  }
  rotate(dir, degrees = 90) { this.azTarget += dir * degrees * Math.PI / 180; }
  // Glide the camera to a spot and zoom (for keystone moments), easing in and out. Watch mode may
  // come in closer than the wheel goes (maxZoom), so a squirrel isn't a speck.
  flyTo(x, y, zoom, dur = 2.2, maxZoom = 4.5) {
    this.groundCamera();
    this.zoomGoal = null;
    this.fly = { x0: this.target.x, z0: this.target.z, x1: x, z1: y, zoom0: this.zoom, zoom1: clamp(zoom, 0.16, maxZoom), t: 0, last: null, dur };
  }

  // The first visit's film fades into the farm: open framed as the film's last frame was (`scale`:
  // the film's tile size over the game's, ui/intro.js filmScale), hold through the fade, then glide
  // to the start zoom. Same spot, only the zoom moves.
  openFromFilm(scale, holdMs = 0) {
    const zoom = this.zoom;
    if (!(Math.abs(scale - 1) > 0.02)) return;
    this.zoom = clamp(zoom * scale, 0.16, 4.5); this.updateCamera();
    this.flyTo(this.target.x, this.target.z, zoom, 2);
    this.fly.t = -holdMs / 1000;
  }

  // Watch mode's eye-level view (eye-camera.js): ride along low behind an animal, or null to go
  // back to the usual view. The usual camera is left where it was, so leaving puts the view back.
  setEyeLevel(agent) {
    this.eyeAgent = agent || null; this.eyeWalk = false;
    if (!agent) { this.eyeOn = false; this.eye.reset(); this.updateCamera(); }
  }
  // Leave the animal and walk about at eye level from where the eye is (WASD in watch mode).
  // eyeMove ({ fwd, side, turn, run }) is set by Input each frame; eyeLook gathers drags to look round
  // (and, while following, to swing round the animal, with eyeOrbit for Q / E).
  walkEye() {
    if (!this.eyeOn) return false;
    this.eyeAgent = null; this.eyeWalk = true;
    return true;
  }
  updateEye(dt, game) {
    const a = this.eyeAgent;
    const seaY = this.seaY, aspect = this.vw / Math.max(1, this.vh), ground = (x, z) => this.heightAtScene(x, z);
    if (this.eyeWalk) {
      const w = this.world, L = this.eyeLook;
      this.eye.walk(this.eyeMove || NO_MOVE, L, aspect, dt, ground, seaY, (x, z) => ({ x: clamp(x, 0.5, w.w - 0.5), z: clamp(z, 0.5, w.h - 0.5) }));
      L.yaw = 0; L.pitch = 0;
      this.eyeOn = true;
    } else {
      // following: a drag or Q / E (eyeOrbit, -1..1 from Input) swings the eye round the animal
      const L = this.eyeLook, turn = (this.eyeOrbit || 0) * 1.7 * dt;
      if (L.yaw || L.pitch || turn) this.eyeOrbitAt = this.time;
      this.eyeOn = !!a && this.eye.update(this.actors.pose.get(a.id), a.id, aspect, dt, ground, seaY, { yaw: L.yaw + turn, pitch: L.pitch },
        (x, z, r) => this.actors.bodiesNear(a.id, x, z, r));
      L.yaw = 0; L.pitch = 0;
    }
    const fog = this.scene.fog;
    if (!this.eyeOn) { fog.near = 1e5; fog.far = 2e5; this.scene.background = null; this.eyeSky.hide(); return; }
    if (seaY != null && this.eye.under) {
      // Under the sea: no sky, only the water. It closes in far sooner than air (a clear reef
      // shows a few dozen metres), so near fish stand out and far ones fade into the blue-green.
      // Its colour is what the water scatters back at the eye's depth (the seabed's own veil in
      // atmosphere.js), so the land, the surface overhead and the background all meet in it.
      const d = seaY - this.eye.pos.y, sh = sea.uSeaShallow.value, dp = sea.uSeaDeep.value, L = sea.uSeaLight.value, m = sea.uSeaMurk.value * 0.7;
      const t = clamp(d * 0.3, 0, 1), mix = (i, murk) => ((sh[i] + (dp[i] - sh[i]) * t) * (1 - m) + murk * m) * L[i];
      fog.color.setRGB(mix(0, 0.26), mix(1, 0.36), mix(2, 0.26));
      fog.near = 0.5 * (1 - m); fog.far = (WATER_FAR - 1) * (1 - 0.55 * m); // (a flood plume clouds it right in)
      this.scene.background = fog.color;
      this.eyeSky.hide();
    } else this.updateSky(dt, game);
    // the shadow map covers the near ground ahead, out to where the haze thickens
    const e = this.eye;
    this.target.set(e.pos.x + e.forward.x * 7, 0, e.pos.z + e.forward.z * 7);
    this.target.y = this.heightAtScene(this.target.x, this.target.z);
    this.fitShadow(13);
  }

  // The eye-level sky (eye-sky.js), and the haze that melts the land into it: blue on a clear day,
  // grey and closer in when it's overcast, closer still and darker in rain and snow, misty at dawn.
  updateSky(dt, game) {
    const wx = game.weather, W = this.eyeWx, k = Math.min(1, dt * 0.5), tod = this.tod, night = this.night;
    const weatherOn = this.weatherOn !== false;
    W.storm += ((wx === 'rain' ? 1 : wx === 'snow' ? 0.55 : 0) - W.storm) * k;
    W.snow += ((wx === 'snow' && weatherOn ? 1 : 0) - W.snow) * Math.min(1, dt * 1.5);
    const near = (wx === 'rain' ? 3 : wx === 'snow' ? 2 : wx === 'cloud' ? 10 : EYE_FOG_NEAR) * (1 - 0.5 * this.dawn);
    const far = Math.min(wx === 'rain' ? 22 : wx === 'snow' ? 18 : wx === 'cloud' ? 31 : EYE_FAR, EYE_FAR - 8 * this.dawn);
    W.near += (near - W.near) * k; W.far += (far - W.far) * k;
    const fog = this.scene.fog;
    fog.near = W.near; fog.far = W.far;
    // the colours: the clear sky tinted by the light's colour (warm at dusk, blue by moonlight) and
    // dimmed toward night, then greyed by cloud
    const cover = sky.uCloudCover.value, grey = clamp((cover - 0.3) / 0.38, 0, 1);
    const light = (0.3 + 0.7 * Math.min(1, tod.sun)) * (1 - 0.82 * night) * (1 - 0.35 * W.storm);
    skyTint.copy(this.hemi.color).lerp(tod.skyCol, 0.5);
    skyGrey.copy(GREY).lerp(STORM, W.storm);
    // (only a clear day with the sun well up: dawn, dusk, night, cloudy days and storms get exactly
    // the colours they had, since clear is 0 for them)
    const haze = game.catalog.definition.look.skyHaze ?? 0.3, blue = this.skyBlue ?? SKY_BLUE;
    const clear = clamp(1 - 1.7 * grey, 0, 1) * (1 - W.storm) * (1 - night) * clamp((tod.el - 24) / 20, 0, 1), clearDay = clear * blue;
    skyLow.copy(SKY_LOW).lerp(SKY_PALE, clearDay).lerp(SKY_MILK, clearDay * haze * 0.6);
    skyTop.copy(SKY_TOP).lerp(SKY_DEEP, clearDay * (1 - 0.55 * haze));
    const horizon = fog.color.copy(skyLow).multiply(skyTint).lerp(skyGrey, grey).multiplyScalar(light);
    // (a low sun warms the haze a little all round, as the sky's glow by the sun does)
    horizon.lerp(this.sun.color, 0.18 * clamp((30 - tod.el) / 20, 0, 1) * (1 - grey));
    const zenith = this.skyTop || (this.skyTop = new THREE.Color());
    zenith.copy(skyTop).multiply(skyTint).lerp(skyGrey, grey * 0.9).multiplyScalar(light * (1 - 0.5 * night));
    this.scene.background = horizon;
    const sunDir = this.skySun || (this.skySun = new THREE.Vector3());
    sunDir.copy(this.sunOffset).normalize();
    const cam = this.eye.camera;
    this.eyeSky.update({
      cam, forward: this.eye.forward, t: this.time, dt, horizon, zenith, clear, sunDir, sunCol: this.sun.color,
      sunLight: clamp(this.sun.intensity / 2.6, 0, 1.4), sunUp: clamp(tod.el / 54, 0, 1), night, cover, storm: W.storm,
      rain: this.terrain.rain.value, snow: W.snow, flash: this.lightning.flash, lat: game.catalog.definition.lat,
      px: perspectiveScale(cam, this.vh) * this.dpr,
    });
    // At night the sky darkens considerably in tone mapping. Three adds fog afterwards.
    // Match the graded sky or far trees stand out as pale grey cutouts against it.
    if (night > 0) {
      const rgb = screenColor(horizon, this.grade, this.gl.toneMappingExposure, nightFogRGB);
      skyLow.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
      fog.color.lerp(skyLow, night);
    }
  }

  // Lightning (lightning.js): some rain days are thunderstorms (the same ones all day). A bolt lands
  // somewhere on screen in the usual view, or out ahead at eye level, and the view flashes.
  updateLightning(dt, game) {
    const storm = game.weather === 'rain' && this.weatherOn !== false && this.seaY == null && hash2(game.day, 7, 3) < 0.45;
    const place = () => {
      if (this.eyeOn) {
        const e = this.eye, ang = Math.atan2(e.forward.z, e.forward.x) + (Math.random() - 0.5) * THREE.MathUtils.degToRad(e.camera.fov * e.camera.aspect * 0.8);
        const d = 7 + Math.random() * 19, x = e.pos.x + Math.cos(ang) * d, z = e.pos.z + Math.sin(ang) * d;
        return { x, y: this.heightAtScene(x, z), z };
      }
      // (from above the top of the screen: a tile of height is ppu·cos(EL) pixels up the screen)
      const sy = this.vh * (0.35 + Math.random() * 0.55), p = this.screenToTile(this.vw * (0.15 + Math.random() * 0.7), sy);
      return { x: p.fx, y: this.heightAtScene(p.fx, p.fy), z: p.fy, top: clamp(sy / (this.ppu * Math.cos(EL)) * 1.15 + 1, 6, 80) };
    };
    const L = this.lightning;
    L.storm = storm;
    if (!storm && L.age > 1) { L.mesh.visible = false; L.flash = 0; this.gl.toneMappingExposure = 1; return; }
    L.pxScale = this.dpr;
    this.gl.getDrawingBufferSize(this.bufSize);
    const flash = L.update(dt, storm, place, this.bufSize.x, this.bufSize.y);
    this.gl.toneMappingExposure = 1 + flash * (this.eyeOn ? 0.7 : 0.45);
  }

  // Ray from a screen point into the scene.
  ray(sx, sy) {
    const nx = (sx / this.vw) * 2 - 1, ny = -(sy / this.vh) * 2 + 1;
    const c = this.camera;
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion);
    const d = this.viewDir();
    const ox = c.left + (nx + 1) / 2 * (c.right - c.left), oy = c.bottom + (ny + 1) / 2 * (c.top - c.bottom);
    const o = this.target.clone().addScaledVector(camRight, ox).addScaledVector(camUp, oy).addScaledVector(d, 40);
    return { o, d: d.clone().negate() };
  }
  heightAtScene(x, z) {
    const w = this.world;
    return w.heightAt(clamp(x, -BORDER, w.w + BORDER - 0.001), clamp(z, -BORDER, w.h + BORDER - 0.001)) * LEVEL;
  }
  // the sea surface's height on an underwater map (null elsewhere)
  get seaY() { return this.catalog.definition.look.underwater ? this.catalog.definition.look.underwater.level * LEVEL : null; }
  // Where a screen point lands on the terrain, in tile coordinates. floor: a level the ray stops
  // at even over lower ground (the sea surface, for buoys that float on it).
  screenToTile(sx, sy, floor = null) {
    const { o, d } = this.ray(sx, sy);
    const hit = (x, z) => (floor == null ? this.heightAtScene(x, z) : Math.max(floor, this.heightAtScene(x, z)));
    let t = 0, prev = 0;
    for (; t < 90; t += 0.12) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= hit(x, z)) break;
      prev = t;
    }
    let a = prev, b = t;
    for (let k = 0; k < 10; k++) {
      const m = (a + b) / 2, x = o.x + d.x * m, y = o.y + d.y * m, z = o.z + d.z * m;
      if (y <= hit(x, z)) b = m; else a = m;
    }
    const fx = o.x + d.x * b, fy = o.z + d.z * b;
    return { x: Math.floor(fx), y: Math.floor(fy), fx, fy };
  }
  project(x, y, z) {
    this.v3.set(x, y, z).project(this.camera);
    return { x: (this.v3.x + 1) / 2 * this.vw, y: (1 - this.v3.y) / 2 * this.vh };
  }
  // Inspect only. A tap high on a sapling often lands a tile behind its roots
  // on the terrain. Test the actual wood and leaves up to that terrain hit.
  pickTree(sx, sy, ground) {
    const w = this.world, { o, d } = this.ray(sx, sy);
    const end = new THREE.Vector3(ground.fx, this.heightAtScene(ground.fx, ground.fy), ground.fy);
    const ray = new THREE.Raycaster(o, d, 0, o.distanceTo(end));
    // At the map's fixed 34° angle, the last 16 tiles cover nine tiles
    // of height. Allow three more to either side for spreading crowns.
    const start = end.clone().addScaledVector(d, -16);
    const minX = Math.max(0, Math.floor(Math.min(start.x, end.x)) - 3);
    const minZ = Math.max(0, Math.floor(Math.min(start.z, end.z)) - 3);
    const maxX = Math.min(w.w - 1, Math.floor(Math.max(start.x, end.x)) + 3);
    const maxZ = Math.min(w.h - 1, Math.floor(Math.max(start.z, end.z)) + 3);
    let best = null;
    const hits = [];
    for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
      const i = w.idx(x, z);
      if (!w.tree[i]) continue;
      const site = this.flora.treeSites.get(i);
      if (site?.plant !== w.tree[i]) continue;
      // Reuse one unrendered mesh. Preparing the site would also build climbing contacts.
      const mesh = this.treeProbe ??= new THREE.Mesh(site.geo);
      const [tx, ty, tz, ax, ay, az, turn, leanX = 0, leanZ = 0] = site.transform;
      mesh.position.set(tx, ty, tz);
      mesh.rotation.set(leanX, turn, leanZ);
      mesh.scale.set(ax, ay, az);
      mesh.updateMatrixWorld();
      mesh.geometry = site.geo;
      mesh.raycast(ray, hits);
      if (site.crown) { mesh.geometry = site.crown.geo; mesh.raycast(ray, hits); }
      for (const hit of hits) if (hit.distance < ray.far) { ray.far = hit.distance; best = i; }
      hits.length = 0;
    }
    return best;
  }
  // The animal under a click. Each one can be clicked anywhere over its body as drawn (a manta's
  // wingtips, not just its middle), and a small one anywhere within `radius` pixels of its centre;
  // of several in reach, the one whose centre is nearest the pointer wins.
  // At eye level (watch mode) it looks through the eye's camera, where size shrinks with distance.
  pickAgent(game, sx, sy, radius = 34) {
    let best = null, bd = Infinity;
    const all = game.wildlife.viewAgents, ppu = this.ppu || 0, eye = this.eyeOn && this.eye.camera, v = this.v3;
    for (const a of all) {
      const s = this.actors.pose.get(a.id);
      if (!s?.visible) continue;
      let p, k = ppu;
      if (eye) {
        v.set(s.center.x, s.center.y, s.center.z).project(eye);
        if (v.z > 1) continue; // (behind the eye)
        p = { x: (v.x + 1) / 2 * this.vw, y: (1 - v.y) / 2 * this.vh };
        k = this.vh / (2 * Math.tan(eye.fov * Math.PI / 360) * Math.max(0.1, eye.position.distanceTo(s.center)));
      } else p = this.project(s.center.x, s.center.y, s.center.z);
      const d = (p.x - sx) ** 2 + (p.y - sy) ** 2;
      const reach = Math.max(radius, 0.55 * Math.max(s.foot || 0, s.h || 0) * k);
      if (d < reach * reach && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  // The four corners of the view on the ground, for the minimap.
  viewportPolygon() {
    return [[0, 0], [this.vw, 0], [this.vw, this.vh], [0, this.vh]].map(([x, y]) => { const p = this.groundPoint(x, y); return [p.x, p.z]; });
  }
  // An edited tile (from a brush or undo): only that patch of ground is repainted. With no tile,
  // the whole map is (after a stroke, when its effect on shade and moisture has spread).
  markTileDirty(x, y) {
    this.editDirty = true; this.floraEditPending = true;
    if (x != null) this.flora.prioritize(x, y);
    if (x == null || this.editArea === 'all') { this.editArea = 'all'; return; }
    const a = this.editArea ||= { x0: x, y0: y, x1: x, y1: y };
    if (x < a.x0) a.x0 = x; if (x > a.x1) a.x1 = x; if (y < a.y0) a.y0 = y; if (y > a.y1) a.y1 = y;
  }

  // ------------------------------------------------------------------ world sync
  setWorld(game) {
    if (this.cinematic && this.world) {
      try { this.cinematic.resetWorld(); } catch (error) { this.stopCinematic('failed', error); }
    }
    if (this.catalog !== game.catalog) {
      const old = this.atlas;
      this.atlas = buildAtlas(game.catalog);
      this.terrain.atlas = this.atlas;
      this.terrain.material.map = this.atlas.tex;
      old.tex.dispose();
    }
    this.catalog = game.catalog;
    this.world = game.world;
    this.terrain.setWorld(game.world, game.border); this.waterLife.clear(); this.trailFx = [];
    this.seaSurface.setWorld(game.world);
    // (each building's geometry is its own, as when syncStructures removes one)
    for (const m of this.structs.values()) { this.scene.remove(m); m.geometry.dispose(); m.userData.boat?.geometry.dispose(); }
    this.structs.clear();
    this.actors.clear();
    this.lastDay = -1;
    this.overlayMode = null;
    this.clampCam(); this.updateCamera();
  }

  syncStructures() {
    const w = this.world;
    const live = new Set();
    w.structures.forEach((s, k) => {
      if (!s) return;
      const key = `${k}:${s.type}`;
      live.add(key);
      if (this.structs.has(key)) {
        const m = this.structs.get(key), y = w.tileH(s.x, s.y) * LEVEL;
        if (m.position.y !== y) this.structVersion = (this.structVersion || 0) + 1;
        m.position.y = y;
        if (m.userData.boat) m.userData.boat.userData.y0 = this.seaY - m.position.y;
        return;
      }
      const look = this.catalog.definition.look.structures?.[s.type] || s.type;
      const shape = building(look, s.w, s.h);
      const m = new THREE.Mesh(shape, shape.userData.smooth ? this.smoothStructMat : this.structMat); // (a map can draw a building its own way: the reef's boat landing is a jetty)
      m.position.set(s.x + s.w / 2, w.tileH(s.x, s.y) * LEVEL, s.y + s.h / 2);
      if (s.turn) m.rotation.y = Math.PI; // (a building that faces north, onto the street behind it)
      m.castShadow = true; m.receiveShadow = true;
      if (look === 'jetty' && this.seaY != null) {
        // the dive boat tied up alongside, floating on the sea (it rides the swell: see rockBoats)
        const rise = m.position.y - this.seaY;
        this.boatMat ||= withClouds(withFocusFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
        const boat = new THREE.Mesh(diveBoat(rise + 0.24), this.boatMat);
        boat.position.set(JETTY_BOAT.x, -rise, JETTY_BOAT.z);
        boat.castShadow = true; boat.receiveShadow = true;
        m.add(boat); m.userData.boat = boat;
      }
      this.scene.add(m);
      this.structs.set(key, m); this.structVersion = (this.structVersion || 0) + 1;
    });
    for (const [key, m] of this.structs) if (!live.has(key)) { this.structVersion = (this.structVersion || 0) + 1; this.scene.remove(m); m.geometry.dispose(); m.userData.boat?.geometry.dispose(); this.structs.delete(key); }
  }
  // The dive boat rides the swell at its mooring: a slow bob, a little roll and pitch.
  rockBoats() {
    const t = this.time;
    for (const m of this.structs.values()) {
      const b = m.userData.boat;
      if (!b) continue;
      b.userData.y0 ??= b.position.y;
      b.position.y = b.userData.y0 + Math.sin(t * 0.9) * 0.012 + Math.sin(t * 1.7 + 1) * 0.005;
      b.rotation.z = Math.sin(t * 0.75 + 0.5) * 0.028;
      b.rotation.x = Math.sin(t * 0.55) * 0.012;
    }
  }

  // The sun's shadow map is reused from frame to frame rather than redrawn every time (nothing
  // in it sways: animals have soft blob shadows of their own, and wind doesn't move the shadows).
  // It's redrawn at once when the view moves, a selected caster, building or bank stone changes, the
  // shadow settings change, or the sun has moved a fraction of a degree; and at least twice a
  // second regardless, so anything slow and unforeseen (the reef's rocking dive boat) keeps up.
  shadowsStale() {
    const sm = this.gl.shadowMap;
    sm.autoUpdate = false;
    const c = this.camera, sun = this.sun, now = this.diagnosticTime ?? performance.now(), S = this.shadowState ||= { key: '', dir: new THREE.Vector3(), at: 0, plants: -1 };
    if (!sun.castShadow) { S.key = ''; return false; }
    const plants = this.flora.plantShadows.enabled ? this.flora.plantShadows.version : floraVersion.n;
    const st = sun.target.position;
    const key = [c.left, c.right, c.top, c.bottom, c.position.x, c.position.y, c.position.z, st.x, st.z, this.terrain.banks?.version ?? 0,
      this.structVersion || 0, sun.castShadow, sun.shadow.mapSize.x].join('|');
    const dir = sun.position.clone().sub(sun.target.position).normalize();
    if (!sun.shadow.map || key !== S.key || plants !== S.plants || dir.angleTo(S.dir) > 0.003 || now - S.at > 500) {
      S.key = key; S.dir.copy(dir); S.at = now; S.plants = plants;
      this.shadowRedraws = (this.shadowRedraws || 0) + 1;
      return true;
    }
    return false;
  }

  // jump the clock to a point in the day (0 = dawn, 0.9 = night)
  setTimeOfDay(u) { this.todClock = u * DAY_CYCLE; }

  // Comparison tools use the previous balance on the same scene and geometry.
  setLightingDepth(on) {
    this.lightingDepth = on;
    this.flora.setLightingDepth(on);
    this.lightReady = false;
  }

  // Each frame's processor time by stage, for perfSample. The frame after a hidden spell is skipped.
  recordCpuFrame(sample) {
    // (a frame whose draw waited on the graphics chip, gpuBehind, isn't a frame's work: it would pull
    // cpu_render_ms, work_p75_ms and autoQuality's step-up test down; counted in draws_waited_pct instead)
    this.drawFrames = (this.drawFrames || 0) + 1;
    if (sample.waited) { this.drawWaits = (this.drawWaits || 0) + 1; return; }
    if (document.hidden) { this.cpuSkipNext = true; return; }
    if (this.cpuSkipNext) { this.cpuSkipNext = false; return; }
    this.cpuPerf.record({ timings: { ...sample.timings, submit: this.submitMs ?? 0 } });
    this.gapPerf?.record(sample, this.pace?.());
    // (the render stage part by part, when this frame's draw ran to the end: not under the intro film or while preparing)
    if (this.partsReady) { this.drawPerf?.record({ timings: this.parts }); this.partsReady = false; }
    // (each frame's processor work, for autoQuality's step-up test on a frame rate held to 30)
    if (this.qWork && this.qWork.length < 600 && sample.work >= 0) this.qWork.push(sample.work);
    // (and for perfSample's work_p75_ms, the slower frames' work in tenths of a millisecond)
    if (sample.work >= 0) { const W = this.workBins ||= new Map(), bin = Math.round(sample.work * 10); W.set(bin, (W.get(bin) || 0) + 1); }
  }
  // How smoothly the game has been drawing since the last sample, and with what: for the analytics,
  // so we can see how real phones cope. reset = false peeks without starting a new window.
  perfSample(reset = true) {
    const P = this.perf || { frames: 0, time: 0, slow: 0 }, info = this.gl.info.render;
    const out = {
      ...this.cpuPerf?.sample(reset),
      ...this.gpuTimer?.sample(reset),
      ...this.drawParts(reset),
      ...this.gapPerf?.sample(reset),
      fps: P.time ? +(P.frames * 1000 / P.time).toFixed(1) : null,
      // (share of the loop's frames whose draw waited for the graphics chip to catch up: gpuBehind, 0059)
      draws_waited_pct: this.drawFrames ? Math.round((this.drawWaits || 0) / this.drawFrames * 100) : 0,
      // (seconds of drawing this sample covers, so shadow_redraws reads as a rate; the slower frames'
      // processor work, the 16 ms test autoQuality makes for a frame rate held to 30)
      sample_s: +(P.time / 1000).toFixed(1), work_p75_ms: this.workP75(),
      slow_frames_pct: P.frames ? Math.round(P.slow / P.frames * 100) : null,
      quality: this.quality ?? null, res_scale: +(this.resScale ?? 1).toFixed(2), pixel_ratio: +(this.dpr ?? 1).toFixed(2),
      shadows: !!this.sun.castShadow, shadows_dropped: !!this.shadowsDropped, far_models: this.flora?.view?.[0] === 3,
      triangles: info.triangles, draw_calls: info.calls, zoom: +(this.zoom ?? 1).toFixed(2), gpu: this.gpuName(),
      renderer_revision: RELEASE,
      // the frame rate the game allows itself (30 on touch screens and on battery, see main.js), so a
      // sample at 29 fps reads as keeping up rather than slow; on_battery is null where the browser won't say
      ...this.frameCap?.(),
      batched_plant_candidates: this.flora.plantView.stats.candidates,
      batched_plant_instances: this.flora.plantView.stats.visible,
      plant_view_batches: this.flora.plantView.stats.batches,
      plant_geometry_source_vertices: this.flora.geometryIndex.stats.sourceVertices,
      plant_geometry_shared_vertices: this.flora.geometryIndex.stats.sharedVertices,
      plant_geometry_source_bytes: this.flora.geometryIndex.stats.sourceBytes,
      plant_geometry_shared_bytes: this.flora.geometryIndex.stats.sharedBytes,
      plant_shadow_candidates: this.flora.plantShadows.stats.candidates,
      plant_shadow_instances: this.flora.plantShadows.stats.instances,
      plant_shadow_batches: this.flora.plantShadows.stats.batches,
      shadow_redraws: this.shadowRedraws || 0,
    };
    if (reset) { P.frames = 0; P.time = 0; P.slow = 0; this.shadowRedraws = 0; this.workBins = null; this.drawFrames = this.drawWaits = 0; }
    return out;
  }
  // (draw_frames is cpu_frames less the frames whose draw didn't run to the end, so it isn't sent)
  drawParts(reset) {
    if (!this.drawPerf) return {};
    const { draw_frames, ...parts } = this.drawPerf.sample(reset);
    return parts;
  }
  workP75() {
    const W = this.workBins; if (!W) return null;
    let n = 0; for (const c of W.values()) n += c;
    let count = 0;
    for (const [bin, c] of [...W].sort((a, b) => a[0] - b[0])) { count += c; if (count > Math.floor(n * .75)) return bin / 10; }
    return null;
  }
  // the graphics chip, e.g. "Adreno (TM) 610" or "Apple GPU": a better guide to a phone's power than its model
  gpuName() {
    if (this._gpu === undefined) {
      try { const gl = this.gl.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); this._gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 80) : null; }
      catch (e) { this._gpu = null; }
    }
    return this._gpu;
  }

  // Schedule ground and plant updates independently of camera and drawing work.
  refreshWorld(game, swapped, now) {
    const w = this.world;
    let surface = false, flora = false;
    // Reshaped land redraws only the patch that moved (Terrain.reshape): the ground at once, so the
    // brush stays on the cursor, and the water only if the edit is near it. While a brush stroke is
    // dragged, a water rebuild waits until three times its last cost has passed, so the drag stays
    // smooth; the creek stroke shows at once as the brush preview (input.js), and the water catches up
    // as soon as the stroke ends (0054). Since the water redraws only its patch (water-build.js, 2-5 ms
    // on a fast Mac, a whole one 7-15) that wait is over by the next frame on a desktop, so the new bank
    // no longer shows under the old water while dragging; a slow phone still skips a frame or two.
    const t0 = performance.now(), held = this.brushStroke && t0 - (this.heavyAt || 0) < 3 * (this.heavyMs || 0);
    let heavy = false; // (this frame rebuilt the water or the whole map: timed to the end of the surface repaint below)
    const edited = a => { this.editDirty = true; if (this.editArea === 'all') return; const e = this.editArea ||= { ...a }; e.x0 = Math.min(e.x0, a.x0); e.y0 = Math.min(e.y0, a.y0); e.x1 = Math.max(e.x1, a.x1); e.y1 = Math.max(e.y1, a.y1); };
    // (a water rebuild moves the shore heights the ground's wet fringe reads: that patch repaints too)
    const rebuildWater = () => { const was = this.terrain.water; this.terrain.refreshWater(); if (this.terrain.water !== was) { heavy = true; if (this.terrain.shoreMoved) edited(this.terrain.shoreMoved); } };
    if (w.hv !== this.terrain.hv) {
      const r = this.terrain.reshape(held);
      flora = true; this.previewKey = null; // (the brush preview sits on the new ground too)
      if (r === 'all') heavy = surface = true;
      else {
        if (r.area) edited(r.area);
        if (r.water === 'built') heavy = true; else if (r.water === 'held') this.waterHeld = true;
      }
    }
    if (this.waterHeld && !held) { this.waterHeld = false; rebuildWater(); }
    this.frameN = (this.frameN || 0) + 1;
    const pace = SPEEDS[game.speed] || 0, top = pace >= SPEEDS[3] && !swapped;
    // (at top speed the day's water and flood wait TOP_WATER_MS since the last; the last day always lands)
    if (game.day !== this.lastDay) { this.lastDay = game.day; this.dayDirty ||= this.frameN; flora = true; this.waterDay = true; }
    // At 3× a new day can start before the last one finishes. Keep the first
    // pending frame and let the land catch up even if there is no idle day.
    const dayReady = !this.dayDirty || (this.frameN > this.dayDirty && (!game.dayRun || this.frameN - this.dayDirty >= 4));
    if (this.waterDay && (!top || now - (this.waterAt || 0) >= TOP_WATER_MS)) { this.waterDay = false; this.waterAt = now; rebuildWater(); this.terrain.refreshFlood(); }
    // A new day repaints the ground and rebuilds the plants. They wait a frame or two so they don't
    // land in the same frame as the day's simulation and each other (a visible hitch), and at fast
    // speeds the ground repaints at most four times a second.
    // (on the Fast setting the ground and plants catch up at a gentler pace, since each rebuild
    // is a noticeable pause on a phone)
    const light = this.light;
    // Finish a pass before starting another. A new month changes the whole palette,
    // so start over before publishing. An edit during a pass must never upload
    // half-painted textures with the brush patch. Finish the map immediately then.
    if (swapped || surface) this.groundBands = null;
    if (this.groundBands?.length && this.editDirty) {
      this.groundBands = null;
      surface = true;
    } else if (this.groundBands?.length && this.groundMonth !== game.month) {
      this.groundBands = this.terrain.dayBands(game);
      this.groundMonth = game.month;
      surface = true;
    }
    let patch = null, band = false, newDay = false;
    if (!this.groundBands?.length && this.dayDirty && (swapped || (dayReady && now - (this.lastSurface || 0) > (light ? (pace >= SPEEDS[2] ? 1200 : 600) : pace >= SPEEDS[2] ? 250 : 0)))) {
      surface = newDay = true; this.dayDirty = 0;
      this.groundBands = swapped ? null : this.terrain.dayBands(game);
      this.groundMonth = game.month;
    } else if (this.groundBands?.length && !this.editDirty) surface = true;
    if (surface && this.groundBands?.length) { patch = this.groundBands.shift(); band = true; }
    if (this.editDirty) {
      if (held) this.waterHeld = true; else if (!heavy) rebuildWater();
      // (just the edited patch, unless something else this frame needs the whole map)
      if (!surface && this.editArea && this.editArea !== 'all') patch = this.editArea;
      else if (surface) { patch = null; band = false; this.groundBands = null; }
      surface = flora = true; this.editDirty = false; this.editArea = null;
    }
    if (surface) {
      this.terrain.updateSurface(game, patch);
      if (!band || newDay) this.syncStructures(); // (buildings once a day, not once a band)
      this.lastSurface = now;
    }
    if (heavy) { this.heavyAt = performance.now(); this.heavyMs = this.heavyAt - t0; }
    if (flora) this.floraPending = true;
    this.lap('ground');
    // Player edits must not wait for the growth cooldown or an idle surface frame: a continuous
    // stroke repaints ground every frame and used to prevent any plants from catching up.
    // Once a budgeted rebuild starts, finish its remaining regions on consecutive frames.
    const continuing = this.flora.waitingRegions?.size > 0;
    const growthReady = !surface && dayReady && now - this.lastFlora > (light ? (pace >= SPEEDS[2] ? 1200 : 400) : top ? 400 : 150);
    // At top speed charge terrain work against the same frame budget. Never
    // defer twice in succession, even when every frame is expensive.
    const background = top && !this.floraEditPending;
    const defer = background && !this.floraDeferred && performance.now() - t0 >= FLORA_FRAME_MS;
    this.floraDeferred = defer && this.floraPending && (continuing || growthReady);
    if (this.floraPending && !defer && (swapped || this.floraEditPending || continuing || growthReady)) {
      const at = background ? t0 : performance.now();
      let more = this.flora.rebuild(game, false, swapped ? Infinity : FLORA_REGIONS_PER_FRAME);
      while (more && !swapped && this.flora.waitingRegions?.size && performance.now() - at < FLORA_FRAME_MS) more = this.flora.rebuild(game, false, FLORA_REGIONS_PER_FRAME);
      if (!more) { this.lastFlora = now; this.floraPending = false; this.floraEditPending = false; }
      // (a pass's last region returns more, to compare again for the days that passed meanwhile: at top
      // speed there always are, so the next pass began at once and the plants worked every frame.
      // There the gap counts from the end of a pass.)
      else if (top && !this.flora.waitingRegions?.size) this.lastFlora = now;
    }
    this.lap('plants');
  }

  // ------------------------------------------------------------------ frame
  // At most two 3D frames queued on the graphics chip, one right after a press (INP: js/render3d/gpu-pacing.js, 0059)
  gpuBehind(inFlight) { return this.contextLost ? false : (this.pacing ||= new GpuPacing(this.gl.getContext())).behind(inFlight); }
  fenceFrame() { if (!this.contextLost) (this.pacing ||= new GpuPacing(this.gl.getContext())).fence(); }
  draw(game, ui, dt) {
    if (this.contextLost) return;
    // The drawn world's clock: it stops while the game is paused, so the sky and light, weather,
    // wind, water and the animals' animation all hold still. Camera moves, eases and the interface
    // keep real time (dt).
    const wdt = game.speed === 0 ? 0 : dt;
    this.time += wdt;
    // frame timing for the analytics' performance samples (see perfSample): real time between frames
    {
      const t = performance.now(), P = this.perf ||= { frames: 0, time: 0, slow: 0, last: t };
      const ms = t - P.last; P.last = t;
      // (slow: see slowFrameMs. A hidden tab's gap doesn't count, and a laptop's long stalls do.)
      const pace = this.pace?.(), slowMs = slowFrameMs(pace?.intervalMs, pace?.capMs);
      if (!document.hidden && ms > 0) { P.frames++; P.time += ms; if (ms > slowMs) P.slow++; }
    }
    // Where the processor's drawing work goes, part by part (lap below; reported by perfSample as
    // draw_<part>_ms and its p95, so a slow laptop's frame and its spikes can be read part by part).
    this.partsReady = false;
    { const Q = this.parts ||= Object.fromEntries(DRAW_PARTS.map(k => [k, 0])); for (const k of DRAW_PARTS) Q[k] = 0; this.partAt = performance.now(); }
    this.gl.info.reset(); // (see the constructor: one count for the whole frame)
    if (dt > 0) { this.autoResolution(); this.autoQuality(game); }
    const swapped = game.world !== this.world; // (a new world, or then-and-now's day-one farm: paint it all this frame)
    if (swapped) this.setWorld(game);
    if (this.preparing) this.compileShown(); // (the land's shaders compile while the plants and animals are built)
    const now = this.diagnosticTime ?? performance.now();

    if (Math.abs(this.azTarget - this.az) > 0.001) {
      this.az += (this.azTarget - this.az) * Math.min(1, dt * 8);
      if (Math.abs(this.azTarget - this.az) < 0.002) this.az = this.azTarget;
      this.updateCamera();
    }
    const fr = this.frame, fg = this.frameGoal;
    if (Math.abs(fg.x - fr.x) + Math.abs(fg.y - fr.y) > 0.0005) {
      const k = Math.min(1, dt * 3);
      fr.x += (fg.x - fr.x) * k; fr.y += (fg.y - fr.y) * k;
      if (Math.abs(fg.x - fr.x) + Math.abs(fg.y - fr.y) <= 0.0005) { fr.x = fg.x; fr.y = fg.y; }
      this.updateCamera();
    }
    if (this.fly) {
      // real time, not the capped frame time: the glide lasts as long on a slow computer. Each frame
      // counts at most 0.2 s, so a stall or a hidden tab doesn't skip it ahead (and filming, which
      // sets diagnosticTime, gets the same glide frame by frame)
      const f = this.fly;
      f.t += f.last == null ? 0 : Math.min(0.2, Math.max(0, now - f.last) / 1000); f.last = now;
      const u = Math.min(1, Math.max(0, f.t) / f.dur), e = u * u * (3 - 2 * u);
      this.target.x = f.x0 + (f.x1 - f.x0) * e; this.target.z = f.z0 + (f.z1 - f.z0) * e;
      this.zoom = Math.exp(Math.log(f.zoom0) + (Math.log(f.zoom1) - Math.log(f.zoom0)) * e);
      this.clampCam(); this.updateCamera();
      if (u >= 1) this.fly = null;
    }
    // an eased wheel zoom glides toward its goal, holding the point under the cursor still
    if (this.zoomGoal != null) {
      if (this.zoomSet !== this.zoom) this.zoomGoal = null; // something else set the zoom directly
      else {
        const nz = Math.abs(this.zoomGoal - this.zoom) < 0.002 ? this.zoomGoal : this.zoom + (this.zoomGoal - this.zoom) * Math.min(1, dt * 12);
        const [sx, sy] = this.zoomAnchor, goal = this.zoomGoal;
        this.zoomAt(sx, sy, nz / this.zoom);
        this.zoomGoal = nz === goal ? null : goal; this.zoomSet = this.zoom;
      }
    }
    this.lap('camera');
    this.refreshWorld(game, swapped, now); // (laps 'ground' and 'plants' itself)

    this.updateOverlay(game, ui, now);
    this.updatePreview(ui);
    this.lap('overlay');

    // light follows the seasons and weather, easing between them instead of snapping; on cloudy
    // days drifting cloud shadows (atmosphere.js) do much of the dimming, patch by patch
    const L = game.catalog.definition.look.light[game.season], wx = game.weather;
    // overcast, not murky: rain dims the sun but the soft sky light fills in the shadows
    const gloom = wx === 'rain' ? 0.86 : wx === 'snow' ? 0.8 : wx === 'cloud' ? 0.95 : 1;
    // clear weather is mostly truly cloudless; now and then (a few days at a time) a scatter of
    // fair-weather clouds drifts over instead
    const fair = wx === 'clear' && hash2(Math.floor(game.day / 5), 101, 17) < 0.3;
    const cover = wx === 'rain' || wx === 'snow' ? 0.68 : wx === 'cloud' ? 0.55 : fair ? 0.16 : 0;
    const T = this.lightTarget, first = !this.lightReady, k = first ? 1 : Math.min(1, dt * 0.7);
    T.sun.setHex(L.sun); T.sky.setHex(L.sky); T.ground.setHex(L.ground);
    // time of day warms and dims the light and swings the sun round (shadows lengthen at dusk)
    // The clock runs faster through the dark hours, and faster still at the faster game speeds:
    // at normal speed the full night is about 10 seconds, long enough for the fireflies and eye-shine;
    // at the top speed a season goes by in a few minutes, so the night is over in a few seconds
    // rather than hiding the land while it changes. (It eases in at dusk and out at dawn.)
    {
      const u = (this.todClock / DAY_CYCLE) % 1, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const dark = u > 0.5 ? sm(0.8, 0.87, u) : 1 - sm(0, 0.05, u);
      const fast = NIGHT_PACE[game.speed] ?? NIGHT_PACE[1];
      this.todClock = (this.todClock + wdt * (DAY_PACE[game.speed] ?? 1) * (1 + (fast - 1) * dark)) % DAY_CYCLE;
    }
    const todU = this.dayCycleOn === false ? 0.35 : this.todClock / DAY_CYCLE;
    const tod = timeOfDay(todU);
    this.tod = tod; this.todU = todU;
    // (primates rest through midday and sleep at night by the drawn sun: primateRest in primate-behavior.js)
    game.todU = this.dayCycleOn === false ? null : todU;
    // how "night" it is: the blue dusk through to just before dawn (for fireflies, eye-shine, owls)
    const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    this.night = ss(0.872, 0.893, todU) * (1 - ss(0.93, 0.95, todU)); // full night (see NIGHT_PACE for how long it lasts)
    // night animals (bats) are out from sunset to just before dawn; with the day cycle off, always
    game.nightOut = this.nightOut = this.dayCycleOn === false ? 1 : ss(0.845, 0.875, todU) * (1 - ss(0.955, 0.975, todU));
    this.dawn = todU > 0.97 || todU < 0.1 ? 1 - Math.min(1, Math.abs(((todU + 0.03) % 1) - 0.03) / 0.07) : 0;
    T.sun.lerp(tod.sunCol, tod.sunAmt); T.sky.lerp(tod.skyCol, tod.skyAmt);
    // (how high the sun stands, not how strong it shines: the golden-hour sun is strong but low)
    const balance = this.lightingDepth ? lightingBalance(wx, clamp((tod.el - 30) / 24, 0, 1), !!game.catalog.definition.look.underwater)
      : { key: 1, fill: 1, cool: 0, trim: 0, haze: 0 };
    // A little sky colour in the bounce light keeps shade cooler than sunlit surfaces, under a high sun.
    T.ground.lerp(T.sky, balance.cool).multiplyScalar(1 - balance.trim);
    if (this.cinematic?.groups.atmosphere && this.lightingDepth && !game.catalog.definition.look.underwater)
      this.cinematic.balanceLight(T, balance, tod.el, this.night, gloom);
    this.sun.color.lerp(T.sun, k); this.hemi.color.lerp(T.sky, k); this.hemi.groundColor.lerp(T.ground, k);
    this.sun.intensity += (L.sunI * gloom * tod.sun * balance.key - this.sun.intensity) * k;
    this.hemi.intensity += (L.hemiI * (gloom < 1 ? 1.22 : 1) * (0.72 + 0.28 * tod.sun) * balance.fill - this.hemi.intensity) * k;
    haze.uHazeOrigin.value.set(this.target.x, this.target.z);
    haze.uHazeDir.value.set(-Math.sin(this.az), -Math.cos(this.az));
    haze.uHazeSpan.value = Math.max(8, this.vh / (2 * this.ppu * Math.sin(EL)));
    const humid = game.catalog.definition.id === 'amazon' || game.catalog.definition.id === 'sumatra';
    const hazeTo = balance.haze * (humid ? 1.25 : 1) * (this.light ? .75 : 1) * (0.6 + .4 * Math.min(1, tod.sun));
    // Ease the overhead veil even while away, so returning to it has no fade-in.
    this.overheadHaze = first ? hazeTo : this.overheadHaze + (hazeTo - this.overheadHaze) * k;
    haze.uHazeColor.value.copy(this.hemi.color).multiplyScalar(.5 * (0.65 + .35 * Math.min(1, Math.max(tod.sun, 1 - this.night)))); // (a veil as light as the sky until nightfall)
    // the season, the dry glare, the golden hour and the night as a tint on the light (WASH_*)
    const wash = haze.uLightTint.value;
    {
      const to = (this.washTo || (this.washTo = new THREE.Color())).setRGB(1, 1, 1);
      if (!this.eyeOn) {
        const def = game.catalog.definition, key = def.look.tint[game.season];
        if (key !== this.washKey) { this.washKey = key; this.washTint = parseRgba(key); }
        const st = this.washTint, sc = tod.sunCol;
        washInto(to, st[0], st[1], st[2], st[3] * WASH_SEASON);
        if (def.savanna && game.month >= 3 && game.month <= 7) washInto(to, WASH_GLARE[0], WASH_GLARE[1], WASH_GLARE[2], WASH_GLARE[3] * WASH_SEASON);
        washInto(to, sc.r, sc.g, sc.b, WASH_GOLD * tod.sunAmt);
        washInto(to, WASH_NIGHT[0], WASH_NIGHT[1], WASH_NIGHT[2], WASH_NIGHT[3] * this.night, WASH_NIGHT_REF);
      }
      if (this.eyeOn) wash.setRGB(1, 1, 1); else wash.lerp(to, k); // (eye level never had the washes: off at once)
    }
    // the far edge of the land melts into that haze, and the page behind the canvas is the haze as
    // it lands on screen, so the two meet without a seam (atmosphere.js uMelt, backdrop.js)
    {
      const tr = this.terrain;
      haze.uLand.value.set(tr.X0, tr.Y0, tr.X0 + tr.TW, tr.Y0 + tr.TH);
      haze.uMelt.value = this.eyeOn ? 0 : LAND_MELT;
      // (the animals' sky rim: full at play zoom, where a deer is a few dozen pixels in the grass,
      // fading as the view closes in, faint at eye level: animal-material.js skyRim)
      skyRim.value = this.eyeOn ? SKY_RIM * 0.35 : SKY_RIM * clamp((3.2 - this.zoom) / 2, 0.4, 1);
      // (distant country, not fog: the haze taken a little toward the land's bounce light)
      const melt = haze.uMeltColor.value.copy(this.hemi.groundColor).multiplyScalar(MELT_LAND_LIFT).lerp(haze.uHazeColor.value, 1 - (this.meltLand ?? MELT_LAND));
      // ...and toward the colour of the light when it has one (gold at sunset, blue by moonlight;
      // none at midday), at the haze's own brightness, as the air round a low sun glows
      {
        const warm = this.meltWarm || (this.meltWarm = new THREE.Color()), sc = this.sun.color;
        const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
        warm.copy(sc).multiplyScalar(lum(melt) / Math.max(1e-3, lum(sc)));
        melt.lerp(warm, MELT_SUN * tod.sunAmt);
      }
      melt.multiplyScalar(1 - MELT_NIGHT * this.night); // (the night sky darker than the moonlit land)
      // (the light's wash once, on both: the old 2D washes covered the land and the backdrop alike)
      melt.multiply(wash); haze.uHazeColor.value.multiply(wash);
      if (!this.eyeOn) {
        const exposure = this.gl.toneMappingExposure, under = this.backUnder || (this.backUnder = new THREE.Color());
        screenColor(melt, this.grade, exposure, this.backStops[0]);
        // (below the near walls: darker, the diorama's shadow)
        under.copy(melt).multiplyScalar(0.62).lerp(this.hemi.groundColor, 0.18);
        screenColor(under, this.grade, exposure, this.backStops[1]);
        this.backdrop.set(this.backStops, now);
      }
    }
    // morning valley mist: gathers in the hollows on calm, clear nights, burns off by mid-morning
    this.valleyMist.update(game, this, wdt, todU, wash);
    {
      const el = THREE.MathUtils.degToRad(tod.el), az = Math.atan2(20, -30) + tod.sweep * 1.1;
      const d = 62, off = this.sunOffset || (this.sunOffset = new THREE.Vector3());
      off.set(Math.cos(el) * Math.cos(az) * d, Math.sin(el) * d, Math.cos(el) * Math.sin(az) * d);
      this.sun.position.copy(this.target).add(off);
    }
    this.lightReady = true;
    sky.uCloudT.value = this.time;
    sky.uCloudCover.value += (cover - sky.uCloudCover.value) * (first ? 1 : Math.min(1, dt * 0.25));
    // no shadows on a cloudless day, and they melt away as you zoom in close
    const closeUp = this.eyeAgent || this.eyeWalk ? 1 : clamp((2.1 - this.zoom) / 0.8, 0, 1); // (at eye level they're the shadows of the clouds overhead)
    const amt = this.cloudsOn === false || (cover === 0 && sky.uCloudCover.value < 0.08) ? 0 : 0.44 * closeUp;
    sky.uCloudAmt.value += (amt - sky.uCloudAmt.value) * Math.min(1, dt * 1.5);

    if (this.windOn !== false) this.flora.wind.value = this.time; // otherwise plants hold still
    const gustTo = wx === 'rain' ? 1.5 : wx === 'snow' ? 1.2 : wx === 'cloud' ? 1.0 : 0.65;
    windGust.value += (gustTo - windGust.value) * Math.min(1, dt * 0.4);
    this.flora.setZoom(this.eyeOn ? this.eyeDetail : this.zoom);
    this.lap('other');
    this.flora.bakeImpostors(this.gl);
    this.lap('impostors');
    // plant contact shadows only stand in for the sun's when those are off (by choice, or dropped to
    // keep up): alongside real shadows they'd only smudge the ground around each trunk
    this.flora.contact.visible = !this.sun.castShadow;
    this.actors.shadowMat.opacity = this.sun.castShadow ? 0.32 : 0.5;
    this.terrain.time.value = this.time;
    this.terrain.viewH.value = this.vh || 800; // (the falls' mist fades by how big a tile is on screen)
    // rain rings on the water, and the ground darkening while it's wet and drying after
    const raining = game.weather === 'rain' && this.weatherOn !== false;
    this.terrain.rain.value += ((raining ? 1 : 0) - this.terrain.rain.value) * Math.min(1, dt * 1.5);
    this.terrain.tiles.wet.value += ((raining ? 1 : 0) - this.terrain.tiles.wet.value) * Math.min(1, dt * (raining ? 0.4 : 0.3)); // dries within a few seconds
    this.terrain.sky.value.copy(this.hemi.color);
    // (the web of sunlight on a creek's bed needs sun: living-water.js)
    this.terrain.sunny.value = clamp(tod.sun, 0, 1) * (1 - this.night) * (game.weather === 'rain' || game.weather === 'snow' ? 0.15 : game.weather === 'cloud' ? 0.5 : 1);
    // a low, warm sun flashes off the water: sharper and stronger highlights toward golden hour and
    // sunset (and dawn), none of it under the midday sun or the blue moonlight (WATER_GLINT)
    {
      const gold = this.eyeOn ? 0 : clamp(tod.sunAmt * (tod.sunCol.r - tod.sunCol.b) * 2, 0, 1);
      for (let i = 0; i < 2; i++) {
        const m = i ? this.terrain.floodMat : this.terrain.waterMat;
        if (!m) continue;
        m.userData.spec0 ??= m.specular.clone(); m.userData.shine0 ??= m.shininess;
        m.shininess = m.userData.shine0 * (1 + WATER_GLINT[0] * gold);
        m.specular.copy(m.userData.spec0).multiplyScalar(1 + WATER_GLINT[1] * gold);
      }
    }
    const r = this.right();
    this.actors.clean = !!ui.clean;
    this.actors.nightOut = this.nightOut;
    this.actors.followAgent = this.followAgent || this.eyeAgent;
    this.actors.gather = this.eyeAgent && this.eye.agentId !== this.eyeAgent.id ? this.eyeAgent : null; // (a view starting: updateEye)
    // bees and butterflies over the flowers in view (pollinators.js), drawn with the animals
    this.pollinators.update(game, wdt, this.eyeOn ? [this.eye.pos.x - 8, this.eye.pos.x + 8, this.eye.pos.z - 8, this.eye.pos.z + 8] : this.viewTiles(),
      this.weatherOn !== false && (this.eyeOn || this.zoom > 0.5));
    this.actors.pollinators = this.pollinators;
    this.lap('other');
    this.actors.update(game, this.eyeOn ? this.eye.right : r, this.time, this.eyeOn ? this.eye.camera : this.camera, this.vh);
    this.updateTrails(game, wdt);
    this.waterLife.update(game, this.actors, wdt, this.eyeOn || this.zoom > 0.45, this.eyeOn ? this.eye.pos.x : this.target.x, this.eyeOn ? this.eye.pos.z : this.target.z);
    this.lap('animals');
    this.updateLightning(wdt, game);
    this.updateEye(dt, game);
    // Only the selected camera contributes haze. The overhead gradient follows the map azimuth.
    haze.uHazeAmount.value = this.eyeOn ? 0 : this.overheadHaze;
    const cam = this.eyeOn ? this.eye.camera : this.camera;
    if (!this.eyeOn) this.updateAnimalCamera(dt);
    this.rockBoats();
    this.updateFocus(game, dt);
    // snow settles and melts gradually on screen rather than popping in with the daily tick
    updateSnow(game, dt);
    this.actors.updateFire(game, this.time, wdt);
    this.seaSurface.update(this.time, this.sun, this.hemi, this.viewDir(), game, this.scene.fog, this.eyeOn);
    if (this.cinematic && !this.preparing) {
      try { this.cinematic.prepare(game, cam, wdt); } catch (error) { this.stopCinematic('failed', error); }
    }
    this.lap('other');
    this.flora.syncShadows();
    this.flora.updateView(cam, this.vh);
    this.lap('plant_view');
    if (this.preparing) return; // (see prepareFirstFrame; updateView builds the batches the plants are drawn from)
    const redrawShadows = this.shadowsStale();
    if (redrawShadows) {
      this.flora.updateShadows(this.sun, this.camera);
      // Selecting casters for a moved sun can change the plant revision in this
      // very frame. Record it now rather than scheduling a duplicate redraw.
      if (this.flora.plantShadows.enabled) this.shadowState.plants = this.flora.plantShadows.version;
    }
    this.gl.shadowMap.needsUpdate = redrawShadows;
    this.lastShadowRedraw = redrawShadows;
    this.lap('shadows');
    const at = performance.now();
    this.gpuTimer.poll(); this.gpuTimer.begin();
    try {
      this.gl.render(this.scene, cam);
      // Only collect branches and nest meshes while the tracking lens is active.
      if (focus.uFocusAmt.value >= 0.01 && this.actors.fauna.tracked?.length) {
        drawLookThrough(this.gl, this.scene, cam, this.actors.fauna, focus.uFocusAmt.value, [...this.flora.lookNear(), ...this.actors.nests.lookMeshes()]);
      }
      if (this.cinematic?.shaderError) this.stopCinematic('failed', this.cinematic.shaderError);
    } catch (error) {
      if (!this.cinematic) throw error;
      this.stopCinematic('failed', error);
    } finally { this.gpuTimer.end(); }
    this.submitMs = performance.now() - at;
    this.lap('submit'); // (reported as cpu_submit_ms, as before)
    this.drawFX(game, ui, wdt); // (rain, snow, fireflies and drifting leaves hold still too)
    this.lap('effects');
    this.partsReady = true;
  }
  // Adds the time since the last lap to one part of this frame's drawing work (see draw).
  lap(part) {
    const Q = this.parts; if (!Q) return;
    const t = performance.now(); Q[part] += t - this.partAt; this.partAt = t;
  }

  // A picture of the view for photo mode: the 3D scene and the effects layer, with a soft vignette.
  capture(game, ui, vignette = true) {
    this.draw(game, ui, 0); // render now, so the drawing buffer is still full when we copy it
    const W = this.gl.domElement.width, H = this.gl.domElement.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    // the page's backdrop shows through past the horizon (behind Chinandega's volcano, say): paint
    // it in, or a saved picture is black there (the same gradient as the body's in styles.css)
    if (!this.backdrop.paint(ctx, W, H)) {
      const bg = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.hypot(W, H) * 0.6);
      bg.addColorStop(0, '#56715a'); bg.addColorStop(0.55, '#34493a'); bg.addColorStop(1, '#1f2c24');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    }
    ctx.drawImage(this.gl.domElement, 0, 0); ctx.drawImage(this.ui, 0, 0, W, H);
    if (!vignette) return c;
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, 'rgba(20,24,16,0)'); g.addColorStop(1, 'rgba(20,24,16,0.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return c;
  }

  // Then and now: the same view of the farm as it is, and as it was on day one. The starting farm
  // isn't stored anywhere: it's regenerated from the game's seed (the map generator is
  // deterministic), drawn for one frame in the same season and light, and then the present is put
  // back. Animals and visitors are left out of the "then" picture.
  thenAndNow(game, ui) {
    const now = this.capture(game, ui, false);
    const keep = { world: game.world, border: game.border, agents: game.wildlife.agents, flyovers: game.wildlife.flyovers, people: game.visitors.agents, sel: game.selectedAgent, fx: this.trailFx, pose: new Map(this.actors.pose) };
    const w0 = game.catalog.definition.generate(game.seed, game.catalog);
    game.world = w0; game.border = new Border(w0, game.catalog.definition.borderCell);
    game.wildlife.agents = []; game.wildlife.flyovers = []; game.visitors.agents = []; game.selectedAgent = null; this.trailFx = [];
    try {
      w0.hydroDirty = true; updateHydrology(w0); updateEnvironment(w0, game.month, 0);
      this.lastFlora = 0; this.floraPending = true;
      return { then: this.capture(game, ui, false), now };
    } finally {
      game.world = keep.world; game.border = keep.border; game.wildlife.agents = keep.agents; game.wildlife.flyovers = keep.flyovers; game.visitors.agents = keep.people; game.selectedAgent = keep.sel; this.trailFx = keep.fx;
      this.lastFlora = 0; this.floraPending = true;
      this.draw(game, ui, 0);
      for (const [k, v] of keep.pose) this.actors.pose.set(k, v); // animals keep facing the way they were
    }
  }

  // ------------------------------------------------------------------ tile overlays
  updateOverlay(game, ui, now) {
    const mode = ui.clean ? 'none' : ui.overlay || 'none';
    if (mode === 'none') { if (this.overlayMode !== 'none') this.terrain.setOverlay(null); this.overlayMode = 'none'; return; }
    // (elevation colours come from the ground's heights, so they're redone as soon as it's reshaped)
    // (flood risk reads the heights too: floodRisk costs about half a millisecond, so it follows an edit within 0.1 s, not up to 0.8)
    const reshaped = (mode === 'elevation' || (mode === 'flood' && now - this.overlayAt > 100)) && this.overlayHv !== game.world.hv;
    if (!reshaped && mode === this.overlayMode && ui.overlaySpecies === this.overlaySpecies && ui.densitySpecies === this.densitySpecies && now - this.overlayAt < 800) return;
    this.overlayMode = mode; this.overlaySpecies = ui.overlaySpecies; this.densitySpecies = ui.densitySpecies; this.overlayAt = now; this.overlayHv = game.world.hv;
    const w = game.world, out = new Float32Array(w.n * 4);
    const suit = mode === 'species' && ui.overlaySpecies != null ? game.wildlife.suit[ui.overlaySpecies] : null;
    let hmin = Infinity, hmax = -Infinity;
    if (mode === 'elevation') for (let i = 0; i < w.n; i++) { const h = w.tileH(i % w.w, (i / w.w) | 0); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
    const risk = mode === 'flood' ? game.events.floodRisk() : null;
    const dens = mode === 'animals' ? animalDensity(w, game.wildlife.agents, ui.densitySpecies) : null;
    for (let i = 0; i < w.n; i++) {
      let c = null;
      if (mode === 'habitat') c = [...hexRgb(game.catalog.habitatInfo[w.habitat[i]].color), 0.72];
      else if (mode === 'moisture') c = ramp(w.moist[i], [[0, '#d9b36a'], [0.5, '#8fc07a'], [1, '#2f6fa8']], 0.66);
      else if (mode === 'soil') c = ramp(w.soil[i], [[0, '#c8b89a'], [0.4, '#8a6a3a'], [0.8, '#3a2614']], 0.7);
      else if (mode === 'light') c = ramp(1 - w.canopy[i], [[0, '#1c2a3a'], [0.5, '#6a8a6a'], [1, '#f2e08a']], 0.62);
      else if (mode === 'elevation') c = ramp((w.tileH(i % w.w, (i / w.w) | 0) - hmin) / Math.max(0.01, hmax - hmin), [[0, '#2f6a5a'], [0.5, '#c8c07a'], [1, '#f4f0e8']], 0.62);
      else if (risk) c = w.flood[i] ? [0.12, 0.42, 0.95, 0.85] : risk[i] === 2 ? [0.2, 0.5, 0.85, 0.62] : risk[i] === 1 ? [0.55, 0.78, 0.95, 0.5] : [0, 0, 0, 0];
      else if (mode === 'disturb') c = w.disturb[i] < 0.02 ? [0, 0, 0, 0] : ramp(w.disturb[i], [[0, '#f2e08a'], [0.5, '#e0843a'], [1, '#b8302a']], 0.7);
      else if (mode === 'fish') c = isWater(w.terrain[i]) ? (w.connected[i] ? ramp(w.waterQ[i], [[0, '#d88a4a'], [0.5, '#e8d86a'], [1, '#5ad0a0']], 0.85) : [0.78, 0.24, 0.2, 0.8]) : [0, 0, 0, 0];
      else if (dens) c = dens[i] < 0.1 ? [0, 0, 0, 0] : ramp(dens[i], [[0, '#f2e08a'], [0.5, '#e0843a'], [1, '#b8302a']], 0.72);
      else if (suit) c = suit[i] < 0.02 ? [0.16, 0.12, 0.12, 0.4] : ramp(suit[i], [[0, '#c8584a'], [0.4, '#e8c85a'], [1, '#4ac86a']], 0.65);
      if (c) out.set(c, i * 4);
    }
    this.terrain.setOverlay(out);
  }

  updatePreview(ui) {
    const list = ui.hover && ui.previewTiles && !ui.clean ? ui.previewTiles : null;
    // (input.js makes a new list only when the brush reaches a new tile, the tool or size changes, or
    // twice a second: the same list is skipped without building its key)
    if (list === this.previewList && this.previewKey != null) return;
    this.previewList = list;
    const key = list ? list.map(p => p.i + p.color).join() : '';
    if (key === this.previewKey) return;
    this.previewKey = key;
    this.terrain.setPreview(list ? list.map(p => ({ i: p.i, rgba: parseRgba(p.color) })) : null);
  }

  // ------------------------------------------------------------------ 2D effects layer
  drawFX(game, ui, dt) {
    const ctx = this.ux;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);
    // The light over everything (sun wash and vignette) goes on last even if an effect fails:
    // the frame loop carries on past the error, and a frame without it flashes bright at the edges.
    // (the effects are placed for the usual view: at eye level only the light over everything stays)
    try { if (!this.eyeOn) this.drawEffects(game, ui, dt); }
    finally {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      this.ambience.drawSky(ctx, this, game, dt);
    }
  }
  // The tiles in the usual view, with a margin: [x0, x1, z0, z1].
  viewTiles() {
    const w = this.world, vp = this.viewportPolygon(), xs = vp.map(p => p[0]), zs = vp.map(p => p[1]);
    return [Math.max(-BORDER, Math.floor(Math.min(...xs)) - 2), Math.min(w.w + BORDER - 1, Math.ceil(Math.max(...xs)) + 2),
      Math.max(-BORDER, Math.floor(Math.min(...zs)) - 2), Math.min(w.h + BORDER - 1, Math.ceil(Math.max(...zs)) + 2)];
  }
  drawEffects(game, ui, dt) {
    const ctx = this.ux;
    const [bx0, bx1, bz0, bz1] = this.viewTiles();

    this.ambience.drawWorld(ctx, this, game, dt, bx0, bx1, bz0, bz1);
    drawTrailOverlay(this, ctx, game, dt);
    this.drawNight(ctx, game, dt, bx0, bx1, bz0, bz1);

    // the opening's planting guide: the ground to plant, and a finger when the player is stuck (guide.js)
    if (ui.guide && !ui.clean) drawGuide(ctx, this, game, ui.guide, [bx0, bx1, bz0, bz1]);

    // brush ring
    if (ui.hover && ui.previewTiles && !ui.clean) {
      const cx = ui.hover.x + 0.5, cz = ui.hover.y + 0.5, R = ui.brushR + 0.5;
      const floor = game.catalog.definition.buoyTrails && ui.tool === 'trail' ? this.seaY : null; // (buoys: the ring floats on the surface where they'll go)
      ctx.strokeStyle = 'rgba(255,248,220,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k <= 36; k++) {
        const a = k / 36 * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
        const p = this.project(x, Math.max(floor ?? -1e9, this.heightAtScene(x, z)) + 0.06, z);
        k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // label for the selected animal
    const sel = ui.clean ? null : game.selectedAgent;
    if (sel) {
      const s = this.actors.pose.get(sel.id);
      if (s?.visible) {
        // A small name tag floating clear above the animal: anchored above the highest of its
        // body and its modelled height, a fixed gap above that on screen, with a short stem.
        const top = Math.max(s.y + s.h, s.center.y + s.h * 0.6) + 0.06;
        const p = this.project(s.x, top, s.z), lift = 14;
        const def = animalDef(sel, game.catalog), label = def.name, y = p.y - lift;
        // ...with a ♂ or ♀ after the name
        const male = isMale(def, sel), sym = male ? '\u2642' : '\u2640';
        ctx.font = '700 11px Nunito, sans-serif';
        const nw = ctx.measureText(label).width;
        ctx.font = '700 14px Nunito, "Segoe UI Symbol", "Apple Symbols", sans-serif';
        const sw = ctx.measureText(sym).width, gap = 4;
        const tw = nw + gap + sw + 16, th = 19, x0 = p.x - (nw + gap + sw) / 2, ty = y - th / 2 + 0.5;
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = 'rgba(255,241,184,0.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y + lift - 4); ctx.stroke();
        ctx.fillStyle = 'rgba(22,30,24,0.72)'; ctx.beginPath(); ctx.roundRect(p.x - tw / 2, y - th, tw, th, th / 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,241,184,0.35)'; ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = '700 11px Nunito, sans-serif'; ctx.fillStyle = '#fff6dc'; ctx.fillText(label, x0, ty);
        ctx.font = '700 14px Nunito, "Segoe UI Symbol", "Apple Symbols", sans-serif'; ctx.fillStyle = male ? '#8ccbff' : '#ffa8c6'; ctx.fillText(sym, x0 + nw + gap, ty);
        ctx.restore();
      }
    }

    // weather (the season tint, dry glare and golden hour are the light's own now: WASH_*)
    const wp = this.weatherParticles, kind = game.weather;
    const want = this.weatherOn === false ? 0 : Math.round((kind === 'rain' ? 240 : kind === 'snow' ? 150 : 0) * (this.quality === 'light' ? 0.25 : this.light ? 0.5 : 1));
    while (wp.length < want) wp.push({ x: Math.random() * this.vw, y: Math.random() * this.vh, s: 0.6 + Math.random() * 0.8 });
    if (wp.length > want) wp.length = want;
    if (kind === 'rain') {
      ctx.fillStyle = 'rgba(50,60,75,0.045)'; ctx.fillRect(0, 0, this.vw, this.vh);
      ctx.strokeStyle = 'rgba(210,225,240,0.45)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const p of wp) {
        p.x += -120 * dt * p.s; p.y += 700 * dt * p.s;
        if (p.y > this.vh) { p.y -= this.vh + 20; p.x = Math.random() * (this.vw + 100); }
        if (p.x < -10) p.x += this.vw + 20;
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3 * p.s, p.y + 14 * p.s);
      }
      ctx.stroke();
    } else if (kind === 'snow') {
      ctx.fillStyle = 'rgba(250,252,255,0.85)';
      for (const p of wp) {
        p.x += Math.sin(this.time + p.s * 10) * 20 * dt; p.y += 50 * dt * p.s;
        if (p.y > this.vh) { p.y -= this.vh + 10; p.x = Math.random() * this.vw; }
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * p.s, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'cloud') { ctx.fillStyle = 'rgba(60,70,80,0.04)'; ctx.fillRect(0, 0, this.vw, this.vh); }
  }
}

// Surface contacts are queued after posing, before the scene is drawn.
const DRY = new Set([T.PASTURE, T.FIELD, T.SOIL, T.GRAVEL, T.ROAD, T.TRAIL]);
Renderer.prototype.updateTrails = function (game, dt) {
  const w = this.world, fx = this.trailFx || (this.trailFx = []);
  const random = this.trailRng || (this.trailRng = mulberry32(0x74726169)); // visual-only randomness
  const water = this.waterLife, sea = this.seaY;
  const impact = (x, z, size, life, spray) => {
    if (!water.ring(x, z, size, life, 0.65, null, sea)) return;
    if (spray) splash(fx, random, x, water.surface(x, z, sea), z, spray);
  };
  const dry = game.weather !== 'rain' && game.weather !== 'snow' && snow.uSnow.value < 0.05 && this.terrain.tiles.wet.value < 0.25;
  if ((this.eyeOn || this.zoom > 0.45) && game.speed > 0 && dt > 0) for (const a of this.actors.visibleWildlife) {
    const st = this.actors.pose.get(a.id);
    if (!st) continue;
    // a plunging booby throws up a splash where it goes into the sea and leaves a ring where it comes
    // up; a noddy's dip leaves a small ring (sim/fishing.js); a kingfisher's dive splashes too, as it meets the water (billFisher), and so do an
    // eagle's feet as they take a fish (st.snatch)
    const plunging = (a.state === 'fish' ? a.fishing?.phase === 'under' ? 'under' : a.fishing?.phase === 'touch' ? 'touch' : null : null) || (st.plunge > 0.05 && trait(animalDef(a, game.catalog), 'billFisher') && st.y < (waterSurfaceY(w, a.x, a.y) ?? -Infinity) + 0.1 ? 'under' : null)
      || (st.snatch > 0.5 && st.y < (waterSurfaceY(w, a.x, a.y) ?? -Infinity) + 0.1 ? 'under' : null);
    if (plunging !== (st.plunging ?? null)) {
      if (plunging === 'under') impact(a.x, a.y, 0.6, 1.3, 1);
      else if (plunging || st.plunging === 'under') impact(a.x, a.y, 0.35, 0.8, 0);
      st.plunging = plunging;
    }
    if (st.shake) shakeSpray(fx, random, a, st, animalDef(a, game.catalog), dt);
    if (a.flying) continue;
    slapSplash(a, st, impact, this.eyeOn ? 4.5 : this.zoom); // (a beaver's tail: animals/tail-slap-pose.js)
    slideSplash(a, st, impact, this.eyeOn ? 4.5 : this.zoom); // (an otter off a bank: actors-slide.js)
    baskSplash(a, st, impact, this.eyeOn ? 4.5 : this.zoom); // (a turtle off its log: actors-bask.js)
    const xi = Math.floor(a.x), yi = Math.floor(a.y);
    if (!w.inb(xi, yi)) continue;
    const i = w.idx(xi, yi), t = w.terrain[i], def = animalDef(a, game.catalog);
    const wet = isWater(t);
    if (wet && sea != null && st.y >= sea - 0.1 && st.gait > 0.3 && random() < dt * 1.8 * st.gait)
      water.ring(a.x, a.y, 0.5, 1.3, 0.45, -st.yaw, sea);
    // Alternate hind feet on the drawn stride. A blocked animal doesn't shed a trail.
    if (def.move === 'ground' && def.sprite.len >= 20 && Number.isFinite(st.legPhase)) {
      const step = Math.floor(st.legPhase / Math.PI), last = st.trailStep;
      st.trailStep = step;
      if (last != null && last !== step && st.gait > 0.5 && (st.leapU ?? -1) < 0) {
        const len = def.sprite.len * st.sc, side = (step % 2 ? 1 : -1) * 0.085 * len;
        const x = a.x - Math.cos(st.yaw) * len * 0.27 + Math.sin(st.yaw) * side;
        const z = a.y + Math.sin(st.yaw) * len * 0.27 + Math.cos(st.yaw) * side;
        if (wet && st.y + st.h > (water.surface(x, z, sea) ?? Infinity) && random() < 0.6) impact(x, z, 0.28, 0.75, 0.34);
        else if (!wet && dry && (DRY.has(t) || game.catalog.definition.savanna && game.season > 0)
          && !(w.ground[i] && w.groundG[i] > 0.7 && !game.catalog.definition.savanna) && random() < 0.55 * st.gait)
          kickDust(fx, random, x, this.heightAtScene(x, z), z, st.yaw, clamp(len, 0.35, 1.25));
      }
    }
    // a raptor or owl plucking its catch sends up a little puff of feathers (or fur) with each tug,
    // in the prey's colours, which drifts down and fades (eating-pose.js pluckTug; drawing only)
    if (a.prey && !a.prey.fish && a.state === 'feed' && def.move === 'fly') {
      const tug = pluckTug(a, this.time);
      if (tug && !st.plucked) {
        const pd = game.catalog.animals[a.prey.sp], f = (def.sprite.len || def.sprite.size || 10) * 0.012;
        const px = a.x + Math.cos(st.yaw) * f, pz = a.y - Math.sin(st.yaw) * f;
        for (let d = 0; d < 5; d++) fx.push({ k: 'down', x: px, z: pz, y: st.y + 0.04, y0: st.y, vx: (random() - 0.5) * 0.9, vz: (random() - 0.5) * 0.9, vy: 0.2 + random() * 0.3,
          life: 1.4 + random() * 0.8, max: 2.2, c: d ? pd?.sprite.breast || pd?.sprite.color : pd?.sprite.color });
      }
      st.plucked = tug;
    }
    // a leaping salmon throws up a splash where it leaves the water and where it lands
    if (def.special === 'salmon' && wet) {
      const jp = st.jp ?? -1; // (the leap actors.js drew: none while it holds still)
      if ((jp >= 0) !== !!st.leaping) {
        st.leaping = jp >= 0;
        const ahead = st.leaping ? 0 : 0.45, sx = a.x + Math.cos(st.yaw) * ahead, sz = a.y - Math.sin(st.yaw) * ahead;
        impact(sx, sz, 0.8, 1.2, 0.86);
      }
    }
    // a pouncing cat or fox kicks up dust (a splash in the shallows) where it springs and lands
    if ((st.leapU ?? -1) >= 0 !== !!st.pouncing) {
      st.pouncing = !st.pouncing;
      const ahead = st.pouncing ? -0.2 : 0.25, sx = a.x + Math.cos(st.yaw) * ahead, sz = a.y - Math.sin(st.yaw) * ahead, s = (def.sprite.len || 20) / 36;
      if (wet) impact(sx, sz, 0.6, 1, 0.72);
      else if (dry) kickDust(fx, random, sx, this.heightAtScene(sx, sz), sz, st.yaw, s);
    }
    // a longtom skipping away from a hunter splashes each time it leaves the sea and lands again
    if (def.sprite.escape === 'skip' && (st.skipP ?? -1) >= 0 !== !!st.skipping) {
      st.skipping = !st.skipping;
      const ahead = st.skipping ? 0 : 0.3, sx = a.x + Math.cos(st.yaw) * ahead, sz = a.y - Math.sin(st.yaw) * ahead;
      impact(sx, sz, 0.55, 0.9, 0.62);
    }
    // WaterLife.animals owns drinking and freshwater wakes.
    if (a.bird?.kind === 'bathe' && a.bird.water && random() < dt * 2) {
      const [x, z] = a.bird.water, surface = waterSurfaceY(w, x, z);
      if (surface != null) impact(x, z, 0.45, 1.1, 0.4);
    }
  }
  updateFootfalls(this, dt);
};

function drawTrailOverlay(renderer, ctx, game, dt) {
  const fx = renderer.trailFx, z = renderer.zoom;
  drawCatchPuffs(renderer, ctx, game, dt, renderer.trailRng);
  for (let k = fx.length - 1; k >= 0; k--) {
    const p = fx[k];
    if (p.k === 'down') {
      p.life -= dt;
      if (p.life <= 0) { fx.splice(k, 1); continue; }
      // (a feather drifting: up with the tug, then floating down, swaying, never below the ground it rose from)
      p.x += (p.vx + Math.sin(p.life * 5 + p.vz * 9) * 0.12) * dt; p.z += p.vz * dt; p.vy = Math.max(-0.12, p.vy - 1.2 * dt); p.y = Math.max(p.y0, p.y + p.vy * dt);
      p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2;
      if (!renderer.actors.view.visible(p.x, p.y, p.y, p.z, 1)) continue;
      const d = renderer.project(p.x, p.y, p.z), a = Math.min(1, p.life / 0.6) * 0.9, r = Math.max(0.8, 0.4 * z); // (a feather's size at this zoom: about a tenth of a falcon)
      ctx.globalAlpha = a; ctx.fillStyle = p.c || '#d8d0c4';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, r * 1.6, r * 0.8, p.life * 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      continue;
    }
  }
}

// A fish eaten by another fish: a faint, dark red-brown cloud of a few soft blobs where it was
// taken, drifting apart and fading in about a second and a half. The game keeps the last few
// catches in a ring (game.js onPredation); the blobs live in a fixed pool, nothing is allocated.
const PUFF = Array.from({ length: 30 }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1 }));
function drawCatchPuffs(r, ctx, game, dt, random) {
  const c = game.fishCatches;
  if (c && r.puffSeen !== c.n) {
    for (let n = Math.max(r.puffSeen ?? c.n, c.n - 8); n < c.n; n++) {
      const k = n % 8, st = r.actors.pose.get(c.id[k]), x = c.x[k], z = c.y[k];
      const y = st?.y ?? (r.heightAtScene(x, z) + 0.3);
      for (let b = 0, used = 0; b < PUFF.length && used < 6; b++) {
        const p = PUFF[b]; if (p.life > 0) continue;
        used++; p.max = p.life = 1.2 + random() * 0.8; p.x = x; p.y = y; p.z = z; p.r = 0.6 + random() * 0.6;
        p.vx = (random() - 0.5) * 0.35; p.vz = (random() - 0.5) * 0.35; p.vy = 0.02 + random() * 0.06;
      }
    }
    r.puffSeen = c.n;
  }
  for (const p of PUFF) {
    if (p.life <= 0) continue;
    p.life -= dt; if (p.life <= 0) continue;
    p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5;
    if (!r.actors.view.visible(p.x, p.y, p.y, p.z, 1)) continue;
    const f = 1 - p.life / p.max, d = r.project(p.x, p.y, p.z), s = (3 + f * 9) * p.r * Math.max(0.6, r.zoom);
    ctx.fillStyle = `rgba(92,38,30,${(0.32 * Math.min(1, f * 6) * (1 - f)).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(d.x, d.y, s, s * 0.8, 0, 0, 7); ctx.fill();
  }
}

// Night-time glimpses, in the blue dusk and before dawn: fireflies drifting and blinking over
// meadows and marshes (Hollis in summer, the Amazon all year), and eye-shine from the animals
// out on the Serengeti grass.
const FIREFLY_HAB = new Set([H.MEADOW, H.MARSH, H.SHRUB, H.RIPARIAN, H.YOUNG_FOREST]);
Renderer.prototype.drawNight = function (ctx, game, dt, bx0, bx1, bz0, bz1) {
  const n = this.night || 0, w = this.world, flies = this.flies || (this.flies = []);
  // (the night's darker, bluer light is the light's own now: WASH_NIGHT)
  const flyOn = ((game.catalog.definition.id === 'pnw' || game.catalog.definition.id === 'atlanta') && (game.season === 1 || game.season === 2)) || game.catalog.definition.id === 'amazon' || (game.catalog.definition.id === 'chinandega' && (game.season === 1 || game.season === 2));
  const want = n > 0.05 && flyOn && this.zoom > 0.5 && game.weather !== 'rain' ? Math.round(90 * n * (this.fireflyBoost || 1) * (this.light ? 0.5 : 1)) : 0;
  for (let tries = 0; flies.length < want && tries < 12 * (this.fireflyBoost || 1); tries++) {
    const x = bx0 + Math.floor(Math.random() * (bx1 - bx0 + 1)), z = bz0 + Math.floor(Math.random() * (bz1 - bz0 + 1));
    if (!w.inb(x, z) || !FIREFLY_HAB.has(w.habitat[w.idx(x, z)])) continue;
    flies.push({ x: x + Math.random(), z: z + Math.random(), h: 0.25 + Math.random() * 0.8, ph: Math.random() * 20, vx: 0, vz: 0, life: 8 + Math.random() * 10 });
  }
  if (flies.length > want) flies.splice(0, flies.length - want);
  for (let k = flies.length - 1; k >= 0; k--) {
    const f = flies[k];
    f.life -= dt; if (f.life <= 0) { flies.splice(k, 1); continue; }
    f.vx += (Math.random() - 0.5) * dt * 0.8; f.vz += (Math.random() - 0.5) * dt * 0.8; f.vx *= 0.98; f.vz *= 0.98;
    f.x += f.vx * dt; f.z += f.vz * dt; f.ph += dt;
    const boost = this.fireflyBoost > 1, blink = Math.max(0, Math.sin(f.ph * 1.3)) ** (boost ? 2 : 3); // (a firefly night: more of them lit at once)
    if (blink < 0.03) continue;
    const p = this.project(f.x, this.heightAtScene(f.x, f.z) + f.h, f.z), r = (2.5 + 4.5 * blink) * Math.max(0.8, this.zoom * 0.75) * (boost ? 1.15 : 1);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
    g.addColorStop(0, `rgba(236,255,150,${(0.95 * blink * n).toFixed(3)})`); g.addColorStop(0.35, `rgba(200,240,90,${(0.4 * blink * n).toFixed(3)})`); g.addColorStop(1, 'rgba(200,240,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, 7); ctx.fill();
  }
  // Coral spawning night on the reef: pink and cream bundles of eggs drift up off the living coral
  // to the surface (the night of the spawning each year, and through its keystone moment).
  // (a night lasts many game days, so the spawning shows through the first whole night after it,
  // once a year, rather than only on the spawning day itself)
  const sd = game.flags.spawnDay;
  if (sd != null && sd !== this.spawnSeen && game.day - sd < 40) {
    if (n > 0.05) this.spawnOn = sd;
    else if (this.spawnOn === sd) this.spawnSeen = sd; // that night is over
  }
  const spawnNight = game.catalog.definition.look.underwater && (this.spawnBoost > 0 || (this.spawnOn === sd && sd !== this.spawnSeen));
  const eggs = this.eggs || (this.eggs = []), seaY = this.seaY;
  const wantEggs = spawnNight && n > 0.05 && this.zoom > 0.5 ? Math.round(420 * n * (this.spawnBoost > 0 ? 1.6 : 1) * (this.light ? 0.5 : 1)) : 0;
  for (let tries = 0; eggs.length < wantEggs && tries < 120; tries++) {
    const x = bx0 + Math.floor(Math.random() * (bx1 - bx0 + 1)), z = bz0 + Math.floor(Math.random() * (bz1 - bz0 + 1));
    if (!w.inb(x, z)) continue;
    const i = w.idx(x, z);
    if (!w.tree[i] || w.treeG[i] < 0.4) continue;
    const x0 = x + 0.2 + Math.random() * 0.6, z0 = z + 0.2 + Math.random() * 0.6, y0 = this.heightAtScene(x0, z0) + 0.12 + Math.random() * 0.1;
    eggs.push({ x: x0, z: z0, y: y0, vy: 0.05 + Math.random() * 0.06, ph: Math.random() * 6, life: 9 + Math.random() * 8, c: Math.random() < 0.7 ? [246, 160, 170] : [250, 226, 196] });
  }
  if (eggs.length > wantEggs) eggs.splice(0, eggs.length - wantEggs);
  for (let k = eggs.length - 1; k >= 0; k--) {
    const e = eggs[k];
    e.life -= dt; if (e.life <= 0) { eggs.splice(k, 1); continue; }
    e.ph += dt; e.y = Math.min(seaY - 0.02, e.y + e.vy * dt); e.x += Math.sin(e.ph * 0.7) * 0.02 * dt; e.z += 0.03 * dt;
    const p = this.project(e.x, e.y, e.z), r = Math.max(1.8, this.zoom * 2.2), a = Math.min(1, e.life / 2, (e.y >= seaY - 0.021 ? 0.75 : 1)) * Math.min(1, n * 1.5);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
    g.addColorStop(0, `rgba(${e.c[0]},${e.c[1]},${e.c[2]},${a.toFixed(3)})`); g.addColorStop(0.4, `rgba(${e.c[0]},${e.c[1]},${e.c[2]},${(a * 0.6).toFixed(3)})`); g.addColorStop(1, `rgba(${e.c[0]},${e.c[1]},${e.c[2]},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
  }
  // eye-shine: a pair of small lights on the heads of animals looking toward you out on the grass
  if (game.catalog.definition.savanna && n > 0.25 && this.zoom > 0.6) {
    const t = this.time;
    for (const a of this.actors.visibleWildlife) {
      const def = animalDef(a, game.catalog);
      if (def.move !== 'ground' || (def.sprite.len || 0) < 20 || hash2(a.id, 3, 9) > 0.55) continue;
      const st = this.actors.pose.get(a.id);
      if (!st || !st.eye || st.graze > 0.3 || st.x < bx0 || st.x > bx1 || st.z < bz0 || st.z > bz1) continue; // not while head-down grazing
      if (Math.sin(t * 0.7 + a.id * 2.3) < -0.2 || (t * 3 + a.id) % 7 < 0.15) continue; // looks away now and then, and blinks
      // each eye where the model has it, with the head dipped and bobbing as the shader moves it
      const [ex0, ey0, ez] = st.eye, [px, py] = st.eyePivot, dip = -st.graze * 0.9;
      const ca = Math.cos(dip), sa = Math.sin(dip), qx = ex0 - px, qy = ey0 - py, bent = st.dipR > 0 ? dipPoint(st.dip, ex0, ey0, st.dipR, [0, 0], false, true) : null; // (a grazer's neck dip, the eye on its skull: neck-dip.js)
      const ex = bent ? bent[0] : px + qx * ca - qy * sa, ey = (bent ? bent[1] : py + qx * sa + qy * ca) + st.bob;
      // (its head leading a turn, turn-bend.js: the eyes come round about the neck's base)
      const c = Math.cos(st.yaw + (st.lead || 0)), sn = Math.sin(st.yaw + (st.lead || 0)), s = st.sc, nx = st.lead ? (st.neckX ?? 0) * s : 0;
      const ox = st.x + nx * (Math.cos(st.yaw) - c), oz = st.z - nx * (Math.sin(st.yaw) - sn);
      // only animals facing the camera shine, and only from the eye on the near side of the head
      const cx = this.camera.position.x - st.x, cz = this.camera.position.z - st.z, cl = Math.hypot(cx, cz) || 1;
      const face = (c * cx - sn * cz) / cl, across = (sn * cx + c * cz) / cl;
      if (face < 0.1) continue;
      const col = def.prey ? `rgba(210,255,120,${(0.9 * n).toFixed(3)})` : `rgba(255,236,170,${(0.75 * n).toFixed(3)})`;
      ctx.fillStyle = col;
      for (const side of [-1, 1]) {
        if (side * across < -0.55) continue;
        const lx = ex * s, lz = side * ez * s;
        const p = this.project(ox + c * lx + sn * lz, st.y + ey * s, oz - sn * lx + c * lz);
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(1.9, 0.7 + this.zoom * 0.3), 0, 7); ctx.fill();
      }
    }
  }
};

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
function ramp(v, stops, alpha) {
  v = clamp(v, 0, 1);
  let a = stops[0], b = stops[stops.length - 1];
  for (let k = 0; k < stops.length - 1; k++) if (v >= stops[k][0] && v <= stops[k + 1][0]) { a = stops[k]; b = stops[k + 1]; break; }
  const t = (v - a[0]) / Math.max(1e-6, b[0] - a[0]);
  const A = hexRgb(a[1]), B = hexRgb(b[1]);
  return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, alpha];
}
function parseRgba(s) {
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (!m) return [1, 1, 1, 0.3];
  const p = m[1].split(',').map(Number);
  return [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1];
}
