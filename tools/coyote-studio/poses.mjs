import {writeFileSync} from 'node:fs';
// Exercise the real gait clock and read the soles back from the production vertex shader.
// A level, straight track isolates the stride from turns and terrain (motion-sweep covers those).
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { Game } = await import('../js/game.js');

function readPositions({ source, uniforms, samples, frames }) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), program = gl.createProgram();
  function attach(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(gl.VERTEX_SHADER, '#define attribute in\n#define varying out\nin vec3 position, normal; in vec2 uv; out vec3 foot;\n' + source);
  attach(gl.FRAGMENT_SHADER, 'out vec4 color; void main(){color=vec4(0.0);}');
  gl.transformFeedbackVaryings(program, ['foot'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for (const [key, value] of Object.entries(uniforms)) gl.uniform1f(gl.getUniformLocation(program, key), value);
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
  for (const [name, size, offset] of [['aPart', 1, 0], ['aPivot', 3, 1], ['position', 3, 4], ['aAnim', 4, 7], ['aSkin', 4, 11]]) {
    const i = gl.getAttribLocation(program, name);
    if (i < 0) continue;
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, samples[0].length * 4, offset * 4);
  }
  const dst = gl.createBuffer(), result = new Float32Array(samples.length * 3);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, dst);
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, result.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArrays(gl.POINTS, 0, samples.length);
  gl.endTransformFeedback();
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
  let raw='';
  const bytes=new Uint8Array(result.buffer);
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}

const browser = await openBrowser({ label: 'ground-stride' });
try {
  const g=new Game();
  g.newGame(1987,'free','standard','pnw');
  for(const opt of [{far:true},{},{close:true}]){
    const {geo,motion:mo}=buildSpecies(g.catalog.animal.coyote,opt);
    const mat=faunaMaterial(mo), shader={uniforms:{},fragmentShader:'',vertexShader:
      'void main(){\n#include <beginnormal_vertex>\n#include <begin_vertex>\nfoot=transformed; gl_Position=vec4(transformed,1.0);}'};
    mat.onBeforeCompile(shader);
    const uniforms=Object.fromEntries(Object.entries(shader.uniforms).filter(([,u])=>typeof u.value==='number').map(([k,u])=>[k,u.value]));
    const {position:p,aPivot:h,aPart:id,uv}=geo.attributes;
    const verts=Array.from({length:p.count},(_,i)=>[id.getX(i),h.getX(i),h.getY(i),h.getZ(i),p.getX(i),p.getY(i),p.getZ(i)]);
    const file='../'+geo.userData.coyoteLevel;
    writeFileSync(file+'.json',JSON.stringify({verts,faces:[...geo.index.array],uv:[...uv.array]}));
    const poses=[];
    for(const gait of [1,1.15,1.35]){
      for(let j=0;j<36;j+=4){
        const samples=[];
        for(let k=j;k<j+4;k++)for(const v of verts)samples.push([...v,2*Math.PI*k/36,gait,0,0]);
        const raw=await browser.evaluate('('+readPositions+')('+JSON.stringify({source:shader.vertexShader,uniforms,samples})+')');
        poses.push(Buffer.from(raw,'base64'));
      }
    }
    writeFileSync(file+'.bin',Buffer.concat(poses));
  }
}finally{await browser.close()}
