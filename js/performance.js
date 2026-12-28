// Lightweight frame CPU summaries; deeper diagnostics remain opt-in.
// No GPU synchronization or method wrapping during normal play.
// Checking every shader for compile errors makes the browser finish compiling it then and there,
// a hitch each time a new material first draws. Players can't act on the log, so only local
// development and the checks keep it.
export const CHECK_SHADERS = typeof location === 'undefined' || ['localhost', '127.0.0.1', ''].includes(location.hostname);

// Planting now measures the complete production action, including Undo history.
export const PERFORMANCE_BENCHMARK_REVISION = 'ecosystem-profile-2';
export const percentile = (values, p) => values.length
  ? [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] : null;

// Aggregate the whole analytics window without retaining an object for every frame.
// Tenths-of-a-millisecond bins give the same displayed precision as the overlay.
export const CPU_STAGES = ['simulation', 'render', 'interface'];
// The parts of the render stage, in the order Renderer.draw laps them (perf_sample's draw_<part>_ms
// and draw_<part>_p95_ms; 'submit' is lapped too but reported as cpu_submit_ms, as before).
// camera: view eases and the automatic resolution and Detail; ground: the ground's repaint and water
// patches; plants: plant region rebuilds; overlay: the map overlay and brush preview; impostors: tree
// card bakes; animals: animal poses and pollinators; plant_view: choosing and batching the plants in
// view; shadows: choosing shadow casters; effects: rain, snow, fireflies, leaves; other: light, sky,
// camera follow, lens, water surface.
export const DRAW_PARTS = ['camera', 'ground', 'plants', 'overlay', 'impostors', 'animals', 'plant_view', 'shadows', 'submit', 'effects', 'other'];
// A slow frame for perf_sample's slow_frames_pct: slower than 30 fps and half again the frame loop's
// own pace (createFrameLoop's pace(): its interval, but never longer than the cap's, since a machine
// overrunning every refresh measures its own drawing as the refresh). At 60 that is the old 34 ms;
// held to 30 it is a frame that missed a screen refresh (50 ms at 60 Hz), not one a millisecond past
// 33.3, which by the old 34 ms line read 15% slow on strong chips against 1.5% at 60
// (performance-review-2026-11-26.md).
export const slowFrameMs = (intervalMs, capMs) => Math.max(34, 1.5 * Math.min(intervalMs || capMs || 0, capMs || intervalMs || 0));
export const DRAW_REPORTED = DRAW_PARTS.filter(k => k !== 'submit');
export class FrameCpuStats {
  // (prefix: the analytics field names, cpu_render_ms and so on; the GPU timer uses 'gpu')
  constructor(keys = CPU_STAGES, prefix = 'cpu') { this.keys = keys; this.prefix = prefix; this.reset(); }
  reset() {
    this.frames = 0;
    this.stages = this.keys.map(() => ({ total: 0, bins: new Map() }));
  }
  record({ timings }) {
    if (!this.keys.every(key => Number.isFinite(timings?.[key]) && timings[key] >= 0)) return;
    this.frames++;
    this.keys.forEach((key, i) => {
      const s = this.stages[i], ms = timings[key], bin = Math.round(ms * 10);
      s.total += ms; s.bins.set(bin, (s.bins.get(bin) || 0) + 1);
    });
  }
  sample(reset = true) {
    const P = this.prefix, out = { [`${P}_frames`]: this.frames };
    this.keys.forEach((key, i) => {
      const s = this.stages[i]; let count = 0, p95 = null;
      for (const [bin, n] of [...s.bins].sort((a, b) => a[0] - b[0])) {
        count += n;
        if (count > Math.floor(this.frames * .95)) { p95 = bin / 10; break; }
      }
      out[`${P}_${key}_ms`] = this.frames ? +(s.total / this.frames).toFixed(1) : null;
      out[`${P}_${key}_p95_ms`] = p95;
    });
    if (reset) this.reset();
    return out;
  }
}

// Where a frame's time goes outside the game's own work (frame-gaps in posthog-player-perf.md). On weak
// laptops in Dec 2026 a frame took ~50 ms, the game's work ~13 and the chip's timer ~15: about 30 ms was
// nobody's. Per drawn frame this keeps how many screen refreshes it took against the pace the loop
// aims for (on time, one late, two or more late: a frame a little over 33 ms at a cap of 30 on 60 Hz
// waits a whole refresh and the rate falls to 20), how late the browser called the frame after its
// own frame start (other main-thread tasks ahead of it), and the idle time between the game's work
// and the next frame. Tenths-of-a-millisecond bins, as FrameCpuStats.
export class FrameGapStats {
  constructor() { this.reset(); }
  reset() { this.frames = 0; this.paced = 0; this.late1 = 0; this.late2 = 0; this.idle = 0; this.gaps = new Map(); this.lates = new Map(); }
  // (interval: ms since the last drawn frame; work: this frame's own work; late: ms from the browser's
  // frame start to the game's callback; pace: createFrameLoop's pace())
  record({ interval, work, late }, pace) {
    if (!(interval > 0) || !Number.isFinite(interval)) return;
    this.frames++;
    const bin = (m, v) => { const k = Math.round(v * 10); m.set(k, (m.get(k) || 0) + 1); };
    bin(this.gaps, interval);
    if (late >= 0 && Number.isFinite(late)) bin(this.lates, late);
    if (work >= 0) this.idle += Math.max(0, interval - work);
    const period = pace?.intervalMs && pace?.every ? pace.intervalMs / pace.every : null;
    if (period && pace.refreshHz) {
      this.paced++;
      const extra = Math.round((interval - pace.intervalMs) / period);
      if (extra === 1) this.late1++; else if (extra >= 2) this.late2++;
    }
  }
  static pct(bins, n, p) {
    let count = 0;
    for (const [k, c] of [...bins].sort((a, b) => a[0] - b[0])) { count += c; if (count > Math.floor(n * p)) return k / 10; }
    return null;
  }
  sample(reset = true) {
    const n = this.frames, m = this.paced, L = [...this.lates.values()].reduce((a, b) => a + b, 0);
    const out = {
      gap_p50_ms: n ? FrameGapStats.pct(this.gaps, n, .5) : null, gap_p95_ms: n ? FrameGapStats.pct(this.gaps, n, .95) : null,
      // (only frames whose pace was known: the screen's refresh measured, and frames not overrunning it)
      gap_on_time_pct: m ? Math.round((m - this.late1 - this.late2) / m * 100) : null,
      gap_late1_pct: m ? Math.round(this.late1 / m * 100) : null, gap_late2_pct: m ? Math.round(this.late2 / m * 100) : null,
      raf_late_ms: L ? FrameGapStats.pct(this.lates, L, .5) : null, raf_late_p95_ms: L ? FrameGapStats.pct(this.lates, L, .95) : null,
      idle_ms: n ? +(this.idle / n).toFixed(1) : null,
    };
    if (reset) this.reset();
    return out;
  }
}

// The browser's Long Animation Frames (Chrome and Edge 123+): every frame whose main-thread work ran
// over 50 ms, split into the game's frame callback, other scripts (timers, events, messages), style and
// layout, and the rest (garbage collection, paint, the browser's own work). Reported per second of the
// sample, so a 20 fps laptop shows whether its main thread is busy (long frames) or idle (none: the wait
// is the graphics chip or the screen's refresh). loaf_top is the busiest other script's invoker, a
// browser-made name such as "TimerHandler:setTimeout" or "HTMLCanvasElement.onpointermove", never page
// text. Browsers without it report loaf_supported false and nothing else.
export function watchLongFrames({ clock = () => performance.now(), Observer = globalThis.PerformanceObserver } = {}) {
  const supported = !!Observer?.supportedEntryTypes?.includes?.('long-animation-frame');
  let W, start = clock();
  const reset = () => { W = { n: 0, ms: 0, ours: 0, script: 0, layout: 0, invokers: new Map() }; start = clock(); };
  reset();
  const S = {
    supported,
    entry(en) {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (en.startTime < start) return; // (begun before this window, as the loading's long tasks are)
      const end = en.startTime + en.duration;
      W.n++; W.ms += en.duration;
      const layout = en.styleAndLayoutStart > 0 ? Math.max(0, end - en.styleAndLayoutStart) : 0;
      W.layout += layout;
      for (const s of en.scripts || []) {
        const d = s.duration || 0;
        if (s.invokerType === 'user-callback' && /FrameRequestCallback/.test(s.invoker || '')) { W.ours += d; continue; }
        W.script += d;
        const k = String(s.invoker || s.invokerType || 'unknown').replace(/[^\w.:-]/g, '').slice(0, 48);
        W.invokers.set(k, (W.invokers.get(k) || 0) + d);
      }
    },
    hidden() { reset(); }, // (a hidden spell's time isn't playing time)
    sample(doReset = true) {
      if (!S.supported) return { loaf_supported: false };
      const s = Math.max(0.001, (clock() - start) / 1000), per = v => +(v / s).toFixed(1);
      let top = null, topMs = 0;
      for (const [k, v] of W.invokers) if (v > topMs) { top = k; topMs = v; }
      const rest = Math.max(0, W.ms - W.ours - W.script - W.layout);
      const out = { loaf_supported: true, loaf_per_s: per(W.n), loaf_ms_per_s: per(W.ms), loaf_ours_ms_per_s: per(W.ours),
        loaf_script_ms_per_s: per(W.script), loaf_layout_ms_per_s: per(W.layout), loaf_rest_ms_per_s: per(rest),
        loaf_top: top, loaf_top_ms_per_s: per(topMs) };
      if (doReset) reset();
      return out;
    },
  };
  if (supported) {
    try { new Observer(list => { for (const en of list.getEntries()) S.entry(en); }).observe({ type: 'long-animation-frame', buffered: false }); }
    catch (e) { S.supported = false; }
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => S.hidden());
  return S;
}

// Built-in graphics that the analytics show running the game at about half the frame rate on
// High that they manage on Fast (Intel HD and UHD Graphics; AMD's integrated Radeon, which names
// no model). Newer Intel chips reporting plain "Intel(R) Graphics", Iris Xe and discrete
// Radeons aren't matched.
export const weakGpu = name => !!name &&
  (/\bIntel\b.*\bU?HD Graphics\b/i.test(name) || /\bRadeon(\(TM\))?\s*(R[2-7]\b|Graphics\b|Vega\b)/i.test(name));

// The graphics chip's name, read from a throwaway context, for choices that must be made before
// the game's own WebGL context exists (antialiasing can't be changed afterwards).
export function probeGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 80) : null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch (e) { return null; }
}

// Whether this browser gives a page a WebGL 2 context at all (three.js needs one). False where 3D
// graphics are switched off or blocked, as on many managed school Chromebooks.
export function webgl2Available() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (e) { return false; }
}

// How long the graphics chip takes to draw a frame (the shadow map and the view), from a timer
// query on every `every`th frame. The result is read a few frames later, once the chip has
// finished, so the timing never makes the processor wait. Browsers without the timer extension
// (Safari, some locked-down ones) report nothing.
export class GpuTimer {
  constructor(gl, every = 15) {
    this.gl = gl; this.every = every; this.n = 0; this.active = null; this.pending = []; this.recent = [];
    try { this.ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2') || null; } catch (e) { this.ext = null; }
    this.stats = new FrameCpuStats(['frame'], 'gpu');
  }
  begin() {
    if (!this.ext || this.active || this.pending.length > 4 || ++this.n % this.every) return;
    this.active = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.active);
  }
  end() {
    if (!this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.active); this.active = null;
  }
  // (a "disjoint" spell, the chip's clock interrupted, makes the timings in flight meaningless)
  poll() {
    if (!this.pending.length) return;
    const gl = this.gl, disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    while (this.pending.length) {
      const q = this.pending[0];
      if (!disjoint && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!disjoint) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        this.stats.record({ timings: { frame: ms } });
        if (this.recent.length < 60) this.recent.push(ms); // (read and cleared by Renderer.autoQuality)
      }
      gl.deleteQuery(q); this.pending.shift();
    }
  }
  sample(reset = true) { return this.ext ? this.stats.sample(reset) : { gpu_frames: 0, gpu_frame_ms: null, gpu_frame_p95_ms: null }; }

}

export function renderObjectCounts(scene) {
  let meshes = 0, visibleMeshes = 0, instances = 0;
  scene.traverse(o => { if (o.isMesh) meshes++; });
  scene.traverseVisible(o => {
    if (o.isMesh) visibleMeshes++;
    if (o.isInstancedMesh) instances += o.count;
  });
  return { meshes, visibleMeshes, instances };
}

// Scoped probes also work in the live benchmark. Times are CPU work; nested
// phases overlap (daily ecology includes wildlife's daily work).
export class PerformancePhases {
  constructor(game, renderer) {
    this.restore = []; this.reset();
    for (const [object, method, label] of [
      [game, 'dailyTick', 'daily'], [game.wildlife, 'update', 'wildlife'],
      [renderer.flora, 'rebuild', 'plants'], [renderer.terrain, 'updateSurface', 'terrain'],
      [renderer.actors, 'update', 'actors'], [renderer.flora, 'updateView', 'visibility'],
      [renderer.flora, 'syncShadows', 'shadowSelection'], [renderer.flora, 'updateShadows', 'shadowSelection'],
    ]) {
      const original = object[method], probe = this;
      object[method] = function (...args) {
        const at = performance.now();
        try { return original.apply(this, args); }
        finally {
          probe.times[label] = (probe.times[label] || 0) + performance.now() - at;
          probe.calls[label] = (probe.calls[label] || 0) + 1;
        }
      };
      this.restore.push(() => { object[method] = original; });
    }
  }
  reset() { this.times = {}; this.calls = {}; }
  dispose() { for (const restore of this.restore.reverse()) restore(); this.restore.length = 0; }
}

// Hide only vegetation drawing, including its shadow casters. Keep all CPU
// updates and non-plant scenery. Restore visibility even if drawing throws.
// Reef dots also contain buoys, so that shared accessory batch remains visible.
export function withoutVegetation(flora, draw, keepSharedDots = false) {
  const hidden = new Map();
  const hide = mesh => { if (mesh && !hidden.has(mesh)) { hidden.set(mesh, mesh.visible); mesh.visible = false; } };
  try {
    for (const [key, pool] of flora.pools) {
      if (!/^(crown:|trunk:|bare:|tuft:|flower:|seed:|heads:|grasshead:|litter:|floorfern:|twig:|shrub:|shrubflower:|treeflower:|clamshell:|contact$|dot$)/.test(key) || keepSharedDots && key === 'dot') continue;
      for (const source of pool.subs.values()) for (const mesh of [source.mesh, source.proxy, source.viewShadow]) hide(mesh);
      for (const mesh of flora.plantView.meshes(pool)) hide(mesh);
      hide(flora.plantShadows.batches.get(pool)?.mesh);
    }
    for (const pool of flora.canopyPools.values()) hide(pool.mesh);
    return draw();
  } finally { for (const [mesh, visible] of hidden) mesh.visible = visible; }
}

export class PerformanceOverlay {
  constructor(game, renderer) {
    this.game = game; this.renderer = renderer; this.samples = []; this.lastPaint = 0;
    this.wildlife = game.wildlife;
    this.phases = new PerformancePhases(game, renderer);
    this.element = document.createElement('pre'); this.element.id = 'performance-overlay';
    this.element.setAttribute('aria-label', 'Performance diagnostics');
    this.element.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:10000;margin:0;padding:10px;background:#10251ee8;color:#e4ffe9;font:11px/1.5 monospace;pointer-events:none;border-radius:6px;max-width:calc(100vw - 20px);white-space:pre-wrap';
    document.body.append(this.element);
    this.onVisibility = () => { this.samples.length = 0; this.skipNext = true; this.phases.reset(); };
    document.addEventListener('visibilitychange', this.onVisibility);
  }
  begin() {
    if (this.game.wildlife !== this.wildlife) {
      this.phases.dispose(); this.phases = new PerformancePhases(this.game, this.renderer);
      this.wildlife = this.game.wildlife; this.samples.length = 0;
    }
    this.phases.reset();
  }
  record(sample) {
    if (document.hidden || this.skipNext) { this.skipNext = false; this.phases.reset(); return; }
    this.samples.push({ ...sample, phases: this.phases.times, shadow: this.renderer.lastShadowRedraw });
    if (this.samples.length > 180) this.samples.shift();
    this.phases.reset();
    const now = performance.now(); if (now - this.lastPaint < 500) return; this.lastPaint = now;
    const r = this.renderer, samples = this.samples, sum = samples.reduce((s, v) => s + v.interval, 0);
    const p95 = key => percentile(samples.map(v => v.timings[key] || 0), .95).toFixed(1);
    const counts = renderObjectCounts(r.scene), info = r.gl.info.render;
    const phase = key => percentile(samples.map(v => v.phases[key] || 0), .95).toFixed(1);
    this.element.textContent = `${(1000 * samples.length / sum).toFixed(1)} FPS · ${(sum / samples.length).toFixed(1)} ms/frame · p95 ${percentile(samples.map(v => v.interval), .95).toFixed(1)} ms
CPU p95: sim ${p95('simulation')} · render ${p95('render')} · UI ${p95('interface')} ms
Last frame: ${info.calls} draws · ${info.triangles.toLocaleString()} triangles
Scene: ${counts.meshes} meshes (${counts.visibleMeshes} enabled) · ${counts.instances.toLocaleString()} instances
CPU p95: plants ${phase('plants')} · terrain ${phase('terrain')} · actors ${phase('actors')} ms
Shadows: ${samples.filter(v => v.shadow).length}/${samples.length} refresh frames
${r.quality} · scale ${(r.resScale ?? 1).toFixed(2)} · DPR ${r.dpr} · shadows ${r.sun.castShadow ? 'on' : 'off'} · far trees ${r.flora.view[0] === 3 ? 'on' : 'off'}
Render CPU excludes GPU completion. Meshes include shadow proxies.`;
  }
}
