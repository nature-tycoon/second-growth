// Drawing an otter sliding down a bank (part of Actors.update, actors.js; sim/otter-slide.js, decision 0087): where it
// lies, how it is pitched and bent, and the water it throws up. Its skin: animals/otter-slide.js.
//
// What it lies on is one curve, the ground or a little under the waterline, whichever is higher. The body is fitted to
// that curve under its whole length, so it goes from bank to water without a step.
import { BORDER, LEVEL } from '../config.js';
import { FLOP, RISE, FLOAT } from '../data/otter-slide.js';
import { groundAt } from '../sim/waterline.js';
import { drawnDepth, waterDepth } from '../sim/drawn-water.js';
import { slideSlot } from './animals/otter-slide.js';

const smooth = t => t * t * (3 - 2 * t);
const FROM = -0.8, TO = 0.32, N = 17; // (body lengths behind and ahead of its middle that touch the ground; points tried)
const TRUNK = -0.4, TAIL = 0.25;     // (where its trunk begins, and how much the tail behind it counts: it bends, the belly can't)
const xs = new Float64Array(N), ys = new Float64Array(N);

export function slidePose(A, c) {
  const { a, st, w, mo, sc } = c, dA = Math.max(0, Math.min(1, a.age - (st.slideAge ?? a.age))); st.slideAge = a.age;
  const want = a.state === 'slide' && a.slide?.phase === 'down' && mo.otterReady;
  if (!want && !st.slide) return;
  if (want && c.returning) { st.yaw = -a.heading; st.slide = 1; } // (come back into view already sliding)
  st.slide = want ? Math.min(1, (st.slide || 0) + dA / FLOP) : Math.max(0, st.slide - dA * (a.state === 'flee' ? 3 : 1) / RISE);
  if (!st.slide) { st.slideWet = null; return; }
  const on = smooth(st.slide), L = mo.len * sc, cy = Math.cos(st.yaw), sy = -Math.sin(st.yaw);
  const clampX = x => Math.min(w.w + BORDER - 0.001, Math.max(-BORDER, x)), clampY = y => Math.min(w.h + BORDER - 0.001, Math.max(-BORDER, y));
  // (the triangles the ground is drawn with, not heightAt's smoothing of them: on a twisted tile they part by a belly's thickness)
  const ground = (x, y) => (w.inb(Math.floor(x), Math.floor(y)) ? groundAt(w, x, y) : w.heightAt(x, y)) * LEVEL;
  let afloat = 0; // (how far the last point looked at is into the drawn water: 0 at its edge, 1 a little way out)
  const surface = d => {
    const x = clampX(a.x + cy * d), y = clampY(a.y + sy * d), g = ground(x, y), t = A.terrain, inb = w.inb(Math.floor(x), Math.floor(y));
    const drawn = t?.depthAt ? t.depthAt(x, y) : inb ? drawnDepth(w, x, y) : -1; // (NaN: no water there)
    if (!(drawn > 0)) { afloat = 0; return g; } // (the mud below the simulated waterline is bare: it lies on it)
    afloat = smooth(Math.min(1, drawn / 0.03));
    const deep = t?.waterAt ? t.waterAt(x, y) - g : waterDepth(w, x, y);
    return g + Math.max(0, deep - FLOAT) * afloat;
  };
  // the parabola y0 + m d + k d d nearest to it (least squares, about the middle of the stretch)
  const mid = (FROM + TO) / 2 * L, half = (TO - FROM) / 2 * L;
  let n = 0, s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, sy1 = 0, sy2 = 0;
  for (let i = 0; i < N; i++) {
    const v = i / (N - 1) * 2 - 1, y = surface(mid + v * half);
    const q = mid / L + v * half / L < TRUNK ? TAIL : 1;
    xs[i] = v; ys[i] = y; n += q; s0 += y * q; s1 += v * q; s2 += v * v * q; s3 += v ** 3 * q; s4 += v ** 4 * q; sy1 += y * v * q; sy2 += y * v * v * q;
  }
  const a11 = s2 - s1 * s1 / n, a12 = s3 - s1 * s2 / n, a22 = s4 - s2 * s2 / n, b1 = sy1 - s1 * s0 / n, b2 = sy2 - s2 * s0 / n, det = a11 * a22 - a12 * a12;
  const K = (a11 * b2 - a12 * b1) / det, M = (b1 - a12 * K) / a11, Y = (s0 - M * s1 - K * s2) / n;
  let over = 0; // (nowhere more than a hair into the ground)
  for (let i = 0; i < N; i++) over = Math.max(over, ys[i] - ((mid + xs[i] * half) / L < TRUNK ? 0.008 : 0) - (Y + M * xs[i] + K * xs[i] * xs[i]));
  const k = K / (half * half), m = M / half - 2 * k * mid, y0 = Y - M / half * mid + k * mid * mid + Math.max(0, over - 0.004);
  st.slideY = y0; st.slideM = m; st.slideK = k; // (for the checks)
  c.y += (y0 - c.y) * on;
  c.posePitch += (Math.atan(m) - c.posePitch) * on;
  c.poseRoll *= 1 - on;
  c.poseFly = slideSlot(on, k * L);
  c.gaitSlot = st.gait * (1 - on); // (its legs lie still)
  // afloat it holds its head up out of the water
  surface(0.35 * L);
  st.slideAfloat = afloat;
  c.headSlot = (c.headSlot ?? st.graze) * (1 - on) - 0.3 * on * afloat;
  st.fold = Math.max(st.fold || 0, (c.ground ?? c.y) - c.y);
}

// The splash as its chest meets the water, then drops to either side while it still has way on (from updateTrails).
export function slideSplash(a, st, impact, zoom) {
  if (!(st.slide > 0.3)) return;
  const L = st.foot || 0.37, x = a.x + Math.cos(st.yaw) * L * 0.4, z = a.y - Math.sin(st.yaw) * L * 0.4;
  if (!(st.slideAfloat > 0.3)) { st.slideWet = null; return; }
  const wide = Math.max(1, Math.min(1.7, 1.5 / zoom));
  if (st.slideWet == null) {
    st.slideWet = a.age;
    impact(x, z, 1.1 * wide, 1.4, 0.8 * wide); impact(x, z, 0.6 * wide, 1, 0);
    for (const s of [-1, 1]) impact(x - Math.sin(st.yaw) * L * 0.18 * s, z - Math.cos(st.yaw) * L * 0.18 * s, 0.35, 0.8, 0.55 * wide);
  } else if (a.state === 'slide' && a.slide?.v > 0.8 && a.age - st.slideWet > 0.16) {
    st.slideWet = a.age;
    impact(x, z, 0.5 * wide, 1.1, 0.3 * Math.min(1, a.slide.v / 2));
  }
}
