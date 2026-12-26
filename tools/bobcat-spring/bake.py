"""Reduce the signed Blender export, unwrap, then sample neutral-space pigment."""
from pathlib import Path
import json
import numpy as np
import trimesh
import fast_simplification as fs
import xatlas
from scipy.ndimage import distance_transform_edt
from PIL import Image
from paint import paint

out=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/bobcat'
master=trimesh.load(out/'Spring-v03.ply',process=False)
assert master.is_volume and master.body_count==1
caps=json.loads((out/'budget.json').read_text())['caps']

def bake(mesh,size):
    atlas=xatlas.Atlas()
    atlas.add_mesh(mesh.vertices.astype('f'),mesh.faces.astype('uint32'))
    options=xatlas.PackOptions()
    options.resolution=size
    options.padding=6
    atlas.generate(pack_options=options)
    remap,faces,uv=atlas[0]
    assert len(faces)==len(mesh.faces)
    uv[:,1]=1-uv[:,1]
    pos=np.full((size,size,3),np.nan,dtype='f')
    for f in faces:
        a,b,c=uv[f]*size-.5
        x0,y0=np.maximum(np.ceil(np.minimum(np.minimum(a,b),c)),0).astype(int)
        x1,y1=np.minimum(np.floor(np.maximum(np.maximum(a,b),c)),size-1).astype(int)
        dx=np.arange(x0,x1+1)-a[0]
        dy=np.arange(y0,y1+1)[:,None]-a[1]
        (bx,by),(cx,cy)=b-a,c-a
        det=bx*cy-by*cx
        if abs(det)<1e-8:continue
        u=(dx*cy-dy*cx)/det
        v=(dy*bx-dx*by)/det
        j,i=np.where((u>=0)&(v>=0)&(u+v<=1))
        p,q,r=mesh.vertices[remap[f]]*100
        pos[y0+j,x0+i]=p+u[j,i,None]*(q-p)+v[j,i,None]*(r-p)
    valid=np.isfinite(pos[:,:,0])
    colors=np.zeros_like(pos,dtype='uint8')
    samples=pos[valid]
    colors[valid]=np.vstack([(paint(chunk)*255+.5).astype('uint8')
                            for chunk in np.array_split(samples,1+len(samples)//150000)])
    closest=distance_transform_edt(~valid,return_distances=False,return_indices=True)
    img=Image.fromarray(colors[tuple(closest)])
    uv[:,1]=1-uv[:,1]
    return img,remap,faces,uv

counts=[]
for name,size,cap in zip(('Far','Usual','Close'),(256,512,2048),caps):
    v,f=fs.simplify(master.vertices.copy(),master.faces.copy(),target_count=cap-6,agg=4)
    m=trimesh.Trimesh(v,f,process=False)
    # Weld extraction slivers before making UV seams. Subpixel triangles
    # smaller than the game position grid otherwise collapse in the shader.
    m.merge_vertices(digits_vertex=4)
    m.update_faces(m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    v,f=m.vertices,m.faces
    packed=trimesh.Trimesh(np.rint(v*50000),f,process=False)
    assert packed.is_volume and len(np.unique(packed.vertices,axis=0)) == len(v)
    assert m.is_volume and m.body_count==1 and len(f)<=cap,(name,len(f),m.is_volume,m.body_count)
    img,idx,faces,uv=bake(m,size)
    img.save(out/(name+'.png'))
    visual=trimesh.visual.TextureVisuals(uv=uv,image=img)
    lod=trimesh.Trimesh(v[idx],faces,vertex_normals=m.vertex_normals[idx],visual=visual,process=False)
    lod.export(out/(name+'.glb'))
    np.savez(out/(name+'.npz'),v=v,f=f,loops=uv[faces],mapping=idx[faces])
    counts.append(len(f))
    print(name,len(f),size,flush=True)
(out/'sculpt.json').write_text(json.dumps(dict(master='Spring-v03.ply',atlas='Close.png',
    eyes='Raised cornea inside swept lids with dark canthi and amber iris.',
    muzzle='Paired whisker pads, cut nostrils and centered lip groove above a rounded chin.',
    reduction='Single continuous surface, sampled in neutral coordinates across UV charts. Distant levels simplify lid and toe relief.',
    triangles=counts),indent=2)+'\n')

# Carry the local displacement of nearby master vertices onto each reduced
# vertex before UV splitting. Apply identical displacements to seam copies.
from scipy.spatial import cKDTree
tree=cKDTree(master.vertices)
for level in ('Far','Usual','Close'):
    path=out/(level+'.npz')
    with np.load(path) as archive:
        mesh=dict(archive)
    dist,index=tree.query(mesh['v'],k=6)
    w=1/np.maximum(dist,1e-7)**2
    np.savez(path,**mesh,index=index,weight=w/w.sum(axis=1)[:,None])
