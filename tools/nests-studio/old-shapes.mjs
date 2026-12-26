// The coded nest, chick and duckling the Blender ones replaced, kept to compare against (nests-review.html, shots.mjs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
// A shallow twiggy bowl about one unit across and a quarter high, hollow on top: a lathe turned
// from a rim profile, its rim roughened so it reads as woven twigs, not a pot.
export function bowlGeometry() {
  const pts = [[0, 0.02], [0.3, 0], [0.43, 0.07], [0.5, 0.22], [0.47, 0.33], [0.36, 0.29], [0.27, 0.16], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const n = 1 + 0.08 * Math.sin(a * 7 + y * 20) + 0.05 * Math.sin(a * 13);
    p.setXYZ(i, x * n, y + (r > 0.4 ? 0.035 * Math.sin(a * 9) + 0.02 * Math.sin(a * 23) : 0), z * n);
  }
  // woven: light and dark strands wound round it, the hollow darker
  const g2 = g.toNonIndexed(), q = g2.attributes.position, col = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const strand = 0.5 + 0.5 * Math.sin(a * 17 + y * 55) * Math.sin(a * 5 - y * 30);
    const v = (0.62 + 0.5 * strand) * (r < 0.36 && y > 0.1 ? 0.55 : 1);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v;
  }
  g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g2.deleteAttribute('uv'); g2.computeVertexNormals();
  return g2;
}
// A downy head one unit across, its bill (yellow at the gape) pointing up.
export function chickGeometry() {
  const paint = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g.toNonIndexed();
  };
  const head = paint(new THREE.SphereGeometry(0.5, 7, 5), '#c2b49a'); // (pale down)
  const bill = paint(new THREE.ConeGeometry(0.26, 0.5, 6).translate(0, 0.55, 0.05), '#f2b03a'); // (the bright gape parents feed into)
  const g = mergeGeometries([head, bill]);
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
// A downy duckling one unit long, facing +z: a round body, dark brown above and yellow below, a
// round head with a yellow face, a stub of a bill.
export function ducklingGeometry() {
  const brown = new THREE.Color('#5b4730'), yellow = new THREE.Color('#d9c46e'), bill = new THREE.Color('#4a3e2c');
  const paint = (g, pick) => {
    g = g.toNonIndexed();
    const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { pick(c, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const body = paint(new THREE.SphereGeometry(0.5, 8, 6).scale(0.8, 0.62, 1).translate(0, 0.3, -0.05), (c, x, y) => c.copy(y > 0.36 ? brown : yellow));
  const head = paint(new THREE.SphereGeometry(0.27, 7, 5).translate(0, 0.66, 0.33), (c, x, y, z) => c.copy(y > 0.78 || z < 0.25 ? brown : yellow));
  const nib = paint(new THREE.ConeGeometry(0.08, 0.2, 5).rotateX(Math.PI / 2).translate(0, 0.62, 0.62), c => c.copy(bill));
  const g = mergeGeometries([body, head, nib]);
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
