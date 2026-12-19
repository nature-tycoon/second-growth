// Record local Codex counters at a review boundary, then report the difference.
// Never store transcript content. Counts only the current main thread.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [mode, tag] = process.argv.slice(2);
const thread = process.env.CODEX_THREAD_ID;
if (!thread || !['start', 'read'].includes(mode) || !tag || !/^[\w-]+$/.test(tag))
  throw Error('From Codex use node tools/animal-cost.mjs start|read tag');
const rows = JSON.parse(execFileSync(process.execPath, [
  fileURLToPath(new URL('./agent-usage.mjs', import.meta.url)), '--codex', '--json'
], { encoding: 'utf8', maxBuffer: 16 * 1024 ** 2 }));
const current = rows.find(r => r.id === thread);
if (!current) throw Error('No recorded usage for this Codex thread yet');
const dir = 'tools/release-output/animals/cost';
mkdirSync(dir, { recursive: true });
const file = dir + '/' + thread + '-' + tag + '.json';
if (mode === 'start') writeFileSync(file, JSON.stringify(current), { flag: 'wx' });
const base = JSON.parse(readFileSync(file));
const delta = {};
for (const name of ['calls', 'input', 'cacheRead', 'output', 'total']) {
  delta[name] = current[name] - base[name];
  if (delta[name] < 0) throw Error('Usage counters reset or expired');
}
const fresh = delta.input + delta.output;
const fraction = Math.max(fresh / 25000, delta.total / 500000);
const hint = fraction >= 1 ? 'over target' : fraction >= .75 ? 'save handoff, trim optional context' : '';
console.log(tag, delta, 'fresh', fresh, hint);
