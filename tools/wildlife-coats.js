// The colour recipe of each sculpted animal: tools/wildlife-coat.mjs bakes these into its coat images and point
// colours, so the game pays nothing for them. Directions: docs/wildlife-workflow.md, "Colour the coat".
// A recipe takes a point of the resting skin and its painted colour (linear) and returns the new colour.
//   p: x tail 0 to nose 1, h soles 0 to top 1, z midline 0 to widest 1, X/H/Z the same in the model's own units, part (elk and deer)
const clamp = v => Math.min(1, Math.max(0, v));
export const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ink = s => [0, 2, 4].map(i => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const tone = c => .3 * c[0] + .6 * c[1] + .1 * c[2];
const mix = (a, b, w) => { w = clamp(w); return a.map((v, i) => v + (b[i] - v) * w); };
const times = (c, k) => c.map(v => v * k);
// Turn a colour toward a fur's hue and keep its own light and dark, so painted markings survive.
const hue = s => { const c = ink(s), t = tone(c); return (from, gain = 1) => c.map(v => v / t * tone(from) * gain); };
const FUR = Object.fromEntries(Object.entries({ sand: 'cc9a62', buff: 'bd9a6c', umber: '4a3428', slate: '2f2f30', tan: 'b98a5c', chocolate: '674a35', leather: '3f3835',
  grizzle: '9c9084', rust: 'a17a58', ash: 'b89d7c', seal: '503a30', silver: 'c9b8a2', earth: '6a5748', smoke: '9a9088', brush: '8d7a64' }).map(([k, v]) => [k, hue(v)]));
const CREAM = ink('f0dfc4');

export const RECIPES = {
  // Tawny sand, not orange: a darker back, cream underneath.
  cougar({ x, h, z }, c) {
    const pale = sm(.5, .75, tone(c));
    let o = mix(c, FUR.sand(c, 1.06), .46);
    const body = sm(.2, .3, x) * (1 - sm(.8, .9, x));
    o = times(o, 1 - .32 * sm(.6, .82, h) * body * (1 - pale));
    return mix(o, CREAM, .4 * (1 - sm(.38, .52, h)) * sm(.34, .4, h) * sm(.36, .44, x) * (1 - sm(.5, .62, x)));
  },
  // True black, not brown, with a clear tan muzzle.
  bear({ x, X, H, Z }, c) {
    const face = sm(.05, .14, tone(c)) * sm(.86, .92, x);
    // Keep the forehead black and confine the warm lift to the eye socket.
    const brow = 1 - sm(5, 17, Math.hypot(X - 174, H - 215, Z - 16.5));
    const head = sm(.72, .88, x);
    const black = mix(c, FUR.slate(c, 1.85 - .45 * head + .85 * brow), .85 - .32 * brow);
    return mix(black, FUR.tan(c, 1.25), face);
  },
  // Chocolate, with the painted fur clumps kept, soft cheeks and a slate tail.
  beaver({ x, h }, c) {
    const cheek = sm(.74, .9, x) * (1 - sm(.55, .8, h));
    let o = mix(c, FUR.chocolate(c, .8 - .045 * cheek), .85);
    o = times(o, 1 - .3 * sm(.55, .95, h) * sm(.3, .4, x) * (1 - sm(.75, .85, x)));
    return mix(o, FUR.leather(c, 1.1), 1 - sm(.2, .27, x));
  },
  // Grizzled gray over rusty legs, cream underneath.
  coyote({ x, h }, c) {
    const pale = sm(.38, .6, tone(c)), up = sm(.34, .56, h), tail = 1 - sm(.12, .165, x);
    let o = mix(mix(c, FUR.rust(c), .9), FUR.grizzle(c), .85 * Math.max(up, tail) * (1 - .55 * sm(.8, .88, x)));
    o = times(o, 1 - .5 * sm(.56, .72, h) * sm(.2, .3, x) * (1 - sm(.72, .84, x)) * (1 - pale * .5));
    return mix(o, CREAM, .6 * (1 - sm(.4, .52, h)) * sm(.37, .42, h) * sm(.32, .4, x) * (1 - sm(.52, .62, x)));
  },
  // Ash tan, so the painted spots are what shows.
  bobcat({ x, h }, c) {
    const t = tone(c);
    let o = mix(c, FUR.ash(c, .78 + .5 * sm(.1, .4, t)), .8);
    return times(o, 1 - .25 * sm(.62, .8, h) * (1 - sm(.74, .82, x)) * sm(.1, .16, x));
  },
  // Dark seal brown against a silver throat.
  otter({ x, h }, c) {
    const pale = sm(.1, .26, tone(c)) * sm(.62, .72, x);
    let o = mix(c, FUR.seal(c, 1.05), .8);
    o = times(o, 1 - .3 * sm(.5, .8, h) * (1 - sm(.8, .92, x)));
    return mix(o, FUR.silver(c, 1.3), pale);
  },
  // Dark earth above, smoke gray below.
  vole({ x, h }, c) {
    let o = mix(c, FUR.earth(c, 1.09), .52);
    o = times(o, 1 - .35 * sm(.55, .95, h));
    return mix(o, FUR.smoke(c, 1.2), .6 * (1 - sm(.12, .62, h)) * sm(.2, .3, x));
  },
  // Brush gray-brown with the rusty nape left showing.
  rabbit({ x, h, z }, c) {
    const pale = sm(.4, .65, tone(c)), nape = sm(.44, .62, x) * (1 - sm(.66, .82, x)) * sm(.34, .52, h) * (1 - sm(.6, .76, h));
    let o = mix(c, FUR.brush(c), .75 * (1 - .5 * nape));
    const bib = sm(.29, .55, x) * (1 - sm(.77, .88, x)) * sm(.09, .2, h)
      * (1 - sm(.18, .36, h - .17 * sm(.55, .78, x)));
    o = mix(o, CREAM, .62 * bib * (1 - sm(.34, .74, z)));
    return times(o, 1 - .32 * sm(.42, .64, h) * (1 - sm(.56, .7, x)) * (1 - pale));
  },
  // Buff body between a dark mane and a cream rump, clear of the red deer.
  elk({ part }, c) {
    if (part === 10) return c;
    const t = tone(c), body = sm(.09, .2, t);
    return mix(mix(c, FUR.umber(c, .8), .7), FUR.buff(c, 1.12), body * .85);
  },
  // The red summer coat stays; only the back and lower legs deepen and the belly lifts.
  deer({ X: x, H: h, part }, c) {
    if (part === 5 || part === 9 || part === 10) return c;
    const pale = sm(.38, .6, tone(c)), ridge = 530 + 14 * Math.cos((x + 40) / 95) + Math.max(0, x - 200) * 1.2;
    const back = sm(-42, 48, h - ridge) * (1 - sm(370, 450, x)) * (1 - sm(630, 730, h)) * (1 - pale);
    let o = c.map((v, i) => v * (1 - back * [.54, .6, .6][i]));
    o = mix(o, [.8, .6, .38], .7 * sm(-22, 34, 412 - .003 * (x + 28) ** 2 - h) * sm(318, 350, h));
    const leg = 1 - sm(120, 262, h);
    return o.map((v, i) => v * (1 - leg * [.5, .55, .54][i]));
  },
};
// Eyes stay as painted: centre and radius in the model's own units.
export const EYES = { bear: [174, 215, 16.5, 5], beaver: [485, 152, 26, 5.5], bobcat: [35, 41.5, 3.2, 2], coyote: [441.7, 218.4, 13.3, 3.6], cougar: [.646, .718, .052, .026],
  otter: [1465, 532, 54, 18], elk: [430, 750, 54, 13], bull: [361, 641, 47, 12], deer: [474, 711, 53, 16] };
export function paint(key, p, c) {
  const e = EYES[key === 'elk' && p.bull ? 'bull' : key], o = RECIPES[key](p, c).map(clamp);
  if (!e) return o;
  return mix(c, o, sm(.8, 1.25, Math.hypot(p.X - e[0], p.H - e[1], p.Z - e[2]) / e[3]));
}
