// What moves on the water: rings and wakes from animals, white water round stones, fallen leaves riding the
// current. Drawing only, decision 0075. Each is a small flat patch laid on the drawn surface and shaded where it
// is, so still, empty water costs nothing extra. The patches share one mesh of instances per batch (one draw call):
//   moving: rings and leaves, written afresh each frame, at most RINGS and LEAVES of them;
//   stones: written only when the bank's stones change (Riverbanks.version).
// A wake is made of rings: an animal on the move drops one every STRIDE, and where they overlap they build the V
// of a real wake, which bends with its path and drifts off downstream.
import * as THREE from 'three';
import { withClouds } from './atmosphere.js';
import { mulberry32 } from '../rng.js';
import { clamp } from '../config.js';
import { animalDef } from '../data/animals.js';

export const RINGS = 96, LEAVES = 40;
const STRIDE = 0.17, RING = 0, STONE = 1, LEAF = 2;
// How fast floating things go, of the current's own speed: as the ripples do (living-water.js drift, riding).
const CARRY = 0.55;

const quad = [-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1];
export function patchBatch(max, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(quad.map((_, i) => i % 3 === 1 ? 1 : 0)), 3));
  // iAt: where, and half its width. iLook: kind, how far on (0-1) or its own number, strength, heading. iTint: a leaf's colour, a stone's size, or how much a ring belongs to a wake and its own number
  for (const [name, size] of [['iAt', 4], ['iLook', 4], ['iTint', 3]]) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
    a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a);
  }
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; mesh.receiveShadow = true; // (just over the surface, 2)
  return mesh;
}

function material(time, noise) {
  const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: time, uNoiseW: { value: noise } });
    shader.vertexShader = `attribute vec4 iAt; attribute vec4 iLook; attribute vec3 iTint;
      varying vec2 vP; varying vec4 vLook; varying vec3 vTint; varying float vSize;\n` + shader.vertexShader.replace('#include <begin_vertex>', `
      float cs = cos(iLook.w), sn = sin(iLook.w);
      vP = position.xz; vLook = iLook; vTint = iTint; vSize = iAt.w;
      vec3 transformed = iAt.xyz + vec3(cs * vP.x - sn * vP.y, 0.0, sn * vP.x + cs * vP.y) * iAt.w;`);
    shader.fragmentShader = `uniform float uTime; uniform sampler2D uNoiseW;
      varying vec2 vP; varying vec4 vLook; varying vec3 vTint; varying float vSize;\n` + shader.fragmentShader.replace('#include <color_fragment>', `
      float r = length(vP), a = 0.0;
      if (vLook.x < 0.5) {
        // a ring: a couple of soft ripples running outward, on water that is never quite flat: noise (its own for each
        // ring, vTint.y) bends the circle more as it spreads, and lets stretches of it sink away, so no two match.
        // The side of each that leans away from the eye catches the sky and the side that leans toward it shows the
        // dark water, which is what makes it stand up
        vec3 n = texture2D(uNoiseW, vP * 0.17 + vec2(vTint.y, vTint.y * 7.3)).rgb;
        float bent = r * (1.0 + ((n.r - 0.5) * 0.85 + (n.b - 0.5) * 0.12) * (0.35 + 0.65 * vLook.y));
        float at = mix(0.1, 0.8, vLook.y), x = (bent - at) * vSize / (0.034 + 0.03 * vLook.y);
        vec2 eye = normalize((vec4(0.0, 0.0, 1.0, 0.0) * viewMatrix).xz + 1e-5), out2 = vP / max(r, 0.001);
        // (the patch is turned to its heading, the eye isn't)
        float cs = cos(vLook.w), sn = sin(vLook.w);
        float wave = sin(x * 1.9) * exp(-x * x * 0.3), lean = -dot(vec2(cs * out2.x - sn * out2.y, sn * out2.x + cs * out2.y), eye) * wave;
        diffuseColor.rgb = mix(vec3(0.03, 0.075, 0.085), vec3(0.6, 0.72, 0.77), smoothstep(-0.3, 0.3, lean + abs(wave) * 0.08));
        // (in a wake only the flanks last, so ring after ring draws out the two arms of a V, not a chain of circles)
        a = (abs(lean) * 0.85 + abs(wave) * 0.1) * vLook.z * mix(0.2, 1.0, smoothstep(0.32, 0.58, n.g)) * (1.0 - smoothstep(0.8, 1.0, r)) * mix(1.0, 0.12 + 1.15 * smoothstep(0.35, 0.95, abs(out2.y)), vTint.x);
      } else if (vLook.x < 1.5) {
        // a stone in the current (+x is downstream): water heaped white against it, and two broken tails behind
        vec2 p = vP * vSize / vTint.x; // (in stone widths)
        p.x += 1.0; // (the patch lies mostly downstream of its stone)
        float d = length(p * vec2(0.85, 1.0)), up = smoothstep(0.9, -0.9, p.x);
        float n = texture2D(uNoiseW, vec2(p.x * 0.05 - uTime * 0.16, p.y * 0.12 + vLook.y)).r, m = texture2D(uNoiseW, vec2(p.x * 0.11 - uTime * 0.27, p.y * 0.21 + vLook.y * 3.0)).r;
        float boil = smoothstep(0.38, 0.68, n * 0.5 + m * 0.5);
        float collar = exp(-pow((d - 1.05) / 0.22, 2.0)) * (0.35 + 0.65 * up);
        float arm = 0.95 + 0.2 * max(p.x, 0.0);
        float tail = exp(-pow((abs(p.y) - arm) / (0.2 + 0.05 * max(p.x, 0.0)), 2.0)) * smoothstep(-0.3, 0.5, p.x) * (1.0 - smoothstep(1.2, 3.6, p.x));
        float wash = exp(-p.y * p.y * 1.6) * smoothstep(0.7, 1.4, p.x) * (1.0 - smoothstep(1.4, 3.2, p.x)) * 0.55;
        diffuseColor.rgb = vec3(0.86, 0.93, 0.94);
        a = min(1.0, collar * (0.45 + 0.75 * boil) + (tail * (0.8 - 0.14 * max(p.x, 0.0)) + wash) * boil) * vLook.z * (1.0 - smoothstep(0.8, 1.0, max(abs(vP.x), abs(vP.y))));
      } else {
        // a leaf: pointed at both ends, a paler rib down the middle
        float half_ = 0.52 * (1.0 - vP.x * vP.x), e = half_ - abs(vP.y);
        diffuseColor.rgb = vTint * (0.8 + 0.35 * smoothstep(0.1, 0.0, abs(vP.y)));
        a = smoothstep(0.0, 0.1, e) * vLook.z;
      }
      if (a < 0.03) discard; // (too faint to see: not lit, which is most of a patch)
      diffuseColor.a = a;`);
  };
  mat.customProgramCacheKey = () => 'water-life';
  return withClouds(mat);
}

export class WaterLife {
  constructor(scene, terrain) {
    this.scene = scene; this.terrain = terrain;
    this.material = material(terrain.time, terrain.noise);
    this.moving = patchBatch(RINGS + LEAVES, this.material);
    this.stones = null; this.rings = []; this.leaves = [];
    this.random = mulberry32(0x77617465); // (visual only: never the game's stream)
    this.mid = [0, 0]; this.bankVersion = -1; this.flow = [0, 0];
    scene.add(this.moving);
  }
  clear() { this.rings.length = this.leaves.length = 0; this.bankVersion = -1; }

  get fresh() { return !this.terrain.catalog?.definition.look.underwater; }

  // Only explicit surface contacts on the reef. A swimming fish can be far below the sea.
  surface(x, z, seaY = null) {
    if (!this.fresh) return seaY;
    const t = this.terrain, y = t.waterAt?.(x, z);
    return Number.isFinite(y) && t.depthAt(x, z) > 0 ? y : null;
  }

  ring(x, z, size = 1, life = 1.5, strength = 0.6, heading = null, seaY = null) {
    const y = this.surface(x, z, seaY);
    if (!Number.isFinite(y)) return false;
    const p = { x, z, y, r: 0.2 + 0.36 * size, life, max: life, s: strength, a: heading ?? 0, wake: heading == null ? 0 : 1, own: this.random() };
    if (this.rings.length < RINGS) { this.rings.push(p); return true; }
    // full (a herd crossing): the ring farthest from the middle of the view gives way, or this one is left out
    const far = q => (q.x - this.mid[0]) ** 2 + (q.z - this.mid[1]) ** 2;
    let k = 0; for (let i = 1; i < this.rings.length; i++) if (far(this.rings[i]) > far(this.rings[k])) k = i;
    if (far(p) < far(this.rings[k])) this.rings[k] = p;
    return true;
  }

  // The rings an animal in the water makes: one every STRIDE or so as it goes (unevenly: evenly spaced ones read as a pattern), and now and then as it stands in a current.
  // st: its drawn state (Actors.pose), which keeps where the last one fell.
  wade(st, x, z, size, dt) {
    const d = Math.hypot(x - (st.ringX ?? 1e9), z - (st.ringZ ?? 1e9));
    const gap = STRIDE * (st.ringGap ?? 1);
    if (d < gap) {
      if (st.gait > 0.1 || this.random() > dt * 0.7) return;
      this.terrain.flowAt(x, z, this.flow);
      if (Math.hypot(...this.flow) < 0.2) return;
    }
    const heading = d >= gap && d < 1 ? Math.atan2(z - st.ringZ, x - st.ringX) : null;
    st.ringX = x; st.ringZ = z; st.ringGap = 0.75 + this.random() * 0.7;
    const off = () => (this.random() - 0.5) * 0.12 * size;
    this.ring(x + off(), z + off(), size * (0.8 + this.random() * 0.4), 1.3 + this.random() * 0.4, 0.42 + this.random() * 0.2, heading);
  }

  // Every animal in view, as last drawn: wading, swimming, drinking, and fish that rise.
  animals(game, actors, dt) {
    for (const a of actors.visibleWildlife) {
      const st = actors.pose.get(a.id);
      if (!st || a.flying) continue;
      const surface = this.terrain.waterAt(a.x, a.y), wet = Number.isFinite(surface) && this.terrain.depthAt(a.x, a.y) > 0.01;
      if (!wet && !(a.drinkT > 0)) continue;
      const def = animalDef(a, game.catalog);
      if (a.drinkT > 0 && !st.rippled) st.rippled = this.ring(a.x + Math.cos(st.yaw) * 0.3, a.y - Math.sin(st.yaw) * 0.3, 0.8, 1.8, 0.6);
      if (!(a.drinkT > 0)) st.rippled = false;
      if (!wet) continue;
      // (under the water it leaves no wake, though a fish rises now and then and dimples the surface)
      if (def.move === 'swim') { if (this.random() < dt * 0.025) this.ring(a.x, a.y, 0.45, 1.4, 0.5); }
      else if (st.y + (st.h || 0.2) > surface) this.wade(st, a.x, a.y, clamp((def.sprite.len || def.sprite.size || 10) / 38, 0.3, 1.6), dt);
    }
  }

  leaf(x, z, color) {
    if (this.leaves.length >= LEAVES || !Number.isFinite(this.terrain.waterAt?.(x, z) ?? NaN)) return false;
    const c = new THREE.Color(color), life = 14 + this.random() * 10;
    this.leaves.push({ x, z, c, life, max: life, a: this.random() * 6.28, spin: (this.random() - 0.5) * 0.7, r: 0.04 + this.random() * 0.025 });
    return true;
  }

  // Before each frame is drawn. dt is 0 while the game is paused, so everything holds still.
  // near: close enough for rings to be seen.
  update(game, actors, dt, near, midX, midZ) {
    this.mid[0] = midX; this.mid[1] = midZ;
    const t = this.terrain, f = this.flow, G = this.moving.geometry, at = G.attributes.iAt, look = G.attributes.iLook, tint = G.attributes.iTint;
    if (near && dt > 0 && game.speed > 0 && this.fresh && t.waterAt) this.animals(game, actors, dt);
    let n = 0;
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const p = this.rings[k];
      p.life -= dt;
      if (p.life <= 0) { this.rings[k] = this.rings[this.rings.length - 1]; this.rings.pop(); continue; }
      if (dt > 0 && this.fresh) { t.flowAt(p.x, p.z, f); p.x += f[0] * CARRY * dt; p.z += f[1] * CARRY * dt; }
      const on = 1 - p.life / p.max;
      at.setXYZW(n, p.x, p.y + 0.012, p.z, p.r);
      look.setXYZW(n, RING, 1 - (1 - on) ** 1.4, p.s * Math.min(1, on * 8) * (1 - on) ** 1.3, p.a); tint.setXYZ(n, p.wake, p.own, 0);
      n++;
    }
    for (let k = this.leaves.length - 1; k >= 0; k--) {
      const p = this.leaves[k];
      p.life -= dt;
      const y = t.waterAt(p.x, p.z);
      if (p.life <= 0 || !Number.isFinite(y)) { this.leaves[k] = this.leaves[this.leaves.length - 1]; this.leaves.pop(); continue; }
      if (dt > 0) {
        t.flowAt(p.x, p.z, f);
        const x = p.x + (f[0] * CARRY + 0.012) * dt, z = p.z + (f[1] * CARRY + 0.008) * dt;
        // (against the bank it catches and stays, as real ones gather there, until it fades)
        if (t.depthAt(x, z) > 0.02) { p.x = x; p.z = z; p.a += p.spin * dt; } else p.life = Math.min(p.life, 4);
      }
      at.setXYZW(n, p.x, y + 0.015, p.z, p.r);
      look.setXYZW(n, LEAF, 0, Math.min(1, p.life / 1.5, (p.max - p.life) / 0.4 + 0.2), p.a);
      tint.setXYZ(n, p.c.r, p.c.g, p.c.b);
      n++;
    }
    this.moving.renderOrder = this.fresh ? 3 : 6; // reef sea draws at 5
    G.instanceCount = n; this.moving.visible = n > 0;
    if (n) for (const a of [at, look, tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    if (t.banks && this.bankVersion !== t.banks.version) this.layStones();
  }

  // White water at the stones that stand in a current, among those drawn (Fast draws half).
  layStones() {
    const t = this.terrain, f = this.flow, list = [];
    this.bankVersion = t.banks.version;
    for (const p of t.banks.drawnStones()) {
      const y = t.waterAt(p.x, p.z), top = p.y + p.size * 0.55;
      if (!(y > p.y - p.size * 0.35) || top < y - 0.005 || !(t.depthAt(p.x, p.z) > 0.004)) continue; // (dry, wholly under, or up the bank from the water as drawn)
      const speed = Math.hypot(...t.flowAt(p.x, p.z, f));
      if (speed > 0.25) list.push([p, y, Math.min(1, (speed - 0.15) * 1.5) * (p.mid ? 0.9 : 0.6), Math.atan2(f[1], f[0])]);
    }
    if (this.stones) { this.scene.remove(this.stones); this.stones.geometry.dispose(); this.stones = null; }
    if (!list.length) return;
    const mesh = this.stones = patchBatch(list.length, this.material), A = mesh.geometry.attributes;
    list.forEach(([p, y, s, a], n) => {
      const r = p.size * 2.6; // (the patch's half-width; its middle lies one stone downstream)
      A.iAt.setXYZW(n, p.x + Math.cos(a) * p.size * 1.15, y + 0.01, p.z + Math.sin(a) * p.size * 1.15, r);
      A.iLook.setXYZW(n, STONE, (p.x * 7.3 + p.z * 3.1) % 1, s, a); A.iTint.setXYZ(n, p.size * 1.15, 0, 0);
    });
    mesh.geometry.instanceCount = list.length; mesh.visible = true;
    this.scene.add(mesh);
  }
}
