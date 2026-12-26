"""Deer bind landmarks and precomposed planar transforms for the herd shader."""
from bake import dest,unit,encode,np,json
bind=np.array([(0,451),(220,486),(444,697)]+[(-196,474),(-304,242),(-272,51)]*2+
              [(203,455),(193,233),(205,51)]*2+[(423,750)])*unit

# Keep the cycle faster than walking even at a 1.5x run. Export the same distance for the renderer.
RUN_STRIDE=1.32

def frame(phase,run):
    row=np.tile([1.,0.,0.,0.],(16,1))
    def joint(i,angle,delta):
        a,b=np.cos(angle),np.sin(angle)
        x,y=bind[i]
        row[i]=a,b,x*(1-a)+b*y+delta[0],y*(1-a)-b*x+delta[1]
    bounce=np.sin(2*np.pi*phase*(1 if run else 2))*(.049 if run else .012)
    for j in [0,1,2,15]:joint(j,0,[0,bounce*(.6 if j else 1)])
    for i,offset in enumerate([.0,.14,.49,.61] if run else [.0,.5,.24,.74]):
        t=(phase+offset)%1
        stance=.265 if run else .62
        stride=RUN_STRIDE if run else .96
        swing=max(0,(t-stance)/(1-stance))
        reach=(.5*stance-t+swing*swing*(3-2*swing))*stride
        lift=(.191 if run else .091)*np.sin(np.pi*swing)**2
        j=3+i*3
        hip,knee,ankle=bind[j:j+3]
        base=hip+[0,bounce]
        target=ankle+[reach,lift]
        # Two-link chain. The hock points back, the carpus forward.
        delta=target-base
        length=np.linalg.norm(delta)
        a,b=np.linalg.norm(hip-knee),np.linalg.norm(knee-ankle)
        along=(a*a-b*b+length**2)/(2*length)
        radius=np.sqrt(max(0,a*a-along**2))
        middle=base+(along*delta+(1 if i>=2 else -1)*radius*np.array([-delta[1],delta[0]]))/length
        def angle(v):return np.arctan2(v[1],v[0])
        joint(j,angle(middle-base)-angle(knee-hip),base-hip)
        joint(j+1,angle(target-middle)-angle(ankle-knee),middle-knee)
        joint(j+2,-.4*np.sin(np.pi*swing)**2,[reach,lift])
    return row
frames=np.array([frame(i/80,r) for r in [False,True] for i in range(81)])
rig=dict(runStride=RUN_STRIDE,bind=bind.tolist(),frames=encode(np.rint(frames*10000).astype('<i2')))
stages=['cow','hard','bare','v1','v2','v3']
(dest/'blacktail.js').write_text(''.join(f"import {s} from './bt{s}-Usual.js';\n" for s in stages)+
    'const rig='+json.dumps(rig)+';\nexport default {'+','.join(f'bt{s}:{{Usual:{s},rig}}' for s in stages)+'};\n')
