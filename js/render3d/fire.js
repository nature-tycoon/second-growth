// Ground fire. Read only the sim's fire and prescribed-burn flags. All cards use
// one tiled noise texture and one draw, with smoke submitted last.
import * as THREE from 'three';
import { LEVEL } from '../config.js';
import { hash2, mulberry32 } from '../rng.js';

const FLAMES = 240, SMOKE = 120;

function makeBatch(scene) {
  const pixels = new Uint8Array(64 * 64), random = mulberry32(389);
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256;
  const noise = new THREE.DataTexture(pixels, 64, 64, THREE.RedFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;

  const geo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry();
  geo.setIndex(plane.index);
  geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('uv', plane.attributes.uv);
  for (const name of ['originPhase', 'shape']) {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array((FLAMES + SMOKE) * 4), 4);
    geo.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), grain: { value: noise }, clock: { value: 0 } },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 originPhase, shape;
      varying vec4 card;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(originPhase.xyz, 1.);
        mvPosition.xy += (uv - vec2(.5, shape.z)) * shape.xy;
        gl_Position = projectionMatrix * mvPosition;
        card = vec4(uv, originPhase.w, shape.w);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec4 card;
      uniform sampler2D grain;
      uniform float clock;
      void main() {
        vec2 p = card.xy;
        float life = card.w;
        vec2 offset = vec2(card.z, card.z * 3.71);
        if (life < 0.) {
          // Advect two scales at different rates, bending the fine tongues with the broad flow.
          vec2 q = p - vec2(0., clock * (.93 + .38 * card.z));
          float flow = texture2D(grain, offset + q * vec2(.0625,.045)).r - .5;
          q.x += .24 * flow * p.y;
          float detail = texture2D(grain, offset + q * vec2(.20,.105) + vec2(0.,.035 * clock)).r - .5;
          float x = 2. * p.x - 1.;
          float fine = texture2D(grain, offset + q * vec2(.47,.26) - vec2(0.,.04 * clock)).r - .5;
          float heat = .68 - p.y - .84 * x*x + (.76 * flow + .42 * detail + .21 * fine) * (.48 + p.y);
          float edge = smoothstep(0., .12, min(1. - abs(x), 1. - p.y)) * smoothstep(.05,.21,p.y - .11 * x*x + detail * .06);
          vec3 c = mix(vec3(1.,.045,.002), vec3(1.,.46,.016), smoothstep(-.06,.29,heat));
          c = mix(c, vec3(1.,.92,.48), smoothstep(.25,.60,heat));
          gl_FragColor = vec4(c, edge * (.21 * smoothstep(-.32,.04,heat) + .76 * smoothstep(-.035,.085,heat)));
        } else {
          vec2 d = 2. * p - 1.;
          float billow = texture2D(grain, offset + p * .085 + life * .025).r;
          float density = max(0., 1. - dot(d,d)) * (.27 + .73 * billow);
          gl_FragColor = vec4(mix(vec3(.31,.29,.26),vec3(.066,.055,.047),life), density * life * .40);
        }
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  scene.add(mesh);
  return mesh;
}

export class Fire {
  constructor(scene) {
    this.scene = scene;
    this.burning = [];
    this.smoke = [];
    this.random = mulberry32(721);
    this.clear();
  }

  clear() {
    if (this.mesh) this.mesh.visible = false;
    this.smoke.length = this.burning.length = this.credit = 0;
  }

  update(w, time, dt) {
    const { burning, smoke, random } = this;
    burning.length = 0;
    for (let i = 0; i < w.n; i++) if (w.fire[i]) burning.push(i);
    if (!burning.length && !smoke.length) return this.clear();
    const mesh = this.mesh ||= makeBatch(this.scene);
    const { originPhase, shape } = mesh.geometry.attributes;
    let n = 0;
    // Keep a pair per tile on small fires. Sample the whole front on large ones.
    const pairs = Math.min(FLAMES / 2, burning.length);
    for (let j = 0; j < pairs; j++) {
      const i = burning[Math.floor(j * burning.length / pairs)];
      const low = w.rx[i] === 2 ? .6 : 1;
      for (let side = 0; side < 2; side++) {
        const phase = hash2(i, side);
        const x = i % w.w + .19 + side * .44 + phase * .18;
        const z = Math.floor(i / w.w) + .17 + side * .36 + .30 * hash2(i, side, 7);
        const h = 1.03 + .16 * Math.sin(time * 9 + phase * 64);
        originPhase.setXYZW(n, x, w.heightAt(x, z) * LEVEL, z, phase);
        shape.setXYZW(n++, .77 * (.7 + .3 * low), h * low, .065, -1);
      }
    }

    // Emission per second, proportional to area up to the four-second pool limit.
    this.credit = burning.length ? this.credit + dt * Math.min(30, burning.length * 2) : 0;
    for (; this.credit >= 1 && smoke.length < SMOKE; this.credit--) {
      const i = burning[Math.floor(random() * burning.length)];
      const x = i % w.w + random(), z = Math.floor(i / w.w) + random();
      smoke.push({ x, z, y: w.heightAt(x, z) * LEVEL + (w.rx[i] === 2 ? .25 : .48), phase: random(), life: 1 });
    }
    this.credit %= 1;
    for (let k = smoke.length - 1; k >= 0; k--) {
      const s = smoke[k];
      s.life -= dt * .25;
      if (s.life <= 0) { smoke.splice(k, 1); continue; }
      s.y += dt * (.55 + .22 * s.phase);
      s.x += dt * .25;
      const width = 1.85 - s.life * 1.16;
      originPhase.setXYZW(n, s.x, s.y, s.z, s.phase);
      shape.setXYZW(n++, width, width, .5, s.life);
    }
    mesh.visible = n > 0;
    mesh.geometry.instanceCount = n;
    mesh.material.uniforms.clock.value = time;
    originPhase.needsUpdate = shape.needsUpdate = true;
  }
}
