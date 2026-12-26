"""Apply only to an isolated copy. Keep the approved elk module as the shared decoder."""
from form import out,root
lab=out/'sculpt'
path='js/data/animals-pnw.js'
(lab/path).write_text((root/path).read_text().replace("slender: true, len: 34, h: 16, leg: 16, color: '#8a6a48'", "slender: true, elkSculpt: true, blacktail: true, len: 34, h: 16, leg: 16, color: '#8a6a48'"))
path='js/render3d/animals/elk.js'
s=(root/path).read_text().replace('const requests =',"""import blacktail from '../../../assets/elk/blacktail.js';
Object.assign(models,blacktail);
const requests =""")
s=s.replace("const male = stage !== 'cow', q = unit * .002;", """const deer=stage.startsWith('bt'), male=!stage.endsWith('cow'), q=unit*(deer?.0014:.002);""")
s=s.replace("stage==='hard'","stage.endsWith('hard')").replace('(male?280:349)','(deer?381:male?280:349)').replace('(male?662:779)','(deer?746:male?662:779)').replace('(male?53:60)','(deer?49:male?53:60)').replace('(male?361:430)','(deer?474:male?361:430)').replace('(male?641:750)','(deer?711:male?641:750)').replace('(male?-440:-454)','(deer?-280:male?-440:-454)').replace('(male?525:567)','(deer?555:male?525:567)')
s=s.replace('const stage=elkStage(def.sprite), male=stage!==\'cow\';',"""const deer=def.sprite.blacktail, stage=(deer?'bt':'')+elkStage(def.sprite), male=!stage.endsWith('cow');""").replace("const rig=palette(","const rig=deer?palette(stage,male?40:37):palette(").replace('q=rig.unit*.002','q=rig.unit*(deer?.0014:.002)').replace('eye=(male?', 'eye=(deer?[474,711,male?55:51]:male?').replace('nose=(male?', 'nose=(deer?[568,662,0]:male?')
(lab/path).write_text(s)
import runpy; runpy.run_path(str(root/'tools/deer-studio/motion.py'))
for file,old,new in [
 ('js/data/animals-pnw.js','elkSculpt: true, blacktail: true','blacktail: true'),
 ('js/render3d/animals/animal-model.js','if (s.elkSculpt)','if (s.elkSculpt || s.blacktail)'),
 ('tools/animal-closeup-review.html','close && def.sprite.elkSculpt','close && (def.sprite.elkSculpt || def.sprite.blacktail)'),
 ('js/render3d/actors.js','{ elk: 1.29','{ mule: 1.1, elk: 1.29'),
 ('js/render3d/actors.js','def.sprite.elkSculpt ? 0.012','(def.sprite.elkSculpt || def.sprite.blacktail) ? 0.012')]:
    target=lab/file
    target.write_text(target.read_text().replace(old,new))
