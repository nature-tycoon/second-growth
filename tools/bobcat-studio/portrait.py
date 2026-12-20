"""Prepare the original studio sculpt for Blender. Run with the coat.py environment."""
import numpy as np
import trimesh
from scipy.interpolate import RBFInterpolator
from coat import colour, out, ramp, mix


def smooth(a,b,t):
    return ramp(a,b,t).ravel()


def portrait(p):
    x,y,lateral=p.T
    z=abs(lateral)
    c,s=np.cos(.53),np.sin(.53)
    depth=c*(x-315.7)+s*(z-10)
    u=c*(z-10)-s*(x-315.7)+.83
    v=y-46.5+.14*u
    r=np.hypot(u/5,v/3.12)
    # Relax the heavy brow and pull the cornea back behind the lid.
    socket=smooth(-1,1,depth)*smooth(1.45,.64,r)
    shift=-.8*socket-.94*np.exp(-((y-42)/3)**2-((z-11)/8)**2)*smooth(311,317,x)
    shift*=smooth(1,5,z)
    seam=y-(65.1+.43*z-.036*z*z+.1*(x-325))
    pad=smooth(318,324,x)*smooth(11,7,z)
    chin=smooth(64,69,y)*smooth(309,322,x)*smooth(12,5,z)
    q=p.copy()
    q[:,0]+=shift*c+1.1*chin-.38*pad*np.exp(-(seam/.9)**2)
    q[:,1]+=.42*socket*v/3-3.2*chin*smooth(65,74,y)
    q[:,2]+=shift*s*np.sign(lateral)
    rgb=colour(p).astype(float)
    # Keep the lash taper from the portrait. Give the iris a warm lower
    # rim and one shared light direction across the two curved surfaces.
    aperture=smooth(1.05,.85,r)*smooth(-.1,1,depth)
    a=z-9.85
    b=y-46.42
    radius=np.hypot(a,b)
    iris=mix(np.array([121,70,31.]),np.array([242,183,96.]),ramp(-2,2,b))
    iris=mix(iris,[36,23,17],ramp(2.52,3.22,radius))
    iris=mix(iris,[13,11,12],ramp(2.07,1.57,radius))
    iris=mix(iris,[255,248,221],ramp(.84,.25,np.hypot(a*np.sign(lateral)+.72,b+1)))
    rgb=mix(rgb,iris,aperture[:,None])
    # Tie the philtrum to both corners. Suppress the duplicate painted
    # seam below the carved one, keeping the spotted whisker pads intact.
    lower=pad*smooth(-1,-.25,seam)*smooth(71,67,y)
    rgb=mix(rgb,[224,192,161],(.85*lower)[:,None])
    line=smooth(318,323,x)*smooth(11,7,z)*smooth(1.25,.45,abs(seam-.2))
    groove=smooth(324,327,x)*smooth(61,62,y)*smooth(66,65,y)*smooth(.62,.18,z)
    rgb=mix(rgb,[57,32,26],np.maximum(line,groove)[:,None])
    return q,rgb


def drink(p,t):
    # Interpolate the spine, elbow and wrist independently. Carry the
    # skull through a rigid arc so the jaw doesn't collapse during the dip.
    controls=np.array([
        [76,65,0,0],[127,50,0,4],[137,110,0,3],[165,80,-4,17],
        [200,59,-7,41],[198,119,-18,24],[235,54,-7,65],
        [242,86,-4,56],[227,121,-31,24],[230,148,-17,14],
        [235,175,0,0],[240,201,0,0],[260,201,0,0],
        [262,43,5,84],[270,68,-5,91],[266,98,-16,64],
        [281,75,-14,99],[280,44,8,103]],float)
    angle=.79*t
    rot=np.array([[np.cos(angle),np.sin(angle)],[-np.sin(angle),np.cos(angle)]])
    def skull(xy):
        return np.einsum("ij,jk->ik",xy-[300,49],rot-np.eye(2))+[-6*t,122*t]
    pins=np.array([[290,30],[285,60],[300,49],[315,72],[330,58],[292,10]])
    field=RBFInterpolator(np.vstack([controls[:,:2],pins]),
                          np.vstack([controls[:,2:]*t,skull(pins)]),smoothing=60)
    xy=p[:,:2]
    x,y=xy.T
    delta=field(xy)*smooth(131,195,x)[:,None]
    head=smooth(282,302,x)*smooth(115,73,y)
    delta=mix(delta,skull(xy),head[:,None])
    q=p.copy()
    q[:,:2]+=delta*smooth(188,163,y)[:,None]
    # Rotate the forearm cross-section with the bent limb. A simple
    # shear flattens the radius and ulna into a narrow strip near the wrist.
    arm=smooth(120,151,y)*smooth(177,151,y)*smooth(201,218,x)
    offset=11*np.tanh((x-233)/11)*arm*t
    q[:,0]+=.24*offset
    q[:,1]-=.36*offset
    # Ease the load through the rear knees as the sternum descends.
    rear=smooth(191,125,x)*smooth(163,95,y)*t
    q[:,1]+=10*rear
    q[:,0]+=6*rear*smooth(72,110,y)
    q[:,2]+=np.tanh(p[:,2]/12)*smooth(185,217,x)*smooth(90,130,y)*8*t*smooth(185,135,y)
    return q


def world(p):
    return ((p[:,[0,2,1]]-[200,0,202])*[.003,-.003,-.003]).astype('f')


if __name__=='__main__':
    m=trimesh.load(out/'master.ply',process=False)
    p=np.asarray(m.vertices)
    q,rgb=portrait(p)
    data=dict(original=world(p),face=world(q),faces=m.faces[:,::-1].astype('i'),
              coat=(rgb/255).astype('f'),previous=(colour(p)/255).astype('f'))
    for frame,t in [(13,.5),(25,1)]:
        pose=drink(q,t)
        print(frame,pose[q[:,0]>310,1].max())
        data['pose%d'%frame]=world(pose)
    np.savez(out/'portrait.npz',**data)
