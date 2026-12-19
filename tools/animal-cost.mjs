// Local counters only. Keep one cumulative baseline across variants and integration.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const fields = ['calls', 'input', 'cacheRead', 'output', 'total'];
const read = file => JSON.parse(readFileSync(file, 'utf8'));
export function difference(current, base) {
  const delta = {};
  for (const name of fields) {
    delta[name] = current[name] - base[name];
    if (!Number.isSafeInteger(delta[name]) || delta[name] < 0) throw Error('Usage counters reset or expired');
  }
  return delta;
}

export function summary(delta) {
  const fresh = delta.input + delta.output;
  const fraction = Math.max(fresh / 25000, delta.total / 500000);
  const hint = fraction >= 1 ? ' · over target' : fraction >= .75 ? ' · trim optional context and save handoff' : '';
  return fresh+' fresh / '+delta.total+' total · '+delta.cacheRead+' cached · '+delta.calls+' calls'+hint;
}

export function checkpoint(ledger, thread, phase, current) {
  const phases = ledger[thread] ??= {};
  phases[phase] = current;
  return ledgerTotal(ledger);
}

export function ledgerTotal(ledger) {
  // Only the furthest cumulative checkpoint per thread contributes.
  const total = Object.fromEntries(fields.map(k => [k, 0]));
  for (const entries of Object.values(ledger)) {
    const latest = Object.values(entries).reduce((a,b) => a.total > b.total ? a : b);
    for (const k of fields) total[k] += latest[k];
  }
  return total;
}

const dir = 'tools/release-output/animals/cost';
export function measure(thread, mode, tag, packet, phase) {
  if (!thread || !['start','read'].includes(mode) || !/^[\w-]+$/.test(tag || ''))
    throw Error('From Codex use node tools/animal-cost.mjs start|read tag');
  const path = join(dir,thread+'-'+tag+'.json');
  mkdirSync(dir, { recursive: true });
  const starts = readdirSync(dir).filter(f => f.startsWith(thread+'-') && f.endsWith('.json'));
  if (tag === 'auto' && !starts.length) return;
  if (mode === 'read' && tag !== 'auto' && !existsSync(path)) throw Error('Unknown cost tag '+tag);
  const rows = JSON.parse(execFileSync(process.execPath, [
    fileURLToPath(new URL('./agent-usage.mjs', import.meta.url)), '--codex', '--json', '--thread='+thread, '--days=36500'
  ], { encoding: 'utf8' }));
  const current = rows.find(r => r.id === thread);
  if (!current) throw Error('No recorded usage for this Codex thread yet');
  if (mode === 'start') writeFileSync(path, JSON.stringify(current), { flag: 'wx' });
  const base = starts.length ? starts.map(f => read(join(dir,f))).reduce((a,b) => a.total < b.total ? a : b) : current;
  const delta = difference(current,base);
  if (packet && phase) {
    const file = join(packet,'cost-history.json');
    const ledger = existsSync(file) ? read(file) : {};
    const total = checkpoint(ledger,thread,phase,delta);
    writeFileSync(file,JSON.stringify(ledger,null,2)+'\n');
    console.log('Cost · '+phase+' · '+summary(total));
  } else {
    console.log('Thread · '+summary(delta));
    if (tag !== 'auto' && mode === 'read' && starts.length > 1)
      console.log('Since '+tag+' · '+summary(difference(current,read(path))));
  }
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  measure(process.env.CODEX_THREAD_ID, ...process.argv.slice(2,4));
