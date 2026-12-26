"""Castor canadensis. Sculpt in 1/3-scale side-image coordinates, y down."""
from pathlib import Path
import sys, json, base64, io
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import trimesh

tools = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(tools/'cougar-studio'))
from reduce_mesh import fast_simplification, texels, xatlas

packet = tools/'release-output/wildlife/pnw/beaver'
out = tools/'release-output/beaver-studio'
out.mkdir(parents=True, exist_ok=True)
limits = json.loads((packet/'budget.json').read_text())['caps']
portrait = np.array(Image.open(packet/'front.png').convert('RGB'))
assert portrait.shape == (941,1670,3)


def ramp(a,b,x):
    u = np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)


def union(a,b,k):
    return np.minimum(a,b)-np.maximum(0,k-abs(a-b))**2/(4*k)


def section(axis,h,z,rows):
    """Each section traces the top, underside, centre offset and half breadth."""
    table=np.array(rows)
    t=axis.clip(table[0,0],table[-1,0])
    top,base,offset,width=PchipInterpolator(table[:,0],table[:,1:])(t).astype('f').T
    top,base,offset,width=[v.reshape(t.shape) for v in (top,base,offset,width)]
    r=(base-top)*.5
    d=(np.hypot((h-top-r)/r,(z-offset)/width)-1)*np.minimum(r,width)
    return np.maximum(d,abs(axis-t)-1e4*(axis==t))


def lip(x,z):
    return 144.4 + 1.1*ramp(0,9,z)-.5*ramp(10,24,z)-.06*(509-x)


def eye_frame(x,y,z):
    u=(x-484)*.71-(z-25)*.71
    forward=(x-484)*.71+(z-25)*.71
    return u, .57*forward+.82*(y-106)-.13*u, .82*forward-.57*(y-106)


def field(x,y,z):
    def bulb(cx,cy,cz,a,b,c):
        return (np.sqrt(((x-cx)/a)**2+((y-cy)/b)**2+((z-cz)/c)**2)-1)*min(a,b,c)
    # The paddle broadens beyond its furred root. Lift the very tip off the bank.
    trunk=section(x,y,z,[
        (19,244,245,0,1),(22,238,251,0,15),(32,232,255,0,27),
        (55,226,256,0,37),(88,222,256,0,40),(115,219,254,0,36),
        (135,214,249,0,32),(147,201,244,0,33),(155,181,239,0,38),
        (165,149,234,0,47),(180,122,230,0,59),(210,91,229,0,74),
        (245,69,226,0,83),(281,60,224,0,85),(320,66,221,0,80),
        (369,83,210,0,68),(398,83,198,0,57),(425,86,178,0,47),
        (448,99,153,0,35),(462,120,131,0,7)])
    if x.max()<148:
        return trunk
    hip=section(y,x,z,[
        (98,253,254,48,1),(107,225,285,49,18),(129,203,304,52,32),
        (159,193,305,57,39),(182,197,293,61,38),(208,202,269,64,30),
        (230,198,247,66,20),(243,199,239,67,17),(252,208,228,67,10),(254,216,219,67,1)])
    arm=section(y,x,z,[
        (111,388,389,36,1),(127,370,421,38,16),(150,354,419,41,25),
        (182,344,403,43,28),(201,350,397,41,23),(224,362,395,38,17),
        (242,374,398,35,13),(252,384,390,34,3)])
    trunk=union(union(trunk,hip,12),arm,10)
    # Broad web behind individually tapered hind digits. Smaller front hands.
    for hind in [True,False]:
        cx,cz,length,breadth=(238,70,43,25) if hind else (397,34,20,14)
        foot=bulb(cx,248,cz,length,11,breadth)
        for j in range(-2,3):
            r=5.8 if hind else 3.3
            dx=length*(.63-.09*j*j)
            digit=bulb(cx+dx,252,cz+j*r*1.64,length*.93,6.5,r)
            foot=union(foot,digit,2.2)
        trunk=union(trunk,foot,5)
    if x.max()<393:
        return np.maximum(trunk,y-257)
    skull=section(x,y,z,[
        (393,123,124,0,1),(406,91,156,0,36),(428,79,164,0,46),
        (442,77,161,0,48),(459,80,157,0,46),(473,86,156,0,39),
        (486,93,155,0,31),(498,101,153,0,23),(509,110,143,0,15),
        (515,120,132,0,8),(516,125,126,0,1)])
    skull=union(skull,bulb(458,134,32,34,24,21),8)
    skull=union(skull,bulb(490,144,0,15,13,19),4)
    # Cut the socket across the sloping bridge. The lower and upper rims
    # surround one convex aperture on the same skin as the cheek.
    u,v,d=eye_frame(x,y,z)
    def lens(cx,cy,cz,a,b,c):
        return (np.sqrt(((u-cx)/a)**2+((v-cy)/b)**2+((d-cz)/c)**2)-1)*min(a,b,c)
    skull=union(skull,lens(0,-5,-2,11,5.2,5),3)
    skull=-union(-skull,lens(0,0,2,7,5.2,6),1.1)
    skull=union(skull,lens(0,.2,-2.1,5.5,4.5,4.6),.65)
    # The ear is a cupped fold growing out of the skull.
    ear=bulb(430,90,38,10.7,13,9.5)
    ear=-union(-ear,bulb(435,90,45,8,9,7.8),1.4)
    skull=union(skull,ear,3.6)
    pads=bulb(503,132,9.4,13.7,13.7,12.3)
    skull=union(skull,pads,3.2)
    crease=np.exp(-((y-lip(x,z))/1.2)**2)*ramp(496,508,x)*ramp(21,14,z)
    skull=skull+.69*crease
    skull=union(skull,bulb(513,120,0,7.1,8.7,11.4),1.65)
    skull=-union(-skull,bulb(519.1,122.1,6.6,3.5,2.35,2.45),.75)
    return np.maximum(union(trunk,skull,10),y-257)


def master_mesh():
    volume=np.empty((514,212,116),'f')
    for start in range(0,len(volume),16):
        stop=min(start+16,len(volume))
        volume[start:stop]=field(*[t.astype('f') for t in np.ogrid[12+start:12+stop,51:263,0:116]])
    vertices,faces,_,_=marching_cubes(np.concatenate([volume[:,:,1:][:,:,::-1],volume],2),
                                      0,allow_degenerate=False)
    mesh=trimesh.Trimesh(vertices+[12,51,-115],faces)
    mesh.fix_normals()
    assert mesh.is_volume and mesh.body_count==1,(mesh.is_volume,mesh.body_count,mesh.bounds)
    return mesh


def reduce(master,cap):
    # Spend extra samples on the mask, cupped ears, toes and nostrils.
    source=master.vertices.copy()
    source[:,0]+=2.6*np.maximum(0,source[:,0]-417)
    source[:,1]+=1.4*np.maximum(0,source[:,1]-238)
    for agg in (7,6,8):
        v,f=fast_simplification.simplify(source,master.faces,target_count=cap-36,agg=agg)
        v[:,0]-=2.6/3.6*np.maximum(0,v[:,0]-417)
        v[:,1]-=1.4/2.4*np.maximum(0,v[:,1]-238)
        mesh=trimesh.Trimesh(v,f)
        if mesh.is_volume and mesh.body_count==1 and len(mesh.faces)<=cap:
            return mesh
    raise ValueError((cap,len(f),mesh.is_volume,mesh.body_count))


if __name__=='__main__':
    mesh=trimesh.load(out/'master.ply') if '--cached' in sys.argv else master_mesh()
    mesh.export(out/'master.ply')
    print('master',len(mesh.faces),mesh.bounds,flush=True)
    for level,cap in zip(['Far','Usual','Close'],limits):
        m=reduce(mesh,min(cap,dict(Far=1890,Usual=3240,Close=8550)[level]))
        print(level,len(m.faces),m.is_watertight,m.euler_number,flush=True)
        m.export(out/(level+'.ply'))
