"""River otter, dimensions in side plate pixels. X forward, Z up."""
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import trimesh, sys
D=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/otter'
def union(a,b,k):
    return np.minimum(a,b)-np.maximum(k-abs(a-b),0)**2/(4*k)
def surface(x,y,z,detail):
    y=abs(y)
    def loft(axis,rows,u,v):
        r=np.array(rows)
        a=np.clip(axis,r[0,0],r[-1,0])
        c,l,h,w=[PchipInterpolator(r[:,0],q)(a).astype('f') for q in r.T[1:]]
        return (np.sqrt(((v-c)/l)**2+((u-h)/w)**2)-1)*np.minimum(l,w)+abs(axis-a)
    # Top and underside from the side study, slimmer through the rib cage.
    profile=[(95,697,699,1),(112,681,718,20),(180,665,728,31),(280,644,732,45),(390,600,707,54),(480,516,661,68),(580,380,590,87),(685,300,561,110),(796,269,548,121),(900,273,546,119),(1060,305,571,115),(1140,294,567,116),(1200,271,551,108),(1250,229,520,99),(1300,190,454,92),(1350,163,372,92),(1387,159,324,99),(1425,164,305,96),(1455,174,301,82),(1475,182,301,70),(1494,199,299,59),(1512,211,294,51),(1528,219,282,41),(1541,230,268,27),(1546,245,248,2)]
    f=loft(x,[(i,744-(a+b)/2,(b-a)/2,0,w) for i,a,b,w in profile],y,z)
    for front in (False,True):
        if front:
            rows=[(8,1141,16,77,17),(36,1138,36,77,35),(83,1129,44,78,38),(171,1121,56,85,48),(229,1142,64,82,53),(307,1177,68,65,54),(373,1182,45,50,36),(402,1180,2,44,2)]
            t,p=1158,77
        else:
            rows=[(10,642,23,105,16),(52,639,43,105,35),(111,632,46,103,40),(167,658,64,99,53),(219,709,88,97,61),(297,731,99,87,68),(350,724,89,77,58),(412,735,50,60,35),(431,740,2,50,2)]
            t,p=667,105
        leg=loft(z,rows,y,x)
        def oval(a,b,c,l,w,h):
            return (np.sqrt(((x-a)/l)**2+((y-b)/w)**2+((z-c)/h)**2)-1)*min(l,w,h)
        leg=union(leg,oval(t,p,22,53,43,24),16)
        for j in range(-2,3):
            leg=union(leg,oval(t+40-4*j*j,p+17*j,17,31,11,19),5)
        f=union(f,leg,32 if front else 26)
    # Ear cup and rolled outer helix
    u=.75*(x-1346)+.66*(y-91)
    v=-.66*(x-1346)+.75*(y-91)
    f=union(f,oval(1346,91,537,20,22,26),7)
    f=-union(-f,(np.sqrt(((u-14)/16)**2+(v/14)**2+((z-537)/19)**2)-1)*14,3)
    # Paired mystacial pads, mandible and nasal leather
    f=union(f,oval(1511,24,481,33,32,21),7)
    f=union(f,oval(1497,0,461,31,38,18),5)
    f=union(f,oval(1540,0,505,16,27,15),3)
    if detail:
        f=-union(-f,oval(1552,16,501,7,6,4),1.6)
        f=-union(-f,oval(1544,0,482,3,1.2,12),1)
        line=470-6*np.sin(y/43*np.pi)+.12*(x-1535)
        f=-union(-f,np.hypot(z-line,np.maximum(0,1540-.010*y*y-x))-2.1,1.4)
        # Orbit recessed into the facial plane with a raised brow and covered lens
        q=.72*(x-1465)-.694*(y-52)
        d=.694*(x-1465)+.72*(y-52)
        h=z-532+.13*q
        f=f+10*np.exp(-(q/19)**2-(h/15)**2)-4*np.exp(-(q/21)**2-((h-16)/8)**2)
        lens=(np.sqrt((q/15)**2+((d+3)/11)**2+(h/12)**2)-1)*11
        f=union(f,np.maximum(lens,(np.hypot(q/16,h/10)-1)*11),1.3)
    return np.maximum(f,-z)
if __name__=='__main__':
    detail='final' in sys.argv
    step=2 if detail else 4
    x,y,z=[a.astype('f') for a in np.ogrid[88:1570:step,-180:182:step,-8:610:step]]
    grid=np.concatenate([surface(i,y,z,detail) for i in np.array_split(x,32)])
    v,f,*_=marching_cubes(grid,0,allow_degenerate=False)
    m=trimesh.Trimesh(v*step+[88,-180,-8],f)
    m.fix_normals()
    print(m,m.is_volume,m.euler_number)
    np.savez(D/'form.npz',v=m.vertices,f=m.faces)
