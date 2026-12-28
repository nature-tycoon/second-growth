// Keep the source regions for growth and shadows; pack only visible plants into
// one drawing batch per model. Visibility changes only with the camera or plants.
import * as THREE from 'three';

export const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

// Three.js calls onBeforeShadow separately from onBeforeRender. A zero instance
// count skips the main-camera draw entirely, while the shadow pass keeps every
// caster. Restore the count so bounds, later shadows and audits see the source.
export function skipMainDraw(mesh) {
  let count = 0;
  mesh.onBeforeRender = () => { count = mesh.count; mesh.count = 0; };
  mesh.onAfterRender = () => { mesh.count = count; };
  return mesh;
}

// Plant meshes stay at the scene's origin: their instances carry every transform. three.js then
// needn't recompose their matrices each frame (the renderer's scene doesn't force it: scene.js).
export function atOrigin(mesh) { mesh.matrixAutoUpdate = false; return mesh; }

// mesh.boundingSphere set exactly as InstancedMesh.computeBoundingSphere sets it (three r186: each
// instance's copy of the geometry's sphere, through Vector3.applyMatrix4 and getMaxScaleOnAxis,
// merged by Sphere.union and expandByPoint), the same arithmetic in the same order, without a
// Matrix4, two Spheres and their Vectors per instance.
export function instanceSphere(mesh) {
  const geometry = mesh.geometry;
  if (mesh.boundingSphere === null) mesh.boundingSphere = new THREE.Sphere();
  if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
  const gs = geometry.boundingSphere, gx = gs.center.x, gy = gs.center.y, gz = gs.center.z, gr = gs.radius;
  const e = mesh.instanceMatrix.array, count = mesh.count;
  let cx = 0, cy = 0, cz = 0, r = -1;
  for (let i = 0; i < count; i++) {
    const o = i * 16;
    const e0 = e[o], e1 = e[o + 1], e2 = e[o + 2], e4 = e[o + 4], e5 = e[o + 5], e6 = e[o + 6], e8 = e[o + 8], e9 = e[o + 9], e10 = e[o + 10];
    const w = 1 / (e[o + 3] * gx + e[o + 7] * gy + e[o + 11] * gz + e[o + 15]);
    const x = (e0 * gx + e4 * gy + e8 * gz + e[o + 12]) * w;
    const y = (e1 * gx + e5 * gy + e9 * gz + e[o + 13]) * w;
    const z = (e2 * gx + e6 * gy + e10 * gz + e[o + 14]) * w;
    const sr = gr * Math.sqrt(Math.max(e0 * e0 + e1 * e1 + e2 * e2, e4 * e4 + e5 * e5 + e6 * e6, e8 * e8 + e9 * e9 + e10 * e10));
    // Sphere.union
    if (sr < 0) continue;
    if (r < 0) { cx = x; cy = y; cz = z; r = sr; continue; }
    if (x === cx && y === cy && z === cz) { r = Math.max(r, sr); continue; }
    let vx = x - cx, vy = y - cy, vz = z - cz;
    const s = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1); // (Vector3.setLength: normalize, then scale)
    vx *= s; vy *= s; vz *= s; vx *= sr; vy *= sr; vz *= sr;
    for (let side = 0; side < 2; side++) {
      // Sphere.expandByPoint (never empty here)
      const px = side ? x - vx : x + vx, py = side ? y - vy : y + vy, pz = side ? z - vz : z + vz;
      const dx = px - cx, dy = py - cy, dz = pz - cz, lengthSq = dx * dx + dy * dy + dz * dz;
      if (lengthSq > r * r) {
        const length = Math.sqrt(lengthSq), delta = (length - r) * 0.5, f = delta / length;
        cx += dx * f; cy += dy * f; cz += dz * f; r += delta;
      }
    }
  }
  mesh.boundingSphere.center.set(cx, cy, cz); mesh.boundingSphere.radius = r;
}

const ZOOM_SLACK = 1.5; // (how far a view may zoom in on the plants picked for it before they're picked again)

// Sets `indices` to 0..n-1 in place; true if that changed it.
export function pickAll(indices, n) {
  let moved = indices.length !== n;
  for (let k = 0; k < n; k++) if (indices[k] !== k) { indices[k] = k; moved = true; }
  indices.length = n;
  return moved;
}

// Sets `indices`, in place, to the instances whose bounding sphere (x, y, z, r in `bounds`, four
// numbers each) is not wholly behind any plane of `frustum`; true if that changed it. The same
// test, term for term, as testing each plane in turn, with the six planes read once.
export function pickVisible(frustum, bounds, n, indices) {
  const [p0, p1, p2, p3, p4, p5] = frustum.planes;
  const ax = p0.normal.x, ay = p0.normal.y, az = p0.normal.z, ac = p0.constant;
  const bx = p1.normal.x, by = p1.normal.y, bz = p1.normal.z, bc = p1.constant;
  const cx = p2.normal.x, cy = p2.normal.y, cz = p2.normal.z, cc = p2.constant;
  const dx = p3.normal.x, dy = p3.normal.y, dz = p3.normal.z, dc = p3.constant;
  const ex = p4.normal.x, ey = p4.normal.y, ez = p4.normal.z, ec = p4.constant;
  const fx = p5.normal.x, fy = p5.normal.y, fz = p5.normal.z, fc = p5.constant;
  let j = 0, moved = false;
  for (let k = 0, o = 0; k < n; k++, o += 4) {
    const x = bounds[o], y = bounds[o + 1], z = bounds[o + 2], r = -bounds[o + 3];
    if (ax * x + ay * y + az * z + ac < r || bx * x + by * y + bz * z + bc < r || cx * x + cy * y + cz * z + cc < r ||
      dx * x + dy * y + dz * z + dc < r || ex * x + ey * y + ez * z + ec < r || fx * x + fy * y + fz * z + fc < r) continue;
    if (indices[j] !== k) { indices[j] = k; moved = true; }
    j++;
  }
  if (indices.length !== j) { indices.length = j; moved = true; }
  return moved;
}

// Eye level only: shares `indices` (the plants in view) out between `parts` by their distance from
// the eye, the nearest in parts[0], past cuts[0] in parts[1], past cuts[1] in parts[2]. A plant
// keeps the level it had (`levels`, one byte each) until it is LEVEL_SLACK past the cut, so one
// standing on it doesn't flick between two models as the eye bobs. Returns a bit for each part
// that came out different.
const LEVEL_SLACK = 0.05;
export function pickLevels(eye, cuts, bounds, indices, levels, parts) {
  const out1 = (cuts[0] * (1 + LEVEL_SLACK)) ** 2, in1 = (cuts[0] * (1 - LEVEL_SLACK)) ** 2;
  const out2 = (cuts[1] * (1 + LEVEL_SLACK)) ** 2, in2 = (cuts[1] * (1 - LEVEL_SLACK)) ** 2;
  const n = [0, 0, 0];
  let moved = 0;
  for (const k of indices) {
    const o = k * 4, x = bounds[o] - eye.x, y = bounds[o + 1] - eye.y, z = bounds[o + 2] - eye.z, d = x * x + y * y + z * z, was = levels[k];
    const level = d > (was === 2 ? in2 : out2) ? 2 : d > (was >= 1 ? in1 : out1) ? 1 : 0;
    levels[k] = level;
    const part = parts[level], j = n[level]++;
    if (part[j] !== k) { part[j] = k; moved |= 1 << level; }
  }
  for (let l = 0; l < 3; l++) if (parts[l].length !== n[l]) { parts[l].length = n[l]; moved |= 1 << l; }
  return moved;
}

export class PlantBatch {
  constructor(scene, shadow = false) { this.scene = scene; this.shadow = shadow; this.mesh = null; this.capacity = 0; this.indices = []; this.count = 0; }
  // `keep`: how many leading sources the caller knows have the same instances, unchanged, as at
  // the last write (checked against this.runs). Their runs, already in place in the buffer, are
  // neither copied nor uploaded again.
  write(sources, geometry, material, receiveShadow, keep = 0) {
    const count = this.count;
    if (count > this.capacity) {
      this.dispose(); keep = 0;
      this.capacity = Math.max(16, Math.ceil(count * 1.5));
      this.mesh = atOrigin(new THREE.InstancedMesh(geometry, material, this.capacity));
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (this.shadow) {
        this.mesh.castShadow = true; skipMainDraw(this.mesh);
        // A shadow batch is never culled by its bounds (below), and in the view's own pass it draws
        // no instances, so its sphere only places it in the view's sort among other casters that
        // draw nothing there. A fixed one does that as well as the instances' own, recounted at
        // every write, did; the shadow pass doesn't sort.
        this.mesh.boundingSphere = new THREE.Sphere();
      }
      else {
        this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity * 3), 3);
        this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      // Instances have already been tested against the camera. The source
      // meshes retain the conservative bounds used by the shadow camera.
      this.mesh.frustumCulled = false;
      this.scene.add(this.mesh);
    }
    const mesh = this.mesh;
    if (!mesh) return;
    mesh.geometry = geometry; mesh.material = material; mesh.receiveShadow = receiveShadow;
    mesh.count = count; mesh.visible = count > 0;
    const lengths = this.lengths(sources.length), runs = this.runs;
    let start = 0;
    if (!(keep > 0 && runs && keep <= sources.length && keep <= runs.sources.length)) keep = 0;
    for (let s = 0; s < keep; s++) {
      if (runs.sources[s] !== sources[s] || runs.lengths[s] !== lengths[s]) { keep = s; break; }
      start += lengths[s];
    }
    if (!keep) start = 0;
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor?.array;
    this.copy(sources, start, count, matrices, colors);
    if (count) {
      // (as in patch: every write is drawn, so uploaded, before the next one)
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceColor?.clearUpdateRanges();
      if (start < count) {
        mesh.instanceMatrix.addUpdateRange(start * 16, (count - start) * 16);
        mesh.instanceMatrix.needsUpdate = true;
        if (colors) { mesh.instanceColor.addUpdateRange(start * 3, (count - start) * 3); mesh.instanceColor.needsUpdate = true; }
      }
    }
    this.runs = { sources: sources.slice(), lengths };
  }
  // Copies batch slots [from, to) from their sources, a run of one source's consecutive instances
  // (a region wholly in view) as one block: the same values as copying them one by one.
  copy(sources, from, to, matrices, colors) {
    const pairs = this.indices;
    for (let k = from; k < to;) {
      const source = pairs[k * 2], index = pairs[k * 2 + 1], original = sources[source].mesh;
      let end = k + 1;
      while (end < to && pairs[end * 2] === source && pairs[end * 2 + 1] === index + end - k) end++;
      const m = original.instanceMatrix.array, c = original.instanceColor?.array, n = end - k;
      if (n >= 4) {
        matrices.set(m.subarray(index * 16, (index + n) * 16), k * 16);
        if (colors) colors.set(c.subarray(index * 3, (index + n) * 3), k * 3);
      } else for (let q = 0; q < n; q++) {
        const o = (index + q) * 16, w = (k + q) * 16;
        for (let j = 0; j < 16; j++) matrices[w + j] = m[o + j];
        if (colors) { const a = (index + q) * 3, b = (k + q) * 3; colors[b] = c[a]; colors[b + 1] = c[a + 1]; colors[b + 2] = c[a + 2]; }
      }
      k = end;
    }
  }
  // Adds one source's plants, by their places in it.
  pick(source, indices) {
    for (const k of indices) { this.indices[this.count * 2] = source; this.indices[this.count * 2 + 1] = k; this.count++; }
  }
  // How many instances each source has in the batch, from the pairs in this.indices.
  lengths(n) {
    const out = new Int32Array(n);
    for (let k = 0; k < this.count; k++) out[this.indices[k * 2]]++;
    return out;
  }
  // Rewrites only the runs of the sources in `changed` (their positions in `sources`), when every
  // source keeps its place and its number of instances: one region's plants grown a little since
  // yesterday no longer copies and uploads every plant of that model on the map. False, touching
  // nothing, when the batch must be written whole.
  patch(sources, changed) {
    const mesh = this.mesh, runs = this.runs;
    if (!mesh || !runs || mesh.count !== this.count || runs.sources.length !== sources.length) return false;
    for (let s = 0; s < sources.length; s++) if (sources[s] !== runs.sources[s]) return false;
    const lengths = this.lengths(sources.length);
    for (let s = 0; s < lengths.length; s++) if (lengths[s] !== runs.lengths[s]) return false;
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor?.array;
    mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceColor?.clearUpdateRanges();
    let start = 0, s = 0, wrote = false;
    for (const c of changed) {
      for (; s < c; s++) start += lengths[s];
      const n = lengths[c];
      if (!n) continue;
      this.copy(sources, start, start + n, matrices, colors);
      mesh.instanceMatrix.addUpdateRange(start * 16, n * 16);
      if (colors) mesh.instanceColor.addUpdateRange(start * 3, n * 3);
      wrote = true;
    }
    if (wrote) { mesh.instanceMatrix.needsUpdate = true; if (colors) mesh.instanceColor.needsUpdate = true; }
    return true;
  }
  sortBounds(sources) {
    // Main batches are already culled. Use the complete model's source bounds for draw
    // ordering: a moving padded subset must not reorder coplanar corals or ground details.
    this.sortBox ||= new THREE.Box3(); this.sourceBox ||= new THREE.Box3();
    this.sortBox.makeEmpty();
    for (const source of sources) {
      const sphere = source.mesh.boundingSphere;
      if (!source.n || !sphere) continue;
      this.sourceBox.min.copy(sphere.center).addScalar(-sphere.radius);
      this.sourceBox.max.copy(sphere.center).addScalar(sphere.radius);
      this.sortBox.union(this.sourceBox);
    }
    this.sortBox.getBoundingSphere(this.mesh.boundingSphere ||= new THREE.Sphere());
  }
  dispose() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    this.capacity = 0;
  }
}

export class PlantView {
  constructor(scene, { panMargin = 0.04, incremental = true } = {}) {
    this.scene = scene; this.batches = new Map(); this.bounds = new WeakMap();
    this.frustum = new THREE.Frustum(); this.matrix = new THREE.Matrix4();
    this.previous = new Float64Array(16).fill(NaN); this.last = new Float64Array(16).fill(NaN); this.version = -1; this.enabled = false;
    this.panMargin = panMargin; this.cameraReady = false; this.orthographic = false;
    this.incremental = incremental; this.selections = new WeakMap();
    this.box = new THREE.Box3(); this.sphere = new THREE.Sphere();
    this.stats = { candidates: 0, visible: 0, batches: 0, updates: 0, packedUpdates: 0 };
  }
  configure({ panMargin = this.panMargin, incremental = this.incremental } = {}) {
    if (!Number.isFinite(panMargin) || panMargin < 0 || panMargin > 0.25) throw new Error('Invalid plant view margin');
    incremental = !!incremental;
    if (panMargin === this.panMargin && incremental === this.incremental) return;
    this.panMargin = panMargin; this.incremental = incremental; this.cameraReady = false;
  }
  covers(camera, elements) {
    if (!this.cameraReady || this.orthographic !== !!camera.isOrthographicCamera) return false;
    // The usual stationary view exactly matches the last cull. Skip the pan and
    // zoom tests, but remember this frame so a new zoom still gets its glide.
    if (elements.every((v, k) => v === this.previous[k])) { this.last.set(elements); return true; }
    if (!this.panMargin || !camera.isOrthographicCamera) return false;
    // Orthographic pans change only the translation in clip space, and zooming in only scales the
    // x and y rows: the plants picked for the culled view still cover a view panned within the
    // margin or zoomed in on it, so a wheel zoom in doesn't pick every plant again each frame of its
    // glide (the extra ones are clipped by the GPU). Ignore numerical noise from lookAt, and pick
    // again for rotation, changed clipping planes, a zoom out past the margin, a zoom in past
    // ZOOM_SLACK, and once the camera comes to rest zoomed in, so a still view draws no extra plants.
    const p = this.previous, last = this.last, still = elements.every((v, k) => v === last[k]);
    last.set(elements);
    if (elements[15] !== p[15]) return false;
    for (const k of [2, 6, 10]) if (Math.abs(elements[k] - p[k]) > 1e-12) return false;
    if (Math.abs(elements[14] - p[14]) > this.panMargin) return false;
    for (let row = 0; row < 2; row++) {
      const r = [row, row + 4, row + 8], big = r.reduce((a, k) => Math.abs(p[k]) > Math.abs(p[a]) ? k : a), scale = elements[big] / p[big];
      if (!(scale >= 1 - 1e-9 && scale <= ZOOM_SLACK) || (still && scale > 1 + 1e-9)) return false;
      for (const k of r) if (Math.abs(elements[k] - scale * p[k]) > 1e-12 * Math.max(1, Math.abs(elements[k]))) return false;
      // (the view's edges, in the culled view's clip space, must lie inside the culled margin)
      const t = elements[row + 12], at = p[row + 12], lo = at + (-1 - t) / scale, hi = at + (1 - t) / scale, edge = 1 + this.panMargin + 1e-12;
      if (lo < -edge || hi > edge) return false;
    }
    return true;
  }
  boundsFor(pool) {
    const mesh = pool.mesh, attribute = mesh.instanceMatrix;
    const cached = this.bounds.get(pool);
    if (cached?.attribute === attribute && cached.version === attribute.version && cached.count === pool.n) return cached.data;
    // Enclose every detail level, so changing zoom cannot expose a clipped
    // branch. The existing region bounds allow three units for wind; retain
    // that same margin around each instance.
    this.box.makeEmpty();
    for (const geometry of new Set([pool.geo, pool.geoLo, pool.geoMid, pool.geoFar])) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      this.box.union(geometry.boundingBox);
    }
    this.box.getBoundingSphere(this.sphere);
    const { x, y, z } = this.sphere.center, radius = this.sphere.radius;
    const data = new Float64Array(pool.n * 4), matrices = attribute.array;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let k = 0; k < pool.n; k++) {
      const m = k * 16, b = k * 4;
      data[b] = matrices[m] * x + matrices[m + 4] * y + matrices[m + 8] * z + matrices[m + 12];
      data[b + 1] = matrices[m + 1] * x + matrices[m + 5] * y + matrices[m + 9] * z + matrices[m + 13];
      data[b + 2] = matrices[m + 2] * x + matrices[m + 6] * y + matrices[m + 10] * z + matrices[m + 14];
      const scale = Math.max(Math.hypot(matrices[m], matrices[m + 1], matrices[m + 2]),
        Math.hypot(matrices[m + 4], matrices[m + 5], matrices[m + 6]), Math.hypot(matrices[m + 8], matrices[m + 9], matrices[m + 10]));
      data[b + 3] = radius * scale + 3;
      const r = data[b + 3];
      minX = Math.min(minX, data[b] - r); maxX = Math.max(maxX, data[b] + r);
      minY = Math.min(minY, data[b + 1] - r); maxY = Math.max(maxY, data[b + 1] + r);
      minZ = Math.min(minZ, data[b + 2] - r); maxZ = Math.max(maxZ, data[b + 2] + r);
    }
    this.box.min.set(minX, minY, minZ); this.box.max.set(maxX, maxY, maxZ);
    const region = this.box.getBoundingSphere(new THREE.Sphere());
    this.bounds.set(pool, { attribute, version: attribute.version, count: pool.n, data, region });
    return data;
  }
  within(sphere) {
    for (const plane of this.frustum.planes) if (plane.distanceToPoint(sphere.center) < sphere.radius) return false;
    return true;
  }
  visible(bounds, offset) {
    for (const plane of this.frustum.planes) {
      const n = plane.normal;
      if (n.x * bounds[offset] + n.y * bounds[offset + 1] + n.z * bounds[offset + 2] + plane.constant < -bounds[offset + 3]) return false;
    }
    return true;
  }
  detachSource(pool) {
    const mesh = pool.mesh;
    // (scene.remove searches every child of the scene, and this runs for every region each new view)
    if (mesh.parent === this.scene) this.scene.remove(mesh);
    // A source using its own geometry as the shadow caster needs a separate
    // shadow mesh now. Detailed trees already have their simpler proxy.
    if (mesh.castShadow && !pool.viewShadow) {
      pool.viewShadow = atOrigin(skipMainDraw(new THREE.InstancedMesh(mesh.geometry, shadowOnly, pool.cap)));
      pool.viewShadow.castShadow = true;
      this.scene.add(pool.viewShadow);
    }
    const shadow = pool.viewShadow;
    if (shadow) {
      shadow.geometry = mesh.geometry; shadow.instanceMatrix = mesh.instanceMatrix;
      shadow.count = pool.n; shadow.visible = mesh.visible && mesh.castShadow;
      shadow.boundingSphere = mesh.boundingSphere;
    }
  }
  restoreSource(pool) {
    if (pool.mesh && pool.mesh.parent !== this.scene) this.scene.add(pool.mesh);
    // Keep the mirror alive until the source itself is disposed: disposing an
    // InstancedMesh deletes its GPU instance buffer, which this mirror shares
    // with the source. Reusing it also avoids allocations on view transitions.
    if (pool.viewShadow) pool.viewShadow.visible = false;
  }
  // Every mesh a pool's plants are drawn with: the batch, and at eye level its simpler models farther off.
  meshes(pool) {
    const batch = this.batches.get(pool);
    return batch ? [batch, ...(batch.farther || [])].map(b => b.mesh).filter(Boolean) : [];
  }
  // eyeCuts(source): at eye level, the distances past which a plant is drawn with its in-between and
  // its distant model (Flora.eyeCuts); null for one model at every distance, as from above.
  update(flora, camera, version, enabled = true, eyeCuts = null) {
    enabled = !!(enabled && camera);
    if (!enabled) {
      if (this.enabled) {
        for (const pool of flora.pools.values()) for (const source of pool.subs.values()) this.restoreSource(source);
        for (const pool of this.batches.keys()) for (const mesh of this.meshes(pool)) mesh.visible = false;
      }
      this.enabled = false; this.version = -1; this.cameraReady = false;
      return false;
    }
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const elements = this.matrix.elements;
    const covered = this.covers(camera, elements);
    if (this.enabled && version === this.version && covered) return false;
    // (waking from the source view, every batch was hidden: write them whole)
    const wake = !this.enabled;
    this.enabled = true; this.version = version;
    if (!covered) {
      this.previous.set(elements); this.cameraReady = true; this.orthographic = !!camera.isOrthographicCamera;
      // Cull a slightly larger view; draw with the real camera. The extra instances are clipped
      // by the GPU, and buffers can be reused until a pan reaches this conservative margin.
      if (this.orthographic && this.panMargin) {
        const scale = 1 / (1 + this.panMargin);
        for (let column = 0; column < 16; column += 4) for (let row = 0; row < 3; row++) elements[column + row] *= scale;
      }
      this.frustum.setFromProjectionMatrix(this.matrix);
    }
    const stats = this.stats; stats.candidates = stats.visible = stats.batches = 0;
    let worked = false;
    for (const pool of flora.pools.values()) {
      let batch = this.batches.get(pool);
      if (!batch) { batch = new PlantBatch(this.scene); this.batches.set(pool, batch); }
      const cachedFirst = batch.first?.mesh;
      const revision = pool.revision ?? version;
      // A changed region affects only models with source buffers in that region. Uniform-only
      // animation and separate solid canopy scaffolds leave these buffers intact.
      if (this.incremental && covered && batch.revision === revision && batch.sourceCount === pool.subs.size &&
        batch.geometry === cachedFirst?.geometry && batch.material === cachedFirst?.material &&
        batch.transparent === cachedFirst?.material.transparent && batch.materialVisible === cachedFirst?.material.visible &&
        batch.receiveShadow === cachedFirst?.receiveShadow) {
        stats.candidates += batch.candidates; stats.visible += batch.visible; stats.batches += batch.drawn;
        continue;
      }
      worked = true;
      // (a new view alone repacks only the sources whose pick changed: see changedSources)
      let needsPack = !this.incremental || wake || batch.sourceCount !== pool.subs.size;
      const changedSources = [];
      batch.count = 0;
      const sources = [...pool.subs.values()].filter(p => p.mesh);
      const first = sources[0]?.mesh;
      needsPack ||= batch.geometry !== first?.geometry || batch.material !== first?.material ||
        batch.transparent !== first?.material.transparent || batch.receiveShadow !== first?.receiveShadow;
      // Transparent regions are depth-sorted independently. Retain their
      // original drawing order for see-through trees and contact shadows.
      const combine = first && !first.material.transparent;
      batch.candidates = 0;
      const cuts = combine && first.visible && eyeCuts ? eyeCuts(sources[0]) : null, farther = cuts ? batch.farther ||= [new PlantBatch(this.scene), new PlantBatch(this.scene)] : batch.farther;
      const changedFarther = [[], []];
      if (farther) for (const b of farther) b.count = 0;
      for (let s = 0; s < sources.length; s++) {
        const source = sources[s], mesh = source.mesh;
        if (!combine) { this.restoreSource(source); continue; }
        this.detachSource(source);
        if (mesh.visible && mesh.material.visible) batch.candidates += source.n;
        const attribute = mesh.instanceMatrix, color = mesh.instanceColor;
        let selected = this.selections.get(source);
        const wasVisible = selected?.indices.length > 0;
        const changed = !selected || selected.attribute !== attribute || selected.version !== attribute.version ||
          selected.count !== source.n || selected.visible !== mesh.visible || selected.materialVisible !== mesh.material.visible;
        const colorChanged = !selected || selected.color !== color || selected.colorVersion !== color?.version;
        if (!selected) { selected = { indices: [] }; this.selections.set(source, selected); }
        let moved = false;
        if (!this.incremental || !covered || changed) {
          // (picked again in place: `moved` says whether the pick came out different)
          const indices = selected.indices;
          if (mesh.visible && mesh.material.visible && source.n) {
            const bounds = this.boundsFor(source), region = this.bounds.get(source).region;
            // (a region wholly in view, as most are zoomed out, needs no test plant by plant, and
            // when it was wholly in view before with as many plants, its pick is already 0..n-1)
            if (this.within(region)) moved = !(selected.count === source.n && indices.length === source.n) && pickAll(indices, source.n);
            else if (this.frustum.intersectsSphere(region)) moved = pickVisible(this.frustum, bounds, source.n, indices);
            else if (indices.length) { indices.length = 0; moved = true; }
          } else if (indices.length) { indices.length = 0; moved = true; }
          selected.attribute = attribute; selected.version = attribute.version; selected.count = source.n;
          selected.visible = mesh.visible; selected.materialVisible = mesh.material.visible;
        }
        // A distant source can change while remaining outside the padded view. Retain the
        // model's packed buffer unless a previously or currently visible source changed, or
        // a new view picked other plants of it.
        const fresh = changed || colorChanged;
        selected.color = color; selected.colorVersion = color?.version;
        if (!cuts) {
          if ((fresh || moved || selected.split) && (wasVisible || selected.indices.length)) changedSources.push(s);
          selected.split = false;
          batch.pick(s, selected.indices);
          continue;
        }
        selected.parts ||= [[], [], []];
        if (!selected.levels || selected.levels.length < source.n) selected.levels = new Uint8Array(source.n);
        else if (changed) selected.levels.fill(0); // (other plants, or the same ones in another order)
        const had = selected.parts.map(p => p.length > 0);
        const shared = pickLevels(camera.position, cuts, this.boundsFor(source), selected.indices, selected.levels, selected.parts);
        selected.parts.forEach((part, l) => {
          if ((fresh || !selected.split || shared >> l & 1) && (had[l] || part.length)) (l ? changedFarther[l - 1] : changedSources).push(s);
          (l ? farther[l - 1] : batch).pick(s, part);
        });
        selected.split = true;
      }
      if (first && (needsPack || changedSources.length)) {
        if (needsPack || !batch.patch(sources, changedSources)) batch.write(sources, first.geometry, first.material, first.receiveShadow, needsPack ? 0 : changedSources[0]);
        stats.packedUpdates++;
      }
      else if (!combine && batch.mesh) batch.mesh.visible = false;
      if (combine && batch.mesh) batch.sortBounds(sources);
      batch.visible = batch.count; batch.drawn = batch.count ? 1 : 0;
      if (farther) farther.forEach((b, l) => {
        if (!b.count) { if (b.mesh) b.mesh.visible = false; b.runs = null; return; }
        const geometry = sources[0].renderGeo(sources[0].geoFor(l ? 1 : 2)), whole = needsPack || !b.mesh?.visible || b.mesh.geometry !== geometry;
        if (whole || changedFarther[l].length) {
          if (whole || !b.patch(sources, changedFarther[l])) b.write(sources, geometry, first.material, first.receiveShadow, whole ? 0 : changedFarther[l][0]);
          stats.packedUpdates++;
        }
        b.sortBounds(sources);
        batch.visible += b.count; batch.drawn++;
      });
      Object.assign(batch, { first: sources[0], revision, sourceCount: pool.subs.size, geometry: first?.geometry,
        material: first?.material, transparent: first?.material.transparent, materialVisible: first?.material.visible,
        receiveShadow: first?.receiveShadow });
      stats.candidates += batch.candidates;
      stats.visible += batch.visible;
      stats.batches += batch.drawn;
    }
    if (worked) stats.updates++;
    return worked;
  }
}
