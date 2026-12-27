// The painted coats of sculpted animals: loaded once per picture, unpacked away from the frame loop.
import * as T from 'three';

const coats = new Map();
// Coats are stored as plain RGBA8 and turned from sRGB to light in the shader (COAT_LIGHT, a function there). As an
// sRGB texture, Chrome holds up the page about 40 ms to send a 2048 x 2048 one to the graphics chip, in one piece or
// in strips; as RGBA8, about 6 (docs/performance-review-2026-12-27.md).
export const COAT_LIGHT = 'sRGBTransferEOTF'; // (three.js's own, in every built-in material's shader)
export const COAT_MAP = `#ifdef USE_MAP
        diffuseColor *= ${COAT_LIGHT}(texture2D(map, vMapUv));
      #endif`;
// A plain texture is unpacked on the page, in the frame that first draws it; createImageBitmap unpacks it on another
// thread (unshrunk: the browser shrinks on the page). Browsers without its options take the plain way. A worker would
// do too, but the game's security policy allows none.
async function read(url) {
  if (typeof createImageBitmap === 'function') {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      const t = new T.Texture(await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
      t.needsUpdate = true;
      return t;
    } catch { /* the plain way, below */ }
  }
  return new T.TextureLoader().loadAsync(url);
}
export function loadCoat(url, anisotropy = 4) {
  if (!coats.has(url)) coats.set(url, read(url).then(t => {
    t.flipY = false; t.colorSpace = T.NoColorSpace; t.anisotropy = anisotropy;
    return t;
  }));
  return coats.get(url);
}
// Puts a coat on a material; its baked vertex colours stand in until it arrives (or if it never does).
// coatReady resolves to the texture, so it can be sent to the graphics chip early (Fauna.settle).
export function wearCoat(mat, url) {
  mat.userData.coatReady = loadCoat(url).then(t => {
    mat.map = t; mat.vertexColors = false; mat.needsUpdate = true;
    return t;
  }).catch(console.warn);
}
