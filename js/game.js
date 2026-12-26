// Game state and the simulation clock.

import { arrivalMoment, momentsDaily, momentsUpdate, ARRIVAL_MOMENTS } from './sim/moments.js';
import { DAYS_PER_MONTH, DAYS_PER_YEAR, MONTH_NAMES, SPEEDS, ANIMAL_SPEEDS, WATCH_PACE, DIFFICULTY, seasonOfMonth, money, T, LAID, BORDER } from './config.js';
import { biome, BIOME_LIST, setBiome, mapCatalog } from './biome.js';
import { saves, legacySaveKey, bytesFromBase64, intact } from './saves.js';
import { World, Border } from './world.js';
import { mulberry32 } from './rng.js';
import { useSimRandom, wildSeed } from './sim/sim-random.js';
import { updateEnvironment, updateHydrology } from './sim/environment.js';
import { waterFor, waterModelOn } from './sim/hollis-water.js';
import { meadowDay, migrateMarkedPools } from './sim/beaver-ponds.js';
import { assignGrowthLeans } from './sim/tree-lean.js';
import { wallowDay } from './sim/wallows.js';
import { updatePlants, seedRain, rootsLoosen } from './sim/plants.js';
import { Wildlife } from './sim/animals.js';
import { aOne } from './data/animals.js';
import { ecoScore, monthlyGrant, nativePlantSpecies, speciesPresent, adoptChain } from './sim/goals.js';
import { Visitors } from './sim/visitors.js';
import { Events } from './sim/events.js';
import { checkCampaign } from './sim/campaign.js';
import { createFarmState, restoreFarmState } from './farm-state.js';
import { ContractError, assertSaveEnvelope, assertWorld } from './data/contracts.js';
import { WORLD_ARRAYS, EXTRA_ARRAYS, extraArrayLimit } from './data/world-schema.js';
import { speciesCounts } from './sim/animal-density.js';
import { ecoMetrics, ensureBaseline, buryBlueCarbon, checkBadges, yearEnd, historyEntry, VITAL_NAMES, TIER_NAMES } from './sim/eco-metrics.js';
export { WORLD_ARRAYS, EXTRA_ARRAYS } from './data/world-schema.js';

// a map switch in progress across a page reload (see UI.switchMap)
export const PENDING_KEY = 'second-growth-pending';

export class Game {
  constructor() {
    this.listeners = {};
    this.selectedAgent = null;
    this.cache = {};
    this.invasives = true; // the Invasive species setting (off: none take root, see updatePlants)
    this.dayRun = null; // a day being worked through a part a frame (see update)
    this.lapse = null; // the time-lapse's own clock, while it runs (see startLapse)
    this.saveDue = false; // the month's autosave, made once the day's work is done
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...args) { for (const fn of this.listeners[ev] || []) fn(...args); }

  // A new playthrough's own weather, fires and events (the map's layout keeps its fixed seed).
  static randomRunSeed() { return Math.floor(Math.random() * 4294967296) >>> 0; }

  // mode: 'free' (everything unlocked) or 'campaign' (chapters unlock tools as you learn)
  // seed lays out the map (the same land every game); runSeed drives the game's random numbers:
  // weather, fires, floods and events. The game passes randomRunSeed() so each playthrough differs;
  // tools leave it out and get the old fixed sequence (seed * 31 + 7), so their runs reproduce.
  newGame(seed = 1987, mode = 'free', difficulty = 'standard', map = biome.id, runSeed = (seed * 31 + 7) >>> 0) {
    this.mapDefinition = setBiome(map);
    this.catalog = mapCatalog(this.mapDefinition.id);
    Object.assign(this, createFarmState({ seed, runSeed, mode, difficulty, map: this.mapDefinition.id }));
    this.dayRun = null; this.lapse = null; this.saveDue = false;
    if (this.mapDefinition.goalChain) this.flags.chain = 1; // (a new farm starts the chain from scratch)
    this.loaded = false;
    this.saveReady = false; // the welcome screen must never overwrite a saved farm
    this.saveEpoch = (this.saveEpoch || 0) + 1;
    this.saveStatus = { state: 'idle' };
    this.world = this.mapDefinition.generate(seed, this.catalog);
    assignGrowthLeans(this.world); // (with every tree and the land laid out: sim/tree-lean.js)
    assertWorld(this.world, this.catalog, `${this.map}.world`);
    this.water = waterFor(this.map, this.world);
    this.border = new Border(this.world, this.mapDefinition.borderCell);
    this.rng = mulberry32(runSeed);
    this.wildRng = mulberry32(wildSeed(runSeed)); useSimRandom(this.wildRng); // wildlife and visitors (sim-random.js)
    this.wildlife = new Wildlife(this);
    this.visitors = new Visitors(this);
    this.events = new Events(this);
    this.refreshEnvironment();
    // (the starting animals first, so a hunter's room at the start counts the prey already here)
    this.seedStartingWildlife();
    this.wildlife.computeSuitability();
    this.mapDefinition.onStart?.(this); // anything a map wants to note about its starting state
    this.updateScore();
    this.updateEco();
    this.emit('reset');
  }

  seedStartingWildlife() {
    const wl = this.wildlife, w = this.world;
    const place = (key, n, x, y, r) => {
      const def = this.catalog.animal[key];
      for (let k = 0; k < n; k++) {
        const pos = wl.randomPassableNear(def, x, y, r);
        if (pos) wl.spawn(def, pos[0], pos[1], { silent: true });
      }
    };
    for (const [key, n, x, y, r] of this.mapDefinition.startWildlife) if (this.catalog.animal[key]) place(key, n, x, y, r);
    wl.recount();
  }

  get month() { return Math.floor(this.day / DAYS_PER_MONTH) % 12; }
  get year() { return Math.floor(this.day / DAYS_PER_YEAR) + 1; }
  get season() { return seasonOfMonth(this.month); }
  get dayOfMonth() { return (this.day % DAYS_PER_MONTH) + 1; }
  dateString() { return `${MONTH_NAMES[this.month]}, Year ${this.year}`; }
  seasonName() { return this.mapDefinition.climate.seasons[this.season]; }

  // Sandbox (chosen at new game, saved in flags): money never limits building, and nothing is
  // booked, so the farm's economy numbers (ledger, spent, earned) stay out of any report.
  get sandbox() { return !!this.flags?.sandbox; }
  canAfford(c) { return this.sandbox || this.money >= c; }
  // Every dollar in and out is booked under where it came from or went (see INCOME and SPENDING
  // in ui.js for the names), month by month, so the money panel can show the player what pays.
  spend(c, what = 'work') {
    if (c <= 0 || this.sandbox) return true;
    if (this.money < c) return false;
    this.money -= c; this.stats.spent += c;
    this.book('out', what, c);
    return true;
  }
  earn(c, from = 'other') { if (this.sandbox) return; this.money += c; this.stats.earned += c; this.book('in', from, c); }
  // a bill that's paid whether or not there's money for it (trail upkeep)
  pay(c, what) { if (c > 0 && !this.sandbox) { this.money -= c; this.stats.spent += c; this.book('out', what, c); } }
  book(side, key, c) {
    const l = this.ledger ||= { in: {}, out: {} };
    l[side][key] = (l[side][key] || 0) + c;
    const t = (this.stats.ledger ||= { in: {}, out: {} })[side]; // (and since the start)
    t[key] = (t[key] || 0) + c;
  }
  get diff() { return DIFFICULTY[this.difficulty] || DIFFICULTY.standard; }
  // Land trust money (grants and rewards) scales with difficulty; visitor donations don't.
  // kind is only bookkeeping (monthly, goal, discovery, chapter), so the balance can be checked
  grant(c, kind = 'other') {
    const v = Math.round(c * this.diff.grants); if (this.sandbox) return v; this.earn(v, kind === 'monthly' ? 'grant' : kind === 'discovery' ? 'discovery' : 'reward');
    const gs = this.stats.grants ||= {}; gs[kind] = (gs[kind] || 0) + v;
    return v;
  }

  // What a goal or chapter actually pays: rewards are listed at full size and paid at 60%,
  // scaled by difficulty (the UI shows this figure, so it always matches the payout).
  goalReward(r) { return Math.round(r * 0.6 * this.diff.grants); }

  // (`sim`: said by the clock on its own, not in reply to the player; a first visit's opening
  // minutes hold those back, ui.holdInFirstMinutes. `extra` adds fields, e.g. { journal: true })
  notify(text, kind = 'info', loc = null, extra = null) { this.emit('notify', { text, kind, loc, date: this.dateString(), ...(this.inSim ? { sim: true } : null), ...extra }); }

  refreshEnvironment() {
    this.water?.sync();
    this.world.hydroDirty = true; this.world.distSources = null;
    updateHydrology(this.world);
    updateEnvironment(this.world, this.month, this.visitors ? this.visitors.traffic : 0);
  }

  // ------------------------------------------------------------------ clock
  update(dtSec) {
    this.inSim = true;
    try { this.advance(dtSec); } finally { this.inSim = false; }
  }
  advance(dtSec) {
    const sp = SPEEDS[this.speed];
    if (!sp) return;
    useSimRandom(this.wildRng);
    if (this.lapse) { this.lapseAdvance(); momentsUpdate(this); return; }
    // (the calendar and the animals keep separate paces only at watch pace: see ANIMAL_SPEEDS)
    const step = Math.min(dtSec, 0.1);
    let days = step * (ANIMAL_SPEEDS[this.speed] ?? sp);
    this.wildlife.lifePace = step * sp / days;
    this.acc += step * sp;
    // A day's work goes a part a frame (see dayWork), so one frame doesn't carry it all: on a slow
    // laptop the whole day stalled the view every game day, and a new month for longer. Headless
    // runs call dailyTick, which does the same work in the same order at once.
    // (the run is set aside while it steps, so a save it sets off can't re-enter it)
    if (this.dayRun) { const run = this.dayRun; this.dayRun = null; if (!run.next().done) this.dayRun = run; }
    let ticks = 0;
    while (this.acc >= 1 && ticks < 3) {
      this.acc -= 1; this.finishDay();
      const run = this.dayWork();
      if (!run.next().done) this.dayRun = run;
      ticks++;
    }
    if (!this.dayRun && this.saveDue) { this.saveDue = false; void this.save(); }
    if (this.acc > 3) this.acc = 1;
    // move wildlife in small steps
    while (days > 0) {
      const d = Math.min(days, 0.05);
      this.wildlife.update(d);
      this.visitors.update(d);
      this.mapDefinition.update?.(this, d);
      days -= d;
    }
    momentsUpdate(this);
  }

  dailyTick() {
    this.finishDay();
    for (const _ of this.dayWork());
    if (this.saveDue) { this.saveDue = false; void this.save(); }
  }

  // Finish a day still being worked through (before the next day, a save or a load).
  finishDay() {
    const run = this.dayRun;
    this.dayRun = null;
    if (run) for (const _ of run);
    const L = this.lapse;
    if (L?.run && !L.inside) { const r = L.run; L.run = null; for (const _ of r); L.done++; }
  }

  // ------------------------------------------------------------------ time-lapse
  // The time-lapse (ui/timelapse.js) runs far past the top speed: up to `rate` game days a real
  // second. Each day is stepped exactly as a headless run steps it (the day's work, then the animals
  // in ten tenth-of-a-day steps, as tools/balance-sim.mjs does), so the ecology is the same; it only
  // goes in parts between drawn frames, as much a frame as `budget` ms allows. The budget is set by
  // the frame rate: it grows while frames come faster than 30 a second and shrinks when they come
  // slower (a machine whose drawing alone is slower than that holds 20). On a slow machine that means
  // fewer days a second, not a slide show: ui/timelapse.js stops it after a while, years or not.
  // (Letting a slow machine drop to 20 fps for more days was tried: at CPU x4, 11.5 → 12.9 days a
  // second for 30 → 21 fps. The days themselves are the cost there, so it holds 30.) Animals aren't
  // drawn meanwhile (they'd streak), which is why ten-tenth steps rather than per-frame ones do.
  startLapse(rate) {
    this.finishDay();
    this.lapse = { rate, owed: 0, done: 0, run: null, budget: 6, goal: 1000 / 30, ema: 1000 / 30, last: 0, slowFor: 0, t0: performance.now(), inside: false };
  }

  stopLapse() {
    const L = this.lapse;
    if (!L) return;
    this.finishDay();
    this.lapse = null; this.acc = 0;
    this.wildlife.lifePace = 1;
    if (L.saveAtEnd) void this.save({ speed: 1 });
  }

  lapseAdvance() {
    const L = this.lapse, now = performance.now();
    if (L.last) {
      const interval = Math.min(250, now - L.last);
      L.ema += (interval - L.ema) * 0.15;
      if (L.ema > L.goal * 1.08) {
        L.budget = Math.max(2, L.budget * 0.88);
        // (still too slow with next to nothing simulated: this machine's drawing alone takes that long)
        if (L.budget <= 2.5 && (L.slowFor += interval) > 1000) L.goal = 1000 / 20;
      } else {
        L.slowFor = 0;
        if (L.ema < L.goal * 0.95) L.budget = Math.min(40, L.budget + 0.5);
      }
    }
    L.last = now;
    // (eased in over the first second and a half, so the land is seen starting to move)
    const t = (now - L.t0) / 1000;
    L.owed = L.rate * (t < 1.5 ? t * t / 3 : t - 0.75);
    this.wildlife.lifePace = 1;
    const until = now + L.budget;
    while (performance.now() < until) {
      if (!L.run) { if (L.done >= L.owed) break; L.run = this.lapseDay(); }
      L.inside = true;
      let end;
      try { end = L.run.next().done; } finally { L.inside = false; }
      if (end) { L.run = null; L.done++; if (this.saveDue) { this.saveDue = false; L.saveAtEnd = true; } } // (the month's autosave once, at the end: forty in twenty seconds would stall it)
    }
  }

  *lapseDay() {
    yield* this.dayWork();
    yield;
    for (let k = 0; k < 10; k++) {
      this.wildlife.update(0.1);
      this.visitors.update(0.1);
      this.mapDefinition.update?.(this, 0.1);
      if (k % 3 === 2) yield;
    }
  }

  // One game day, in parts: each yield is where the live game moves on to the next frame.
  *dayWork() {
    useSimRandom(this.wildRng);
    const prevMonth = this.month;
    this.day++;
    const w = this.world;
    this.water?.step(this);
    meadowDay(this); // (a drained beaver pond turning to meadow, and meadows ageing: 0034)
    wallowDay(this); // (wallows filling with rain and drying out: 0034)
    const st = updateEnvironment(w, this.month, this.visitors.traffic);
    yield;
    updatePlants(this);
    seedRain(this);
    if (this.day % 5 === 0) rootsLoosen(this);
    for (const [key, sp] of Object.entries(this.flags.arrivals || {})) if (arrivalMoment(this, key, this.catalog.animal[sp])) delete this.flags.arrivals[key];
    momentsDaily(this);
    yield;
    this.wildlife.daily();
    this.visitors.daily();
    this.events.daily();
    checkCampaign(this);
    this.checkGoals(true);
    this.mapDefinition.daily?.(this); // anything a map runs for itself each day
    // weather
    const r = this.rng();
    const m = this.month;
    if (this.weatherDays > 0) this.weatherDays--;
    else {
      const rain = r < this.mapDefinition.climate.rain[m];
      // Dec-Feb storms sometimes come in cold enough to snow, most often in January
      const sn = this.mapDefinition.climate.snow;
      const snow = rain && !!sn && sn.months.includes(m) && this.rng() < sn.chance(m);
      this.weather = snow ? 'snow' : rain ? 'rain' : this.rng() < 0.3 ? 'cloud' : 'clear';
      this.weatherDays = 1 + Math.floor(this.rng() * 3);
    }
    const wet = this.weather === 'rain' || this.weather === 'snow';
    // snowpack: builds on snowy days, rain washes it away, winter sun melts it slowly, spring fast
    const winter = !!this.mapDefinition.climate.snow && this.mapDefinition.climate.snow.months.includes(m);
    if (this.weather === 'snow') {
      this.snow = Math.min(1, (this.snow || 0) + 0.22);
      if (this.snow > 0.4 && !this.flags.firstSnow) {
        this.flags.firstSnow = true;
        this.notify('Snow is settling over the valley. It lingers on high, open ground and melts first under the trees. The spring melt will feed your wetlands.', 'season');
      }
    }
    else if (this.snow) this.snow = Math.max(0, this.snow - (this.weather === 'rain' ? 0.18 : winter ? 0.025 : 0.2));
    this.rainStreak = wet ? this.rainStreak + 1 : 0;
    this.dryStreak = wet ? 0 : this.dryStreak + 1;
    w.renderDirty = true;
    if (this.month !== prevMonth) { yield; yield* this.monthWork(prevMonth); }
    this.emit('day', st);
  }

  monthlyTick(prevMonth) {
    for (const _ of this.monthWork(prevMonth));
    if (this.saveDue) { this.saveDue = false; void this.save(); }
  }

  *monthWork(prevMonth) {
    const m = this.month;
    yield* this.wildlife.monthlyWork();
    yield;
    this.cache.nativePlants = nativePlantSpecies(this.world);
    const score = this.updateScore();
    const grant = this.grant(monthlyGrant(this, score.total) * (this.mapDefinition.grantScale ?? 1), 'monthly');
    this.lastGrant = grant;
    const eco = this.updateEco();
    buryBlueCarbon(this, eco.carbon);
    if (m === 0 && this.day > 0) {
      const lastYear = this.history.find(h => h.day >= this.day - DAYS_PER_YEAR - 1) || this.history[0];
      yearEnd(this, score.total, lastYear?.score ?? score.total);
    }
    for (const b of checkBadges(this, eco)) {
      this.notify(`Badge earned: ${VITAL_NAMES[b.vital]}, ${TIER_NAMES[b.tier].toLowerCase()}. See your collection in the Ecosystem Report.`, 'goal');
      this.emit('badge', b);
    }
    this.visitors.monthEnd();
    // close the month's books (the map's own sales on the 1st, the grant and the visitors are all in)
    this.lastLedger = this.ledger || { in: {}, out: {} }; this.ledger = { in: {}, out: {} };
    // season tips teach the first year; after that the top bar says the season
    if (m % 3 === 0 && this.year === 1) {
      const tips = this.mapDefinition.climate.tips;
      this.notify(`${this.seasonName()} has arrived. ${tips[this.season]}`, 'season');
    }
    this.history.push({ day: this.day, score: score.total, species: speciesPresent(this), money: this.money, visitors: this.visitors.monthly, inv: score.invFrac || 0, pops: speciesCounts(this.wildlife.agents, this.catalog.animals.length), ...historyEntry(eco) });
    this.checkInvasives(score.invFrac || 0);
    if (this.history.length > 400) this.history.shift();
    this.checkGoals();
    this.emit('month', { grant });
    if (m === 0 && this.day > 0) {
      // a short year-in-review instead of a bare date
      const lastYear = this.history.find(h => h.day >= this.day - DAYS_PER_YEAR - 1) || this.history[0];
      const ds = Math.round(score.total - (lastYear?.score ?? score.total)), dn = speciesPresent(this) - (lastYear?.species ?? 0);
      const sign = v => (v > 0 ? '+' : '') + v;
      this.notify(`Year ${this.year} begins. Over the past year health went ${sign(ds)} to ${Math.round(score.total)}, and ${speciesPresent(this)} species live here (${sign(dn)}).`, 'season');
    }
    if (this.saveReady && this.autosave !== false) this.saveDue = true; // (in a frame of its own: see update)
  }

  // Warn as invasive cover crosses 10%, 20% and 30%, pointing at the worst patch. The warning
  // resets once the player beats it back, so it can fire again if it creeps back.
  checkInvasives(frac) {
    const steps = [0.1, 0.2, 0.3];
    let lvl = this.flags.invWarn || 0;
    if (lvl > 0 && frac < steps[lvl - 1] * 0.7) this.flags.invWarn = --lvl;
    if (lvl >= steps.length || frac < steps[lvl]) return;
    this.flags.invWarn = lvl + 1;
    const w = this.world, B = 8, bw = Math.ceil(w.w / B), cells = new Map(), kinds = {};
    for (let i = 0; i < w.n; i++) {
      for (const id of [w.ground[i], w.shrub[i]]) {
        if (!id || !this.catalog.plants[id].invasive) continue;
        kinds[id] = (kinds[id] || 0) + 1;
        const c = Math.floor((i % w.w) / B) + Math.floor(((i / w.w) | 0) / B) * bw;
        cells.set(c, (cells.get(c) || 0) + 1);
      }
    }
    let best = -1, bn = 0;
    for (const [c, n] of cells) if (n > bn) { bn = n; best = c; }
    const top = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0];
    const name = top ? this.catalog.plants[top[0]].name.replace(/^(Himalayan|Scotch|Reed) /, m => m) : 'Invasive plants';
    const loc = best >= 0 ? { x: (best % bw) * B + B / 2, y: Math.floor(best / bw) * B + B / 2 } : null;
    const pct = Math.round(frac * 100);
    this.notify(`Invasives are spreading: they now cover ${pct}% of the land, mostly ${name.toLowerCase()}. Click to see the worst patch. Pull it, burn it, or shade it out with trees and shrubs.`, 'warn', loc);
    this.emit('invasive', { pct });
  }

  updateScore() {
    const s = ecoScore(this);
    this.cache.score = s;
    return s;
  }

  // The Ecosystem Report's numbers (sim/eco-metrics.js): monthly, and when the report opens.
  updateEco() {
    const m = ecoMetrics(this);
    ensureBaseline(this, m);
    this.cache.eco = m;
    return m;
  }

  // dailyOnly: the goals marked `daily` (the first goal, so its reward follows the first stroke)
  checkGoals(dailyOnly = false) {
    adoptChain(this); // (an older save's met steps, no grant: goals.js)
    for (const g of this.catalog.goals) {
      if (this.goalsDone[g.key] || dailyOnly && !g.daily) continue;
      if (g.check(this)) {
        this.goalsDone[g.key] = this.day;
        const paid = this.grant(g.reward * 0.6, 'goal');
        this.notify(`Goal complete: ${g.name}! The ${this.mapDefinition.funder || 'land trust'} awarded a ${money(paid)} grant.`, 'goal');
        this.emit('goal', g);
      }
    }
  }

  onDiscover(def, a) {
    const bonus = this.grant(150, 'discovery');
    this.notify(`New species! ${aOne(def).replace(/^a/, 'A')} has arrived on the farm. (+${money(bonus)} discovery grant)`, 'discover', a);
    this.emit('discover', def);
    // (its keystone moment waits until the newcomers are well inside: see arrivalMoment)
    if (ARRIVAL_MOMENTS[def.key]) (this.flags.arrivals ||= {})[ARRIVAL_MOMENTS[def.key]] = def.key;
  }

  onPredation(pred, prey) {
    const pd = this.catalog.animals[pred.sp], py = this.catalog.animals[prey.sp];
    this.stats.predations = (this.stats.predations || 0) + 1;
    // a fish eaten by a fish leaves a faint puff in the water where it was taken (drawn in
    // scene.js drawTrails): a fixed ring of the last few catches, nothing allocated per catch
    if ((py.reef || py.move === 'swim') && (pd.reef || pd.move === 'swim') && !py.benthic) {
      const r = this.fishCatches ||= { n: 0, id: new Float64Array(8), x: new Float32Array(8), y: new Float32Array(8) };
      const k = r.n++ % 8; r.id[k] = prey.id; r.x[k] = prey.x; r.y[k] = prey.y;
    }
    const key = `${pd.key}>${py.key}`;
    this.cache.hunts ||= {};
    if (!this.cache.hunts[key] || ['deer', 'elk'].includes(py.key)) {
      this.cache.hunts[key] = true;
      this.notify(`${aOne(pd).replace(/^a/, 'A')} caught ${aOne(py)}. The food web is working.`, 'info', pred);
    }
  }

  // ------------------------------------------------------------------ save / load
  /** @returns {import('./data/contracts.js').FarmSave} */
  saveData() {
    const w = this.world, arrays = {};
    const bytes = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (const k of WORLD_ARRAYS) arrays[k] = bytes(w[k]);
    for (const k of Object.keys(EXTRA_ARRAYS)) if (w[k]) arrays[k] = { n: w[k].length, b: bytes(w[k]) };
    return structuredClone({
      v: 2, seed: this.seed, runSeed: this.runSeed, day: this.day, money: this.money, speed: this.speed, flags: this.flags,
      stats: this.stats, goalsDone: this.goalsDone, history: this.history,
      world: { arrays, structures: w.structures, w: w.w, h: w.h, bloomTick: w.bloomTick, water: this.water?.serialize() },
      wildlife: this.wildlife.serialize(), rng: this.rng.state(), wildRng: this.wildRng.state(), cache: { hunts: this.cache.hunts },
      visitors: this.visitors.serialize(), events: this.events.serialize(), lastGrant: this.lastGrant, ledger: this.ledger, lastLedger: this.lastLedger,
      mode: this.mode, campaign: this.campaign, difficulty: this.difficulty, snow: this.snow || 0, map: this.map,
      weather: this.weather, weatherDays: this.weatherDays, rainStreak: this.rainStreak, dryStreak: this.dryStreak,
      plants: this.catalog.plants.map(p => p?.key || ''),
    });
  }

  // (mid time-lapse: a reload carries on at normal speed; while watching at watch pace, the speed from
  // before watching, which Watch keeps in speedOutside, so the farm never reopens at watch pace by surprise)
  async save({ speed = this.lapse ? 1 : this.speed === WATCH_PACE && this.speedOutside != null ? this.speedOutside : this.speed } = {}) {
    if (this.visiting) return false; // (a shared farm being visited never overwrites the player's own: ui/share.js)
    this.finishDay(); // (never half a day)
    const map = this.map, epoch = this.saveEpoch, request = this.saveRequest = (this.saveRequest || 0) + 1;
    this.saveStatus = { state: 'saving' }; this.emit('save', this.saveStatus);
    try {
      const data = this.saveData();
      data.speed = speed;
      Game.prepareSaves();
      await saves.write(map, data, { fresh: true }); // (saveData is already a copy of its own)
      if (this.map === map && this.saveEpoch === epoch && this.saveRequest === request) {
        this.saveStatus = { state: 'saved', savedAt: Date.now(), day: data.day };
        this.emit('save', this.saveStatus);
      }
      return true;
    } catch (e) {
      console.warn('Save failed', e);
      if (this.map === map && this.saveEpoch === epoch && this.saveRequest === request) {
        this.saveStatus = { state: 'error' }; this.emit('save', this.saveStatus);
      }
      return false;
    }
  }

  static prepareSaves() { return saves.init(BIOME_LIST.map(b => b.id)); }
  static saveKey(map) { return legacySaveKey(map); }
  static hasSave(map = Game.lastMap()) { return saves.has(map); }
  static clearSave(map = Game.lastMap()) { Game.prepareSaves(); return saves.clear(map); }
  static lastMap() { return saves.lastMap(); }

  async load(map = Game.lastMap(), checksum = null) {
    await Game.prepareSaves();
    try {
      const candidates = await saves.candidates(map);
      for (let i = 0; i < candidates.length; i++) {
        const snapshot = candidates[i];
        if ((checksum != null && snapshot.checksum !== checksum) || !intact(snapshot)) continue;
        if (this.restoreSnapshot(snapshot, map)) {
          if (i > 0 && checksum == null) this.notify('Your latest save could not be opened. An earlier automatic backup was recovered.', 'warn');
          return true;
        }
      }
    } catch (error) { console.warn('Could not open browser save', error); }
    setBiome(this.map); // A failed cross-map validation must leave the active registries intact.
    return false;
  }

  restoreSnapshot(snapshot, map = this.map) {
    try {
      if (!intact(snapshot) || (snapshot.data.map || 'pnw') !== map) return false;
      // Validate off to the side so a rejected save cannot partially replace the farm.
      const restored = new Game();
      if (!restored.restoreSave(structuredClone(snapshot.data))) { setBiome(this.map); return false; }
      const { listeners, invasives, ...state } = restored; // (invasives is the player's setting, not the farm's: a fresh Game would turn it back on)
      Object.assign(this, state);
      this.wildlife.game = this; this.visitors.game = this; this.events.game = this;
      this.loaded = true; this.saveReady = true;
      this.saveEpoch = (this.saveEpoch || 0) + 1;
      this.saveStatus = { state: 'saved', savedAt: snapshot.savedAt, day: this.day };
      this.emit('reset'); this.emit('save', this.saveStatus);
      return true;
    } catch (error) {
      setBiome(this.map); console.warn('Trying another saved snapshot', map, error); return false;
    }
  }

  restoreSave(data) {
    let farmState;
    try {
      assertSaveEnvelope(data);
      farmState = restoreFarmState(data, mapCatalog(data.map || 'pnw').definition.id);
    } catch (error) { if (error instanceof ContractError) return false; throw error; }
    const catalog = mapCatalog(farmState.map), definition = catalog.definition;
    // Every map has a fixed size. A save whose grid doesn't match it (a smaller map's farm that an
    // older version loaded into a full-size grid and saved again) is scrambled, so don't open it:
    // the caller starts a fresh farm instead.
    const fresh = definition.generate(1, catalog), ww = fresh.w, wh = fresh.h;
    const terrain = arrayBytes(data.world.arrays.terrain);
    if (terrain.length !== ww * wh || data.world.w !== ww || data.world.h !== wh) { console.warn('Discarding a scrambled save for', definition.id); return false; }
    const w = new World(ww, wh, catalog);
    for (const k of WORLD_ARRAYS) {
      const a = data.world.arrays[k];
      if (a) restoreArray(a, w[k]);
      else if (data.v === 2) return false;
    }
    // (gravel people laid, which Demolish may take up: taken from the map as generated, so a save from
    // before the mark has it too; laid gravel already filled stays soil)
    for (let i = 0; i < w.n; i++) if ((fresh.marks[i] & LAID) && w.terrain[i] === T.GRAVEL) w.marks[i] |= LAID;
    // (creek the player dug: what the map as generated doesn't have. Graded again when next dug or joined)
    // (nor the map's own creek where it ran before it was laid in curves: fresh.formerCreek, 0054)
    for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.CREEK && fresh.terrain[i] !== T.CREEK && !fresh.formerCreek?.has(i)) w.dugBed[i] = Math.max(...w.corners(i % w.w, (i / w.w) | 0));
    for (const [k, Type] of Object.entries(EXTRA_ARRAYS)) {
      const a = data.world.arrays[k];
      if (a?.b) {
        if (!Number.isInteger(a.n) || a.n < 0 || a.n > extraArrayLimit(k, w.n)) return false;
        w[k] = new Type(a.n); restoreArray(a.b, w[k]);
      }
    }
    if (data.wildlife.agents.some(a => !catalog.animals[a.sp])) return false;
    if (data.world.bloomTick != null) w.bloomTick = data.world.bloomTick;
    // plants are stored by number: match them up by name if the map's plant list has changed since
    // the save, and don't open a save whose plants can't be matched (it would crash, or show the wrong ones)
    // (a plant that's been replaced says which one it was: duku became banana, say)
    const find = k => { const i = catalog.plants.findIndex(p => p?.key === k); return i >= 0 ? i : catalog.plants.findIndex(p => p?.was === k); };
    const ids = data.plants ? data.plants.map(find) : null;
    for (const k of ['ground', 'shrub', 'tree', 'understory', 'deadwoodId']) {
      const a = w[k];
      for (let i = 0; i < a.length; i++) {
        if (!a[i]) continue;
        const id = ids ? ids[a[i]] : a[i];
        if (ids && id === -1) { a[i] = 0; continue; } // a plant this version no longer has
        if (id == null || !catalog.plants[id]) { console.warn('Discarding a save with unknown plants for', definition.id); return false; }
        a[i] = id;
      }
    }
    for (let i = 0; i < w.n; i++) if (!w.tree[i]) { w.guard[i] = 0; w.stripped[i] = 0; } // (a guard only with its tree: a tree this version no longer has took it with it)
    if (!data.world.arrays.lean?.b) assignGrowthLeans(w); // (a farm saved before leaning trees: growth leans from the land as it stands, no storm ones)
    else for (let i = 0; i < w.n; i++) if (!w.tree[i]) w.lean[i] = 0;
    w.structures = data.world.structures;
    const savedWater = data.world.water || null;
    // (a farm saved while the water model was briefly live: put its ponds and wetlands back to
    // their underlying ground, undoing the model's seasonal mud and pooled water)
    if (!waterModelOn(definition.id) && savedWater?.base?.length === w.n && savedWater.base.every(v => Number.isInteger(v) && v >= 0 && v <= T.TRAIL)) {
      w.terrain.set(savedWater.base);
    }
    try { assertWorld(w, catalog, 'save.world'); }
    catch (error) { if (error instanceof ContractError) return false; throw error; }
    this.mapDefinition = setBiome(definition.id);
    this.catalog = catalog;
    // (a farm saved before the model ran its beaver ponds by marks: the model rebuilds the pond
    // behind each standing dam, and the old flooded ground becomes beaver meadow)
    if (waterModelOn(definition.id) && !savedWater) migrateMarkedPools(w);
    this.water = waterFor(definition.id, w, savedWater);
    // (their dams stood full grown, so they start full, not as new ones)
    if (this.water && !savedWater) { for (const b of this.water.basins) if (b.kind === 'dam') this.water.raiseDam(b.site, 1); this.water.sync(); }
    Object.assign(this, farmState);
    this.dayRun = null; this.lapse = null; this.saveDue = false;
    this.world = w;
    // (the land beyond the north fence as generated, before the creek there is carved into it: a save keeps
    // the channel carved when it was made, which stayed as a dry gully once the creek's course changed)
    if (this.mapDefinition.northCreek) for (let vy = -BORDER; vy < 0; vy++) for (let vx = -BORDER; vx <= w.w + BORDER; vx++) w.setVert(vx, vy, fresh.vert(vx, vy));
    this.border = new Border(w, this.mapDefinition.borderCell);
    this.rng = mulberry32(1); this.rng.setState(data.rng);
    // (a farm saved before wildlife had its own stream starts one from its rng state)
    this.wildRng = mulberry32(data.wildRng ?? wildSeed(data.rng)); useSimRandom(this.wildRng);
    this.wildlife = new Wildlife(this);
    this.visitors = new Visitors(this); this.visitors.load(data.visitors);
    this.events = new Events(this); this.events.load(data.events);
    w.heightDirty = true;
    this.refreshEnvironment();
    this.wildlife.load(data.wildlife);
    this.wildlife.computeSuitability();
    this.cache.nativePlants = nativePlantSpecies(w);
    this.updateScore();
    this.updateEco(); // (an older save gets its "since you arrived" baseline today)
    return true;
  }
}

function arrayBytes(value) {
  if (typeof value === 'string') return bytesFromBase64(value);
  if (!(value instanceof Uint8Array)) throw new Error('Invalid saved landscape');
  return value;
}
function restoreArray(value, arr) {
  const bytes = arrayBytes(value), target = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  if (bytes.length !== target.length) throw new Error('Incomplete saved landscape');
  target.set(bytes);
}
