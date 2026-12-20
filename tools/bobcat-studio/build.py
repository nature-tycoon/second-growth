"""Adult Lynx rufus. Coordinates in the 390-wide design sheet, Y down, Z lateral."""
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import fast_simplification, trimesh, sys
out=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/bobcat'
step=.4
origin=np.array([66,0,0])
def sculpt():
    V=np.full((680,520,111),60,dtype='f')
    def add(bounds,fn,k,cut=False):
        lo,hi=np.array(bounds).T
        a,b=np.clip(np.array([(lo-origin)/step,(hi-origin)/step+1]).astype(int),0,V.shape)
        slices=tuple(slice(i,j) for i,j in zip(a,b))
        xyz=[(np.arange(i,j,dtype='f')*step+o).reshape(tuple(-1 if n==m else 1 for n in range(3))) for m,(i,j,o) in enumerate(zip(a,b,origin))]
        v=V[slices]
        d=fn(*xyz)
        if cut: v*=-1
        v[:]=np.minimum(v,d)-np.maximum(k-abs(v-d),0)**2/(4*k)
        if cut: v*=-1
    def oval(c,r,k,rot=0,yaw=0,cut=False):
        # Local horizontal axis pitched down, then swept toward the cheek.
        p,q=np.cos(rot),np.sin(rot)
        u,w=np.cos(yaw),np.sin(yaw)
        def f(x,y,z):
            x,y,z=x-c[0],y-c[1],z-c[2]
            h=u*x+w*z
            return (np.sqrt(((p*h+q*y)/r[0])**2+((p*y-q*h)/r[1])**2+((u*z-w*x)/r[2])**2)-1)*min(r)
        m=max(r)+k+3
        add([(t-m,t+m) for t in c],f,k,cut)
    def loft(rows,k,vertical=False):
        # station, sagittal center, half depth, lateral center, half breadth
        t,h,r,l,s=np.array(rows).T
        curve=PchipInterpolator(t,np.array([h,r,l,s]).T)
        def f(x,y,z):
            if vertical:x,y=y,x
            mid,d,side,b=np.moveaxis(curve(np.clip(x,t[0],t[-1])).astype('f'),-1,0)
            end=np.maximum(0,np.maximum(t[0]-x,x-t[-1]))
            return (np.sqrt(((y-mid)/d)**2+((z-side)/b)**2+(end/np.minimum(d,b))**2)-1)*np.minimum(d,b)
        pad=k+5
        box=[(min(t)-pad,max(t)+pad),(min(h-r)-pad,max(h+r)+pad),(min(l-s)-pad,max(l+s)+pad)]
        add([box[1],box[0],box[2]] if vertical else box,f,k)
    loft([(96,80,2,0,2),(102,80,19,0,15),(119,77,30,0,26),(144,74,32,0,30),(171,80,31,0,26),(197,90,34,0,29),(222,92,35,0,31),(246,87,37,0,30),(266,83,30,0,23),(276,80,15,0,14),(279,77,2,0,2)],6)
    loft([(227,83,23,0,23),(250,76,27,0,26),(268,66,29.8,0,24),(283,55,26,0,22),(299,48,17,0,17)],9)
    loft([(75,65,2,0,2),(79,66,10,0,10),(86,68,15,0,13),(95,72,11,0,10),(107,76,10,0,9),(117,76,8,0,8)],4)
    # Pelvis to stifle, backward sweep to the hock, then metatarsus.
    loft([(51,135,5,15,5),(64,132,24,15,15),(87,127,29,16,19),(107,123,26,17,16),(123,116,21,17,13),(144,95,15,17,11),(153,89,11,17,10),(170,89,10,17,9),(187,92,10,17,9),(195,94,6,17,7)],8,True)
    loft([(60,245,9,14,7),(83,242,23,16,17),(105,236,20,17,15),(124,230,16,17,13),(147,231,12,17,10),(168,234,11,17,9),(186,238,10,17,9),(194,241,7,17,7)],8,True)
    for x in (93,239):
        oval((x+2,193,17),(13,9.5,11),4)
        for i in range(4):
            oval((x+11-(2 if i in (0,3) else 0),195,9.2+i*5.2),(9,7.5,3.4),1.35,.24)
    # Cranial dome, malar plane, mandibular curve and staggered ruff locks.
    oval((296,44,0),(25,21,24),5)
    oval((304,52,0),(17,14,20),4)
    for x,y,z,h,w in [(299,50,24,18,6),(295,57,22,18,6),(291,64,16,17,6)]:
        loft([(y-13,x+2,5,z-6,4),(y-4,x,12,z-3,w+2),(y+5,x-4,10,z+1,w),(y+h-5,x-8,5,z+3,3),(y+h,x-8,.65,z+2,.7)],2.1,True)
    # Forward-facing pinna bowl with a fine terminal brush.
    loft([(6,293,.5,26,.45),(13,292,2,24,2),(17,291,3,23,4),(25,289,5.2,20,8),(34,287,7,18,10),(41,285,5,16,7)],2,True)
    oval((294,25,20),(4.7,11,6.3),1,-.19,.32,True)
    oval((314,63,0),(9.4,11,9),3,.24)
    oval((316,53,0),(14,6,6),3,.72)
    oval((319,61.35,5.1),(9,6.35,6.4),1.65,.19)
    oval((327,59,0),(3.1,3.3,4.8),.85,.35)
    oval((329.5,59.3,2.75),(1.3,.82,1.12),.36,-.3,.4,True)
    # The pads meet high under the nose, then curl back above the chin.
    def lip(x,y,z):
        line=65.1+.43*z-.036*z*z+.1*(x-325)
        return (np.sqrt(((x-326)/4.6)**2+((y-line)/.68)**2+((z-4)/5.8)**2)-1)*.53
    add([(319,331),(62,70),(0,12)],lip,.38,True)
    # Orbital rim, inset almond and convex cornea are part of the same field.
    oval((315,41.6,11),(5.4,3.85,10),2,-.18,.52)
    oval((320.1,46.5,10),(5.05,3.75,7.2),.9,0,.53,True)
    oval((315.7,46.5,10),(3.55,2.95,5.35),.62,0,.53)
    V[:]=np.maximum(V,(np.arange(V.shape[1])*step-202)[None,:,None])
    verts,faces,*_=marching_cubes(np.concatenate([V[:,:,1:][:,:,::-1],V],2),0,allow_degenerate=False)
    m=trimesh.Trimesh(verts*step+origin-[0,0,110*step],faces)
    m.fix_normals()
    print(m.bounds,m.body_count,m.is_volume,m.euler_number,flush=True)
    assert m.is_volume and m.body_count==1
    return m

def reduce(m,limit):
    v=m.vertices.copy()
    v[:,0]+=2*np.maximum(v[:,0]-275,0)
    for agg in (7,6,8):
        p,f=fast_simplification.simplify(v,m.faces,target_count=limit-48,agg=agg)
        p[:,0]-=2/3*np.maximum(p[:,0]-275,0)
        low=trimesh.Trimesh(p,f)
        if low.is_volume and low.body_count==1 and len(f)<=limit:return low
    raise ValueError((limit,len(f),low.is_volume))
if __name__=='__main__':
    master=out/'master.ply'
    m=trimesh.load(master) if '--cached' in sys.argv else sculpt()
    m.export(master)
    print('master',len(m.faces),flush=True)
    for name,limit in zip(('Far','Usual','Close'),(4100,6900,18300)):
        low=reduce(m,limit)
        low.export(out/(name+'.ply'))
        print(name,len(low.faces),low.euler_number,flush=True)
