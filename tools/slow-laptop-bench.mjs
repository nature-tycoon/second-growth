// Slow-laptop benchmark: the real frame loop under Chrome's CPU slowdown, on the same farm, seed and
// camera path every run, so a before/after compares like with like. Per scenario (map x farm) it loads
// the game (load time), then for SECONDS plays a scripted camera path at normal speed while clicking a
// few controls, and reports the frame gap p50/p95/p99/max, freezes over 100 ms, fps, the clicks'
// Event Timing (as players' INP is measured) and where the slow frames went.
//   nice -n 15 node tools/slow-laptop-bench.mjs [maps=pnw,sumatra] [farms=new,mature] [runs=3] [cpu=4]
// BENCH_ROOTS=<a>,<b> alternates checkouts run by run (A B A B..., so machine drift lands on both);
// default: this checkout. BENCH_QUALITY=fast (slow players are on Fast or Light), BENCH_SECONDS=45,
// BENCH_FPS=30 (the frame cap; 30 as on battery, 'auto' or '60'), BENCH_YEARS=8 (the mature farm, grown once headless in the page and cached as a save in
// tools/release-output/bench-farms/, so every run and checkout loads the same farm), BENCH_PROFILE=1
// records a CPU profile and names the functions inside the slow frames (GC shows as "(garbage
// collector)", native and browser work as "(program)"), BENCH_OUT=<file> saves every row.
// CPU slowdown is a processor stress test, not a weak graphics chip (decision 0004): the GPU here is
// the Mac's. 1366x768 at one pixel a point, the commonest weak-laptop screen, resolution held at 1.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser, projectRoot, pause } from './browser-session.mjs';

const [mapsArg = 'pnw,sumatra', farmsArg = 'new,mature', runsArg = '3', cpuArg = '4'] = process.argv.slice(2);
const MAPS = mapsArg.split(','), FARMS = farmsArg.split(','), RUNS = Number(runsArg), CPU = Number(cpuArg);
const QUALITY = process.env.BENCH_QUALITY || 'fast', FPS = process.env.BENCH_FPS || '30', SECONDS = Number(process.env.BENCH_SECONDS || 45);
const YEARS = Number(process.env.BENCH_YEARS || 8), PROFILE = process.env.BENCH_PROFILE === '1';
const ROOTS = (process.env.BENCH_ROOTS || projectRoot).split(',');
const RUN_SEED = 424242, SETTLE = 8; // (seconds of play before measuring, after the farm is in place)
const FARM_DIR = join(projectRoot, 'tools/release-output/bench-farms');

const pct = (xs, q) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const r1 = n => n == null ? null : +(+n).toFixed(1);

// The per-frame probe, installed before the page's code: every animation frame's gap, each game frame's
// work by stage and drawing part, long animation frames with their scripts, and interactions.
const PROBE = `
  const B = window.__bench = { on: false, frames: [], work: [], loafs: [], events: [], marks: [] };
  document.addEventListener('DOMContentLoaded', () => {
    const l = document.getElementById('loading-screen');
    if (l) new MutationObserver(() => { if (l.classList.contains('done') && !B.ready) B.ready = performance.now(); }).observe(l, { attributes: true });
  });
  let last = null;
  const raf = t => { if (B.on && last != null) B.frames.push([t, t - last]); last = t; requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  try { new PerformanceObserver(l => { if (B.on) for (const e of l.getEntries()) B.loafs.push({ s: e.startTime, d: e.duration, block: e.blockingDuration, render: e.renderStart, layout: e.styleAndLayoutStart,
    scripts: e.scripts.map(x => ({ inv: x.invoker, type: x.invokerType, d: x.duration, src: (x.sourceURL || '').split('/').pop() + ':' + x.sourceFunctionName, layout: x.forcedStyleAndLayoutDuration })) }); }).observe({ type: 'long-animation-frame', buffered: false }); } catch {}
  new PerformanceObserver(l => { if (B.on) for (const e of l.getEntries()) if (e.interactionId) B.events.push({ name: e.name, id: e.interactionId, s: e.startTime, d: e.duration, ps: e.processingStart, pe: e.processingEnd }); }).observe({ type: 'event', durationThreshold: 16 });
  let sg;
  Object.defineProperty(window, 'secondGrowth', { configurable: true, get: () => sg, set(v) {
    sg = v; const R = v.renderer, rec = R.recordCpuFrame;
    R.recordCpuFrame = function (s) {
      if (B.on) B.work.push({ t: performance.now(), work: s.work, sim: s.timings.simulation, render: s.timings.render, ui: s.timings.interface, parts: this.partsReady ? { ...this.parts } : null, ph: B.ph ? { ...B.ph } : null });
      if (B.ph) for (const k in B.ph) delete B.ph[k];
      return rec.call(this, s);
    };
  } });
`;

// The camera path, by time since the measurement began (so a slower frame rate walks the same path):
// a normal view, a slow pan across the farm, a zoom out to a wide view and back, then a close look.
const PATH = `(t, c, T) => { const f = t / T, [cx, cy] = c;
  if (f < .25) return [cx, cy, .7];
  if (f < .5) { const u = (f - .25) / .25; return [cx - 18 + 36 * u, cy - 10 + 20 * u, .7]; }
  if (f < .75) { const u = (f - .5) / .25, z = u < .5 ? .7 - .45 * (u * 2) : .25 + .45 * ((u - .5) * 2); return [cx + 18, cy + 10, z]; }
  const u = (f - .75) / .25; return [cx + 18 - 12 * u, cy + 10 - 6 * u, 1.6]; }`;

async function farmSave(b, map) {
  const file = join(FARM_DIR, `${map}-${YEARS}y.json`);
  if (existsSync(file)) return readFile(file, 'utf8');
  console.log(`  growing the ${map} mature farm (${YEARS} years, once; cached in ${file})`);
  const save = await b.evaluate(`(async()=>{
    const {game,ui}=window.secondGrowth;
    const {releaseGame}=await import('/tools/release-fixtures.mjs');
    const fx=releaseGame(${JSON.stringify(map)},'forest');
    if(!game.restoreSave(fx.game.saveData())) throw new Error('Restore failed');
    for (const f of ['tree','treeG','shrub','ground']) game.border[f].set(fx.game.border[f]);
    game.speed=0; game.wildRng.setState(${RUN_SEED});
    for(let d=0;d<${YEARS}*120;d++){game.dailyTick(); for(let k=0;k<10;k++) game.wildlife.update(.1);}
    const {encodeFarm}=await import('/js/share-file.js'); const gz=await encodeFarm(game.saveData());
    let bin=''; for(let i=0;i<gz.length;i+=32768) bin+=String.fromCharCode(...gz.subarray(i,i+32768));
    return JSON.stringify({farm:btoa(bin), border:Object.fromEntries(['tree','treeG','shrub','ground'].map(f=>[f,Array.from(game.border[f])])), center:fx.center});
  })()`, 1800000);
  await mkdir(FARM_DIR, { recursive: true }); await writeFile(file, save);
  return save;
}

async function runOne(root, map, farm, run) {
  const b = await openBrowser({ label: 'slow-bench', root, software: false, width: 1366, height: 768, pixelRatio: 1 });
  try {
    await b.send('Page.enable');
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
    // (a player's defaults, as the slow group plays: Fast, held to 30 (on battery), autosave, sound, wind and
    // weather on; analytics off so nothing is sent, and the one-time hints already said)
    const settings = { analytics: false, autosave: true, music: true, nature: true, wind: true, weather: true, quality: QUALITY, qualityChosen: true,
      fastHintAt: 1, batteryHintAt: 1, softwareHintAt: 1, fps: FPS, shadows: true, dayCycle: true, v: 2 };
    await b.evaluate(`localStorage.clear();sessionStorage.clear();localStorage.setItem('second-growth-settings',${JSON.stringify(JSON.stringify(settings))});localStorage.setItem('second-growth-intro-seen','1');sessionStorage.setItem('second-growth-pending',JSON.stringify({map:${JSON.stringify(map)},mode:'free',difficulty:'standard',runSeed:${RUN_SEED}}));`);
    await b.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const t0 = Date.now();
    await b.navigate('/?bench=' + run);
    await b.waitFor('!!window.secondGrowth && !!window.__bench.ready', 'Game did not boot', 600000);
    const loadMs = await b.evaluate('window.__bench.ready');
    const gpu = await b.evaluate('window.secondGrowth.renderer.gpuName()');
    if (/SwiftShader|llvmpipe|software/i.test(gpu || '')) throw new Error('Hardware graphics unavailable');
    let center;
    if (farm === 'mature') {
      await b.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const data = await farmSave(b, map); // (grown unthrottled, once)
      center = await b.evaluate(`(async()=>{ const {game,ui}=window.secondGrowth, d=JSON.parse(${JSON.stringify(data)});
        const {decodeFarm}=await import('/js/share-file.js');
        if(!game.restoreSave(await decodeFarm(Uint8Array.from(atob(d.farm),c=>c.charCodeAt(0))))) throw new Error('Restore failed');
        for (const f in d.border) game.border[f].set(d.border[f]);
        if (ui.modalOpen) ui.closeModal(); ui.afterNewGame(); ui.refreshTop(true);
        game.wildRng.setState(${RUN_SEED}); return d.center; })()`, 300000);
      await b.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    } else {
      center = await b.evaluate('(()=>{const R=window.secondGrowth.renderer; return [R.target.x, R.target.z];})()');
    }
    // (the same start every run: speed 1, resolution held, panels closed, camera on the path's start)
    await b.evaluate(`(()=>{ const {game,renderer:R,ui}=window.secondGrowth;
      if (ui.modalOpen) ui.closeModal(); game.speed=1; ui.refreshTop?.(true); R.autoRes=false; R.setRes?.(1);
      if (R.valleyMist) R.valleyMist.force = 0;
      window.__benchCenter=${JSON.stringify(center)}; })()`);
    await pause(SETTLE * 1000);
    // (profiling: also time the game's own named parts per frame, and saves, so a slow frame says what it held)
    if (PROFILE) await b.evaluate(`(async()=>{ const {game,renderer:R}=window.secondGrowth, B=window.__bench;
      const {PerformancePhases}=await import('/js/performance.js'); B.ph=new PerformancePhases(game,R).times;
      const wrap=(o,m,l)=>{const f=o[m]; o[m]=function(...a){const t=performance.now(); try{return f.apply(this,a);}finally{B.ph[l]=(B.ph[l]||0)+performance.now()-t;}};};
      wrap(game,'saveData','saveData'); wrap(game,'update','gameUpdate'); wrap(R,'draw','draw'); })()`);
    if (PROFILE) { await b.send('Profiler.enable'); await b.send('Profiler.setSamplingInterval', { interval: 250 }); await b.send('Profiler.start'); }
    // the camera path runs inside the page, set before each frame's draw (camera only: no input handlers)
    await b.evaluate(`(()=>{ const {renderer:R}=window.secondGrowth, B=window.__bench, path=${PATH}, T=${SECONDS * 1000};
      const c0=window.__benchCenter; let start=null;
      const step=t=>{ if(start==null) start=t; const e=t-start; if(e>T) return; const [x,y,z]=path(e, c0, T);
        R.zoom=z; R.zoomGoal=null; R.centerOn(x,y); requestAnimationFrame(step); };
      requestAnimationFrame(step); B.t0=performance.now(); B.on=true; })()`);
    // clicks through the DevTools protocol (trusted input, measured by Event Timing like players' INP)
    const center2 = sel => b.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; const r=e.getBoundingClientRect(); return r.width&&r.height?[r.x+r.width/2,r.y+r.height/2]:null;})()`);
    const clickAt = async ([x, y]) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
    const key = async (k, code, vk) => { await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    const ACTS = [
      async () => { const c = await center2('#btn-goals'); if (c) await clickAt(c); },
      () => key('Escape', 'Escape', 27),
      async () => { const c = await center2('#stat-species'); if (c) await clickAt(c); },
      () => key('Escape', 'Escape', 27),
      async () => { const c = await center2('#speed [data-speed="2"]'); if (c) await clickAt(c); },
      async () => { const c = await center2('#speed [data-speed="1"]'); if (c) await clickAt(c); },
      async () => { const c = await center2('#btn-journal'); if (c) await clickAt(c); },
      () => key('Escape', 'Escape', 27),
    ];
    const tEnd = Date.now() + SECONDS * 1000;
    for (let i = 0; Date.now() < tEnd - 2500; i++) { await pause(SECONDS * 1000 / 18); await ACTS[i % ACTS.length](); }
    while (Date.now() < tEnd) await pause(200);
    let profile = null, stopAt = 0;
    if (PROFILE) { stopAt = await b.evaluate('performance.now()'); ({ profile } = await b.send('Profiler.stop')); }
    const r = await b.evaluate(`(()=>{ const B=window.__bench; B.on=false; const g=window.secondGrowth;
      return { t0:B.t0, frames:B.frames, work:B.work, loafs:B.loafs, events:B.events, day:g.game.day, animals:g.game.wildlife.agents.length,
        buffer:[g.renderer.gl.domElement.width,g.renderer.gl.domElement.height], quality:g.renderer.quality }; })()`, 120000);
    await b.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    b.assertHealthy();
    return summarize(r, { root, map, farm, run, loadMs, wallLoadMs: Date.now() - t0, gpu }, profile, stopAt);
  } finally { await b.close(); }
}

function summarize(r, meta, profile, stopAt) {
  // (gaps between drawn frames, as players' gap_p95_ms; a frame rate held to 30 skips refreshes, so the
  // browser's own refresh gaps are kept only for freezes: the main thread blocked, drawn or not)
  const gaps = r.work.slice(1).map((f, i) => f.t - r.work[i].t), span = gaps.reduce((s, g) => s + g, 0);
  const raf = r.frames.map(f => f[1]);
  // interactions: the longest event per interaction id (as INP takes it)
  const byId = new Map(); for (const e of r.events) if (!byId.has(e.id) || byId.get(e.id).d < e.d) byId.set(e.id, e);
  const inter = [...byId.values()];
  const slow = [...r.work].sort((a, b) => b.work - a.work).slice(0, 6).map(f => ({ at: r1((f.t - r.t0) / 1000), work: r1(f.work), sim: r1(f.sim), render: r1(f.render), ui: r1(f.ui),
    parts: f.parts && Object.fromEntries(Object.entries(f.parts).filter(([, v]) => v > 2).map(([k, v]) => [k, r1(v)])),
    ph: f.ph && Object.fromEntries(Object.entries(f.ph).filter(([, v]) => v > 2).map(([k, v]) => [k, r1(v)])) }));
  const partTotals = {}; let partN = 0;
  for (const f of r.work) if (f.parts) { partN++; for (const k in f.parts) (partTotals[k] ||= []).push(f.parts[k]); }
  const parts = Object.fromEntries(Object.entries(partTotals).map(([k, v]) => [k, { mean: r1(v.reduce((s, x) => s + x, 0) / r.work.length), p95: r1(pct(v, .95)), max: r1(Math.max(...v)) }]));
  const work = r.work.map(f => f.work), sim = r.work.map(f => f.sim), render = r.work.map(f => f.render);
  // long animation frames: where their time went, and the busiest scripts
  const loafMs = r.loafs.reduce((s, l) => s + l.d, 0), sec = span / 1000;
  const scripts = new Map(); for (const l of r.loafs) for (const s of l.scripts) { const k = `${s.type}:${s.inv} ${s.src}`; scripts.set(k, (scripts.get(k) || 0) + s.d); }
  const row = { ...meta, quality: r.quality, buffer: r.buffer, day: r.day, animals: r.animals,
    fps: r1(gaps.length * 1000 / span), gapP50: r1(pct(gaps, .5)), gapP95: r1(pct(gaps, .95)), gapP99: r1(pct(gaps, .99)), gapMax: r1(Math.max(...gaps)),
    over50: gaps.filter(g => g > 50).length, over100: raf.filter(g => g > 100).length, over100PerMin: r1(raf.filter(g => g > 100).length / sec * 60), rafMax: r1(Math.max(...raf)),
    workP50: r1(pct(work, .5)), workP95: r1(pct(work, .95)), simP95: r1(pct(sim, .95)), renderP95: r1(pct(render, .95)),
    clicks: inter.length, inpP75: r1(pct(inter.map(e => e.d), .75)), inpMax: r1(Math.max(0, ...inter.map(e => e.d))),
    inpDelayP75: r1(pct(inter.map(e => e.ps - e.s), .75)), inpProcP75: r1(pct(inter.map(e => e.pe - e.ps), .75)), inpPresP75: r1(pct(inter.map(e => e.s + e.d - e.pe), .75)),
    loafMsPerS: r1(loafMs / sec), loafScriptsTop: [...scripts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [k, r1(v / sec)]),
    parts, slow };
  if (profile) row.profile = slowFrameFunctions(profile, stopAt, r);
  return row;
}

// The CPU profile's self time inside slow frames (gap over 50 ms) against all frames, by function.
function slowFrameFunctions(profile, stopAt, r) {
  const { nodes, samples, timeDeltas, startTime } = profile, byId = new Map(nodes.map(n => [n.id, n]));
  const zero = profile.endTime / 1000 - stopAt; // (page time 0 on the profile's clock, to a few ms)
  const windows = r.frames.filter(f => f[1] > 50).map(([t, g]) => [t - g, t]);
  const inSlow = t => { for (const [a, b] of windows) if (t >= a && t <= b) return true; return false; };
  const all = new Map(), slow = new Map(); let t = startTime, slowMs = 0, allMs = 0;
  for (let i = 0; i < samples.length; i++) {
    t += timeDeltas[i]; const ms = (timeDeltas[i + 1] ?? 0) / 1000, now = t / 1000 - zero;
    if (now < r.t0) continue;
    const cf = byId.get(samples[i]).callFrame, key = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}${cf.url ? ':' + (cf.lineNumber + 1) : ''}`;
    all.set(key, (all.get(key) || 0) + ms); allMs += ms;
    if (inSlow(now)) { slow.set(key, (slow.get(key) || 0) + ms); slowMs += ms; }
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, r1(v)]);
  return { slowFrames: windows.length, slowMs: r1(slowMs), allMs: r1(allMs), slowTop: top(slow), allTop: top(all) };
}

const rows = [];
console.log(`slow-laptop bench: ${MAPS.join(',')} x ${FARMS.join(',')}, ${RUNS} runs, CPU x${CPU}, ${QUALITY}, ${SECONDS} s, roots: ${ROOTS.join(' | ')}`);
for (let run = 0; run < RUNS; run++) for (const map of MAPS) for (const farm of FARMS) for (const root of (run % 2 ? [...ROOTS].reverse() : ROOTS)) {
  const row = await runOne(root, map, farm, run);
  rows.push(row);
  console.log(`${ROOTS.length > 1 ? `[${ROOTS.indexOf(root)}] ` : ''}${map} ${farm} run ${run}: load ${(row.loadMs / 1000).toFixed(1)} s | ${row.fps} fps, gap p50 ${row.gapP50} p95 ${row.gapP95} p99 ${row.gapP99} max ${row.gapMax}, >100ms ${row.over100} (${row.over100PerMin}/min) | work p95 ${row.workP95} (sim ${row.simP95}, draw ${row.renderP95}) | clicks ${row.clicks} p75 ${row.inpP75} (delay ${row.inpDelayP75}, handlers ${row.inpProcP75}, paint ${row.inpPresP75}) | LoAF ${row.loafMsPerS} ms/s | day ${row.day}`);
}
// medians per scenario and root
const med = xs => pct(xs.filter(x => x != null), .5);
console.log('\nmedians (root map farm: load s, fps, gap p50/p95/p99/max, >100ms per min, INP p75)');
for (const root of ROOTS) for (const map of MAPS) for (const farm of FARMS) {
  const rs = rows.filter(r => r.root === root && r.map === map && r.farm === farm), m = k => r1(med(rs.map(r => r[k])));
  console.log(`  ${ROOTS.length > 1 ? `[${ROOTS.indexOf(root)}] ` : ''}${map} ${farm}: load ${r1(m('loadMs') / 1000)}, ${m('fps')} fps, gap ${m('gapP50')}/${m('gapP95')}/${m('gapP99')}/${m('gapMax')}, ${m('over100PerMin')}/min, INP ${m('inpP75')}  (p95 runs: ${rs.map(r => r.gapP95).join(', ')})`);
}
const out = process.env.BENCH_OUT || join(projectRoot, 'tools/release-output/slow-laptop-bench.json');
await mkdir(join(out, '..'), { recursive: true }); await writeFile(out, JSON.stringify({ cpu: CPU, quality: QUALITY, seconds: SECONDS, years: YEARS, rows }, null, 1));
console.log('rows in ' + out);
