// Session measurements and game-event analytics. Presentation is read through
// a small callback; this module owns the session counters and reporting cadence.
import { track, trackExit, setContext, loadState, trackOnce } from '../analytics.js';
import { farmSnapshot } from '../farmsnap.js';
import { speciesPresent } from '../sim/goals.js';
import { campaignOn, currentChapter, goalMet } from '../sim/campaign.js';
import { watchInteractions } from '../interaction-latency.js';
import { watchLongFrames } from '../performance.js';

const secondsSince = t => t == null ? null : Math.round((performance.now() - t) / 1000);
// a warning's wording without its numbers, so "12%" and "14%" count as one message
const gist = text => String(text).replace(/<[^>]+>/g, '').replace(/[\d,.]+/g, '#').slice(0, 90);
// frame rate as a band, so funnels and exits can be split by how smoothly the game ran
export const fpsBand = fps => !Number.isFinite(fps) ? null : fps < 15 ? 'under_15' : fps < 25 ? '15_25' : fps < 40 ? '25_40' : '40_up';
// play_milestone: active minutes reached this page load, once each (docs/posthog-events.md)
export const MILESTONE_MINUTES = [1, 3, 10, 30];

export class SessionAnalytics {
  constructor(game, renderer, getUiState) {
    this.game = game;
    this.renderer = renderer;
    this.getUiState = getUiState;
    this.firstToolSent = false;
    // What this session has been like, for went_idle and game_left: how much the player did, how
    // often the game said no, how long since anything rewarded them, and how they spent the time.
    this.tally = { tools: 0, fails_money: 0, fails_unsuitable: 0, rewards: 0, lost: 0, paused_s: 0, fast_s: 0,
      lastTool: null, lastFail: null, lastReward: null, lastFire: null, lastFlood: null, warnings: new Set() };
  }

  // Where a campaign player stands in the chapter, or a free player in the goal list.
  progress() {
    const g = this.game, c = campaignOn(g) ? currentChapter(g) : null;
    if (c) {
      const open = c.goals.filter(o => !goalMet(g, o));
      return { objectives_done: c.goals.length - open.length, objectives: c.goals.length,
        next_objective: open[0]?.desc.slice(0, 90) ?? null, next_objective_progress: open[0]?.prog(g) ?? null };
    }
    return { goals_open: g.catalog.goals.filter(x => !g.goalsDone[x.key]).length };
  }

  exitDetails() {
    const T = this.tally, g = this.game, l = g.lastLedger || { in: {}, out: {} };
    const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
    return { tools_session: T.tools, fails_money_session: T.fails_money, fails_unsuitable_session: T.fails_unsuitable,
      rewards_session: T.rewards, species_lost_session: T.lost, warnings_session: T.warnings.size,
      seconds_since_tool: secondsSince(T.lastTool), seconds_since_fail: secondsSince(T.lastFail),
      seconds_since_reward: secondsSince(T.lastReward), seconds_since_fire: secondsSince(T.lastFire), seconds_since_flood: secondsSince(T.lastFlood),
      paused_seconds: T.paused_s, fast_seconds: T.fast_s, last_month_net: Math.round(sum(l.in) - sum(l.out)),
      zoom: +(this.renderer.zoom ?? 0).toFixed(2), ...this.progress(), ...this.where() };
  }

  // Where a player stood (for play_milestone, went_idle and game_left): a first visit or not, the
  // opening's step, the last tool and panel, the frame rate's band and the quality setting.
  where() {
    const g = this.game, p = this.renderer.perfSample?.(false);
    return { first_visit: !!loadState.firstVisit, opening_stage: g.flags?.opening?.stage ?? null, last_tool: this.tally.lastToolKey ?? null,
      last_panel: this.getUiState().last_panel ?? null, fps_band: fpsBand(p?.fps), quality: this.renderer.quality ?? null };
  }

  snapshot() {
    const g = this.game;
    return { game_year: g.year, game_month: g.month, score: Math.round(g.cache.score?.total ?? 0),
      species: speciesPresent(g), money: Math.round(g.money), visitors: g.visitors.monthly, ...(g.sandbox ? { sandbox: true } : {}) };
  }

  context() {
    const g = this.game;
    return { map: g.map, mode: g.mode, difficulty: g.difficulty, sandbox: g.sandbox,
      chapter: campaignOn(g) ? g.campaign.chapter + 1 : null, chapter_key: currentChapter(g)?.key ?? null,
      draw_pacing: !!this.renderer.drawPacing }; // (the half of sessions whose 3D draw waits for the graphics chip: main.js, 0059)
  }

  updateContext() { setContext(this.context()); }

  trackTool(stroke) {
    const tool = stroke.tool, T = this.tally;
    if (stroke.count) { T.tools++; T.lastTool = performance.now(); T.lastToolKey = tool.key;
    } else if (stroke.broke || stroke.unsuitable) { T[stroke.broke ? 'fails_money' : 'fails_unsuitable']++; T.lastFail = performance.now(); }
    if (stroke.count) {
      track('tool_used', { tool: tool.key, category: tool.cat, tiles: stroke.count, cost: Math.round(stroke.cost) });
      if (!this.firstToolSent) {
        this.firstToolSent = true;
        track('first_tool', { tool: tool.key, category: tool.cat, seconds_since_load: Math.round(performance.now() / 1000) });
      }
    } else if (stroke.broke || stroke.unsuitable) {
      track('tool_failed', { tool: tool.key, category: tool.cat, reason: stroke.broke ? 'money' : 'unsuitable' });
    }
  }

  // first_animal_seen: the first time a larger animal (10 kg or more) is inside the picture on a first
  // visit, with the seconds since the page started and which species. Checked each second until it fires.
  watchFirstAnimal() {
    if (this.firstAnimalSent || !loadState.firstVisit || !loadState.loaded) return;
    const R = this.renderer, g = this.game, pose = R.actors?.pose;
    if (!pose || !R.project) return;
    for (const a of g.wildlife.viewAgents) {
      const def = g.catalog.animals[a.sp];
      if (!def || def.domestic || !(def.kg >= 10)) continue;
      const s = pose.get(a.id);
      if (!s?.visible) continue;
      const p = R.project(s.center.x, s.center.y, s.center.z);
      if (p.x < 0 || p.y < 0 || p.x > R.vw || p.y > R.vh) continue;
      this.firstAnimalSent = true;
      trackOnce('first_animal_seen', { seconds: secondsSince(0), species: def.key, ...(a.gate ? { beyond_fence: true } : {}) }); // (beyond_fence: waiting at the fence in a first visit's opening, ui/opening.js)
      return;
    }
  }

  bind() {
    const g = this.game;
    g.on('tool', stroke => this.trackTool(stroke));
    // Interaction to Next Paint by what was touched (js/interaction-latency.js): a slow one (300 ms
    // or more, up to 6 a session) is sent as it happens, and perf_sample carries INP so far
    this.latency = watchInteractions({ onSlow: r => {
      const p = this.renderer.perfSample?.(false);
      track('slow_interaction', { interaction: r.label, ms: r.ms, input_delay_ms: r.delay, processing_ms: r.processing,
        presentation_ms: r.presentation, event_type: r.type, speed: g.speed, open_panel: this.getUiState().open_panel,
        ...(p && { fps: p.fps, slow_frames_pct: p.slow_frames_pct }) });
    } }, () => this.getUiState().category);
    // the browser's long frames, for where a slow frame's time goes outside the game's work (performance.js)
    this.longFrames = watchLongFrames();
    const snapshot = () => this.snapshot();
    const T = this.tally, reward = () => { T.rewards++; T.lastReward = performance.now(); };
    // (snapshot's species is a count, so the species' own key goes after it)
    g.on('discover', def => { reward(); track('species_discovered', { ...snapshot(), species_present: speciesPresent(g), species: def.key }); });
    g.on('goal', goal => { reward(); track('goal_completed', { goal: goal.key, ...snapshot() }); });
    // each campaign objective as it's ticked, so we can see which step of a chapter players stall on
    g.on('objective', ({ chapter, index, objective }) => {
      reward();
      track('objective_done', { chapter: chapter + 1, chapter_key: g.catalog.chapters[chapter]?.key, objective: index + 1,
        desc: objective.desc.slice(0, 90), days_in_chapter: g.day - (g.campaign.startDay ?? 0), active_minutes: +(this.session.active / 60).toFixed(1), ...snapshot() });
    });
    // the game's warnings (invasives spreading, a herd starving, a fire nearby), once per wording a session
    g.on('notify', ({ text, kind }) => {
      if (kind !== 'warn') return;
      const key = gist(text);
      if (T.warnings.has(key) || T.warnings.size >= 8) return;
      T.warnings.add(key);
      track('warning_shown', { text: key, ...snapshot() });
    });
    g.on('event', kind => {
      if (kind === 'fire' || kind === 'grassfire') T.lastFire = performance.now();
      else if (kind === 'flood') T.lastFlood = performance.now();
      if (kind === 'fire' || kind === 'grassfire') track('wildfire', { crown: !!g.events.severe, routine: kind === 'grassfire', ...snapshot() });
      else if (kind === 'flood') track('flood', { tiles: g.events.floodTiles, ...snapshot() });
    });
    // a wild species the farm had last month and has lost (the last otter gone): up to 5 a session.
    // Not a migrant gone for its off season (the thrushes, hummingbirds and bats that leave PNW in
    // the fall were most of these until 2026-11-21); cause: 'natural' | 'habitat' | 'prey' (wildlife-population's lostCause).
    const present = () => new Set(g.wildlife.state.flatMap((st, k) => st.pop > 0 && !g.catalog.animals[k]?.domestic ? [g.catalog.animals[k].key] : []));
    const offSeason = key => { const def = g.catalog.animal[key]; return !!def?.season && !def.season.includes(g.month); };
    let had = present(), hadWorld = g.world;
    g.on('month', () => {
      const now = present();
      if (g.world === hadWorld) for (const key of had) if (!now.has(key) && !offSeason(key) && T.lost < 5) {
        T.lost++;
        const st = g.wildlife.state[g.catalog.animal[key].index];
        track('species_lost', { ...snapshot(), species_present: now.size, species: key, ...(st.lostCause && { cause: st.lostCause }) });
      }
      had = now; hadWorld = g.world; // (a new game in the same page isn't a loss)
      const s = snapshot();
      setContext({ ...s, ...context() });
      if (g.month === 0) track('year_reached', s);
    });

    // ---- sessions: how long people play each map and mode, and what they were doing when they
    // drifted off or left. Map, mode, difficulty and chapter ride along on every event.
    const context = () => this.context();
    const S = this.session = { t0: performance.now(), active: 0, lastInput: performance.now(), day0: g.day, idleSent: false, leftAt: -Infinity };
    const touch = () => { S.lastInput = performance.now(); S.idleSent = false; };
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, touch, { passive: true, capture: true });
    const doing = () => ({ speed: g.speed, ...this.getUiState(), goals_done: Object.keys(g.goalsDone).length, ...this.exitDetails() });
    setInterval(() => {
      if (document.hidden || loadState.waitingForPlay) return;
      this.watchFirstAnimal();
      const idle = (performance.now() - S.lastInput) / 1000;
      // active time: the tab is visible and the player has touched something in the last two minutes
      if (idle < 120) {
        if (g.speed === 0) T.paused_s++; else if (g.speed >= 3) T.fast_s++;
        S.active++;
        // (the funnel's play-time steps: 1, 3, 10 and 30 active minutes, map and how it ran)
        if (MILESTONE_MINUTES.includes(S.active / 60)) track('play_milestone', {
          ...(loadState.introGroup ? { intro_group: loadState.introGroup } : {}), minutes: S.active / 60, map: g.map, tools_session: T.tools, rewards_session: T.rewards, ...snapshot(), ...this.where() });
        if (S.active % 300 === 0) track('play_heartbeat', { active_minutes: S.active / 60, ...snapshot() });
        // how smoothly it's running: early (many phone sessions are short; 10 s is the opening view), then every five minutes
        if (S.active === 10 || S.active === 30 || S.active === 120 || S.active % 300 === 0) track('perf_sample', { active_minutes: +(S.active / 60).toFixed(1), ...this.renderer.perfSample?.(), ...this.latency?.sample(), ...this.longFrames?.sample() });
      }
      if (idle > 240 && !S.idleSent) { S.idleSent = true; track('went_idle', { active_minutes: +(S.active / 60).toFixed(1), ...snapshot(), ...doing() }); }
    }, 1000);
    // a picture of the farm itself, when there's something to see: on leaving, and now and then
    const worthSnapping = () => g.day >= 20 && Object.keys(g.stats.used || {}).length > 0;
    const snap = (why, exit = false) => {
      if (!worthSnapping()) return;
      try { (exit ? trackExit : track)('farm_snapshot', { why, active_minutes: +(S.active / 60).toFixed(1), ...context(), ...farmSnapshot(g) }); } catch (e) { /* never break the game */ }
    };
    setInterval(() => { if (!document.hidden && (performance.now() - S.lastInput) < 120000) snap('periodic'); }, 10 * 60 * 1000);
    const perfAtExit = () => { const p = this.renderer.perfSample?.(false); return p ? { fps: p.fps, slow_frames_pct: p.slow_frames_pct } : {}; };
    const leave = reason => {
      if (!loadState.loaded) return; // still loading: main.js sends loading_left instead
      if (performance.now() - S.leftAt < 5000) return;
      S.leftAt = performance.now();
      snap(reason, true);
      trackExit('game_left', { reason, active_minutes: +(S.active / 60).toFixed(1), session_minutes: +((performance.now() - S.t0) / 60000).toFixed(1),
        days_played: g.day - S.day0, idle_seconds: Math.round((performance.now() - S.lastInput) / 1000), rotate_prompt_up: S.rotateSince != null, ...snapshot(), ...doing(), ...perfAtExit() });
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) leave('hidden'); });
    window.addEventListener('pagehide', () => leave('closed'));
    // the "turn your phone sideways" screen: how many players meet it, how long they take to turn
    // the phone, and (in game_left) whether it was still up when they gave up
    const upright = window.matchMedia('(orientation: portrait) and (max-width: 700px)');
    const prompted = () => upright.matches && !document.documentElement.classList.contains('upright-ok');
    const rotate = () => {
      if (prompted() && S.rotateSince == null) {
        S.rotateSince = performance.now();
        if ((S.rotateShown = (S.rotateShown || 0) + 1) <= 3) track('rotate_prompt_shown', { times: S.rotateShown, seconds_since_load: Math.round(performance.now() / 1000) });
      } else if (!prompted() && S.rotateSince != null) {
        if (S.rotateShown <= 3) track('rotate_prompt_cleared', { seconds: Math.round((performance.now() - S.rotateSince) / 1000), times: S.rotateShown, upright: upright.matches });
        S.rotateSince = null;
      }
    };
    rotate();
    upright.addEventListener?.('change', rotate);
    window.addEventListener('upright-ok', rotate);
  }
}
