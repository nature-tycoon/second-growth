"""Install preview code strictly below the ignored packet, never in game sources."""
from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[2]
lab=root/'tools/release-output/wildlife/pnw/otter/lab'
animals=Path('js/render3d/animals')
assert lab.resolve().is_relative_to(root/'tools/release-output') and not (lab/animals).is_symlink()
def dest(rel):
    path=lab/rel
    if path.resolve()!=path or not path.is_relative_to(lab):
        raise ValueError('Expected an isolated copy, not a linked game file')
    return path
shutil.copy(Path(__file__).with_name('ripple.js'),dest(animals/'ripple.js'))
def patch(rel,edits):
    s=(root/rel).read_text()
    for a,b in edits:
        assert a in s,a
        s=s.replace(a,b,1)
    dest(rel).write_text(s)
patch('js/data/animals-pnw.js',[("kind: 'otter',","kind: 'otter', ripple: true,")])
patch(animals/'animal-model.js',[('const OWN_QUADRUPED = {',"""import {ripple} from './ripple.js';
const OWN_QUADRUPED = {
  otter: s=>s.ripple && ripple,""")])
patch(animals/'animal-material.js',[('import { applyBeaverCoat }',"""import {rippleMap} from './ripple.js';
import { applyBeaverCoat }"""),('if (geo?.userData.beaverLevel)',"""if(geo?.userData.ripple) rippleMap(mat,geo);
  if (geo?.userData.beaverLevel)"""),('attribute float aPart;',"${motion.ripple ? 'attribute vec3 aFold;' : ''} attribute float aPart;"),('animatePart(faunaPosition, objectNormal);',"""animatePart(faunaPosition, objectNormal);
        ${motion.ripple ? `float reachOtter=clamp(aAnim.w>1.5?aAnim.w-3.0:aAnim.w,0.,1.);
        if(reachOtter>0.) faunaPosition=mix(position,aFold,reachOtter);` : ''}"""),('fauna:${motion.cougarSkin',"""fauna:${motion.ripple?'ripple:':''}${motion.cougarSkin""")])
patch(animals/'animal-pools.js',[('this.levelReady ? undefined','this.motion.ripple || this.levelReady ? undefined'),('if (this.levelReady) {','if (this.levelReady || this.motion.ripple) {'),("if (!this.levelReady('Far'))","if (this.levelReady && !this.levelReady('Far'))")])
