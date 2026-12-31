// One release entry point; each check gets its own process and random/map state.
import { spawn, execFileSync } from 'node:child_process';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { availableParallelism } from 'node:os';

const root = fileURLToPath(new URL('../', import.meta.url)), out = join(root, 'tools/release-output');
const args = process.argv.slice(2);
const allowed = ['--headless', '--browser', '--update-visuals', '--list', '--help'];
const shardArg = args.find(arg => arg.startsWith('--shard=')), jobsOpt = args.find(arg => arg.startsWith('--jobs='));
const [shard, shards] = shardArg ? shardArg.slice(8).split('/').map(Number) : [1, 1];
if (!(shards >= 1 && shard >= 1 && shard <= shards) || shards > 1 && !args.includes('--browser') && !args.includes('--headless')) throw new Error('--shard=i/n splits one suite: use it with --browser or --headless, 1 <= i <= n.');
if (args.some(arg => !allowed.includes(arg) && arg !== shardArg && arg !== jobsOpt) || args.includes('--headless') && args.includes('--browser')) throw new Error('Use --headless or --browser, optionally --update-visuals.');
if (args.includes('--help')) {
  console.log('node tools/check-release.mjs [--headless | --browser [--shard=i/n]] [--update-visuals] [--list] [--jobs=n]\n--jobs=n runs up to n headless checks at once (default: 1 on CI, else up to 4 by cores); checks that time themselves run alone after. --list prints the checks that would run, without running them. --shard=i/n runs the i-th of n parts of the browser or headless suite, split by how long each check takes on CI.\nDefault: all headless and browser checks. --update-visuals explicitly replaces reference images; never use it in CI. Reports: tools/release-output/.');
  process.exit(0);
}
if (args.includes('--update-visuals') && (process.env.CI || args.includes('--headless'))) throw new Error('Visual references can only be updated explicitly in a local browser run.');
await mkdir(out, { recursive: true });
// The browser suite is every check that opens Chrome, found by name: a list kept by hand missed
// three (follow-support, lens-depth, moment-camera), which then ran on every PR, and a flaky one
// blocked merges once PRs had to pass their checks.
const files = (await readdir(new URL('./', import.meta.url))).filter(file => file.endsWith('-check.mjs')).sort();
const browserNames = new Set(files.filter(file => file.endsWith('-browser-check.mjs') || file === 'browser-save-check.mjs'));
// Seconds each browser check takes on CI (2026-12-11 run), to split the suite into parts of about
// equal length for checks.yml's parallel jobs. A check not listed counts as a minute. Keep the two
// twenty-minute checks (plant-cache, intro-film-motion) honest here, or they share a part and it
// runs into the job's 45-minute limit.
const browserSeconds = { 'boot-recovery-browser-check.mjs': 180, 'eye-angle-browser-check.mjs': 900, 'plant-cache-browser-check.mjs': 1180, 'intro-film-motion-browser-check.mjs': 1200, 'release-browser-check.mjs': 830, 'first-minutes-browser-check.mjs': 400, 'hud-browser-check.mjs': 160, 'plant-view-browser-check.mjs': 355, 'plant-render-browser-check.mjs': 260, 'moments-sweep-browser-check.mjs': 220, 'impostor-browser-check.mjs': 155, 'intro-browser-check.mjs': 135, 'footfall-order-browser-check.mjs': 100, 'bird-variant-browser-check.mjs': 85, 'turn-step-browser-check.mjs': 75 };
// Seconds each headless check took on CI (2026-12-13), for the --shard split and the longest-first
// start; unlisted ones count as 5.
const headlessSeconds = { 'stork-return-check.mjs': 10, 'antler-thrash-check.mjs': 25, 'beaver-dam-side-check.mjs': 18, 'primate-stall-check.mjs': 147, 'hunt-check.mjs': 66, 'plant-performance-check.mjs': 56, 'fish-marsh-pile-check.mjs': 49, 'terrain-edit-check.mjs': 46, 'bird-nest-check.mjs': 41, 'animal-eyes-check.mjs': 40, 'turn-step-check.mjs': 40, 'perf-guard-check.mjs': 40, 'opening-lapse-check.mjs': 40, 'howler-game-tree-jump-check.mjs': 36, 'motion-sweep-check.mjs': 36, 'monkey-pace-check.mjs': 30, 'terrain-patch-check.mjs': 29, 'dipper-check.mjs': 24, 'creek-flow-check.mjs': 24, 'succession-check.mjs': 21, 'lying-rest-check.mjs': 21 };
function shardOf(names, seconds, unlisted) {
  const parts = Array.from({ length: shards }, () => ({ seconds: 0, files: [] }));
  const longestFirst = [...names].sort((a, b) => (seconds[b] ?? unlisted) - (seconds[a] ?? unlisted) || a.localeCompare(b));
  for (const file of longestFirst) { const part = parts.reduce((a, b) => b.seconds < a.seconds ? b : a); part.seconds += seconds[file] ?? unlisted; part.files.push(file); }
  return parts[shard - 1].files;
}
const headless = [...files.filter(file => !browserNames.has(file)), 'animal-size-audit.mjs', 'species-name-count.mjs'];
const selected = args.includes('--headless') ? shardOf(headless, headlessSeconds, 5) : args.includes('--browser') ? shardOf(browserNames, browserSeconds, 60) : [...headless, ...browserNames];
if (args.includes('--list')) { console.log(selected.join('\n')); process.exit(0); }
let revision = 'uncommitted';
try { revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch {}
const report = { revision, node: process.version, ...(shards > 1 && { shard: `${shard}/${shards}` }), startedAt: new Date().toISOString(), checks: [] };
let failed = false;
// Locally, headless checks run up to 4 at once, the longest first; checks that assert their own
// milliseconds run alone afterwards. On CI one at a time: its runner ran each check ~3x slower 4 at
// once (PR 155), so CI splits the suite over parallel jobs with --shard instead (checks.yml).
const timed = new Set(['animal-course-check.mjs', 'creek-ribbon-check.mjs', 'ground-patch-check.mjs', 'terrain-patch-check.mjs', 'water-check.mjs']);
const jobs = jobsOpt ? Math.max(1, +jobsOpt.slice(7) || 1) : process.env.CI ? 1 : Math.min(4, availableParallelism());
function run(file) {
  const started = Date.now();
  const extra = file === 'plant-performance-check.mjs' ? ['--checks-only'] : file === 'release-browser-check.mjs' && args.includes('--update-visuals') ? ['--update-visuals'] : [];
  console.log(`Checking ${file}…`);
  return new Promise(resolve => {
    const child = spawn(process.execPath, [join(root, 'tools', file), ...extra], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '', timedOut = false, settled = false, forceKill;
    child.stdout.on('data', data => { output += data; if (browserNames.has(file)) process.stdout.write(data); });
    child.stderr.on('data', data => { output += data; });
    const timeout = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); forceKill = setTimeout(() => child.kill('SIGKILL'), 10000); }, browserNames.has(file) ? 1800000 : 300000); // (browser checks: 30 minutes; two take about 20 on CI)
    const finish = (code, signal, error) => { if (settled) return; settled = true; clearTimeout(timeout); clearTimeout(forceKill); resolve({ file, exitCode: code, signal, timedOut, error: error?.message, durationMs: Date.now() - started, output }); };
    child.once('error', error => finish(null, null, error)); child.once('close', finish);
  });
}
async function record(result) {
  const { file } = result;
  await writeFile(join(out, file + '.log'), result.output);
  const { output, ...summary } = result; report.checks.push(summary);
  if (result.exitCode !== 0 || result.timedOut) {
    failed = true; console.error(`FAIL ${file}${result.timedOut ? ' (timeout)' : ''}\n${output.slice(-3500)}`);
  } else console.log(`PASS ${file} (${(result.durationMs / 1000).toFixed(1)}s)`);
  // Keep a useful report even when a later check is interrupted.
  report.passed = !failed; await writeFile(join(out, 'checks.json'), JSON.stringify(report, null, 2));
}
const together = selected.filter(file => !browserNames.has(file) && !timed.has(file))
  .sort((a, b) => (headlessSeconds[b] ?? 5) - (headlessSeconds[a] ?? 5) || a.localeCompare(b));
const queue = [...together];
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => { while (queue.length) await record(await run(queue.shift())); }));
for (const file of selected.filter(file => !together.includes(file))) await record(await run(file));
console.log(`${report.checks.length} scripts checked; ${failed ? 'release blocked' : 'all passed'}. Logs: tools/release-output/`);
process.exitCode = failed ? 1 : 0;
