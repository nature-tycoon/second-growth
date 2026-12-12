// The planting brush's preview (input.js updateHover) tints red exactly where the stroke would be
// refused as "unsuitable ground" (tools.js plantTool), green where the seed takes, grey where the
// layer is already planted; with Settings → Show brush preview off it's the plain brush tint.
// Run: node tools/brush-preview-check.mjs
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.window = { innerWidth: 1280, innerHeight: 800, addEventListener() {} };
const { Input } = await import('../js/input.js');
const { ToolActions } = await import('../js/tool-actions.js');
const { Game, WORLD_ARRAYS } = await import('../js/game.js');
const { plantVerdict, TAKES } = await import('../js/tools.js');
const { settings } = await import('../js/settings.js');

const RED = 'rgba(220,80,64,0.38)', GREY = 'rgba(80,80,80,0.2)', PLAIN = 'rgba(255,250,230,0.16)';
const g = new Game();
let checks = 0;
for (const map of ['pnw', 'serengeti', 'weald']) {
  g.newGame(1987, 'free', 'standard', map);
  const w = g.world;
  g.notify = () => {};
  const tools = Object.values(g.catalog.tools).filter(t => t.species?.length);
  const mixes = tools.filter(t => t.sub === 'mixes'), singles = tools.filter(t => t.sub !== 'mixes').slice(0, 6);
  // Every tile the verdict calls refused, the tool refuses; every one it calls open, the tool plants.
  // (each tile put back after, so a planted neighbour never changes the next one's answer)
  let refused = 0, took = 0;
  for (const tool of [...mixes, ...singles]) {
    for (let i = 0; i < w.n; i += 7) {
      const v = plantVerdict(g, tool, i), keep = WORLD_ARRAYS.map(k => w[k][i]), stats = { ...g.stats }, flags = { ...g.flags };
      const r = tool.apply(g, i, () => 0, { count: 0, changed: [] });
      WORLD_ARRAYS.forEach((k, n) => { w[k][i] = keep[n]; });
      g.stats = stats; g.flags = flags;
      if (v === 'taken') assert.notEqual(r, 'unsuitable', `${map} ${tool.key} tile ${i}: taken, not refused`);
      else if (v === 'lawn' || v <= TAKES) { assert.equal(r, 'unsuitable', `${map} ${tool.key} tile ${i}: preview red (${v}) but the tool gave ${r}`); refused++; }
      else if (r !== 'blocked' && r !== null) { assert.equal(r, true, `${map} ${tool.key} tile ${i}: preview green (${v}) but the tool gave ${r}`); took++; }
    }
  }
  assert.ok(refused > 0 && took > 0, `${map}: both refusals (${refused}) and plantings (${took}) seen`);
  checks++; console.log(`PASS ${map}: preview verdict matches the refusal (${refused} refused, ${took} planted)`);

  // the preview colours come from the verdict, and the setting turns them off
  const input = Object.create(Input.prototype);
  input.game = g; input.mouse = { x: 400, y: 300 };
  input.tip = { classList: { add() {}, remove() {}, contains() { return false; } }, style: {}, offsetWidth: 100, offsetHeight: 20 };
  input.r = { markTileDirty() {} };
  const tool = mixes[0];
  input.ui = { state: { tool: tool.key, clean: false, brushR: 2 }, actions: new ToolActions(g) };
  const red = [], grey = [];
  for (let i = 0; i < w.n && (red.length < 3 || grey.length < 3); i += 3) {
    const v = plantVerdict(g, tool, i);
    if (v === 'taken') grey.push(i); else if (v === 'lawn' || v <= TAKES) red.push(i);
  }
  for (const i of [...red, ...grey]) {
    input.pick = () => ({ x: i % w.w, y: (i / w.w) | 0 });
    settings.brushPreview = true; input.hoverKey = null; input.updateHover();
    const at = input.ui.state.previewTiles.find(p => p.i === i);
    assert.equal(at.color, red.includes(i) ? RED : GREY, `${map} tile ${i} colour`);
    settings.brushPreview = false; input.updateHover(); // (the setting is in the hover key: no stale tint)
    assert.ok(input.ui.state.previewTiles.every(p => p.color === PLAIN), `${map}: preview off gives the plain brush tint`);
  }
  settings.brushPreview = true;
  checks++; console.log(`PASS ${map}: red and grey tiles drawn as the verdict says; the setting turns the tint off`);
}
console.log(`${checks} brush preview checks passed.`);
