"""Profile coordinates measured from side.png, heights from hoof plane."""
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import trimesh
root=Path(__file__).resolve().parents[2]
out=root/'tools/release-output/wildlife/pnw/deer'

def clay(buck):
    step=3.
    field=np.full((335,123,300),1000,'f')
    origin=np.array([-403,-183,-9])
    def section(rows,vertical=False,blend=20,ear=False):
        # station, lower and upper profile, lateral centre, half breadth
        rows=np.array(rows,float)
        lo,a,b,c,d=rows.T
        bounds=[[lo.min(),lo.max()],[-max(c+d),max(c+d)],[min(a),max(b)]]
        if vertical:bounds.reverse()
        box=tuple(slice(max(0,int((u-o-35)/step)),int((v-o+35)/step)) for (u,v),o in zip(bounds,origin))
        f=field[box]
        X,Y,Z=np.ogrid[tuple(slice(i) for i in f.shape)]
        x,y,z=[i*step+s.start*step+o for i,s,o in zip((X,Y,Z),box,origin)]
        if vertical:x,z=z,x
        u=np.clip(x,*lo[[0,-1]])
        bottom,top,side,width=PchipInterpolator(lo,rows[:,1:],axis=0)(u).transpose(3,0,1,2)
        r=(top-bottom)/2
        lateral=(abs(y)-side)/width
        mid=(top+bottom)/2
        if ear:mid=mid+12*lateral-17*np.exp(-3*lateral**2)*np.sin(np.pi*(u-721)/135)
        dist=(np.sqrt(((z-mid)/r)**2+lateral**2)-1)*np.minimum(width,r)
        dist=np.maximum(dist,abs(x-u)-.3)
        f[:]=np.minimum(f,dist)-np.maximum(blend-abs(f-dist),0)**2/(4*blend)
    section([(-314,463,489,0,17),(-290,398,541,0,71),(-230,380,597,0,107),(-155,396,614,0,114),(-82,365,607,0,109),(35,344,592,0,124),(145,350,592,0,114),(197,353,599,0,109),(253,365,592,0,91),(307,410,558,0,63),(330,460,510,0,25)])
    section([(416,142,304,0,57),(490,166,361,0,85),(560,205,406,0,80),(625,305,429,0,65),(685,342,452,0,55),(734,373,443,0,36)],True,55)
    section([(348,673,718,0,27),(385,650,755,0,51),(426,639,762,0,59),(468,634,749,0,55),(492,635,727,0,44),(516,635,701,0,31),(535,630,687,0,29),(552,636,678,0,24),(565,652,671,0,13),(569,659,666,0,5)],False,19)
    section([(721,366,405,36,16),(750,353,405,52,26),(793,346,393,81,36),(828,349,384,104,25),(854,355,366,120,6),(857,358,362,121,2)],True,8,True)
    for front in [True,False]:
        rows=([(345,141,237,65,39),(415,150,291,67,55),(484,177,291,64,49),(555,161,253,63,33),(578,161,219,60,18)] if front else
              [(258,-334,-261,69,25),(315,-284,-190,68,36),(385,-273,-115,66,60),(465,-307,-87,64,68),(536,-284,-99,56,59),(584,-241,-145,49,29)])
        j=205 if front else -272
        leg=[(0,j+7,j+55,66,19),(6,j+3,j+54,66,21),(27,j-7,j+35,66,20),(56,j-23,j+15,66,20),(95,j-24,j+10,66,15)]
        leg+=([(173,178,213,66,17),(231,164,221,66,22),(265,160,220,66,21)] if front else [(179,-314,-274,68,18),(225,-326,-270,68,23),(249,-334,-266,69,25)])
        section(leg+rows,True,24)
    section([(371,-356,-349,0,5),(398,-365,-323,0,28),(455,-363,-307,0,45),(510,-342,-295,0,47),(554,-301,-254,0,37),(578,-262,-224,0,18)],True,8)
    v,f,*_=marching_cubes(field,0,allow_degenerate=False)
    v=v*step+origin
    if buck:
        x,y,z=v.T
        neck=np.clip((x-170)/150,0,1)*np.clip((690-z)/80,0,1)
        v[:,1]*=1+.19*neck+.08*np.clip((z-272)/120,0,1)
        v[:,0]+=neck*np.tanh((x-320)/65)*13
        v[:,2]-=np.clip((480-z)/80,0,1)*np.clip((z-300)/60,0,1)*12
    m=trimesh.Trimesh(v,f)
    m.fix_normals()
    assert m.is_volume and m.body_count==1
    np.savez(out/('Buck.npz' if buck else 'Doe.npz'),v=m.vertices,f=m.faces)
    print(len(f),m.bounds)
if __name__=='__main__':
    for male in (False,True):clay(male)

def rack(stage):
    # Two dichotomous forks per side. Tips round in velvet, sharpen after shedding.
    scale={'bare':.09,'v1':.38,'v2':.71,'v3':1,'hard':1}[stage]
    beams=[[(423,27,739,14),(419,36,785,12),(399,76,824,11),(394,116,849,10),(433,149,876,9),(478,151,904,7),(498,143,958,2)],
           [(395,113,848,10),(358,133,883,9),(327,143,936,7),(317,133,991,2)],
           [(355,134,888,8),(368,148,936,6),(391,140,976,2)],
           [(434,149,876,8),(438,159,917,6),(429,153,964,2)],
           [(416,43,794,7),(443,39,813,5),(459,38,835,2)]]
    x,y,z=np.ogrid[280:540:2,0:205:2,720:1020:2]
    f=np.full((len(x),y.size,z.size),999.,'f')
    for branch in beams:
        if stage=='bare':branch=branch[:2]
        for a,b in zip(branch,branch[1:]):
            u,v,w,r=a
            dx,dy,dz,dr=np.subtract(b,a)
            t=np.clip(((x-u)*dx+(y-v)*dy+(z-w)*dz)/(dx*dx+dy*dy+dz*dz),0,1)
            d=np.sqrt((x-u-t*dx)**2+(y-v-t*dy)**2+(z-w-t*dz)**2)-r-dr*t-(0 if stage=='hard' else 2)
            f=np.minimum(f,d)-np.maximum(5-abs(f-d),0)**2/20
        if stage=='bare':break
    v,faces,*_=marching_cubes(f,0,allow_degenerate=False)
    v=v*2+[280,0,720]
    if stage=='bare':v[:,2]=743+(v[:,2]-739)*.55
    else:v=[423,27,739]+(v-[423,27,739])*[scale,.92*scale+.08,scale]
    m=trimesh.Trimesh(v,faces)
    m.fix_normals()
    other=m.copy()
    other.apply_scale([1,-1,1])
    pair=m+other
    np.savez(out/(stage+'.npz'),v=pair.vertices,f=pair.faces)
