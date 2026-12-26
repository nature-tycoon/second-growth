// Grazing and drinking muzzles reach the ground (render3d/animals/neck-dip.js, decision 0043).
// Every grazer with a neck dip, on every map: dipped as reachPose draws it on level ground, its
// lowest head point is on the ground (usual and close-up model); the face hangs about upright and
// the muzzle stays in front of the forehooves; behind the neck base nothing moves but the forehand's
// turn (the withers and the mane); the skull, its antlers and horns stay rigid at every dip (males
// too); no mane lies back along the neck on the skull; the forehand drops only a little; on a slope
// (the body pitched) and at a shore (water below the bank) the muzzle meets its target, and a high
// bank is never passed; a cat drinking crouched still meets the water. Rabbits and hares graze with it;
// cats, dogs and bears (trait drinkPose) have it for drinking. Elephants (neckDip false) and others keep the old nod.
// node tools/muzzle-reach-check.mjs [--print]
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies } = await import('../js/render3d/animals/animal-model.js');
const { dipPoint, reachFor, dipRamp, foreDrop, dipFold, DIP_MAX, MAX_STRETCH, PITCH_MAX } = await import('../js/render3d/animals/neck-dip.js');
const { SKULL_Z } = await import('../js/render3d/animals/model-core.js');
const { lieDrop } = await import('../js/render3d/animals/lie-pose.js');
const { createAnimals, maleLook } = await import('../js/data/animals.js');
const { trait } = await import('../js/data/animal-kinds.js');

const print = process.argv.includes('--print');
const MAPS = ['pnw', 'serengeti', 'amazon', 'sumatra', 'chinandega', 'atlanta', 'weald'];
const MUST = ['weald:pony', 'weald:longhorn', 'weald:tauros', 'weald:bison', 'weald:fallow', 'weald:reddeer', 'weald:roedeer', 'weald:tamworth',
  'pnw:deer', 'pnw:elk', 'serengeti:zebra', 'serengeti:wildebeest', 'serengeti:buffalo', 'serengeti:topi', 'serengeti:hartebeest', 'chinandega:cattle', 'sumatra:sambar',
  // (rabbits and hares graze with the dip too; cats, dogs and bears bend to drink with it: trait drinkPose)
  // (the PNW's sculpted rabbit reaches down in its own motion: brush-rabbit-check)
  'weald:rabbit', 'weald:hare', 'atlanta:cottontail',
  'pnw:cougar', 'pnw:bobcat', 'serengeti:lion', 'serengeti:leopard', 'sumatra:tiger', 'amazon:jaguar',
  'pnw:coyote', 'weald:fox', 'serengeti:hyena', 'pnw:bear', 'sumatra:sunbear'];
const NEAR = 0.012; // (of the body length: how close to its target the muzzle must come)
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

const HEAD = 8;
let kneelers = 0, oddZ = 0; // head points whose pivot z is neither 0 (neck) nor SKULL_Z: the shader (> 0.5) and this check would disagree
// the head part's points: x, y, on the skull (1) or the neck (0)
function headPoints(geo) {
  const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot, pts = [];
  for (let i = 0; i < pos.count; i++) if (part.getX(i) === HEAD) {
    const z = piv.getZ(i); if (z !== 0 && z !== SKULL_Z) oddZ++;
    pts.push(pos.getX(i), pos.getY(i), z === SKULL_Z ? 1 : 0);
  }
  return pts;
}
// (the forehand's turn alone: about the hind hips, nose down by pitch * r)
const forehand = (d, x, y, r) => { const a = -d.pitch * r, c = Math.cos(a), s = Math.sin(a), dx = x - d.hip[0], dy = y - d.hip[1]; return [d.hip[0] + dx * c - dy * s, d.hip[1] + dx * s + dy * c]; };
// the skull rigid: every skull point keeps its distances to the others (here to a spread of 40 of them), at dip r
function skullStretch(d, geo, r) {
  const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot, at = [], to = [];
  for (let i = 0; i < pos.count; i++) if (part.getX(i) === HEAD && piv.getZ(i) === SKULL_Z) { at.push([pos.getX(i), pos.getY(i)]); to.push(dipPoint(d, pos.getX(i), pos.getY(i), r, [0, 0], false, true)); }
  let worst = 0; const step = Math.max(1, Math.floor(at.length / 40));
  for (let a = 0; a < at.length; a += step) for (let b = 0; b < at.length; b += 7) {
    const d0 = Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]), d1 = Math.hypot(to[a][0] - to[b][0], to[a][1] - to[b][1]);
    worst = Math.max(worst, Math.abs(d1 - d0));
  }
  return { worst, n: at.length };
}
// the lowest head point at r, drawn with the body pitched (nose up positive), over the model's ground
function low(d, pts, r, pitch = 0) {
  let m = Infinity; const o = [0, 0], sp = Math.sin(pitch), cp = Math.cos(pitch);
  for (let k = 0; k < pts.length; k += 3) { dipPoint(d, pts[k], pts[k + 1], r, o, false, pts[k + 2] > 0); m = Math.min(m, o[0] * sp + (o[1] - d.ground) * cp); }
  return m;
}

// The animated cat uses its own bone palette instead of the analytic dip.
// Decode the same packed influences and measure the actual contact frames.
async function checkDrinkClip(def, L) {
  const { cougarPose, bankLift } = await import('../js/render3d/animals/cougar.js');
  const { data, starts } = await import('../assets/cougar/clips.js');
  const { DataUtils, MathUtils } = await import('three');
  const palette = Array.from(new Uint16Array(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer), DataUtils.fromHalfFloat);
  for (const opts of [{ far:true }, {}, { close:true }]) {
    const { position, aPart, aBones, uv } = buildSpecies(def, opts).geo.attributes;
    const c = { a:{ drinkT:3 }, st:{ graze:1, leapU:-1 }, time:0 };
    cougarPose(c);
    for (const frame of [16, 20, 24]) {
      c.time = frame * 3.6 / 40;
      const row = Math.round(cougarPose(c).row);
      ok(row === starts.Drink + frame, 'Incorrect drinking clip or timing');
      const mouth = [], soles = [Infinity, Infinity, Infinity, Infinity];
      for (let i=0; i<position.count; i++) {
        const part = aPart.getX(i);
        if (part !== HEAD && !(part >= 1 && part <= 4)) continue;
        // Filaments use the reserved cream texel and may brush the water.
        if (uv && uv.getX(i)<.005 && uv.getY(i)<.005) continue;
        const v = [position.getX(i),position.getY(i),position.getZ(i),32.74/.85];
        let x=0, y=0, sum=0;
        for (let j=0; j<4; j++) {
          const code=aBones.array[i*4+j], w=code%1024, start=(row*29+(code>>10))*12;
          sum+=w;
          for (let k=0;k<4;k++) {
            x+=palette[start+k]*v[k]*w;
            y+=palette[start+4+k]*v[k]*w;
          }
        }
        x/=sum; y/=sum;
        const blend=MathUtils.smoothstep(v[0],10,19)*MathUtils.smoothstep(v[1],13,22);
        if (part===HEAD) mouth.push([x,y,blend]);
        else if (v[1]<.02*L) {
          ok(blend===0 && Math.hypot(x-v[0],y-v[1])<.02*L,'Sliding cougar paw');
          soles[part-1]=Math.min(soles[part-1],y);
        }
      }
      ok(soles.every(y=>Math.abs(y)<NEAR*L),'Unplanted cougar paw');
      for (const [height,pitch] of [[0,0],[-.06*L,0],[.15*L,0],[0,.1],[0,-.1]]) {
        c.st.bankLift=bankLift(height,pitch);
        const {lift}=cougarPose(c);
        let low=Infinity;
        for (const [x,y,blend] of mouth) low=Math.min(low,x*Math.sin(pitch)+(y+blend*lift)*Math.cos(pitch));
        ok(Math.abs(low-height)<NEAR*L, `Cougar muzzle at ${low} for ${height} on pitch ${pitch}`);
      }
    }
  }
}

const seen = new Set();
for (const map of MAPS) {
  const list = createAnimals((await import(`../js/data/animals-${map}.js`)).default, map), defs = list.animals || list;
  for (const def of defs) {
    const id = `${map}:${def.key}`, { geo, motion: mo } = buildSpecies(def), d = mo.dip;
    if (trait(def, 'idleEat') !== 'graze' && !trait(def, 'drinkPose') || trait(def, 'neckDip') === false) { ok(!d, `${id} has a neck dip but isn't a grazer that lowers its neck, nor a hunter that bends to drink`); continue; }
    if (mo.cougarSkin) { await checkDrinkClip(def, mo.len); seen.add(id); continue; }
    if (!d) { if (MUST.includes(id)) ok(false, `${id} has no neck dip`); continue; }
    seen.add(id);
    const L = mo.len, pts = headPoints(geo), eye = mo.eye || mo.eyeSpot;
    // on its knees (trait kneelsToGraze, actors-ground.js liePose): the fore fold at KNEEL pitches it nose
    // down; the head lifted (nod, the shader's old nod about the head's pivot) or dipped puts the muzzle
    // on the grass, not in it, and the face still about upright
    if (trait(def, 'kneelsToGraze')) {
      kneelers++;
      const span = d.fore[0] - d.hip[0], Df = lieDrop(d.fore[1], 0.5), D0 = Df * (0 - d.hip[0]) / span, pitch = Math.atan2(-Df, span);
      const rk = reachFor(d, D0, pitch, true), pv = geo.attributes.aPivot, part = geo.attributes.aPart;
      let hx = null, hy = null; for (let i = 0; i < pv.count && hx == null; i++) if (part.getX(i) === HEAD) { hx = pv.getX(i); hy = pv.getY(i); }
      const turn = (x, y, z) => { // (as drawn: the head nodded up by -rk, or dipped; then the body pitched)
        let q = [x, y];
        if (rk < 0) { const a = -rk * (mo.head ?? 0.9) * (z ? 1 : Math.min(1, Math.max(0, (x - (hx - L * 0.12)) / (L * 0.14)))), c = Math.cos(a), sn = Math.sin(a); q = [hx + (x - hx) * c - (y - hy) * sn, hy + (x - hx) * sn + (y - hy) * c]; }
        else q = dipPoint(d, x, y, rk, [0, 0], false, z > 0);
        return q[0] * Math.sin(pitch) + (q[1] - d.ground) * Math.cos(pitch);
      };
      let lowK = Infinity; for (let k = 0; k < pts.length; k += 3) lowK = Math.min(lowK, turn(pts[k], pts[k + 1], pts[k + 2]));
      ok(Math.abs(lowK - D0) < 2 * NEAR * L, `${id} on its knees: muzzle ${(lowK - D0).toFixed(2)} off the grass (r ${rk.toFixed(2)})`);
      ok(rk > -1, `${id} on its knees: the head can't lift far enough (r ${rk.toFixed(2)})`);
    }
    // level ground: the muzzle on the grass
    const r = reachFor(d, 0, 0), flat = low(d, pts, r);
    ok(Math.abs(flat) < NEAR * L, `${id} muzzle ${flat.toFixed(2)} off level ground (r ${r.toFixed(2)})`);
    ok(Math.abs(reachFor(d, 0, 0) * dipRamp(1) - r) < 1e-9 && dipRamp(0.25) < 0.25, `${id} dipRamp: full aim is the full dip, a browse stays raised`);
    // the close-up model, drawn with the usual model's dip
    const close = low(d, headPoints(buildSpecies(def, { close: true }).geo), r);
    ok(Math.abs(close) < 2.5 * NEAR * L, `${id} close-up muzzle ${close.toFixed(2)} off the ground`);
    // the face about upright, the muzzle ahead of the forehooves
    const pos = geo.attributes.position, part = geo.attributes.aPart, piv = geo.attributes.aPivot;
    const hard = new Uint8Array(pos.count); for (const [a, b] of geo.userData.hard) hard.fill(1, a, b);
    let nose = null, fx = -Infinity, moved = 0, over = -Infinity, back = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), p = part.getX(i), skull = p === HEAD && piv.getZ(i) === SKULL_Z;
      if (p === HEAD && Math.abs(pos.getZ(i)) < L * 0.03 && y < eye[1] && (!nose || x > nose[0])) nose = [x, y];
      if ((p === 1 || p === 2) && y < L * 0.05) fx = Math.max(fx, x);
      if (p === HEAD && !skull && x < d.base[0] - d.band) { const o = dipPoint(d, x, y, r), f = forehand(d, x, y, r); moved = Math.max(moved, Math.hypot(o[0] - f[0], o[1] - f[1])); }
      // (the topline ahead of the withers, dipped: the shoulders' top and the neck with its mane)
      if ((p === HEAD || p === 0) && x > d.base[0] + d.band * 0.5) { const o = dipPoint(d, x, y, r, [0, 0], p === 0, skull); if (o[0] > d.base[0] + d.band) over = Math.max(over, o[1] - d.top); }
      // (a skull point far back along the neck: a mane or beard left on the skull, which would stand out behind the poll)
      if (skull && !hard[i] && ((x - d.poll[0]) * d.split[0] + (y - d.poll[1]) * d.split[1]) / L < -0.3) back++; // (ears and the back of the skull reach at most 0.22 of the body back; a mane runs on to the withers)
    }
    const e = dipPoint(d, eye[0], eye[1], r, [0, 0], false, true), n = dipPoint(d, nose[0], nose[1], r, [0, 0], false, true), face = Math.atan2(n[1] - e[1], n[0] - e[0]) * 180 / Math.PI;
    ok(face > -115 && face < -45, `${id} face dipped at ${face.toFixed(0)}° (about upright: -115 to -45)`);
    let lowX = 0, lowY = Infinity; for (let k = 0; k < pts.length; k += 3) { const o = dipPoint(d, pts[k], pts[k + 1], r, [0, 0], false, pts[k + 2] > 0); if (o[1] < lowY) { lowY = o[1]; lowX = o[0]; } }
    ok(lowX > fx + 0.03 * L, `${id} muzzle ${((lowX - fx) / L).toFixed(2)} body lengths ahead of the forehooves (between the legs)`);
    if (print) console.log(`${id} over ${(over / L).toFixed(3)}`);
    ok(moved < 1e-6, `${id} neck behind its base moves ${moved.toFixed(3)} beyond the forehand's turn (withers or mane lifting)`);
    ok(back === 0, `${id} ${back} skull points lie back along the neck (a mane or beard on the skull: pass neck: true, model-core Model.add)`);
    // one neck: the stretch and the forehand within their limits, the forelegs' hip dropping only a little
    // The sculpt has an authored shoulder drop with a backward elbow and an independently planted paw.
    if (d.coyoteSkin) ok(d.stretch === 0 && d.pitch === .16, `${id} changed the fitted shoulder pose`);
    else ok(d.stretch <= MAX_STRETCH + 1e-9 && d.pitch <= PITCH_MAX + 1e-9, `${id} stretch ${d.stretch.toFixed(2)}, forehand ${d.pitch.toFixed(2)} past their limits`);
    const fd = foreDrop(d, d.fore, r);
    // the forehooves stay put: each foreleg's lowest point, flexed by what its hip drops and carried with it
    for (const rr of [r * 0.5, r, DIP_MAX]) {
      let slide = 0;
      for (let i = 0; i < pos.count; i++) {
        const p = part.getX(i); if (p !== 1 && p !== 2 || pos.getY(i) > L * 0.02) continue;
        const hip = [piv.getX(i), piv.getY(i)], f = foreDrop(d, hip, rr), o = dipFold(hip, pos.getX(i), pos.getY(i), -f[1], undefined, d.coyoteSkin);
        if (d.coyoteSkin) o[0] -= f[0]; // shoulder blend is zero at the paw
        slide = Math.max(slide, Math.hypot(o[0] + f[0] - pos.getX(i), o[1] + f[1] - pos.getY(i)));
      }
      ok(slide < 0.02 * L, `${id} forehooves move ${(slide / L).toFixed(3)} of the body at r ${rr.toFixed(2)}`);
    }
    if (d.coyoteSkin) ok(Math.abs(-fd[1] / d.fore[1] - .158) < .002 && Math.abs(fd[0] / L + .0153) < .001, `${id} shoulder drifted from fitted drop`);
    else ok(-fd[1] < 0.12 * d.fore[1] && Math.abs(fd[0]) < 0.01 * L, `${id} forelegs' hip drops ${(-fd[1]).toFixed(2)} (of ${d.fore[1].toFixed(1)}), moves ${fd[0].toFixed(2)} back`);
    // the skull rigid, antlers and horns with it (males too: a stag's rack is on maleLook)
    for (const look of def.sprite.male ? [def, maleLook(def)] : [def]) {
      const lg = look === def ? geo : buildSpecies(look).geo, lp = lg.attributes.aPart, lz = lg.attributes.aPivot;
      let loose = 0; for (const [a0, b0] of lg.userData.hard) for (let i = a0; i < b0; i++) if (lp.getX(i) === HEAD && lz.getZ(i) !== SKULL_Z) loose++;
      ok(loose === 0, `${id}${look === def ? '' : ' (male)'}: ${loose} antler or horn points not on the skull (they'd bend with the neck)`);
      for (const rr of [r * 0.5, r, DIP_MAX]) { const { worst, n } = skullStretch(d, lg, rr); ok(n > 0 && worst < 1e-6 * L, `${id}${look === def ? '' : ' (male)'} skull ${n ? `stretches ${worst.toFixed(4)}` : 'has no tagged points'} at r ${rr.toFixed(2)}`); }
    }
    // an antlered male keeps his doe's neck proportion: a thicker neck bent down to graze bunched into a stubby lump under the head
    const ml = maleLook(def);
    if (ml !== def && ml.sprite.antlers) ok((ml.sprite.neckWidth ?? null) === (def.sprite.neckWidth ?? null), `${id} (male) neckWidth ${ml.sprite.neckWidth} differs from the female's ${def.sprite.neckWidth}: stags graze with the doe's neck`);
    // on a slope, nose down or up: the muzzle meets the ground there, never under it
    for (const pitch of [-0.3, 0.3]) {
      const target = 0, rr = reachFor(d, target, pitch), h = low(d, pts, rr, pitch);
      // (r 0: the head held up is already at or under the ground, steep downhill on a short neck; the dip adds nothing)
      ok(rr === 0 ? h <= target + NEAR * L : h > target - NEAR * L && (rr >= DIP_MAX - 1e-9 || h < target + NEAR * L), `${id} pitched ${pitch}: muzzle ${h.toFixed(2)} for target ${target}`);
    }
    // at a shore: water a little below the bank (reached), and a high bank (the head stops at it)
    const shore = -0.06 * L, rs = reachFor(d, shore, 0), hs = low(d, pts, rs);
    ok(Math.abs(hs - shore) < NEAR * L || rs >= DIP_MAX - 1e-9 && hs > shore, `${id} drinking: muzzle ${hs.toFixed(2)} for water at ${shore.toFixed(2)}`);
    // a cat laps crouched, all four legs folded (actors-ground.js headPose, st.crouch 0.75 of the stalk's fold):
    // the water that much nearer the lowered body, and the muzzle still meets it
    if (trait(def, 'drinkPose') === 'crouch') {
      const drop = 0.75 * (def.sprite.leg || def.sprite.h || 8) * 0.3, rc = reachFor(d, shore + drop, 0), hc = low(d, pts, rc);
      ok(Math.abs(hc - shore - drop) < NEAR * L, `${id} drinking crouched: muzzle ${hc.toFixed(2)} for water at ${(shore + drop).toFixed(2)}`);
    }
    const bank = 0.15 * L, rb = reachFor(d, bank, 0), hb = low(d, pts, rb);
    ok(hb > bank - NEAR * L && rb < r, `${id} high bank: muzzle ${hb.toFixed(2)} for a bank at ${bank.toFixed(2)}`);
    if (print) console.log(`${id.padEnd(22)} turn ${d.turn.toFixed(2)} tuck ${d.tuck.toFixed(2)} stretch ${d.stretch.toFixed(2)} forehand ${d.pitch.toFixed(2)}  flat ${flat.toFixed(2)} close ${close.toFixed(2)} face ${face.toFixed(0)}° ahead ${((lowX - fx) / L).toFixed(2)}`);
  }
}
for (const id of MUST) ok(seen.has(id), `${id} not measured`);
ok(kneelers > 0, 'no grazer kneels to graze (trait kneelsToGraze: the warthog)');
// (the shader's bend must be dipPoint's: the same blend edges, weights and order. animal-material.js)
{
  const glsl = (await import('node:fs')).readFileSync(new URL('../js/render3d/animals/animal-material.js', import.meta.url), 'utf8');
  for (const bit of ["import { BEND as NECK_BEND, HEAD_IN, SPLAY, DIP_STRIDE } from './neck-dip.js'",
    'if (!body && aPivot.z > 0.5) {', 'float a = (uDipB.y - uDipB.x) * g, c = cos(a), sn = sin(a); vec2 dq = p.xy - uDipA.zw;',
    'float a = -uDipC.w * r; p = rotZ(p, vec3(uDipD.xy, 0.0), a)', 'hipTo = rotZ(vec3(aPivot.xy, 0.0), vec3(uDipD.xy, 0.0), -uDipC.w * dr).xy - aPivot.xy',
    'p.x -= hipTo.x;', 'if (-hipTo.y > 0.0) dipFold(p, n, -hipTo.y);', "a = ${motion.coyoteSkin ? '-' : ''}sqrt(max(0.0, drop / H) / 0.607), b = asin(clamp(1.4286 * sin(a), -1.0, 1.0))", 'motion.dip.top, motion.dip.pitch]', '[...motion.dip.hip, SPLAY, DIP_STRIDE]', 'uLeg * gait * (1.0 - uDipD.w * min(1.0, dipR()))',
    'smoothstep(${HEAD_IN[0].toFixed(3)}, ${HEAD_IN[1].toFixed(3)}, dot(p.xy - uDipA.zw, uDipC.xy) / len)',
    'smoothstep(B.x - uDipB.w * 0.3, B.x + uDipB.w * 0.5, p.x) * smoothstep(B.y, B.y + (uDipC.z - B.y) * 0.6, p.y)', ': smoothstep(B.x - uDipB.w, B.x + uDipB.w * 0.2, p.x)',
    'if (s > 0.0) s += uDipB.z * len * g * max(h, min(1.0, s / len))', 'p.y += down * (-.82 * len * uDipB.x * g - sn * dq.x + (c - 1.0) * dq.y)', 'float lb = ${NECK_BEND.toFixed(3)} * len, k = uDipB.x * g / lb, sb = clamp(s, 0.0, lb), a = k * sb',
    'q = B + u * along - nn * down + t * (s - sb) + m * v', 'vec2 o = uDipA.zw; neckBend(o, g, 1.0)', 'float tuck = uDipB.y * g * h', 'p.xy = mix(p.xy, q, w)',
    'if (aAnim.w > 1.5 && g > 0.0 && uDipB.w > 0.0) {\n            dipBend(p, n, g, false);\n          } else {'])
    ok(glsl.includes(bit), `shader dip no longer matches dipPoint (neck-dip.js): missing \`${bit}\``);
  const js = (await import('node:fs')).readFileSync(new URL('../js/render3d/animals/neck-dip.js', import.meta.url), 'utf8');
  for (const bit of ['out[1] = y + down * (-.82 * L * d.turn * r - s * dx + (c - 1) * dy)', 'const lb = BEND * d.len', 'ss(bx - d.band * 0.3, bx + d.band * 0.5, x) * ss(by, by + (d.top - by) * 0.6, y)', ': ss(bx - d.band, bx + d.band * 0.2, x)',
    'a = (d.tuck - d.turn) * r', 'const a = -d.pitch * r;',
    'if (s > 0) s += d.stretch * d.len * r * Math.max(h, Math.min(1, s / d.len))', 'out[0] = bx + ux * along - nx * down + tx * rest + mx * v'])
    ok(js.includes(bit), `dipPoint changed (\`${bit}\`): change the shader (dipBend) with it`);
}
ok(oddZ === 0, `${oddZ} head points have a pivot z other than 0 or SKULL_Z (model-core.js add): the shader and this check would read them differently`);
{ // a shorter stride while dipped quickens the steps by the same factor, so hooves never skate (actors-ground.js gait)
  const ag = (await import('node:fs')).readFileSync(new URL('../js/render3d/actors-ground.js', import.meta.url), 'utf8');
  for (const bit of ['const dipQuick = st.dipR > 0 ? 1 / (1 - DIP_STRIDE * Math.min(1, st.dipR)) : 1;', 'st.legPhase = (st.legPhase ?? a.phase * Math.PI) + advance * dipQuick;'])
    ok(ag.includes(bit), `graze-walk steps no longer quicken with the shorter stride (actors-ground.js): missing \`${bit}\``);
}
// (the kind traits a stray comment once swallowed: rabbits freeze and jink, rodents and pigs graze)
ok(trait({ sprite: { kind: 'rabbit' } }, 'freezes') && trait({ sprite: { kind: 'peccary' } }, 'idleEat') === 'graze', 'rabbit/peccary kind traits missing (animal-kinds.js)');
console.log(fails ? `muzzle-reach-check: ${fails} failed` : `muzzle-reach-check: ok (${seen.size} grazers)`);
process.exit(fails ? 1 : 0);
