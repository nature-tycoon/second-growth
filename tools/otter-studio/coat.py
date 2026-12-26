import numpy as np
from PIL import Image
from pose import D,ramp
from functools import lru_cache
@lru_cache(None)
def sample(x,y):
    with Image.open(D/'side.png') as im:
        return np.median(np.asarray(im.crop((x-4,y-4,x+5,y+5)))[:,:,:3],axis=(0,1))
def paint(v):
    x,y,z=v.T
    a=abs(y)
    def mix(c,d,t):
        return c+(np.array(d)-c)*t[:,None]
    c=mix(sample(900,390),sample(800,300),ramp(50,480,z)*.7)
    c=mix(c,sample(650,612),ramp(255,42,z)*.7)
    # Soft ventral boundary turns up along cheek and under the whisker pads.
    height=np.interp(x,[520,750,890,1040,1165,1225,1280,1335,1410,1460,1500,1545],
                     [40,208,258,227,219,308,410,500,520,507,495,500])
    mask=ramp(-13,14,height-z)*ramp(560,810,x)*np.maximum(ramp(108,58,a),ramp(1245,1345,x))
    mask*=np.maximum(ramp(139,194,z),ramp(35,8,a))
    c=mix(c,mix(sample(910,507),sample(1380,258),ramp(1020,1400,x)),mask)
    q=.72*(x-1465)-.694*(a-52)
    h=z-532+.13*q
    d=.694*(x-1465)+.72*(a-52)
    r=np.hypot(q/15,h/10)
    c=mix(c,[67,37,24],ramp(2.2,.95,r)*ramp(-22,-5,d)*.78)
    c=mix(c,[28,15,12],ramp(1.16,.94,r)*ramp(-13,-6,d))
    iris=np.hypot(q-1,h)
    c=mix(c,[129,74,36],ramp(9,7,iris)*ramp(-9,-4,d)*ramp(7,-7,h))
    c=mix(c,[21,13,11],ramp(6.5,5,iris)*ramp(-9,-4,d))
    c=mix(c,[255,238,208],ramp(2.7,1,np.hypot(q-3,h-4))*ramp(-8,-3,d))
    ear=np.hypot((x-1351)/16,(z-537)/19)
    c=mix(c,[64,32,20],ramp(1,.5,ear)*ramp(85,99,a))
    pad=np.hypot((x-1514)/37,(z-481)/22)
    c=mix(c,sample(1518,265),ramp(1.18,.85,pad))
    for i in range(3):
        for j in range(4):
            c=mix(c,[138,88,62],.75*ramp(1.55,.6,np.hypot(x-1488-8*j-3*i,z-489+6*i+j))*ramp(32,50,a))
    line=470-6*np.sin(a/43*np.pi)+.12*(x-1535)
    c=mix(c,[95,57,36],ramp(2.2,.45,abs(z-line))*ramp(1529,1536,x+.014*a*a))
    c=mix(c,[85,52,34],ramp(2,.5,a)*ramp(1531,1541,x)*ramp(468,472,z))
    nose=np.sqrt(((x-1540)/16)**2+(a/27)**2+((z-505)/15)**2)
    c=mix(c,mix(np.array([45,27,22]),[87,55,44],ramp(489,520,z)),ramp(1.13,1.01,nose))
    c=mix(c,[22,11,9],ramp(1.35,.8,np.hypot((a-16)/6,(z-501)/4))*ramp(1537,1546,x))
    return np.clip(c,0,255).astype('uint8')
if __name__=='__main__':
    v=np.load(D/'form.npz')['v']
    np.save(D/'color.npy',paint(v))
