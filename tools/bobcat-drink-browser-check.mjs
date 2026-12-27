// Read all four soles and the muzzle from the game's instanced vertex shader.
// Cover the bobcat's crouch and the coyote's continuous ruff through both
// lowering and bites. A narrow compressed edge can hide between full poses.
import { openBrowser } from './browser-session.mjs';

async function test(level, canine) {
  const { buildSpecies, faunaMaterial } = await import('/js/render3d/fauna.js');
  const { createAnimals } = await import('/js/data/animals.js');
  const { DIP_SLOT, reachFor } = await import('/js/render3d/animals/neck-dip.js');
  if (canine) await (await import('/js/render3d/animals/coyote-sculpt.js')).loadCoyoteLevel(level);
  else await (await import('/js/render3d/animals/bobcat-sculpt.js')).loadBobcatLevel(level);
  const def = createAnimals((await import('/js/data/animals-pnw.js')).default, 'pnw').animals.find(d => canine ? d.sprite.prairieSculpt : d.sprite.bobcatSculpt);
  const { geo } = buildSpecies(def, { close:level === 'Close', far:level === 'Far' });
  const { motion } = buildSpecies(def);
  const { neckProbe } = await import('/tools/wildlife-neck.mjs');
  if (canine ? geo.userData.coyoteLevel !== level || !motion.dip?.coyoteSkin : geo.userData.bobcatLevel !== level || !motion.dip?.foldUnit) throw Error('Wrong model or missing dip');
  const shader = { uniforms: {}, fragmentShader: '', vertexShader: `void main(){
#include <beginnormal_vertex>
#include <begin_vertex>
marker = transformed;
gl_Position = vec4(transformed, 1.);
}` };
  const mat = faunaMaterial(motion, geo);
  await mat.userData.coatReady;
  if (!mat.map) throw Error('Missing baked coat');
  mat.onBeforeCompile(shader);
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, '#define varying out\n#define attribute in\nin vec3 position,normal; in vec2 uv; out vec3 marker;\n' + shader.vertexShader],
    [gl.FRAGMENT_SHADER, 'out vec4 frag;void main(){frag=vec4(1.);}']
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.transformFeedbackVaryings(program, ['marker'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for (const [name, { value }] of Object.entries(shader.uniforms)) {
    const loc = gl.getUniformLocation(program, name);
    if (loc === null) continue;
    if (typeof value === 'number') gl.uniform1f(loc, value);
    else if (value?.isDataTexture) {
      const { width, height, data } = value.image;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data);
      gl.uniform1i(loc, 0);
    }
    else if (value?.isVector4) gl.uniform4fv(loc, value.toArray());
  }
  const { position, aPart } = geo.attributes;
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const slot = gl.getAttribLocation(program, name);
    if (slot < 0) continue;
    const data = attr.array;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, attr.itemSize, gl.FLOAT, false, 0, 0);
  }
  const slot = gl.getAttribLocation(program, 'aAnim'), xy = new Float32Array(position.count * 3);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, xy.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  let slip = 0, gap = 0;
  const legs = new Set();
  const metres = (canine ? .888 : .52) / motion.len;
  const surface = {geometry:geo.clone().scale(metres,metres,metres),
    getVertexPosition(i, p) { return p.fromArray(xy,3*i).multiplyScalar(metres); }};
  const neck = neckProbe(surface,canine ? p => p.x > .232 && p.x < .620 && p.y > .480 : p => p.x > .09 && p.x < .30 && p.y > .25 && p.y < .45);
  function sample(depth, clip, frame) {
    gl.vertexAttrib4f(slot, 0, 0, 0, DIP_SLOT+depth);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, position.count);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, xy);
    if (gl.getError() || !xy.every(Number.isFinite)) throw Error('Invalid shader feedback');
    neck.sample(clip,frame);
  }
  for (const height of [0, .1, -.06]) {
    const target = height * motion.len, reach = reachFor(motion.dip,target,0);
    for (let frame = 0; frame <= 16; frame++) {
      sample(reach*frame/16, 'shore '+height, frame);
      let low = Infinity;
      for (let i = 0; i < position.count; i++) {
        const part = aPart.getX(i);
        if (part === 8) low = Math.min(low, xy[3*i+1]);
        if (part >= 1 && part <= 4 && position.getY(i) < motion.len * .03) {
          legs.add(part);
          slip = Math.max(slip, Math.hypot(xy[3*i]-position.getX(i),xy[3*i+1]-position.getY(i)));
        }
      }
      if (frame === 16) gap = Math.max(gap,Math.abs(low-target));
    }
  }
  if (canine) {
    const { headPose } = await import('/js/render3d/actors-ground.js');
    const { dipRamp } = await import('/js/render3d/animals/neck-dip.js');
    const reach = reachFor(motion.dip,0,0);
    const st = { yaw:0, graze:0 }, a = { id:1, state:'feed', move:'ground' };
    for (let frame=0;frame<120;frame++) {
      headPose({bout:()=>null},{a,def,mo:motion,st,k:.25,sc:1,time:frame/30,y:0});
      if (st.dipMode !== 'reach') throw Error('Missing feeding reach');
      sample(reach*dipRamp(st.graze), 'feed', frame);
    }
  }
  if (legs.size !== 4 || slip > (canine ? .02*motion.len : .001) || gap > (canine ? .012*motion.len : .12)) throw Error(level+' paw drift '+slip+', muzzle error '+gap);
  return {level, canine, slip, gap, ...neck.worst, edges:neck.edges, copies:neck.copies};
}

const browser = await openBrowser({label:'bobcat-drink'});
try {
  await browser.navigate('/tools/animal-closeup-review.html?species=pnw:bobcat');
  const results = {};
  for (const canine of [true,false]) for (const level of ['Far','Usual','Close'])
    results[(canine?"coyote":"bobcat")+level] = await browser.evaluate('('+test+')('+JSON.stringify(level)+','+canine+')');
  console.log(JSON.stringify(results));
  for (const sample of Object.values(results))
    if (!(sample.ratio <= (sample.canine ? 5 : 8))) throw Error('Inspect '+sample.level+' neck at frame '+sample.frame);
} finally { await browser.close(); }
