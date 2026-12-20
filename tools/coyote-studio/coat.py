"""Bake locked portrait and profile onto the reduced coyote skins."""
from build import *
import base64,json,xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt,map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cougar-studio'))
from reduce_mesh import texels

def source(name):
    im=np.array(Image.open(out/(name+'.png')).convert('RGB'),float)
    r,g,b=im.transpose(2,0,1)
    # Extend fur beyond the photographed outline without picking up backdrop.
    bg=(r-b<23)&(r>86)&(r<180)&(g<155)
    return im[tuple(distance_transform_edt(bg,return_indices=True,return_distances=False))]
side,front=map(source,['side','front'])
def sample(im,x,y):
    return np.stack([map_coordinates(channel,[y,x],order=1,mode='nearest') for channel in im.transpose(2,0,1)],1)
def ramp(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return (t*t*(3-2*t))[:,None]
def mix(a,b,w):
    return a+(b-a)*w
def colour(p):
    x,y,z=p.T*3
    z=abs(z)
    def spot(*args):return np.exp(-sum(q*q for q in args))[:,None]
    # Extend the sable saddle onto the dorsal surface. Remove the profile
    # eye before wrapping the portrait along the oblique socket tangent.
    sx=np.where((x<480)&(y>630)&(z<40),np.maximum(x,342),x)
    sy=y+32*spot((x-1304)/20,(y-199)/14)[:,0]
    base=sample(side,sx,sy)
    # Reproject the original brush along its new centreline. Keep the
    # dark tip off the hock even where their profiles approach.
    tail=ramp(498,448,x+.41*np.maximum(0,y-395))*ramp(270,365,y)
    base=mix(base,sample(side,x+np.clip((y-287)*.55,0,92),y+16),tail)
    base=mix(base,[189,132,78],ramp(410,469,x)*ramp(540,650,y)*ramp(534,475,x))

    base=mix(base,[174,120,75],tail*ramp(460,590,y))
    base=mix(base,[57,48,44],tail*ramp(584,649,y-.32*(x-310)))
    # Keep the upper brush out of the grey backdrop and the far shin
    # out of the original profile's contact shadow.
    dock=ramp(505,448,x+.38*np.maximum(0,y-390))*ramp(279,339,y)
    brown=mix(np.array([140,106,84]),np.array([194,133,77]),ramp(344,540,y))
    base=mix(base,brown,dock*ramp(607,534,y))
    u=.75*(z-40)-.66*(x-1325)

    fx=538+1.5*z
    fy=325+1.49*(y-198)
    # Sample the right eye only; mirror pigment across the bridge.
    ax=592+1.29*u
    ay=325+1.48*(y-198)
    face=sample(front,fx,fy)
    mask=ramp(1250,1324,x)*ramp(99,60,z)
    base=mix(base,face,mask)
    eye=ramp(1.85,1.15,np.hypot(u/19,(y-198+.21*u)/11))*ramp(1260,1300,x)
    base=mix(base,sample(front,ax,ay),eye)
    ear=ramp(180,131,y)*ramp(1153,1198,x)*ramp(1285,1250,x)
    # Project the pale inner cup only onto the forward slope.
    cup=ramp(1193,1233,x+.39*(y-94))*ramp(112,92,z)
    base=mix(base,mix(np.array([188,123,68]),sample(front,534+np.minimum(z,99)*1.51,75+(y-32)*1.5),cup),ear)
    base=mix(base,[228,190,147],spot((x-1235)/78,(y-257)/33)*ramp(27,66,z)*.82)
    lower=ramp(490,580,y)*ramp(408,440,x)
    base=mix(base,[217,155,92],lower*.88)
    base=mix(base,[235,193,140],ramp(804,838,y)*.84)

    base=mix(base,[245,215,178],ramp(1328,1376,x)*ramp(244,272,y)*ramp(302,290,y))
    nose=ramp(1.12,.94,np.hypot(z/17,(y-260)/15))*ramp(1386,1397,x)
    base=mix(base,sample(front,538+z*1.43,429+1.42*(y-260)),nose)
    line=272+16*np.clip((x-1311)/51,0,1)
    base=mix(base,[57,39,30],spot((y-line)/1.55)*ramp(1306,1323,x)*ramp(1403,1380,x))
    base=mix(base,[50,35,31],spot(z/1.4)*ramp(1392,1398,x)*ramp(289,285,y))
    return np.clip(base*1.06,0,255).astype('u1')
def bake(level,size,master,tree):
    mesh=trimesh.load(out/(level+'.ply'),process=False)
    assert mesh.is_volume and mesh.body_count==1 and mesh.euler_number==2
    v=np.array(mesh.vertices)
    atlas=xatlas.Atlas()
    atlas.add_mesh(v.astype('f'),mesh.faces.astype('u4'))
    pack=xatlas.PackOptions()
    pack.resolution,pack.padding=size,5
    atlas.generate(pack_options=pack)
    ids,faces,uv=atlas[0]
    tex=np.zeros((size,size,3),'u1')
    for xy,i,w in texels(uv[faces]*size-.5):
        xyz=np.einsum('nij,ni->nj',v[ids[faces[i]]],w)
        tex[xy[:,1],xy[:,0]]=colour(xyz)
    nearest=distance_transform_edt(tex[:,:,0]==0,return_distances=False,return_indices=True)
    image=Image.fromarray(tex[tuple(nearest)])
    image.save(out/(level+'.png'))
    p=v[ids]
    faces=faces[:,::-1].copy()
    # Average nearest master normals, then transfer the same normal at every UV split.
    normal=master.vertex_normals[tree.query(v,k=5)[1]].mean(axis=1)
    normal/=np.maximum(.00001,np.linalg.norm(normal,axis=1)[:,None])
    normal=normal[ids]*[1,-1,1]
    def encode(a):
        return base64.b64encode(a.tobytes()).decode()
    # Quantize each source vertex once. Very short edges from reduction
    # can otherwise collapse and weld unrelated faces in the packed skin.
    grid=np.rint(v*48).astype(int)
    used=set(map(tuple,grid))
    _,first=np.unique(grid,axis=0,return_index=True)
    offsets=np.indices((3,3,3)).reshape(3,-1).T-1
    for j in np.setdiff1d(np.arange(len(grid)),first):
        choices=grid[j]+offsets
        order=np.argsort(np.linalg.norm(choices-v[j]*48,axis=1))
        grid[j]=next(choices[k] for k in order if tuple(choices[k]) not in used)
        used.add(tuple(grid[j]))
    assert trimesh.Trimesh(grid[ids]*[1,-1,1],faces).is_volume
    raw=np.column_stack((grid[ids],np.rint(normal*32767),np.rint(uv*32767))).astype('<i2')
    # Cut the graph below the rump before UV splitting. In profile the
    # brush overlaps both hocks, so position thresholds cannot tag its sides.
    edges=mesh.edges_unique
    below=edges[(v[edges,1]>132).all(axis=1)]
    tip=np.argmin(v[:,0])
    brush,=[c for c in trimesh.graph.connected_components(below,min_len=3) if tip in c]
    assert v[brush,1].max()<254 and v[brush,1].max()>230
    tail=np.zeros(len(v),'u1')
    tail[brush]=1
    obj=dict(brush=encode(np.packbits(tail[ids],bitorder='little')),data=encode(raw),index=encode(faces.astype('<u2')),rgb=encode(colour(p)))
    (out/(level+'.js')).write_text('export default '+json.dumps(obj)+';\n')
    glb=trimesh.Trimesh((p-[270,284.4,0])*[.003,-.003,.003],faces,vertex_normals=normal,
        visual=trimesh.visual.TextureVisuals(uv=uv*[1,-1]+[0,1],image=image),process=False)
    glb.export(out/(level+'.glb'))
    print(level,len(faces),len(p),size,flush=True)


if __name__=='__main__':
    mesh=trimesh.load(out/'master.ply')
    tree=cKDTree(mesh.vertices)
    for name,size in [('Close',1536),('Usual',512),('Far',256)]:
        bake(name,size,mesh,tree)
