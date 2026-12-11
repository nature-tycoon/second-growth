// A cow's neck is short and deep (model-pass-3 s9, Cole confirmed step by step; decision 0018, cattleNeck in
// render3d/animals/quadrupeds.js). Three passes went wrong by changing one number at a time: s5's head
// shoved into the chest, s8's long neck with the head set on its tip. This pins what Cole approved, on the
// close-up and usual models of the longhorn, Tauros and Brahman (the Cape buffalo keeps its own low carriage):
// - reach: the poll ahead of the chest's front by 0.08-0.14 of the body length (s5 0.04, s8 0.21);
// - depth: just behind the jowl the neck reaches down at least 0.6 of the way from the poll to the jowl's
//   lowest point (s9 0.65-0.75), so it never thins to a stalk under the head: the jowl lies over the neck and
//   the throat runs on from it. (s8's neck was about as deep; its fault was the reach, caught above);
// - slope: below the neck the chest's front leans back in a slope to the brisket, never a round bulge under
//   the neck (s9 step 4, Cole: "bulbous"); close-up only (the usual trunk is too coarse to measure), and not
//   the Brahman, whose dewlap and deep brisket hang forward.
// node tools/cattle-neck-check.mjs [--print]
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { SKULL_Z } = await import('../js/render3d/animals/model-core.js');
const { createAnimals } = await import('../js/data/animals.js');

const print = process.argv.includes('--print');
const REACH = [0.08, 0.14], DEPTH = 0.6, SLOPE = 0.05; // (DEPTH: s9 0.65-0.75; SLOPE: how far, of the body length, the chest's front leans back over 0.12 L below the throat: s9 about 0.06, s8 0.04, s9 step 3's round chest 0.02)
const BODY = 0, HEAD = 8;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };
const defs = {};
for (const map of ['weald', 'chinandega']) {
  const list = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map);
  for (const d of list.animals || list) defs[`${map}:${d.key}`] = d;
}

function measure(def, close) {
  const { geo } = buildSpecies(def, { close }), L = def.sprite.len, pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot;
  const body = [], skull = [], neck = [];
  for (let i = 0; i < pos.count; i++) {
    const p = part.getX(i), v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    if (p === BODY) body.push(v);
    else if (p === HEAD && Math.abs(v[2]) < L * 0.06) (piv.getZ(i) === SKULL_Z ? skull : neck).push(v); // (|z| small: no horns or ears)
  }
  const front = Math.max(...body.map(v => v[0])), top = Math.max(...skull.map(v => v[1]));
  const poll = skull.filter(v => v[1] > top - L * 0.01).reduce((a, v) => v[0] < a[0] ? v : a);
  // the jowl: the head's lowest point behind the poll (the face hangs forward of it); the neck's lowest point
  // just behind the jowl, against it, both measured down from the poll
  const jowl = skull.filter(v => v[0] < poll[0]).reduce((a, v) => v[1] < a[1] ? v : a);
  const nb = neck.filter(v => v[0] > jowl[0] - L * 0.05 && v[0] < jowl[0] + L * 0.005).map(v => v[1]);
  const depth = nb.length ? (poll[1] - Math.min(...nb)) / (poll[1] - jowl[1]) : 0;
  // the chest's front below the throat: how far it leans back over the 0.12 L below the neck's lowest point there
  const throat = Math.min(...neck.filter(v => Math.abs(v[0] - front) < L * 0.03).map(v => v[1]));
  const fx = y => Math.max(...body.filter(v => Math.abs(v[1] - y) < L * 0.008).map(v => v[0]));
  return { reach: (poll[0] - front) / L, depth, slope: (fx(throat) - fx(throat - L * 0.12)) / L };
}

for (const id of ['weald:longhorn', 'weald:tauros', 'chinandega:cattle']) {
  const def = defs[id]; ok(def, `${id} missing`); if (!def) continue;
  for (const close of [true, false]) {
    const r = measure(def, close), tag = `${id} ${close ? 'close' : 'usual'}`;
    if (print) console.log(tag, Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', '));
    ok(r.reach >= REACH[0] && r.reach <= REACH[1], `${tag}: poll ${r.reach.toFixed(3)} L ahead of the chest, want ${REACH.join('-')}`);
    ok(r.depth >= DEPTH, `${tag}: neck reaches ${r.depth.toFixed(2)} of the way from the poll to the jowl, want >= ${DEPTH}`);
    if (close && !id.endsWith(':cattle')) ok(r.slope >= SLOPE, `${tag}: chest front leans back ${r.slope.toFixed(3)} L below the throat, want >= ${SLOPE}`);
  }
}
if (fails) { console.log(`cattle-neck-check: ${fails} failed`); process.exit(1); }
console.log('cattle-neck-check: ok');
