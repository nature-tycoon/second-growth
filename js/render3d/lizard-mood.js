// Lizards that change colour and flash a dewlap (sprite.colorChange; model-pass-2 s8): drawing only,
// read from what the sim already knows (month, day, state, sex). A green anole is green when warm and
// active, brown when cool (the cold months always, the shoulder months on some days) or stressed
// (fleeing, frozen at a hunter); an adult male in the breeding months stands now and then to flash
// his pink dewlap with a few bobs of the head (actors-ground.js headPose reads sprite.dewlapOut).
// Each look is its own cached def, so its model is built once and drawn in its own pool, as a
// winter coat is (data/animals.js drawDef): no per-animal colour attribute, no new shader program.
import { isMale } from '../data/animals.js';
import { DAYS_PER_YEAR } from '../config.js';

const looks = new WeakMap();
function lookOf(def, brown, show) {
  let byKey = looks.get(def);
  if (!byKey) looks.set(def, byKey = new Map());
  const key = (brown ? 'b' : 'g') + (show ? 'd' : '');
  let v = byKey.get(key);
  if (!v) {
    const cc = def.sprite.colorChange;
    v = { ...def, key: def.key + ':' + key, sprite: { ...def.sprite, ...(brown ? cc.brown : null), ...(show ? { dewlapOut: true } : null) } };
    byKey.set(key, v);
  }
  return v;
}
// (a steady 0..1 per animal and day, so a lizard keeps its colour through the day)
const daily = (id, day) => { const s = Math.sin(id * 12.9898 + day * 78.233) * 43758.5453; return s - Math.floor(s); };

export function moodLook(def, a, month, day, time) {
  const cc = def.sprite.colorChange;
  if (!cc || month == null) return def;
  const scared = a.state === 'flee' || (a.state === 'idle' && a.alertT > 0);
  const brown = scared || cc.cold.includes(month) || (cc.cool.includes(month) && daily(a.id, day ?? 0) < 0.5) || daily(a.id + 0.5, day ?? 0) < (cc.shade ?? 0);
  // a display: a short bout every so often, standing still, adult males in the breeding months
  const adult = !a.juvenile && (a.age == null || a.age >= def.mature * DAYS_PER_YEAR);
  const show = !scared && a.state === 'idle' && adult && cc.display.includes(month) && isMale(def, a)
    && ((time + a.id * 3.7) % cc.every + cc.every) % cc.every < cc.bout;
  return brown || show ? lookOf(def, brown, show) : def;
}
