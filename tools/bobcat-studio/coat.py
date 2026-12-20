"""Bake locked portrait and profile onto the reduced bobcat skins."""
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
    return np.stack([map_coordinates(channel,[y*1672/390,x*1672/390],order=1,mode='nearest') for channel in im.transpose(2,0,1)],1)
def ramp(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return (t*t*(3-2*t))[:,None]
def mix(a,b,w):
    return a+(b-a)*w
def colour(p):
    x,y,z=p.T
    z=abs(z)
    # The cheek fans out behind the eye. Follow its surface to the chin.
    eye=ramp(36,42,y)*ramp(56,50,y)*ramp(303,313,x)
    face=sample(front,195+z+eye[:,0]*(319-x)*.21,y)
    w=ramp(278,305,x)*ramp(83,69,y)
    w=np.maximum(w,ramp(288,292,x)*ramp(38,31,y))
    w*=1-ramp(17,29,z)*ramp(316,298,x)
    # Switch to profile around the cheek, behind the muzzle and inside the ears.
    lateral=ramp(11,18,z)*ramp(320,308,x)
    lateral=np.maximum(lateral,ramp(50,56,y)*ramp(4,9,z)*ramp(329,323,x))
    lateral=np.maximum(lateral,ramp(60,68,y)*ramp(321,314,x))
    lateral=np.maximum(lateral,ramp(35,29,y)*ramp(292,287,x))
    orbit=ramp(37,43,y)*ramp(55,50,y)*ramp(300,308,x)*ramp(323,317,x)
    # The full nape rises outside the side portrait. Pull fur from just
    # inside its outline so the dip cannot spread the grey studio backdrop.
    edge=np.interp(x,[210,220,230,240,250,260,270,276,282],
                     [0,60,59,53,52,46,37,33,0])
    # Turn the fur over the crest. Clamping every vertex to the same
    # source row paints bands that spread across the neck when it bends.
    nape=(ramp(215,232,x)*ramp(282,271,x)*ramp(19,0,z)*ramp(19,1,y-edge))[:,0]
    profile=sample(side,x-5*orbit[:,0]-4*nape,np.maximum(y,edge)+10*nape)
    lateral*=1-eye*ramp(16,12,z)
    coat=mix(profile,face,w*(1-lateral))
    # Keep the portrait's philtrum and curved lip seam across both pads.
    muzzle=ramp(316,324,x)*ramp(55,60,y)*ramp(74,69,y)*ramp(12,8,z)
    coat=mix(coat,sample(front,195.9+z,y),muzzle)
    # Project the portrait in the swept socket frame from build.py. The
    # frontal cheek projection otherwise paints cream fur on the cornea.
    c,s=np.cos(.53),np.sin(.53)
    depth=c*(x-315.7)+s*(z-10)
    across=c*(z-10)-s*(x-315.7)
    u=(across+.83)/5.05
    v=(y-46.5+.18*across)/2.98
    radius=np.hypot(u,v)
    # Retain the portrait's tapered lash line and pale lower lid. A
    # circular black border around the iris reads as a second socket.
    mask=ramp(1.34,1.02,radius)*ramp(-.75,1,depth)*ramp(6,4.6,depth)
    inside=mask[:,0]>0
    # Keep the portrait pupil upright in the forward gaze plane. Sweeping
    # its centre with the lid normal pointed the two pupils apart.
    gaze=(z[inside]-9.75)/4.35
    vertical=(y[inside]-46.55)/3.8
    lid=ramp(.43,.97,radius[inside])[:,0]
    iris=sample(front,205.23+3.95*(gaze+(u[inside]-gaze)*lid),
                45.88+3.12*(vertical+(v[inside]-vertical)*lid))
    coat[inside]=mix(coat[inside],iris,mask[inside])
    chest=ramp(224,263,x)*ramp(67,85,y)*ramp(24,10,z)
    coat=mix(coat,sample(front,195+z,y),chest)
    # Lift the belly and inner thighs, soften the photographed foot shadow.
    underside=ramp(96,124,y)*ramp(17,5,z)*ramp(185,130,y)
    coat=mix(coat,[241,210,179],.52*underside)
    coat=mix(coat,[219,164,116],ramp(194,202,y)*.83)
    return np.clip(coat,1,255).astype('u1')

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
    obj=dict(data=encode(raw),index=encode(faces.astype('<u2')),rgb=encode(colour(p)))
    (out/(level+'.js')).write_text('export default '+json.dumps(obj)+';\n')
    glb=trimesh.Trimesh((p-[200,202,0])*[.002,-.002,.002],faces,vertex_normals=normal,
        visual=trimesh.visual.TextureVisuals(uv=uv*[1,-1]+[0,1],image=image),process=False)
    glb.export(out/(level+'.glb'))
    print(level,len(faces),len(p),size,flush=True)


if __name__=='__main__':
    mesh=trimesh.load(out/'master.ply')
    tree=cKDTree(mesh.vertices)
    for name,size in [('Close',2048),('Usual',512),('Far',256)]:
        bake(name,size,mesh,tree)
