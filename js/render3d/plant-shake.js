// One plant shaken where it stands (an antlered male at a sapling: animals/antler-thrash.js), by a uniform the plant
// materials share: whatever plant part stands within `reach` of the given spot leans over by a curve that is `by` at
// the height `at` above the ground. No instance, buffer or region changes, so it costs a comparison a vertex, and
// nothing at all while no plant is shaken. Its shadow stays put, as it does in the wind.
import * as THREE from 'three';

export const SHAKEN = 2; // (at once: past that the first two keep it)
const OFF = 1e6;
export const plantShake = {
  uShakeOn: { value: 0 },
  uShakeAt: { value: Array.from({ length: SHAKEN }, () => new THREE.Vector4(OFF, 0, OFF, 0)) }, // x, the ground's height, z, reach
  uShakeBy: { value: Array.from({ length: SHAKEN }, () => new THREE.Vector4(0, 0, 1, 0)) },      // how far in x and z, the height `at`
};
// How far a stem bent by 1 at height 1 leans at height h (of `at`): stiff at the foot, straight above where it's pushed.
export const stemBend = h => h <= 0 ? 0 : h * (0.45 + 0.55 * Math.min(h, 1));
const SPRING = 260, DRAG = 7; // (let go, it swings back: about 2.5 swings a second, still within about one)

// The plants being shaken: { key, x, y, z, reach, at, dx, dz, vx, vz, held }. A held one is where the rack puts it.
const slots = Array.from({ length: SHAKEN }, () => ({ key: null, held: false, dx: 0, dz: 0, vx: 0, vz: 0 }));
export function shakePlant(key, x, y, z, reach, at, dx, dz, dt) {
  const s = slots.find(s => s.key === key) || slots.find(s => s.key == null) || slots.find(s => !s.held);
  if (!s) return false;
  if (s.key !== key) Object.assign(s, { key, dx: 0, dz: 0, vx: 0, vz: 0 });
  if (dt > 0) { s.vx = clamp((dx - s.dx) / dt); s.vz = clamp((dz - s.dz) / dt); }
  Object.assign(s, { x, y, z, reach, at, dx, dz, held: true });
  return true;
}
const clamp = v => Math.max(-0.8, Math.min(0.8, v));
// Once a frame, after the animals: those let go swing back, and the uniforms take this frame's bends.
export function settleShaken(dt) {
  let on = 0;
  slots.forEach((s, k) => {
    if (s.key != null && !s.held) {
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        s.vx -= (SPRING * s.dx + DRAG * s.vx) * h; s.vz -= (SPRING * s.dz + DRAG * s.vz) * h;
        s.dx += s.vx * h; s.dz += s.vz * h;
      }
      if (Math.hypot(s.dx, s.dz) < 4e-4 && Math.hypot(s.vx, s.vz) < 6e-3) s.key = null;
    }
    s.held = false;
    const at = plantShake.uShakeAt.value[k], by = plantShake.uShakeBy.value[k];
    if (s.key == null) { at.set(OFF, 0, OFF, 0); by.set(0, 0, 1, 0); return; }
    on = 1; at.set(s.x, s.y, s.z, s.reach); by.set(s.dx, s.dz, s.at, 0);
  });
  plantShake.uShakeOn.value = on;
}
export function clearShaken() { for (const s of slots) { s.key = null; s.held = false; } settleShaken(0); }

// Adds it to a plant material's vertex shader. The lean is worked out in the world and turned into the instance's own
// axes, since three.js applies the instance's matrix afterwards.
const SHAKE = `
      #ifdef USE_INSTANCING
      if (uShakeOn > 0.5) {
        vec3 shFoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        for (int k = 0; k < ${SHAKEN}; k++) {
          if (distance(shFoot.xz, uShakeAt[k].xz) > uShakeAt[k].w) continue;
          float shH = max(0.0, (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y - uShakeAt[k].y) / uShakeBy[k].z;
          vec2 shBy = uShakeBy[k].xy * shH * (0.45 + 0.55 * min(shH, 1.0));
          vec3 shD = vec3(shBy.x, 0.0, shBy.y), ax = instanceMatrix[0].xyz, ay = instanceMatrix[1].xyz, az = instanceMatrix[2].xyz;
          transformed += vec3(dot(ax, shD) / dot(ax, ax), dot(ay, shD) / dot(ay, ay), dot(az, shD) / dot(az, az));
        }
      }
      #endif
      `;
export function withShake(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, plantShake);
    shader.vertexShader = `uniform float uShakeOn;\nuniform vec4 uShakeAt[${SHAKEN}];\nuniform vec4 uShakeBy[${SHAKEN}];\n` + shader.vertexShader.replace('#include <project_vertex>', SHAKE + '#include <project_vertex>');
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '|shake';
  return mat;
}
