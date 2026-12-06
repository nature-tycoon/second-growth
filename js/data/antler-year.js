// The antler year (drawing, plus whether a stag will spar): an antlered male casts his antlers,
// regrows them in velvet (soft, rounded, small at first) and rubs them clean and hard before the
// rut. Each species' calendar is its `antlerYear` trait ([cast, clean, spread] in days of the game
// year, 0 = 1 March, ten days a month; animal-kinds.js); each animal keeps his own days, fixed by
// his id, up to `spread` days after the species' (about three weeks of the real calendar per
// ten), and a young male casts and cleans a few days later still. The same answer for the same
// animal and day every year (no rng). Also the winter coat (`sprite.winterCoat`), eased in and out
// by a moult stage, each animal on his own days, like leaf-out by the day (0051).
import { trait } from './animal-kinds.js';
import { DAYS_PER_YEAR } from '../config.js';

const Y = DAYS_PER_YEAR;
const mod = (v, n) => ((v % n) + n) % n;
// a fixed 0-1 number per animal and salt (isMale uses id * 7919; this is unrelated to it)
export function unitHash(id, salt = 0) {
  let h = Math.imul((id | 0) ^ (0x9e3779b9 + salt * 0x6d2b79f5), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const YOUNG_LATE = 3;   // days later a young male (under mature + 2 years) casts and cleans
export const BARE_DAYS = 3;    // days between casting and the new growth showing (about ten real days)
// The looks a rack goes through: bare pedicles, three sizes in velvet, then hard.
// antlerGrow: the rack's size (0 = bare pedicles); velvet: soft skin over it.
export const ANTLER_LOOKS = {
  bare: { antlerGrow: 0 }, v1: { antlerGrow: 0.35, velvet: true }, v2: { antlerGrow: 0.65, velvet: true }, v3: { antlerGrow: 1, velvet: true },
};


// 'bare' | 'v1' | 'v2' | 'v3' | 'hard' for an antlered male on day (game.day, any year).
export function antlerStage(def, a, day) {
  const cal = trait(def, 'antlerYear');
  if (!cal || day == null) return 'hard';
  const [cast, clean, spread] = cal;
  const off = unitHash(a.id, 1) * spread + (a.age != null && a.age < ((def.mature ?? 1) + 2) * Y ? YOUNG_LATE : 0);
  const since = mod(day - cast - off, Y), len = mod(clean - cast, Y);
  if (since >= len) return 'hard';
  if (since < BARE_DAYS) return 'bare';
  // full size four-fifths of the way through; the bone hardens under the velvet for the rest
  const g = (since - BARE_DAYS) / ((len - BARE_DAYS) * 0.8);
  return g < 0.33 ? 'v1' : g < 0.66 ? 'v2' : 'v3';
}
export const hardAntlers = (def, a, day) => antlerStage(def, a, day) === 'hard';

// Winter coat: sprite.winterCoat = { on, off, spread, ...sprite overrides }. The coat turns on day
// `on` (plus the animal's own offset) through a moult stage of MOULT_DAYS, half summer, half winter,
// and back again from `off`. 'summer' | 'moult' | 'winter'.
export const MOULT_DAYS = 4;
export function coatStage(def, a, day) {
  const c = def.sprite.winterCoat;
  if (!c || day == null) return 'summer';
  const off = unitHash(a.id, 2) * (c.spread ?? 0);
  const since = mod(day - c.on - off, Y), winterLen = mod(c.off - c.on, Y);
  if (since < MOULT_DAYS) return 'moult';
  if (since < winterLen) return 'winter';
  if (since < winterLen + MOULT_DAYS) return 'moult';
  return 'summer';
}
