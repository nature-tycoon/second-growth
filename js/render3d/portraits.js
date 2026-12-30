// Field-guide portraits: each species' 3D model rendered once into an image, in a
// three-quarter view under the same soft daylight as the valley.

import * as THREE from 'three';
import { buildSpecies } from './animals/animal-model.js';
import { trait } from '../data/animal-kinds.js';
import { faunaMaterial } from './animals/animal-material.js';
import * as G from './geometry.js';
import { leafColor, shrubShape } from './flora.js';
import { windy } from './plant-materials.js';
import { plantPhase } from '../data/plants.js';
import { CHECK_SHADERS } from '../performance.js';

let R = null, scene, camera, scale = 1;
const keptMaterials = new Map(); // (shader key -> the last portrait's material, see renderPortrait)
const W = 320, H = 240;

// Portraits drawn at a multiple of their usual size (the website's field guide asks for larger
// ones; the game always uses 1).
export function setPortraitScale(n) {
  if (n === scale) return;
  scale = n;
  if (R) R.setPixelRatio(scale), R.setSize(W, H, false);
}

function setup() {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.debug.checkShaderErrors = CHECK_SHADERS;
  R.setPixelRatio(scale);
  R.setSize(W, H, false);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.NeutralToneMapping;
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe4eeff, 0x6f7a4c, 1.35));
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.3);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  camera = new THREE.PerspectiveCamera(24, W / H, 0.1, 1000);
}

// Box around the model, including spread wings when the pose uses them.
function bounds(geo, fly) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  const pos = geo.attributes.position, ext = geo.attributes.aExt, part = geo.attributes.aPart;
  for (let i = 0; i < pos.count; i++) {
    const wing = part.getX(i) > 5.5 && part.getX(i) < 7.5;
    box.expandByPoint(fly && wing ? v.fromBufferAttribute(ext, i) : v.fromBufferAttribute(pos, i));
  }
  return box;
}

// Frame whatever is in the scene from dir, render it, and hand back a copy of the canvas.
function shoot(box, dir, spread = 1.05) {
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.x * 0.55, size.y * 0.75, size.z * 0.55);
  const dist = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * spread;
  camera.position.copy(c).addScaledVector(dir.normalize(), dist);
  camera.lookAt(c);
  camera.near = dist * 0.1; camera.far = dist * 10; camera.updateProjectionMatrix();
  R.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = W * scale; out.height = H * scale;
  out.getContext('2d').drawImage(R.domElement, 0, 0);
  return out;
}

// Plants for the tool palette and field guide, built from the same geometry as the valley.
// list: plants (or [plant, month]) laid out left to right, as for a seed mix.
const lin = h => new THREE.Color().setRGB(((parseInt(h.slice(1), 16) >> 16) & 255) / 255, ((parseInt(h.slice(1), 16) >> 8) & 255) / 255, (parseInt(h.slice(1), 16) & 255) / 255);
function showMonth(p) { return p.look.bloom ? p.look.bloom[0] : p.look.fruit ? p.look.fruit[0] : 3; }
export function renderPlants(list) {
  if (!R) setup();
  const added = [], box = new THREE.Box3();
  // (one-sided, as in the valley, except for groundcover: thin leaves are built two-sided where they need it)
  const put = (geo, color, x, z = 0, sc = 1, side = THREE.FrontSide, dress = m => m) => {
    const mat = dress(new THREE.MeshLambertMaterial({ vertexColors: !!geo.attributes.color, color, side }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z); mesh.scale.setScalar(sc);
    scene.add(mesh); added.push(mesh);
    mesh.updateMatrixWorld(); box.expandByObject(mesh);
  };
  const dot = (color, x, y, z, r) => put(new THREE.SphereGeometry(r, 8, 6).translate(0, y, 0), color, x, z);
  let x = 0;
  list.forEach((entry, n) => {
    const p = Array.isArray(entry) ? entry[0] : entry, month = Array.isArray(entry) ? entry[1] : showMonth(p);
    const phase = plantPhase(p, month), leaf = new THREE.Color().setRGB(...leafColor(p, phase));
    const type = p.look.type;
    if (p.layer === 2) {
      const parts = G.treeParts(G.TREE_SHAPES[type] || G.TREE_SHAPES.oak || Object.values(G.TREE_SHAPES)[0], 500 + p.id);
      const sh = G.TREE_SHAPES[type], small = (sh?.height || 2) < 0.8; // (a coral is far smaller than a tree)
      const sc = list.length > 1 ? (small ? 1 : 0.8) : 1;
      put(parts.crown, new THREE.Color(...G.crownTint(parts.crown, leaf.toArray())), x, 0, sc); put(parts.trunk, lin(p.look.bark || '#6a5a48'), x, 0, sc);
      if (parts.fruit && phase === 'fruit' && p.look.berry) put(parts.fruit, lin(p.look.berry), x, 0, sc); // (the oil palm's bunches)
      x += small ? 0.75 : 1.3;
    } else if (p.layer === 1) {
      const shape = shrubShape(p);
      put(G.shrub(shape, 200 + shape.length), leaf, x);
      // (torch ginger's torches on stalks and pandan's hanging fruit, not dots)
      const acc = shape === 'ginger' && phase === 'bloom' ? p.look.flower : shape === 'pandan' && phase === 'fruit' ? p.look.berry : null;
      if (acc) put(G.accent(shape, 200 + shape.length), lin(acc), x);
      const c = acc ? null : phase === 'bloom' && p.look.flower ? p.look.flower : phase === 'fruit' && p.look.berry ? p.look.berry : null;
      if (c) for (let k = 0; k < 7; k++) { const a = k * 2.4; dot(lin(c), x + Math.cos(a) * 0.2, 0.18 + (k % 3) * 0.08, Math.sin(a) * 0.2, 0.03); }
      x += 0.75;
    } else if (type === 'titan') {
      // the corpse flower stands alone: its great leaf, or in flower its spathe and spadix
      const seed = 100 + type.length;
      if (phase === 'bloom') { put(G.tuft('titanbloom', seed), lin(p.look.flower || '#6a1a2a'), x); put(G.accent('titanbloom', seed), lin(p.look.head || '#e4d48c'), x); }
      else put(G.tuft('titan', seed), leaf, x);
      x += 0.75;
    } else if (p.look.model) {
      // a Blender-built plant, as the valley draws it (flora.js): its own leaves, and its own flowers or seed heads.
      // One is enough of those whose model is a whole clump.
      const model = p.look.model, n = p.look.bunch || type === 'fern' || type === 'skunk' ? 1 : 3;
      for (let k = 0; k < n; k++) {
        const ox = x + (n > 1 ? (k - 1) * 0.14 : 0), oz = n > 1 ? (k % 2) * 0.12 - 0.06 : 0;
        // (the valley's leaf light, and its tints in linear light as plant-pools.js has them: the models are coloured for both)
        const add = (geo, color) => put(geo, color.clone().convertSRGBToLinear(), ox, oz, 1.1, THREE.DoubleSide, m => windy(m, 0, { value: 0 }, true, 0.5, 0.7));
        add(G.sculpted(model, k), leaf);
        if (phase === 'bloom' && G.hasSculptedBloom(model)) add(G.sculptedBloom(model), lin(p.look.flower));
        else if (phase !== 'spring' && G.hasSculptedHeads(model)) add(G.sculptedHeads(model), lin(p.look.head));
      }
      x += 0.55;
    } else {
      for (let k = 0; k < 3; k++) {
        const ox = x + (k - 1) * 0.14, oz = (k % 2) * 0.12 - 0.06;
        put(G.tuft(type, 100 + type.length), leaf, ox, oz, 1.1, THREE.DoubleSide);
        if (type === 'pitcher') put(G.accent('pitcher', 100 + type.length), lin(p.look.flower || '#a8442e'), ox, oz, 1.1, THREE.DoubleSide); // (its pitchers, always)
        else if (phase === 'bloom' && p.look.flower) dot(lin(p.look.flower), ox, 0.17, oz, 0.022);
      }
      x += 0.55;
    }
  });
  const out = shoot(box, new THREE.Vector3(0.45, 0.5, 1), list.length > 1 ? 1.0 : 1.08);
  for (const m of added) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  return out;
}

// The game's animal models (Fauna, animal-pools.js; set by the renderer). A portrait of a look the
// game has built already shares that model's geometry instead of building and baking the same
// model again (buildSpecies gives the same model for the same look every time): on a slow laptop
// each build was a pause of a few hundred milliseconds.
let gameModels = null;
export function sharePortraitModels(fauna) { gameModels = fauna; }
function gameModel(def) {
  const pool = gameModels?.species.get(gameModels.modelKey(def));
  if (pool?.def !== def) return null;
  // (its own geometry over the same attributes, without the game's per-instance ones, as
  // look-through.js's ghost does: disposing it after the portrait frees only this context's copy)
  const geo = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(pool.geo.attributes)) if (!attr.isInstancedBufferAttribute) geo.setAttribute(name, attr);
  if (pool.motion.elk) Object.assign(geo.userData, pool.geo.userData);
  if (pool.geo.index) geo.setIndex(pool.geo.index);
  for (const g of pool.geo.groups) geo.addGroup(g.start, g.count, g.materialIndex);
  return { geo, motion: pool.motion };
}

// Returns a canvas with the species on a transparent background.
export function renderPortrait(def, { fly: flying = false, prepared } = {}) {
  if (!R) setup();
  const { geo, motion } = prepared || gameModel(def) || buildSpecies(def);
  const fly = trait(def, 'alwaysFlying') || flying ? 1 : 0; // bats (and mantas) are shown on the wing
  geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, fly, 0]), 4));
  if (motion.canopyFeet) for (const name of ['aGripA', 'aGripB', 'aGripC'])
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  const mat = prepared?.mat || faunaMaterial(motion, geo);
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  scene.add(mesh);
  // A sloth hangs from the real tree in the valley; in the field guide, from a branch of its own
  // (where its hooked hands reach, as the model once carried it)
  const branch = motion.canopyHanging ? hangingBranch(def.sprite.len) : null;
  if (branch) scene.add(branch);

  const box = bounds(geo, fly), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  if (branch) box.expandByObject(branch), box.getCenter(c), box.getSize(size);
  // three-quarter view; bats from above so their wings read
  const dir = (fly ? new THREE.Vector3(0.35, 1.3, 0.75) : new THREE.Vector3(0.5, 0.42, 1)).normalize();
  const radius = Math.max(size.x * 0.55, size.y * 0.75, size.z * 0.55);
  const dist = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
  camera.position.copy(c).addScaledVector(dir, dist);
  camera.lookAt(c);
  camera.near = dist * 0.1; camera.far = dist * 10; camera.updateProjectionMatrix();
  R.render(scene, camera);

  const out = document.createElement('canvas');
  out.width = W * scale; out.height = H * scale;
  out.getContext('2d').drawImage(R.domElement, 0, 0);
  scene.remove(mesh); geo.dispose(); mesh.dispose();
  // (the material is kept until the next portrait with the same shader has been drawn, so its
  // program is reused rather than compiled again: one compile per look instead of per species,
  // each a long stall on weak graphics, docs/ideas/2026-11-21-first-minutes/s7.md)
  const key = mat.customProgramCacheKey();
  if (keptMaterials.get(key) !== mat) keptMaterials.get(key)?.dispose();
  keptMaterials.set(key, mat);
  if (branch) { scene.remove(branch); branch.geometry.dispose(); branch.material.dispose(); }
  return out;
}

// A bark-brown branch across the top of a hanging animal of body length L, slightly tapered and
// rising to one end.
function hangingBranch(L) {
  const from = new THREE.Vector3(-L * 0.7, L * 0.95, 0), to = new THREE.Vector3(L * 0.7, L * 0.98, 0);
  const geo = new THREE.CylinderGeometry(L * 0.045, L * 0.05, from.distanceTo(to), 7);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: new THREE.Color('#6a5238') }));
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  mesh.updateMatrixWorld();
  return mesh;
}
