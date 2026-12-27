import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'sg-usage-'));
const run = (...flags) => JSON.parse(execFileSync(process.execPath,
  ['tools/agent-usage.mjs', '--json', '--days=1', '--dir=' + dir, ...flags], { cwd, encoding: 'utf8' }));
const now = new Date().toISOString();
const old = new Date(Date.now() - 2 * 86400000).toISOString();
const count = (timestamp, n) => ({ timestamp, type: 'event_msg', payload: {
  type: 'token_count', info: { total_token_usage: {
    input_tokens: n, cached_input_tokens: n / 2, output_tokens: n / 10, reasoning_output_tokens: 1,
  } },
} });
try {
  for (const [id, source, root] of [
    ['main', 'vscode', cwd], ['guardian', { subagent: { other: 'guardian' } }, cwd],
    ['delegated', { subagent: { thread_spawn: {} } }, cwd], ['unrelated', 'vscode', dir],
  ]) {
    const rows = [{ type: 'session_meta', payload: { id, source, cwd: root } },
      count(old, 100), count(now, 120), count(now, 120), count(now, 140)];
    writeFileSync(join(dir, id + '.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n{');
  }
  const list = run('--codex');
  assert.equal(list.length, 3);
  assert.deepEqual(run('--codex','--thread=main'),list.filter(s=>s.id==='main'));
  assert.deepEqual(run('--codex','--thread=unrelated'),[]);
  for (const s of list) {
    assert.equal(s.kind, s.id);
    assert.deepEqual(s.lastCall, {total:22, fresh:12});
    assert.deepEqual([s.calls, s.input, s.cacheRead, s.output, s.total], [2, 20, 20, 4, 44]);
  }
  const project = join(dir, 'Second-Growth');
  mkdirSync(project);
  const reply = JSON.stringify({ timestamp: now, type: 'assistant', requestId: 'a',
    message: { model: 'sonnet', usage: { input_tokens: 10, output_tokens: 2 } } });
  writeFileSync(join(project, 'claude.jsonl'), reply + '\n' + reply);
  assert.deepEqual(run().map(s => [s.id, s.calls, s.weight]), [['claude', 1, 20]]);
  const imports = readFileSync(join(cwd, 'CLAUDE.md'), 'utf8');
  // CLAUDE.md imports AGENTS.md only; the decision index is searched by topic (docs/agent-workflow.md).
  assert.ok(imports.includes('@AGENTS.md'));
  assert.ok(!imports.includes('@DECISIONS.md'));
  console.log('PASS agent usage and Claude imports');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
