// Local rollout counters only. Never include messages or tool arguments in reports.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const inside = (root, cwd) => {
  const rel = path.relative(root, cwd);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
};

async function readSession(file, since, home, ids, turns) {
  const inputStream = fs.createReadStream(file);
  const lines = createInterface({ input: inputStream, crlfDelay: Infinity });
  lines.once('close', () => inputStream.destroy());
  let session, turn, previous = {};
  for await (const line of lines) {
    if (!line.includes('"session_meta"') && !line.includes('"token_count"') && !(turns && line.includes('"task_started"'))) continue;
    let row;
    try { row = JSON.parse(line); } catch { continue; } // A live log may end mid-write.
    const p = row?.payload;
    if (row?.type === 'session_meta' && !session) {
      if (!p?.cwd || !p.id) return;
      const worktrees = path.join(home, 'worktrees');
      const checkout = path.relative(worktrees, p.cwd).split(path.sep);
      if (!inside(repo, p.cwd) && !(inside(worktrees, p.cwd) && checkout[1] === path.basename(repo))) return;
      const sub = p.source?.subagent;
      const parent = sub?.thread_spawn?.parent_thread_id;
      if (ids && !ids.has(p.id) && !ids.has(parent)) return;
      const kind = sub?.other === 'guardian' ? 'guardian' : sub?.thread_spawn ? 'delegated' : sub ? 'other' : 'main';
      session = { id: p.id, kind, ...(parent ? {parent} : {}), first: null, calls: 0, input: 0, cacheRead: 0, output: 0, total: 0 };
    }
    if (turns && row.type === 'event_msg' && p?.type === 'task_started') turn = undefined;
    if (!session || row.type !== 'event_msg' || p?.type !== 'token_count') continue;
    const u = p.info?.total_token_usage;
    if (!Number.isFinite(u?.input_tokens) || !Number.isFinite(u.output_tokens)) continue;
    // Cumulative counters repeat on status updates. Keep the pre-window baseline.
    const input = u.input_tokens - (previous.input_tokens ?? 0);
    const cached = (u.cached_input_tokens ?? 0) - (previous.cached_input_tokens ?? 0);
    const output = u.output_tokens - (previous.output_tokens ?? 0);
    previous = u;
    if (!(Date.parse(row.timestamp) >= since) || input < 0 || output < 0 || !(input + output)) continue;
    session.first ??= row.timestamp;
    if (turns) {
      if (!turn) {
        turn = { first: row.timestamp, calls: 0, input: 0, cacheRead: 0, output: 0, total: 0, firstCall: input + output };
        (session.turns ??= []).push(turn);
      }
      turn.calls++;
      turn.input += input - cached;
      turn.cacheRead += cached;
      turn.output += output;
      turn.total += input + output;
      turn.lastCall = input + output;
    }
    session.calls++;
    session.lastCall = { total: input + output, fresh: input - cached + output };
    session.input += input - cached;
    session.cacheRead += cached;
    session.output += output;
    session.total += input + output;
  }
  if (session?.calls) return session;
}

export async function reportCodex(args, since, days, top, files) {
  const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  const dir = args.dir || path.join(home, 'sessions');
  const sessions = new Map();
  const ids = args.thread ? new Set(args.thread.split(',')) : null;
  for (const file of files(dir)) {
    // With --children, inspect session metadata for parent IDs before reading counters.
    // Standard rollout names end with the session UUID. Skip unrelated
    // files before opening them for frequent single-animal checkpoints.
    if (ids && !args.children && ![...ids].some(id => path.basename(file).endsWith(id + '.jsonl'))) continue;
    if (fs.statSync(file).mtimeMs < since) continue;
    const s = await readSession(file, since, home, ids, args.turns);
    if (s && (!ids || ids.has(s.id) || (args.children && ids.has(s.parent))) && s.total > (sessions.get(s.id)?.total ?? 0)) sessions.set(s.id, s);
  }
  const list = [...sessions.values()].sort((a, b) => b.total - a.total);
  if (args.json) return console.log(JSON.stringify(list, null, 1));
  const sum = key => list.reduce((n, s) => n + s[key], 0).toLocaleString('en-US');
  console.log(`Codex · last ${days} days · ${list.length} sessions · raw tokens, no billing estimate`);
  console.log(`Fresh input ${sum('input')}   Cached input ${sum('cacheRead')}   Output ${sum('output')}   Total ${sum('total')}`);
  for (const kind of ['main', 'delegated', 'guardian', 'other']) {
    const group = list.filter(s => s.kind === kind);
    if (group.length) console.log(`  ${kind}: ${group.length} sessions, ${group.reduce((n, s) => n + s.total, 0).toLocaleString('en-US')} tokens`);
  }
  console.table(list.slice(0, top).map(s => ({ ...s, id: s.id.slice(-12), first: s.first.slice(0, 10) })));
}
