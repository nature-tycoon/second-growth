// A first visit's opening: open the farm to the wild (docs/ideas/2026-11-21-first-minutes/plan.md, step 3).
//
// The farm is walled off by its story: the boundary fence keeps deer and elk out, the road culvert
// keeps fish out of the creek. On a first visit the view starts at the north fence, where a group
// of deer stands at the forest edge beyond it (the real wander-in rule, its first try made at once:
// sim/fence-gate.js), and the one prompt is to tear the fence out. The deer walk in within seconds.
// Once a deer is on the field, one button to follow it at eye level (watch mode, locked on: Done or
// Esc comes back), which stays until it's clicked or closed; 12 s later, or once it's been used, one
// short prompt for the culvert beside it. Then a first planting, guided in three
// short prompts (timelapse-2.md): the invasive shrubs out by one button (PNW: Himalayan blackberry,
// every stand on the farm); then the player's own strokes, the mix in hand and the ground to plant
// glowing (ui.state.guide, drawn by render3d/guide.js), with a count toward done: trees along a
// stretch of the creek, then a meadow patch beside them. After 20 s without a stroke a finger shows
// the drag. Each can be skipped with its ×. A few seconds after the last, the player can choose
// to watch a time-lapse (ui/timelapse.js). Both buttons run Demolish
// through the same path as a stroke (cost, undo, goals, tool_used). Nothing here is scripted
// wildlife: the deer come because the fence is gone, through the rules every arrival follows.
//
// game.flags.opening = { stage: 'fence' | 'culvert' | 'pull' | 'trees' | 'meadow' | 'done' } (saved
// with the farm, so a reload in the middle carries on; fence-gate.js holds the waiting deer while the
// stage is 'fence'). opening_step { step: 'pull'|'trees'|'meadow', how: 'button'|'hand'|'drag'|'skipped', seconds }
// (and step 'fence'|'culvert' with how 'skipped' when that prompt is closed); opening_prompt { step, map, seconds } as each shows.
// farm_opened { how: 'fence'|'culvert', seconds, prompted } goes once per farm and kind, for a hand
// Demolish of the boundary fence or the culvert too (onTool).

import { creekQuestion, observeCoho } from './creek-question.js';
import { F, money } from '../config.js';
import { STEPS, stepPlan } from './opening-plan.js';
import { AUTO_AFTER_MS } from './timelapse.js';
import { track } from '../analytics.js';
import { perimeterFence } from '../sim/goals.js';
import { toolCost } from '../tools.js';
import { many, cap, aOne } from '../data/animals.js';

const CULVERT_AFTER_DAYS = 11; // the culvert prompt waits for a deer to be well in, or this long (about 15 s at normal speed; game
                               // days, so a slow frame rate doesn't run the clock out before the deer get there)
const FOLLOW_ALONE_MS = 12e3;  // the "Follow a deer" offer has the screen to itself this long, then the culvert prompt comes beside it
const ZOOM = 1.1;
const HINT_AFTER_MS = 20e3;    // a planting step with no stroke this long shows the drag (a finger along the glowing ground)

// The species the opening shows at the fence: one the fence stops, that walks in from the north
// (the start view looks north-west, so animals beyond the north fence are seen across it) and that
// the land can already hold, so it would really come. PNW: black-tailed deer.
function openingSpecies(g) {
  return g.catalog.animals.find(d => d.fenced && d.move === 'ground' && !d.crossing && d.sources.includes('N') &&
    g.wildlife.state[d.index].K >= (d.minK ?? 1)) || null;
}

// A north fence column with the most forest just beyond it (the forest edge), held near a third of
// the way along: with an old forest the whole length of the fence (session 6), any column has one,
// and there the opening picture also takes in the farm's hawk and crows (startWildlife).
function gateColumn(g, def) {
  const w = g.world, B = g.border;
  let best = -1, bs = -1;
  for (let x = Math.floor(w.w * 0.2); x < w.w * 0.65; x++) {
    if (w.feature[w.idx(x, 0)] !== F.FENCE) continue;
    let s = 0;
    for (let y = -6; y <= -1; y++) for (let dx = -3; dx <= 3; dx++) { const j = B.bi(x + dx, y); if (j >= 0 && B.tree[j]) s += 1 + B.treeG[j]; }
    if (B.tree[B.bi(x, -2)]) s -= 3; // (not standing in a trunk)
    s -= Math.abs(x - w.w * 0.3);
    if (s > bs) { bs = s; best = x; }
  }
  return best;
}

// The fence on the species' source edges: what the button tears out (the "Wildlife corridors" goal's fence).
function boundaryFence(g, def) {
  const w = g.world, tiles = [];
  for (const e of def.sources) {
    if (e === 'N') for (let x = 0; x < w.w; x++) tiles.push(w.idx(x, 0));
    if (e === 'E') for (let y = 0; y < w.h; y++) tiles.push(w.idx(w.w - 1, y));
    if (e === 'W') for (let y = 0; y < w.h; y++) tiles.push(w.idx(0, y));
  }
  return [...new Set(tiles)].filter(i => w.feature[i] === F.FENCE);
}

const culvertTile = w => { for (let i = 0; i < w.n; i++) if (w.feature[i] === F.CULVERT) return i; return -1; };

export class Opening {
  constructor(ui) {
    this.ui = ui; this.game = ui.game;
    this.t0 = performance.now(); // (farm_opened's seconds: since this farm was started or loaded)
    this.game.on('tool', stroke => { this.onTool(stroke); this.onStepTool(stroke); });
    this.game.on('day', () => { if (this.creek) observeCoho(this.game, this.creek); });
    // (a farm loaded in the middle of its opening carries on: the stage is saved with it)
    this.game.on('reset', () => { this.creek = null; this.t0 = performance.now(); this.prompt?.remove(); this.prompt = null; this.endFollowOffer(); this.finishAt = null; this.openedDay = null; this.opened = null; this.clearGuide(); this.culvertShown = false; this.pullAt = null; setTimeout(() => this.resume(), 1200); });
  }

  get stage() { return this.game.flags.opening?.stage; }
  get running() { const s = this.stage; return s === 'fence' || s === 'culvert' || STEPS.includes(s); }
  set stage(s) { this.game.flags.opening = { ...this.game.flags.opening, stage: s }; }

  // A first visit's start (ui.startMode): the fence, the culvert, or straight to the guided planting.
  start() {
    const g = this.game;
    this.t0 = performance.now();
    this.creek = creekQuestion(g);
    this.def = openingSpecies(g);
    const x = this.def ? gateColumn(g, this.def) : -1;
    if (this.def && x >= 0) {
      g.flags.opening = { stage: 'fence', species: this.def.key, x };
      const n = this.def.groupSize[1];
      g.wildlife.immigrate(this.def, n, false, { edge: 'N', at: x }); // (their first try, made now: they stop at the fence)
      this.ui.renderer.flyTo(x + 0.5, 1, ZOOM, 1.6); // (a glide from the start view up to the fence)
      this.fencePrompt();
      return true;
    }
    if (culvertTile(g.world) >= 0) { g.flags.opening = { stage: 'culvert' }; this.culvertPrompt(); return true; }
    // (nothing to open: straight to the guided planting, which shows the planting tip itself if none of it applies)
    g.flags.opening = { stage: 'culvert' };
    this.step(STEPS[0]);
    return true;
  }

  fencePrompt() {
    const g = this.game, def = this.def, tiles = boundaryFence(g, def), cost = costOf(g, tiles);
    this.prompt = this.ui.toast({
      text: `${cap(many(def))} are waiting at the forest edge, but the old boundary fence keeps them out.`,
      kind: 'tip', date: g.dateString(), life: 10 * 60e3, sticky: true,
      action: { label: `Tear out the fence (${money(cost)})`, run: () => this.tearFence() },
      onClose: () => { this.skipped('fence'); this.finish(); },
    });
    this.shown('fence');
  }

  // opening_prompt { step, map, seconds }: each opening prompt the first time it shows this page load
  // (fence, culvert, pull, trees, meadow), so a player who never saw a prompt is told apart from one
  // who saw it and left; seconds since the opening began. × on the fence or culvert prompt is
  // opening_step { how: 'skipped' } as for the planting steps (it was silent before 2026-11-27).
  shown(step) {
    if ((this.prompted ||= new Set()).has(step)) return;
    this.prompted.add(step);
    track('opening_prompt', { step, map: this.game.map, seconds: Math.round((performance.now() - this.t0) / 1000) });
  }
  skipped(step) {
    if (this.stage === step) track('opening_step', { step, how: 'skipped', seconds: Math.round((performance.now() - this.t0) / 1000) });
  }

  tearFence() {
    const g = this.game, tiles = boundaryFence(g, this.def);
    const stroke = this.ui.actions.apply('demolish', tiles);
    if (!stroke?.count) { this.finish(); return; }
    for (const i of stroke.changed) this.ui.renderer.markTileDirty?.(i % g.world.w, Math.floor(i / g.world.w));
    this.ui.refreshUndo?.();
    this.stage = 'culvert'; this.opened = performance.now();
  }

  // One button, no reading: follow a deer that just walked in, at eye level. Once per first visit.
  // It stays until it's clicked or closed (Cole, 2027-01-01), or no deer is left to follow (frame).
  followPrompt() {
    const g = this.game;
    g.flags.opening.followOffered = true;
    this.followAt = performance.now();
    this.followToast = this.ui.toast({
      text: `They're in.`, kind: 'tip', date: g.dateString(), life: Infinity, sticky: true,
      action: this.followAction(), onClose: () => this.endFollowOffer(),
    });
  }

  followAction() {
    return { label: `Follow ${aOne(this.def)}`, run: () => {
      const d = this.deerInside() || this.deerOnFarm();
      this.endFollowOffer();
      if (d) this.ui.watch.follow(d, 'follow_deer');
    } };
  }

  get followOffer() { return !!this.followToast?.isConnected; }

  // The offer, and its copy inside the prompt on screen (ask).
  endFollowOffer() {
    this.followToast?.remove(); this.followToast = null;
    this.prompt?.querySelector('.toast-also')?.remove();
  }

  // One of the opening's prompts. While the follow offer is up it carries that button too, shown only
  // on screens with room for one notice (styles.css .toast-also), where the offer itself is behind it.
  ask(n) {
    return this.ui.toast({ kind: 'tip', date: this.game.dateString(), life: 10 * 60e3, sticky: true, also: this.followOffer ? this.followAction() : null, ...n });
  }

  deerInside() {
    const g = this.game, key = g.flags.opening?.species;
    return g.wildlife.agents.find(a => a.key === key && !a.leaving && !a.gate && a.y > 4) || null;
  }
  deerOnFarm() { // (anywhere on it, the strip by the fence too)
    const g = this.game, key = this.def?.key;
    return g.wildlife.agents.find(a => a.key === key && !a.leaving && !a.gate) || null;
  }

  culvertPrompt() {
    const g = this.game, i = culvertTile(g.world);
    if (i < 0) { this.finish(); return; }
    const t = g.catalog.definition.text || {};
    this.prompt = this.ask({
      text: this.creek ? 'Water gets through this culvert. Fish can’t. Could salmon reach the creek above the road without it?'
        : `${this.opened && !g.flags.opening.followOffered ? 'They\'re in. ' : ''}Next, the road culvert: it keeps ${t.culvertBlocks || 'fish'} out of the creek.`,
      action: { label: `Pull it out (${money(costOf(g, [i]))})`, run: () => this.pullCulvert() },
      onClose: () => { this.skipped('culvert'); this.finish(); },
    });
    this.shown('culvert');
  }

  pullCulvert() {
    const g = this.game, w = g.world, i = culvertTile(w);
    if (i < 0) { this.finish(); return; }
    this.ui.follow = null;
    this.ui.renderer.flyTo(i % w.w + 0.5, Math.floor(i / w.w) - 2.5, ZOOM * 0.9, 1.4);
    this.pullAt = performance.now() + 1500; // (once the view is there, so the creek is seen running free)
  }

  // The farm is open: on to the guided planting (or, with nothing to guide, the usual planting tip).
  finish() {
    if (this.stage === 'done' || STEPS.includes(this.stage)) return;
    this.prompt = null; this.pullAt = null;
    this.step(STEPS[0]);
  }

  // ---------------------------------------------------------------- the guided planting
  // One step's prompt; a step with nothing to do here (no invasives, no creek, no tree mix) or that
  // would leave too little money goes on to the next. After the meadow, the time-lapse.
  step(k) {
    const g = this.game;
    this.clearGuide();
    for (let n = STEPS.indexOf(k); n >= 0 && n < STEPS.length; n++) {
      const key = STEPS[n], plan = this.plan(key);
      if (!plan) continue;
      this.stage = key; this.stepAt = performance.now();
      if (this.site) this.ui.renderer.flyTo(this.site.x, this.site.y, ZOOM, 1.6);
      const onClose = () => this.stepDone(key, 'skipped');
      if (!plan.need) { // (the pull: one button)
        this.prompt = this.ask({ text: plan.text, onClose,
          action: { label: `${plan.label} (${money(plan.cost)})`, run: () => this.doStep(key, 'button') } });
        this.shown(key);
        return;
      }
      // the player's own strokes: the mix in hand, the ground to plant glowing, a count toward done
      // (the view on that ground's middle: the meadow patch can sit well off the creek's spot, off a phone's screen)
      const w = g.world, mx = plan.tiles.reduce((a, i) => a + i % w.w, 0) / plan.tiles.length, my = plan.tiles.reduce((a, i) => a + Math.floor(i / w.w), 0) / plan.tiles.length;
      // (and out far enough that all of it fits, with room for the prompt: on a phone in landscape the
      // creek's stretch didn't, and the strokes that reached it couldn't finish the step)
      const R = this.ui.renderer, xs = plan.tiles.map(i => i % w.w), ys = plan.tiles.map(i => Math.floor(i / w.w));
      const span = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 2;
      const fit = Math.min(R.vw * 0.8, R.vh * 0.65 / 0.6) / (R.ppu / R.zoom * span);
      R.flyTo(mx + 0.5, my + 0.5, Math.max(0.5, Math.min(ZOOM, fit)), 1.6);
      this.choose(plan.tool);
      this.guide = { step: key, tiles: new Set(plan.tiles), list: plan.tiles, path: plan.path, need: plan.need, got: 0, text: plan.text, last: performance.now(), hint: false };
      this.ui.state.guide = this.guide;
      this.prompt = this.ask({ text: this.guideText(), onClose });
      this.shown(key);
      return;
    }
    this.stage = 'done';
    if (!g.flags.lapseOffered && !this.ui.timelapse.planted.size) this.ui.plantingTip(); // (nothing planted: the lapse comes after their first planting)
  }

  guideText() { const G = this.guide; return `${G.text} <b class="op-count">${Math.min(G.got, G.need)} of ${G.need}</b>`; }

  clearGuide() {
    this.guide = null;
    if (this.ui.state.guide) this.ui.state.guide = null;
  }

  plan(k) {
    const p = stepPlan(this.game, k, key => this.ui.isOpen(key), this.site, TOUCH);
    if (p?.site) this.site = p.site;
    return p;
  }

  choose(key) {
    const ui = this.ui;
    if (ui.state.cat !== 'plants' || document.getElementById('toolpanel')?.classList.contains('hidden')) ui.openCategory('plants');
    ui.state.plantTab = 'mixes';
    ui.selectTool(key);
  }

  doStep(k, how) {
    const g = this.game, plan = this.plan(k);
    if (plan) {
      this.applying = true;
      let stroke;
      try { stroke = this.ui.actions.apply(plan.tool, plan.tiles); } finally { this.applying = false; }
      for (const i of stroke?.changed || []) this.ui.renderer.markTileDirty?.(i % g.world.w, Math.floor(i / g.world.w));
      this.ui.refreshUndo?.();
    }
    this.stepDone(k, how);
  }

  stepDone(k, how) {
    if (this.stage !== k) return;
    this.prompt?.remove(); this.prompt = null;
    this.clearGuide();
    track('opening_step', { step: k, how, seconds: Math.round((performance.now() - (this.stepAt || this.t0)) / 1000) });
    const n = STEPS.indexOf(k);
    if (n === STEPS.length - 1) {
      this.stage = 'done';
      // (the time-lapse a few seconds after the last planting, so it's seen going in)
      const lapse = this.ui.timelapse;
      if (how !== 'skipped' && !this.game.flags.lapseOffered) lapse.autoAt = performance.now() + AUTO_AFTER_MS;
      else if (!lapse.planted.size) this.ui.plantingTip();
      return;
    }
    this.step(STEPS[n + 1]);
  }

  // Each frame while the opening runs: the culvert prompt once a deer is in, and the delayed pull.
  frame() {
    const s = this.stage;
    if (this.followOffer && !this.deerOnFarm()) this.endFollowOffer(); // (nobody left to follow; not offered again)
    if (!s || s === 'done') return;
    const g = this.game, now = performance.now();
    // (stuck: no stroke for a while, and a finger shows the drag along the glowing ground)
    if (this.guide && !this.guide.hint && now - this.guide.last > HINT_AFTER_MS) this.guide.hint = true;
    if (s === 'culvert' && this.opened && !this.culvertShown) {
      const o = g.flags.opening, inside = this.deerInside();
      if (inside && !o.followOffered && !this.ui.watch.on) this.followPrompt();
      // (the culvert prompt gives the follow offer its first seconds alone, and waits while the deer is being followed)
      const waiting = this.followOffer && now - this.followAt < FOLLOW_ALONE_MS || this.ui.watch.on;
      if (this.openedDay == null) this.openedDay = g.day;
      if (!waiting && (o.followOffered || g.day - this.openedDay > CULVERT_AFTER_DAYS)) { this.culvertShown = true; this.culvertPrompt(); }
    }
    if (this.pullAt && now >= this.pullAt) {
      this.pullAt = null;
      const i = culvertTile(g.world);
      const stroke = i >= 0 ? this.ui.actions.apply('demolish', [i]) : null;
      if (stroke?.count) this.ui.renderer.markTileDirty?.(i % g.world.w, Math.floor(i / g.world.w));
      this.ui.refreshUndo?.();
      this.finishAt = now + 2500;
    }
    // (not under a deer being followed: the next step moves the view and opens the Plant panel)
    if (this.finishAt && now >= this.finishAt && !this.ui.watch.on) { this.finishAt = null; this.finish(); }
  }

  // A farm reload in the middle of the opening (the stage is saved with the farm).
  resume() {
    const s = this.stage, g = this.game;
    if (!s || s === 'done' || g.visiting) return; // (never on someone else's shared farm)
    this.def = g.catalog.animal[g.flags.opening.species] || null;
    if (STEPS.includes(s)) { this.step(s); return; }
    if (s === 'fence' && this.def && perimeterFence(g.world)) this.fencePrompt();
    else if (culvertTile(g.world) >= 0) { this.culvertShown = true; this.stage = 'culvert'; this.culvertPrompt(); }
    else this.finish();
  }

  // farm_opened: the boundary fence (all of it on one edge, the arrivals' way in) or the culvert
  // taken out, by the prompt or by hand. Once per farm and kind.
  onTool(stroke) {
    if (stroke.tool.key !== 'demolish' || !stroke.count || this.game.visiting) return;
    const g = this.game, done = (g.flags.opened ||= {});
    const prompted = this.stage === 'fence' || this.stage === 'culvert';
    const send = how => { done[how] = true; track('farm_opened', { how, seconds: Math.round((performance.now() - this.t0) / 1000), prompted }); };
    if (!done.culvert && stroke.culvert) send('culvert');
    // (the boundary fence: three tiles or more taken out, a gap animals get through)
    if (stroke.boundaryFence) done.fenceTiles = (done.fenceTiles || 0) + stroke.boundaryFence;
    const opened = done.fenceTiles >= 3;
    if (!done.fence && opened) send('fence');
    // (a hand Demolish during the opening moves it on as the button would)
    if (this.stage === 'fence' && opened && !this.opened) { this.stage = 'culvert'; this.opened = performance.now(); this.prompt?.remove(); }
    if (this.stage === 'culvert' && stroke.culvert && !this.pullAt) { this.prompt?.remove(); this.finishAt = performance.now() + 2500; }
  }

  // A guided step done by the player: Pull invasives in the pull step (by hand rather than the button);
  // in the trees and meadow steps, every stroke of that layer counts the plants it put inside the
  // glowing ground, and the step is done once there are enough. (The pull button's own stroke comes
  // through here too, and is already done.)
  onStepTool(stroke) {
    const k = this.stage, t = stroke.tool, G = this.guide;
    if (!STEPS.includes(k) || !stroke.count || this.game.visiting || this.applying) return;
    if (k === 'pull' && t.key === 'pull') { this.stepDone(k, 'hand'); return; }
    if (!G || t.cat !== 'plants' || t.layer !== (k === 'trees' ? 2 : 0)) return;
    G.got += stroke.changed.filter(i => G.tiles.has(i)).length;
    G.last = performance.now(); G.hint = false;
    const text = this.prompt?.querySelector('.toast-text');
    if (text) text.innerHTML = this.guideText();
    if (G.got >= G.need) this.stepDone(k, 'drag');
  }
}

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const costOf = (g, tiles) => tiles.reduce((s, i) => s + Math.max(0, toolCost(g, g.catalog.tools.demolish, i)), 0);
