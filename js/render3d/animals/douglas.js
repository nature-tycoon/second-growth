import * as THREE from 'three';
import levels from './douglas-data.js';
import { P, smooth } from './model-core.js';

export function douglas(m, sprite) {
  const [xyz, rgb, plume, indices] = levels[sprite.far ? 0 : m.close ? 2 : 1];
  const geo = m.sculpt = new THREE.BufferGeometry();
  const attr = (name, values, size = 3) => {
    const a = new THREE.Float32BufferAttribute(values, size);
    geo.setAttribute(name, a);
    return a;
  };
  const p = attr('position', xyz.map(t => t / 1000));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const part = attr('aPart', p.count, 1), pivot = attr('aPivot', xyz.length);
  const color = attr('color', xyz.length), c = new THREE.Color();
  const ext = attr('aExt', xyz.length), axis = attr('aExtN', geo.attributes.normal.array);
  const gloss = geo.userData.gloss = [];
  const neck = [2.33, 4.66, 1];
  for (let i = 0; i < p.count; ++i) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), side = Math.sign(z);
    c.setRGB(rgb[i*3]/255, rgb[i*3+1]/255, rgb[i*3+2]/255, THREE.SRGBColorSpace);
    color.setXYZ(i, c.r, c.g, c.b);
    if (plume[i]) {
      part.setX(i, P.TAIL);
      pivot.setXYZ(i, -5.159, 2.224, 0);
      ext.setX(i, plume[i]/255 * smooth(-5.35,-6.85,x) + plume[i]/255 * (1-smooth(-5.35,-6.85,x)) * smooth(2.2,3.75,y));
    } else if (x > -.9 && y > 3.15 && x + .45 * (y - 4.5) > .25) {
      part.setX(i, P.HEAD);
      pivot.setXYZ(i, ...neck);
      // Blend down the sloping nape into the shoulder. Keep the whole
      // skull rigid, including the ear roots (ears reuse aExt for their axis).
      ext.setX(i, smooth(.25, 2.8, x + .45 * (y - 4.5)) * smooth(3.15, 4.45, y));
      if (y > 6.48 && x < 3.65) {
        ext.setXYZ(i, 2.94, 6.46, side*.89);
        axis.setXYZ(i, .23, 3.98, side*.44);
      }
      if (Math.hypot(x-4.65, y-5.84) < .29) gloss.push([i,i+1,1]);
    } else {
      const front = x > -.35;
      const w = smooth(0, 1, (3.2-y)/2.4) * smooth(-5.5,-4.08,x)
        * smooth(.1, .95, Math.abs(z)) * smooth(0, .48, front ? x+.35 : -x-.35);
      if (!w) continue;
      part.setX(i, front ? side > 0 ? P.LEG_FL : P.LEG_FR : side > 0 ? P.LEG_BL : P.LEG_BR);
      pivot.setXYZ(i, front ? 1.44 : -2.9, front ? 3.29 : 3.01, side*1.24);
      ext.setX(i, w);
    }
  }
  m.mouthAt = [5.82,4.62,0];
  m.eyeSpot = [4.65,5.84,1.02];
  m.eyePivot = neck;
}
