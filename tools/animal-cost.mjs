// Local counters only. One complete rollout per thread across variants and integration.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join, basename, dirname } from 'node:path';

const fields = ['calls', 'input', 'cacheRead', 'output', 'total'];
const read = file => JSON.parse(readFileSync(file, 'utf8'));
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

export function summary(delta, last, showBudget=true) {
  const fresh = delta.input + delta.output;
  const {fraction, calls, trim} = runway(delta, last);
  const hint = (calls === null ? '' : ' · ~'+calls+' calls left at last rate') +
    (fraction >= 1 ? ' · over target' : '') + (trim ? ' · trim optional work' : '');
  return fresh+' fresh / '+delta.total+' total · '+delta.cacheRead+' cached · '+delta.output+' output · '+delta.calls+' calls'+(showBudget ? hint : '');
}

function latestSample(entries) {
  return Object.values(entries).reduce((a,b) => !a || b.total > a.total ? b : a, null);
}

export function ledgerTotal(ledger) {
  // Only the furthest cumulative checkpoint per thread contributes.
  const total = Object.fromEntries(fields.map(k => [k, 0]));
  for (const entries of Object.values(ledger)) {
    const latest = latestSample(entries);
    for (const k of fields) total[k] += latest[k];
  }
  return total;
}

function sessions(root, ids, children=false, turns=false) {
  if (!ids.length) return [];
  return JSON.parse(execFileSync(process.execPath, [
    resolve(root,'tools/agent-usage.mjs'), '--codex', '--json', '--thread='+ids.join(','), '--days=36500', ...(children ? ['--children'] : []), ...(turns ? ['--turns'] : [])
  ], { encoding: 'utf8' }));
}

function counters(row) {
  return Object.fromEntries(fields.map(k => [k,row[k]]));
}

// Old packets may contain the previous attempt's ledger. Archive membership
// wins over a copied entry. Never modify archived evidence.
export function animalUsage(root, packet, thread, phase) {
  const file = join(packet,'cost-history.json');
  const active = existsSync(file) ? read(file) : {};
  const archived = {};
  for (const name of readdirSync(dirname(packet))) {
    if (!name.startsWith(basename(packet)+'-')) continue;
    const past = join(dirname(packet),name,'cost-history.json');
    if (!existsSync(past)) continue;
    for (const [id, entries] of Object.entries(read(past))) {
      const previous = archived[id]?.saved;
      const saved = latestSample(entries);
      if (!previous || saved.total > previous.total) archived[id] = {saved};
      if (entries.shared) archived[id].shared = entries.shared;
    }
  }
  if (thread) {
    if (archived[thread]) throw Error('Start a fresh thread for a new attempt');
    const entries = active[thread] ??= {};
    if (phase === 'shared' && Object.keys(entries).length && !entries.shared && !entries.delegated)
      throw Error('Only a dedicated thread can be shared work');
    if (phase === 'delegated' && Object.keys(entries).length && !entries.delegated)
      throw Error('Cannot reclassify a primary thread as delegated');
    if (entries.shared && phase !== 'shared') throw Error('Shared work already recorded separately');
  }
  const ids = new Set([...Object.keys(active),...Object.keys(archived)]);
  if (!ids.size) throw Error('No recorded sessions for this animal');
  const rows = new Map(sessions(root,[...ids],true).map(row => [row.id,row]));
  // Discover direct delegates even if the parent stopped before recording them.
  for (const row of rows.values()) {
    if (!row.parent || archived[row.id] || (active[row.id] && !archived[row.parent])) continue;
    const ledger = archived[row.parent] ? archived : active;
    ledger[row.id] = ledger[row.parent]?.shared ? {shared:counters(row)} : {delegated:counters(row)};
    ids.add(row.id);
  }
  const groups = {current:{}, archived:{}, shared:{}};
  const missing = [];
  for (const id of ids) {
    const entries = archived[id] ?? active[id];
    if (archived[id] && active[id]) entries.copied = latestSample(active[id]);
    const row = rows.get(id);
    const saved = latestSample(entries);
    if (!row || row.total < (saved?.total ?? 0)) {
      if (!saved) throw Error('No recorded usage for '+id);
      missing.push(id);
    } else {
      entries.full = counters(row);
      if (thread === id) {
        const index = Object.keys(entries).filter(k => k.startsWith('stage/')).length;
        if (phase.startsWith('stage/')) entries['stage/'+index+'/'+phase.slice(6)] = counters(row);
        else entries[phase] = counters(row);
      }
    }
    const group = entries.shared ? 'shared' : archived[id] ? 'archived' : 'current';
    groups[group][id] = entries;
  }
  if (thread) {
    const temp = file+'.'+process.pid+'.tmp';
    writeFileSync(temp, JSON.stringify(active,null,2)+'\n');
    renameSync(temp,file);
  }
  const total = ledgerTotal(groups.current);
  const all = ledgerTotal({...groups.current,...groups.archived,...groups.shared});
  return {groups,total,all,missing,last:rows.get(thread)?.lastCall};
}

// Markers start intervals. Keep the tail through the latest session sample.
export function stageTotals(ledger) {
  const totals = new Map();
  for (const entries of Object.values(ledger)) {
    let stage = entries.delegated ? 'delegated' : 'unclassified';
    let previous = {};
    const marks = Object.entries(entries).filter(([k]) => k.startsWith('stage/'))
      .sort(([a],[b]) => Number(a.split('/')[1])-Number(b.split('/')[1]));
    for (const [key,end] of [...marks,['end',latestSample(entries)]]) {
      const sum = totals.get(stage) ?? {};
      for (const k of fields) {
        const delta = end[k] - (previous[k] ?? 0);
        if (!Number.isFinite(delta) || delta < 0) throw Error('Invalid stage counters '+key);
        sum[k] = (sum[k] ?? 0) + delta;
      }
      totals.set(stage,sum);
      previous = end;
      stage = key.split('/')[2];
    }
  }
  return totals;
}

export function reportUsage(root,packet) {
  const {groups,all,missing} = animalUsage(root,packet);
  for (const [name,entries] of Object.entries(groups)) {
    const count = Object.keys(entries).length;
    if (count || name === 'current')
      console.log(name+' · '+count+(count===1?' session':' sessions')+' · '+summary(ledgerTotal(entries),null,false));
  }
  const stages = stageTotals(groups.current);
  for (const [name,usage] of stages)
    if (usage.total) console.log('  '+name+' · '+summary(usage,null,false));
  console.log('All attempts including shared · '+summary(all,null,false));
  if (missing.length) console.warn('Incomplete · using saved checkpoints for '+missing.join(', '));
  return missing.length ? 2 : 0;
}

export function measure(thread, mode, tag, packet, phase, root = '.') {
  const dir = join(root,'tools/release-output/animals/cost');
  if (!thread || !['start','read','turns'].includes(mode) || !/^[\w-]+$/.test(tag || ''))
    throw Error('From Codex use node tools/animal-cost.mjs start|read|turns tag');
  const path = join(dir,thread+'-'+tag+'.json');
  mkdirSync(dir, { recursive: true });
  const starts = readdirSync(dir).filter(f => f.startsWith(thread+'-') && f.endsWith('.json'));
  if (tag === 'auto' && !starts.length) throw Error('Run animal-cost.mjs start <tag> in the main checkout first');
  if (mode === 'read' && tag !== 'auto' && !existsSync(path)) throw Error('Unknown cost tag '+tag);
  if (mode === 'turns' && !existsSync(path)) throw Error('Unknown cost tag '+tag);
  if (packet && phase) {
    const {total,missing,last} = animalUsage(root,packet,thread,phase);
    console.log('Current attempt · '+phase+' · '+summary(total,last));
    if (missing.length) console.warn('Incomplete · using saved checkpoints for '+missing.join(', '));
    return {exitCode:missing.length || runway(total,last).trim ? 2 : 0};
  }
  const [current] = sessions(root,[thread],false,mode==='turns');
  // The first tool call can precede the first rollout counter. A tag is a
  // marker, never a subtraction from full usage or a zero-cost observation.
  if (!current && mode === 'start') {
    writeFileSync(path, JSON.stringify({id:thread,pending:true}), {flag:'wx'});
    console.warn('Tag saved · counters pending · next read includes startup');
    return;
  }
  if (!current) throw Error('No recorded usage for this Codex thread yet');
  if (mode === 'turns') {
    for (const [i,t] of current.turns.entries())
      console.log('Request '+(i+1)+' · '+summary(t,null,false)+' · first/last call '+t.firstCall+'/'+t.lastCall);
  }
  if (mode === 'start') writeFileSync(path, JSON.stringify(current), { flag: 'wx' });
  console.log('Full thread · '+summary(current,current.lastCall));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  measure(process.env.CODEX_THREAD_ID, ...process.argv.slice(2,4));
