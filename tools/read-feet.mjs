// Read an animal's soles back from the production vertex shader: shared by ground-stride-browser-check
// (do the paws stay put) and footfall-order-browser-check (in what order they land).
// Runs in the page; frames: the elk's pose texture.
export function readFeet({ source, uniforms, samples, frames }) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), program = gl.createProgram();
  function attach(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(gl.VERTEX_SHADER, '#define attribute in\n#define instanceMatrix mat4(1.0)\n#define varying out\n#define texture2D texture\nin vec3 position, normal; in vec2 uv; out vec2 foot;\n' + source);
  attach(gl.FRAGMENT_SHADER, 'out vec4 color; void main(){color=vec4(0.0);}');
  gl.transformFeedbackVaryings(program, ['foot'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for (const [key, value] of Object.entries(uniforms)) {
    const at = gl.getUniformLocation(program, key);
    if (Array.isArray(value)) gl.uniform4f(at, ...value); else gl.uniform1f(at, value);
  }
  if (frames) {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 16, frames.length/64, 0, gl.RGBA, gl.FLOAT, new Float32Array(frames));
    gl.uniform1i(gl.getUniformLocation(program, 'elkFrames'), 0);
  }
  const input = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, input);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(samples.flat()), gl.STATIC_DRAW);
  for (const [name, size, offset] of [['aPart', 1, 0], ['aPivot', 3, 1], ['position', 3, 4], ['aExt', 3, 7], ['aAnim', 4, 10], ['aSkin', 4, 14]]) {
    const i = gl.getAttribLocation(program, name);
    if (i < 0) continue;
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, samples[0].length * 4, offset * 4);
  }
  const normal = gl.getAttribLocation(program, 'normal'); // (none is read, but a frog's skin breathes along it: not a zero one)
  if (normal >= 0) gl.vertexAttrib3f(normal, 0, 1, 0);
  // (ears at rest and, last, how much of its step is a turn: stride.js turnQ; 0 unless the samples carry it)
  const ear = gl.getAttribLocation(program, 'aEar');
  if (ear >= 0 && samples[0].length === 22) { gl.enableVertexAttribArray(ear); gl.vertexAttribPointer(ear, 4, gl.FLOAT, false, 88, 72); }
  else if (ear >= 0) gl.vertexAttrib4f(ear, 0, 0, 0, 0);
  const dst = gl.createBuffer(), result = new Float32Array(samples.length * 2);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, dst);
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, result.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArrays(gl.POINTS, 0, samples.length);
  gl.endTransformFeedback();
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
  return Array.from(result);
}

// the material's own vertex shader, with the uniforms it needs, writing out the moved vertex
// (axes: which two of its coordinates; a turning foot moves across the body too)
export function vertexProbe(mat, axes = 'xy') {
  const shader = { uniforms: {}, fragmentShader: '', vertexShader:
    `void main(){\n#include <beginnormal_vertex>\n#include <begin_vertex>\nfoot=transformed.${axes}; gl_Position=vec4(transformed,1.0);}` };
  mat.onBeforeCompile(shader);
  const uniforms = Object.fromEntries(Object.entries(shader.uniforms).filter(([, u]) => typeof u.value === 'number' || u.value?.isVector4).map(([k, u]) => [k, u.value.isVector4 ? u.value.toArray() : u.value]));
  return { mat, source: shader.vertexShader, uniforms };
}

// one vertex under each foot (FL, FR, BL, BR), as readFeet takes it
export function soles(geo) {
  const { aPart, aPivot, position, aExt } = geo.attributes;
  const skin = [];
  const feet = [1, 2, 3, 4].map(part => {
    // On a flat sole, follow the heel. The toe rolls down in swing
    // and UV seam order can otherwise pick a different toe on each side.
    let j = -1;
    for (let i = 0; i < position.count; i++) {
      if (aPart.getX(i) !== part) continue;
      if (j < 0 || position.getY(i) < position.getY(j) ||
          (position.getY(i) === position.getY(j) && position.getX(i) < position.getX(j))) j = i;
    }
    skin.push(Array.from(geo.attributes.aSkin?.array.subarray(j*4,j*4+4) || []));
    return [part, aPivot.getX(j), aPivot.getY(j), aPivot.getZ(j), position.getX(j), position.getY(j), position.getZ(j), aExt.getX(j), aExt.getY(j), aExt.getZ(j)]; // (aExt: a continuous skin's blend, townsend.js)
  });
  return { feet, skin };
}
