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

// A forecast, never a reservation. The next request may include large tool results.
const limits = {fresh:25000, total:500000};
export function runway(usage, last) {
  const fresh = usage.input + usage.output;
  const fraction = Math.max(fresh / limits.fresh, usage.total / limits.total);
  const calls = last?.total > 0 ? Math.max(0, Math.floor(Math.min(
    (limits.total - usage.total) / last.total,
    (limits.fresh - fresh) / Math.max(1, last.fresh)
  ))) : null;
  return {fraction, calls, trim: fraction >= .75 || (calls !== null && calls <= 3)};
}

// Species spending controls optional work. Only this thread can trigger a
// context switch. A new tag in an already large chat cannot make it cheap.
export function sessionPlan(total, delta, last) {
  const animal = runway(total, delta.calls ? last : null);
  const thread = runway(delta, last);
  const rotate = (delta.calls > 0 && thread.trim) || last?.total >= limits.total / 4;
  return {...animal, rotate, exitCode: rotate ? 3 : animal.trim ? 2 : 0};
}

export function summary(delta, last) {
  const fresh = delta.input + delta.output;
  const {fraction, calls, trim} = runway(delta, last);
  const hint = (calls === null ? '' : ' · ~'+calls+' calls left at last rate') +
    (fraction >= 1 ? ' · over target' : '') + (trim ? ' · trim optional work' : '');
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

export function measure(thread, mode, tag, packet, phase, root = '.') {
  const dir = join(root,'tools/release-output/animals/cost');
  if (!thread || !['start','read'].includes(mode) || !/^[\w-]+$/.test(tag || ''))
    throw Error('From Codex use node tools/animal-cost.mjs start|read tag');
  const path = join(dir,thread+'-'+tag+'.json');
  mkdirSync(dir, { recursive: true });
  const starts = readdirSync(dir).filter(f => f.startsWith(thread+'-') && f.endsWith('.json'));
  if (tag === 'auto' && !starts.length) throw Error('Run animal-cost.mjs start <tag> in the main checkout first');
  if (mode === 'read' && tag !== 'auto' && !existsSync(path)) throw Error('Unknown cost tag '+tag);
  const rows = JSON.parse(execFileSync(process.execPath, [
    resolve(root,'tools/agent-usage.mjs'), '--codex', '--json', '--thread='+thread, '--days=36500'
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
    console.log('Cost · '+phase+' · '+summary(total,delta.calls ? current.lastCall : null));
    const plan = sessionPlan(total,delta,current.lastCall);
    if (plan.rotate) console.log('HANDOFF · save handoff.json now. If required work remains, start a fresh Codex thread per AGENTS.md and stop here.');
    return plan;
  } else {
    console.log('Thread · '+summary(delta,current.lastCall));
    if (tag !== 'auto' && mode === 'read' && starts.length > 1)
      console.log('Since '+tag+' · '+summary(difference(current,read(path))));
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  measure(process.env.CODEX_THREAD_ID, ...process.argv.slice(2,4));
