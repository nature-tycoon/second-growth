from pathlib import Path
import numpy as np,sys
D=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/otter'
sys.path.insert(0,str(D.parents[3]))
from wildlife_drink import ramp,reach,crouch,audit,lock
def fit(v,e):
    x,y,z=v.T
    a=abs(y)
    fore=ramp(850,1010,x)
    limb=(1-fore)*ramp(340,135,z)*ramp(470,580,x)*ramp(1320,1235,x)*np.maximum(ramp(49,112,a),ramp(218,129,z))
    w=dict(neck=ramp(720,1240,x),head=ramp(1120,1330,x),hock=ramp(47,143,z),knee=ramp(100,246,z),
        elbow=ramp(91,273,z),front=fore,lift=ramp(46,145,z),limb=limb,smooth=limb*(1-limb)*3)
    arcs=dict(body=(660,230,0,0,0),neck=(1160,310,75,-146,-61),
        head=(1360,493,132,reach((1360,493),(1541,473),-52,0),-52),
        forearm=(1130,51,0,0,32),upper=(1160,288,33,-111,-48),
        foot=(645,45,0,0,0),shin=(643,57,-18,-7,6),thigh=(710,270,-5,-8,10))
    pose=crouch(v,e,arcs,w,limb*fore*24*ramp(0,55,a),0)
    lip=(x>1500)
    dz=pose(1)[lip,2].min()
    A=arcs['head']
    arcs['head']=(*A[:3],A[3]-dz,A[4])
    def sample(t):
        b=pose(t)
        # Compress the short forelimb under load and flex the elbow back.
        wfront=ramp(870,1030,x)*ramp(1400,1240,x+.47*z)*ramp(355,135,z)
        bend=ramp(36,182,z)*ramp(295,160,z)
        leg=v.copy()
        leg[:,2]-=t*np.maximum(z-38,0)*.50
        leg[:,0]+=t*(-36*bend+67*ramp(160,340,z))
        leg[:,1]+=t*26*bend*np.clip(y/70,-1,1)
        return b+(leg-b)*wfront[:,None]
    return sample
def test(v,f,create=False,long=False):
    import trimesh
    e=trimesh.Trimesh(v,f,process=False).edges_unique
    pose=fit(v,e)
    x,y,z=v.T
    def near(i,j,k,r=19):
        return (x-i)**2+(y-j)**2+(z-k)**2<r*r
    masks=dict(skull=x>1370,lip=(x>1500),chest=near(1100,0,174,36),
        left=near(1072,85,179,30),right=near(1072,-85,179,30),nape=near(1250,0,514),throat=near(1260,0,232,32))
    for name in ['lf','rf','lh','rh']:
        masks[name]=(z<10)&((y>0) if name[0]=='l' else (y<0))&((x>965) if name[1]=='f' else (x>500)&(x<800))
    frames=[pose(i/6) for i in range(7)]
    if long:
        from stance import stance
        frames=[stance(v,b,i/6) for i,b in enumerate(frames)]
        v=frames[0]
    from PIL import Image,ImageDraw
    im=Image.new('RGB',(760,945),'#dedad4')
    for i,b in enumerate(frames[::3]):
        draw=ImageDraw.Draw(im)
        draw.point(list(zip((b[:,0]+(330 if long else 0))*(.39 if long else .46),(i+1)*315-10-b[:,2]*(.39 if long else .46))),fill='#544a42')
    im.save(D/'clay.png')
    tracks=audit(v,frames+frames[-2::-1],e,masks,water=0,contact=[6],tolerance=.05,edge_limit=4,resolution=.5)
    path=D/('long.npy' if long else 'lock.npy')
    if create or path.exists(): lock(path,tracks,6,create=create)
    elif __name__!='__main__': raise FileNotFoundError('Review clay and create '+str(path)+' before export')
if __name__=='__main__':
    data=np.load(D/'form.npz')
    test(data['v'],data['f'],'lock' in sys.argv,'long' in sys.argv)
