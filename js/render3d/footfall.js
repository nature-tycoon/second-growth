// Dust and spray share a single depth-tested batch. The centres move in world
// space. Stretch a bead along its projected velocity, even at eye level.
import * as THREE from 'three';
import { patchBatch } from './water-life.js';

export const LIMIT = 400;

export function footfallMesh(noise) {
  const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uGrain = { value: noise };
    const varying = 'varying vec2 vLocal; varying vec4 vShape;\n';
    shader.vertexShader = varying + 'attribute vec4 iAt, iLook; attribute vec3 iTint;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      vLocal = vec2(position.x, -position.z);
      vShape = iLook;
      vec2 velocity = (viewMatrix * vec4(iTint, 0.0)).xy;
      float speed = length(velocity);
      vec2 axis = speed > 0.001 ? velocity / speed : vec2(1.0, 0.0);
      vec2 offset = vLocal * iAt.w;
      if (iLook.x > 0.5) offset.x *= 1.1 + min(1.5, speed * 0.85);
      else offset.y *= 0.72;
      offset = mat2(axis, vec2(-axis.y, axis.x)) * offset;
      vec3 transformed = iAt.xyz + (vec4(offset, 0.0, 0.0) * viewMatrix).xyz;`);
    shader.fragmentShader = varying + 'uniform sampler2D uGrain;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      float r2 = dot(vLocal, vLocal);
      if (vShape.x < 0.5) {
        vec3 n = texture2D(uGrain, vLocal * 0.16 + vec2(vShape.z, vShape.w * 0.08)).rgb;
        float density = smoothstep(0.18, 0.72, n.r * 0.58 + n.b * 0.42);
        diffuseColor = vec4(mix(vec3(0.38,0.25,0.14), vec3(0.88,0.73,0.51), density),
          vShape.y * density * (1.0 - smoothstep(0.0, 0.97, r2)));
      } else {
        float glint = 1.0 - smoothstep(0.0, 0.58, length(vLocal - vec2(-0.22, 0.25)));
        diffuseColor = vec4(vec3(0.49,0.74,0.83) + glint * 0.9,
          vShape.y * (1.0 - smoothstep(0.35, 1.0, r2)));
      }`);
  };
  const mesh = patchBatch(LIMIT, mat);
  mesh.renderOrder = 7;
  return mesh;
}

export function kickDust(fx, random, x, y, z, yaw, size) {
  for (let i = 0; i < 4; i++) {
    const angle = yaw + (random() - 0.5) * 1.9, speed = (0.08 + random() * 0.28) * size;
    const life = 0.42 + random() * 0.54;
    fx.push({ k: 'dust', x, y, z, vx: -Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      vy: (0.05 + random() * 0.13) * size, life, max: life, s: size * (0.55 + random() * 0.7), seed: random() });
  }
}

export function splash(fx, random, x, y, z, size) {
  const count = Math.ceil(15 * size), phase = random() * 6.28;
  for (let i = 0; i < count; i++) {
    const angle = phase + i * 2.4, speed = (0.25 + random() * 0.66) * size;
    const vy = (0.75 + random() * 1.55) * Math.sqrt(size), life = vy / 4; // returns to y at g = 8
    fx.push({ k: 'drop', x, y, z, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      vy, life, max: life, s: (0.009 + random() * 0.012) * size, echo: i % 5 === 0 });
  }
}

export function updateFootfalls(renderer, dt) {
  const { trailFx: fx, footfalls, actors, waterLife, seaY } = renderer;
  const g = footfalls.geometry, { iAt, iLook, iTint } = g.attributes;
  if (fx.length > LIMIT) fx.splice(0, fx.length - LIMIT);
  let n = 0;
  for (let k = fx.length - 1; k >= 0; k--) {
    const p = fx[k];
    if (p.k === 'down') continue; // feathers still use the overlay
    const drop = p.k === 'drop', step = Math.min(p.life, dt);
    p.life -= step;
    const f = 1 - p.life / p.max;
    p.x += p.vx * step; p.z += p.vz * step;
    p.y += (p.vy - (drop ? 4 * step : 0)) * step;
    if (drop) p.vy -= 8 * step;
    if (p.life <= 0) {
      if (p.echo) waterLife.ring(p.x, p.z, 0.08, 0.46, 0.26, null, seaY);
      fx.splice(k, 1);
      continue;
    }
    if (!actors.view.visible(p.x, p.y, p.y + 0.3, p.z, 1)) continue;
    const radius = drop ? p.s : p.s * (0.06 + 0.21 * Math.sqrt(f));
    const alpha = drop ? 0.88 - 0.42 * f : 0.48 * (1 - f) ** 1.35;
    iAt.setXYZW(n, p.x, drop ? p.y : p.y + radius * 0.32, p.z, radius);
    iLook.setXYZW(n, +drop, alpha, p.seed || 0, f);
    iTint.setXYZ(n++, drop ? p.vx : 0, drop ? p.vy : 0, drop ? p.vz : 0);
  }
  g.instanceCount = n; footfalls.visible = n > 0;
  if (n) for (const a of [iAt, iLook, iTint]) {
    a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
  }
}
