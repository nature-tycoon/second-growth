// Adult appearances must remain stable, with bare-headed juveniles and distinct adult geometry.
// Run: node tools/animal-variant-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const { loadAnimals, ANIMAL, drawDef, isMaleVariant } = await import('../js/data/animals.js');
const { buildSpecies } = await import('../js/render3d/fauna.js');
const { Box3, Vector3, Color } = await import('three');
const targets = { serengeti: ['lion', 'impala', 'ostrich'], pnw: ['deer', 'elk', 'woodduck', 'mallard', 'hummingbird'], atlanta: ['deer', 'woodduck', 'hummingbird', 'cardinal', 'goldfinch'], chinandega: ['deer'], sumatra: ['sambar', 'sunbird'] };
// (above: only vertices higher than this, e.g. a crest rather than the neck under it)
const { RACK_PART } = await import('../js/render3d/animals/rack-shape.js'); // (a sculpted rack is part of the head)
function bounds(model, part, above = -Infinity) {
  const box = new Box3(), p = model.geo.attributes.position, parts = model.geo.attributes.aPart;
  for (let i = 0; i < p.count; i++) if ((parts.getX(i) === part || part === 8 && parts.getX(i) === RACK_PART) && p.getY(i) > above) box.expandByPoint(new Vector3().fromBufferAttribute(p, i));
  assert(!box.isEmpty());
  return box;
}
function colorCount(model, part, hex) {
  const expected = new Color(hex), c = model.geo.attributes.color, parts = model.geo.attributes.aPart;
  let count = 0;
  for (let i = 0; i < c.count; i++) if (parts.getX(i) === part && Math.abs(c.getX(i) - expected.r) < 1e-6 && Math.abs(c.getY(i) - expected.g) < 1e-6 && Math.abs(c.getZ(i) - expected.b) < 1e-6) count++;
  return count;
}
let checked = 0;
for (const [map, keys] of Object.entries(targets)) {
  loadAnimals((await import(`../js/data/animals-${map}.js`)).default);
  for (const key of keys) {
    const def = ANIMAL[key], adults = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, juvenile: false }));
    const males = adults.filter(a => isMaleVariant(def, a)), females = adults.filter(a => !isMaleVariant(def, a));
    assert(males.length > 0 && females.length > 0, `${map}/${key}: both adult appearances occur`);
    const male = drawDef(def, males[0]);
    assert.equal(drawDef(def, { ...males[0] }), male, 'An adult keeps the same cached variant after reloading its identity');
    assert.equal(drawDef(def, females[0]), def);
    for (const adult of adults) {
      const juvenile = { ...adult, juvenile: true };
      assert.equal(isMaleVariant(def, juvenile), false);
      const young = drawDef(def, juvenile);
      assert.equal(young, def, `${map}/${key}: all juveniles use the unadorned model`);
      assert(!young.sprite.antlers && !young.sprite.mane && !young.sprite.lyre && !young.sprite.fancy && !young.sprite.collar);
      assert.equal(drawDef(def, { ...adult, age: 0 }), def, `${map}/${key}: immature animals lack adult traits even without a juvenile flag`);
    }
    const baseModel = buildSpecies(def), maleModel = buildSpecies(male);
    for (const model of [baseModel, maleModel]) for (const attr of Object.values(model.geo.attributes)) {
      assert([...attr.array].every(Number.isFinite), `${map}/${key}: finite model attributes`);
    }
    const baseHead = bounds(baseModel, 8), maleHead = bounds(maleModel, 8);
    const baseBody = bounds(baseModel, 0).getSize(new Vector3()), maleBody = bounds(maleModel, 0).getSize(new Vector3());
    if (def.sprite.kind === 'duck' && maleModel.motion.birdSkin) {
      // (a sculpted duck: one body, its plumage painted per pixel, so the sexes are told apart in the coat's own code and by the drake's curls or crest)
      const [hen, drake] = [baseModel, maleModel].map(m => m.motion.birdSkin.coat(hex => hex, () => '')); // (its GLSL, with the colours left as hex)
      const green = coat => [...coat.matchAll(/#(..)(..)(..)/g)].some(m => { const [r, g, b] = m.slice(1).map(h => parseInt(h, 16)); return g > r * 1.5 && g > b * 1.2; });
      const curls = model => [...model.geo.index.array].filter(i => Math.abs(Math.abs(model.geo.attributes.aBird.getZ(i)) - 6) < 0.05).length;
      assert(green(drake) && !green(hen), `${map}/${key}: only the drake's coat has a green head`);
      for (const coat of [hen, drake]) assert(/duckWing\(/.test(coat), `${map}/${key}: both wings retain their coloured speculum`);
      if (key === 'woodduck') {
        assert(/float tear /.test(hen) && !/float tear /.test(drake), 'Only the wood duck hen has a white teardrop round the eye');
        assert(/henSpot\(/.test(hen) && !/henSpot\(/.test(drake), 'Only the wood duck hen is spotted');
        for (const mark of [/float crown /, / nape = /, /float bar /, / fleck = /]) assert(mark.test(drake) && !mark.test(hen), `Only the wood duck drake has the mark ${mark}`);
        const iris = coat => { const [, r, g, b] = coat.match(/return duckEye\(coat, q, #(..)(..)(..)/).map(h => parseInt(h, 16)); return r > 120 && r > g * 2.5 && r > b * 2.5; };
        assert(iris(drake) && !iris(hen), 'Only the wood duck drake has red eyes');
        // (the crest: the head behind the eye, clear of the neck below it)
        const eyeY = maleModel.motion.eyeSpot[1], crest = m => bounds(m, 8, eyeY * 0.75).min.x;
        assert(crest(maleModel) < crest(baseModel) - def.sprite.size * 0.02, 'Wood duck drake has a longer swept crest');
      } else {
        assert(/float ring/.test(drake) && !/float ring/.test(hen), `${map}/${key}: only the drake has a neck ring`);
        assert(/henScale\(/.test(hen) && !/henScale\(/.test(drake), `${map}/${key}: only the hen is mottled`);
        assert(curls(maleModel) > 0 && curls(baseModel) === 0, `${map}/${key}: only the drake has curled tail feathers`);
      }
    } else if (def.sprite.birdSculpt && male.sprite.gorget) { // (a sculpted hummingbird: one body, its two coats drawn per pixel)
      const [hen, cock] = [baseModel, maleModel].map(m => m.motion.birdSkin.coat(hex => hex, () => ''));
      assert(/birdFace \+/.test(cock) && !/birdFace \+/.test(hen), `${map}/${key}: only the adult male's throat shines`);
      assert(/fleck = /.test(hen) && !/fleck = /.test(cock), `${map}/${key}: only the female's throat is flecked`);
    } else if (def.sprite.kind === 'duck') {
      assert(colorCount(maleModel, 8, male.sprite.head) > 20, `${map}/${key}: drake has its green head`);
      assert.equal(colorCount(baseModel, 8, male.sprite.head), 0, `${map}/${key}: hen lacks drake plumage`);
      for (const model of [baseModel, maleModel]) for (const part of [6,7]) assert(colorCount(model, part, def.sprite.speculum) > 0, `${map}/${key}: both wings retain their coloured speculum`);
      // (the hen's mottling is drawn per pixel: her body carries the mottled coat, the drake's doesn't)
      const mottledBody = model => { const k = (model.motion.coats || []).findIndex(c => c.kind === 'mottled') + 1, coat = model.geo.attributes.aCoat, parts = model.geo.attributes.aPart;
        let n = 0; if (k) for (let i = 0; i < parts.count; i++) if (parts.getX(i) === 0 && Math.round(coat.getW(i)) === k) n++; return n; };
      assert(mottledBody(baseModel) > 100, `${map}/${key}: hen has mottled feathers`);
      assert.equal(mottledBody(maleModel), 0, `${map}/${key}: drake is not mottled`);
      if (key === 'woodduck') {
        assert(colorCount(baseModel, 8, '#e4dfd3') > 20, 'Wood duck hen has a white eye patch');
        assert.equal(colorCount(maleModel, 8, '#e4dfd3'), 0, 'Wood duck drake uses stripes instead of the hen eye patch');
        // (the crest: the head part above the eyes, as the neck below reaches back into the breast)
        const eyeY = maleModel.motion.eyeSpot[1], crest = m => bounds(m, 8, eyeY).min.x;
        assert(crest(maleModel) < crest(baseModel) - def.sprite.size * 0.02, 'Wood duck drake has a longer swept crest');
        assert(colorCount(maleModel, 8, male.sprite.eye) > 0, 'Wood duck drake has red eyes');
      } else {
        assert(colorCount(maleModel, 8, '#f4efde') > 20, 'Mallard drake has a white neck collar');
        assert.equal(colorCount(baseModel, 8, '#f4efde'), 0, 'Mallard hen has no drake collar');
        assert(colorCount(maleModel, 5, '#252a24') > 0, 'Mallard drake has curled dark tail feathers');
      }
    } else if (['songbird', 'hummer', 'ostrich'].includes(def.sprite.kind)) {
      assert.notDeepEqual(baseModel.geo.attributes.color.array, maleModel.geo.attributes.color.array, `${map}/${key}: drawn plumage differs`);
      assert(colorCount(maleModel, 8, male.sprite.head) > 0, `${map}/${key}: adult male head palette reaches the mesh`);
      assert(colorCount(baseModel, 8, def.sprite.head) > 0, `${map}/${key}: female head palette reaches the mesh`);
      if (male.sprite.gorget) {
        assert(colorCount(maleModel, 8, male.sprite.gorget) > 0, 'Adult male throat patch is rendered');
        assert.equal(colorCount(baseModel, 8, male.sprite.gorget), 0, 'Females and juveniles lack the male throat patch');
      }
      if (key === 'goldfinch') {
        assert(colorCount(maleModel, 8, male.sprite.cap) > 0, 'Breeding male has a black cap rather than a wholly black head');
        for (const adult of [males[0], females[0]]) {
          const summer = drawDef(def, adult, 6), winter = drawDef(def, adult, 0);
          assert.equal(drawDef(def, adult, 6), summer, 'Summer appearance is cached');
          assert.equal(drawDef(def, { ...adult }, 11), winter, 'Winter appearance is stable after identity reload');
          assert.equal(winter.sprite.cap, null, 'Winter birds lack the breeding cap');
          const winterModel = buildSpecies(winter);
          assert.equal(colorCount(winterModel, 8, male.sprite.cap), 0, 'Winter mesh removes the black cap');
          assert(colorCount(winterModel, 8, def.sprite.winter.head) > 0, 'Winter head palette is rendered');
          winterModel.geo.dispose();
          for (let month = 0; month < 12; month++) assert.equal(drawDef(def, adult, month), def.sprite.breedingPlumage.includes(month) ? summer : winter);
        }
      }
      if (key === 'ostrich') for (const part of [6, 7]) {
        assert(colorCount(maleModel, part, '#f2f0ea') > 0, 'Male ostrich has white flight feathers');
        assert.equal(colorCount(baseModel, part, '#f2f0ea'), 0, 'Female ostrich retains brown wing feathers');
      }
    } else if (key === 'impala') {
      assert(maleBody.x > baseBody.x && maleBody.z > baseBody.z, 'Impala ram is slightly larger');
      const bare = buildSpecies({ ...male, sprite: { ...male.sprite, lyre: false } });
      const bareHead = bounds(bare, 8);
      assert(maleHead.max.y > bareHead.max.y + male.sprite.h * 0.5, 'Impala ram horns rise above the ears');
      assert(maleHead.min.z < bareHead.min.z && maleHead.max.z > bareHead.max.z, 'Impala has horns on both sides');
      assert(Math.abs(maleHead.min.z + maleHead.max.z) < male.sprite.h * 0.002, 'Impala horns form a symmetric lyre');
      assert.equal(colorCount(baseModel, 8, '#25211c'), 0, 'Impala female has no horn geometry');
      bare.geo.dispose();
    } else if (key === 'lion') {
      assert(maleBody.x > baseBody.x && maleBody.z > baseBody.z, `${map}/${key}: males are visibly larger`);
      assert(maleHead.getSize(new Vector3()).z > baseHead.getSize(new Vector3()).z * 1.4, 'The male mane widens the head silhouette');
      const coat = new Color(male.sprite.color), maneVertices = [];
      const p = maleModel.geo.attributes.position, c = maleModel.geo.attributes.color, parts = maleModel.geo.attributes.aPart;
      // The warm brown mane differs from the neutral dark mouth/whisker markings.
      for (let i = 0; i < p.count; i++) if (parts.getX(i) === 8 && c.getX(i) > 0.05 && c.getX(i) > c.getY(i) * 2 && c.getX(i) < coat.r * 0.7 && c.getY(i) < coat.g * 0.8) maneVertices.push(p.getX(i));
      assert(maneVertices.length > 100, 'The male has a substantial dark mane');
      assert(Math.max(...maneVertices) < male.sprite.len * 0.5 + male.sprite.h * 0.2, 'The mane frames the back of the head without covering the face');
      // Both sexes keep the dark tuft, including the maneless base model.
      for (const model of [baseModel, maleModel]) {
        const colors = model.geo.attributes.color, parts = model.geo.attributes.aPart;
        const body = model.geo.attributes.position, tail = bounds(model, 5);
        const tipColors = new Set();
        for (let i = 0; i < colors.count; i++) if (parts.getX(i) === 5 && body.getX(i) < tail.min.x + def.sprite.h * 0.25) {
          tipColors.add([colors.getX(i), colors.getY(i), colors.getZ(i)].map(c => c.toFixed(4)).join(','));
        }
        assert(tipColors.size > 1, 'The lion tail has a contrasting tuft');
      }
    } else {
      assert(maleBody.x > baseBody.x && maleBody.z > baseBody.z, `${map}/${key}: males are visibly larger`);
      // Compare against the same male body without its antlers, isolating the rack from size changes.
      const bare = buildSpecies({ ...male, sprite: { ...male.sprite, ...((male.sprite.elkSculpt || male.sprite.blacktail) ? { antlerGrow: 0 } : { antlers: false }) } });
      assert(maleHead.max.y > bounds(bare, 8).max.y + male.sprite.h * 0.35, `${map}/${key}: rack rises above the ears`);
      // Low-poly cylinders have slightly different extrema after mirrored rotations.
      // The sculpt is reduced independently on each side. Allow 2 mm
      // between its outermost tips, with the same bilateral reach check.
      const tolerance = maleModel.motion.elk ? maleModel.motion.elk.unit * .002 : male.sprite.h * .002;
      assert(Math.abs(maleHead.min.z + maleHead.max.z) < tolerance, `${map}/${key}: both antlers form a symmetric rack`);
      assert(maleHead.min.z < bounds(bare, 8).min.z && maleHead.max.z > bounds(bare, 8).max.z, `${map}/${key}: antlers extend on both sides of the head`);
      bare.geo.dispose();
    }
    baseModel.geo.dispose(); maleModel.geo.dispose(); checked++;
  }
}
console.log(`${checked} adult splits passed: stable identity, juvenile exclusions, paired horns/antlers, bird plumage including winter goldfinches, and valid geometry.`);
