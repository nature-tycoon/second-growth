// Acorns that jays and squirrels carry and bury (sim/acorn-caching.js, idea batch flight-acorns s4):
// one small instanced mesh, an acorn's brown nut under a darker scaly cap. Drawing only.
// Few are ever out at once (at most MAX_RUNS errands on a map), so the mesh is hidden and costs no
// draw call at all except while one is in a bill or a mouth, or lying in its scrape.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { withClouds } from './atmosphere.js';

const CAP = 32;

// An acorn about one unit long along x (the nut's tip at +x, the cap at -x), lying on its side.
function acornGeometry() {
  const paint = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const nut = paint(new THREE.SphereGeometry(0.5, 8, 6).scale(1, 0.72, 0.72).translate(0.06, 0, 0), '#9a6a32');
  const cap = paint(new THREE.SphereGeometry(0.42, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateZ(Math.PI / 2).scale(0.8, 1, 1).translate(-0.2, 0, 0), '#5c4a30');
  const g = mergeGeometries([nut.toNonIndexed(), cap.toNonIndexed()]);
  g.computeVertexNormals();
  return g;
}

export class HeldAcorns {
  constructor(scene) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.customProgramCacheKey = () => 'held-acorn';
    this.mesh = new THREE.InstancedMesh(acornGeometry(), withClouds(mat), CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
    scene.add(this.mesh);
    this.n = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler();
  }
  begin() { this.n = 0; }
  // One acorn at (x, y, z), `len` long, its tip pointing along yaw (radians, as the animals' st.yaw).
  add(x, y, z, yaw, len) {
    if (this.n >= CAP || !(len > 0)) return;
    this.q.setFromEuler(this.e.set(0, yaw, 0.35));
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(len, len, len));
    this.mesh.setMatrixAt(this.n++, this.m);
  }
  end() {
    const n = this.n;
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (!n) return;
    const a = this.mesh.instanceMatrix;
    a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
  }
}
