// Probe: how much of a spring shows a hen with ducklings on the water (0064). Each seed grows the
// restored Hollis farm a few years, then runs March to August through Game.update at watch pace, the
// same clocks as the real game, and prints per seed: adult hens, nests, broods led off, broods that
// reached water, and the real seconds with at least one brood afloat.
//   node tools/duckling-probe.mjs [seeds=5] [years=3]   (seeds run in parallel; --root=<dir> probes another copy)
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), root = flag('root'), one = flag('seed');
const seeds = +(args[0] || 5), years = +(args[1] || 3);
if (!one) { // (a child process a seed, four at a time)
  let next = 1, ok = 0; const lines = [];
  const work = async () => {
    while (next <= seeds) {
      const s = next++;
      lines[s] = await new Promise((done, fail) => {
        const c = spawn('nice', ['-n', '12', process.execPath, fileURLToPath(import.meta.url), String(seeds), String(years), `--seed=${s}`, ...(root ? [`--root=${root}`] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
        let out = ''; c.stdout.on('data', d => out += d); c.on('close', code => code ? fail(new Error(`seed ${s} exited ${code}`)) : done(out.trim()));
      });
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  for (const l of lines) if (l) { console.log(l); if (!/reached water 0/.test(l)) ok++; }
  console.log(`${ok} of ${seeds} springs showed a brood on the water`);
  process.exit(0);
}
const at = f => root ? pathToFileURL(`${root}/js/${f}`).href : `../js/${f}`;
const { Game } = await import(at('game.js'));
const { ToolActions } = await import(at('tool-actions.js'));
const { WATCH_PACE, SPEEDS, isWater, lifeAge, DAYS_PER_YEAR } = await import(at('config.js'));
const { trait } = await import(at('data/animal-kinds.js'));
const { isMale } = await import(at('data/animals.js'));
const N = await import(at('sim/bird-nests.js'));
const { hollisRestorePlan } = await import('./hollis-restore-plan.mjs');
const ONE = 1; // real seconds between samples
{
  const seed = +one;
  const g = new Game(); g.newGame(1987, undefined, undefined, 'pnw', seed);
  const plan = hollisRestorePlan(g, ToolActions), wl = g.wildlife, w = g.world;
  for (let d = 0; d < years * DAYS_PER_YEAR; d++) { plan.day(d); g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
  const ducks = () => wl.agents.filter(a => trait(g.catalog.animals[a.sp], 'leadsBrood') && !a.leaving);
  const adultHen = a => { const def = g.catalog.animals[a.sp]; return !isMale(def, a) && lifeAge(a) >= def.mature * DAYS_PER_YEAR; };
  const hens = ducks().filter(adultHen).length, all = ducks().length;
  const nests = new Set(), led = new Set(), wet = new Map(), lost = new Map();
  let shown = 0, secs = 0, first = null, last = null, lead = 0, off = 0;
  g.speed = WATCH_PACE;
  const from = g.day;
  while (g.day < from + 60) {
    for (let k = 0; k < 10 * ONE; k++) g.update(0.1);
    if (g.speed !== WATCH_PACE) g.speed = WATCH_PACE; // (an event paused it)
    secs += ONE;
    const t = N.calendar(g);
    let afloat = 0;
    for (const a of ducks()) {
      if (!a.nest || a.nest.start < from) continue;
      nests.add(a.id);
      const p = N.nestPhase(a.nest, t);
      if (p?.phase !== 'chicks' || t - a.nest.start - N.SIT < N.LEAVE) continue;
      led.add(a.id); lead += ONE;
      if (isWater(w.terrain[w.idx(Math.floor(a.x), Math.floor(a.y))]) && a.state !== 'fly') { afloat++; wet.set(a.id, (wet.get(a.id) || 0) + ONE); }
      else off += ONE;
    }
    if (afloat) { shown += ONE; first ??= t - from; last = t - from; }
  }
  console.log(`seed ${seed}: ducks ${all}, adult hens ${hens}, nests ${nests.size}, broods led ${led.size}, reached water ${wet.size}; ` +
    `a brood afloat ${shown} s of ${secs} s (${(shown / secs * 100).toFixed(0)}%), day ${first?.toFixed(1)} to ${last?.toFixed(1)}; each ${[...wet.values()].join(', ')} s; ashore ${lead ? Math.round(100 * off / lead) : 0}%`);
}
