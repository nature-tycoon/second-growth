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
    if run:
        # Each end stays just low enough for its planted legs to land nearly straight, then rises while they
        # swing, so the trunk rocks nose up over the hind hooves and nose down over the fore ones. The neck
        # gives back most of the rocking so the head stays level.
        def rise(at,half):
            d=(phase-at+.5)%1-.5
            return np.cos(np.pi*d/half/2)**2 if abs(d)<half else 0
        hop=.014*(rise(.31,.11)+rise(.80,.11))
        shoulder=-.041+.062*rise(.065,.325)+.006*rise(.565,.1)+hop
        rump=-.036+.052*rise(.545,.315)-.012*rise(.045,.18)+hop
        x0,x1=bind[3][0],bind[9][0]
        pitch=np.arcsin((shoulder-rump)/(x1-x0))
        bounce=rump+(shoulder-rump)*(bind[0][0]-x0)/(x1-x0)
        neck=-.045+.25*pitch-.05*np.cos(2*np.pi*(phase-.57))
        skull=.2*pitch
    else:
        bounce=np.sin(4*np.pi*phase)*.012
        pitch=neck=skull=0
    def spin(angle,v):
        a,b=np.cos(angle),np.sin(angle)
        return np.array([a*v[0]-b*v[1],b*v[0]+a*v[1]])
    center=bind[0]
    def body(v):return center+[0,bounce]+spin(pitch,v-center)
    joint(0,pitch,[0,bounce])
    root=body(bind[1]) if run else bind[1]+[0,bounce*.6]
    joint(1,neck,root-bind[1])
    poll=root+spin(neck,bind[2]-bind[1])
    joint(2,skull,poll-bind[2])
    joint(15,skull,poll+spin(skull,bind[15]-bind[2])-bind[15])
    for i,offset in enumerate([.0,.14,.49,.61] if run else [.0,.5,.24,.74]):
        t=(phase+offset)%1
        stance=.23 if run else .62
        stride=RUN_STRIDE if run else .96
        swing=max(0,(t-stance)/(1-stance))
        reach=(.5*stance-t+swing*swing*(3-2*swing))*stride
        lift=((.16 if i>=2 else .185) if run else .091)*np.sin(np.pi*swing)**2
        j=3+i*3
        hip,knee,ankle=bind[j:j+3]
        base=body(hip)
        target=ankle+[reach,lift]
        # Two-link chain. The hock points back, the carpus forward.
        delta=target-base
        length=np.linalg.norm(delta)
        a,b=np.linalg.norm(hip-knee),np.linalg.norm(knee-ankle)
        # An airborne leg can trail or reach no further than its bones. A planted one must already fit.
        if run and length>.975*(a+b):
            assert swing>0,f'planted leg {i} overstretched at {phase}: {length/(a+b):.3f}'
            limit=(a+b)*(.975+.02*(1-np.exp(-(length/(a+b)-.975)/.02)))
            delta=delta*limit/length
            target,length=base+delta,limit
            reach,lift=target-ankle
        along=(a*a-b*b+length**2)/(2*length)
        radius=np.sqrt(max(0,a*a-along**2))
        middle=base+(along*delta+(1 if i>=2 else -1)*radius*np.array([-delta[1],delta[0]]))/length
        def angle(v):return np.arctan2(v[1],v[0])
        joint(j,angle(middle-base)-angle(knee-hip),base-hip)
        joint(j+1,angle(target-middle)-angle(ankle-knee),middle-knee)
        joint(j+2,-(.75 if run else .4)*np.sin(np.pi*swing)**2,[reach,lift])
    return row
frames=np.array([frame(i/80,r) for r in [False,True] for i in range(81)])
rig=dict(runStride=RUN_STRIDE,bind=bind.tolist(),frames=encode(np.rint(frames*10000).astype('<i2')))
stages=['cow','hard','bare','v1','v2','v3']
(dest/'blacktail.js').write_text(''.join(f"import {s} from './bt{s}-Usual.js';\n" for s in stages)+
    'const rig='+json.dumps(rig)+';\nexport default {'+','.join(f'bt{s}:{{Usual:{s},rig}}' for s in stages)+'};\n')
