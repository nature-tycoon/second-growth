"""Replay the baked Blender rest mesh, then bake the coat onto each new UV layout."""
import base64,json
import xatlas,trimesh,fast_simplification as fs
from scipy.ndimage import distance_transform_edt
from coat import *
from whiskers import whiskers
from pose import test,fit
def atlas(v,f,size):
    a=xatlas.Atlas()
    a.add_mesh(v.astype('f'),f.astype('i'))
    pack=xatlas.PackOptions()
    pack.padding=4
    pack.resolution=size
    a.generate(pack_options=pack)
    ids,tr,uv=a[0]
    points=np.zeros((size,size,3),'f')
    for face in tr:
        p,q,r=uv[face]*size-.5
        start=np.maximum(0,np.ceil(np.minimum(np.minimum(p,q),r))).astype(int)
        end=np.minimum(size,np.floor(np.maximum(np.maximum(p,q),r))+1).astype(int)
        y,x=np.mgrid[start[1]:end[1],start[0]:end[0]]
        e,g=q-p,r-p
        det=e[0]*g[1]-e[1]*g[0]
        if abs(det)<1.e-8: continue
        u=((x-p[0])*g[1]-(y-p[1])*g[0])/det
        w=((y-p[1])*e[0]-(x-p[0])*e[1])/det
        ok=(u>=0)&(w>=0)&(u+w<=1)
        i,j,k=v[ids[face]]
        points[y[ok],x[ok]]=i+u[ok,None]*(j-i)+w[ok,None]*(k-i)
    valid=points[:,:,0]>0
    pix=np.zeros_like(points,dtype='uint8')
    pix[valid]=paint(points[valid])
    _,inds=distance_transform_edt(~valid,return_indices=True)
    return ids,tr,uv,Image.fromarray(pix[tuple(inds)])
from reduce_common import encode
m=trimesh.load(D/'Ripple-v02.ply',process=False)
v=m.vertices*1000
test(v,m.faces)
out=D/'lab/assets/ripple'
out.mkdir(exist_ok=True,parents=True)
counts=[]
for name,n,res in [('Close',35000,2048),('Usual',14200,1024),('Far',4400,512)]:
    # Expand the facial region for quadric error allocation, undo before baking.
    p=v.copy()
    p[:,0]+=np.maximum(p[:,0]-1320,0)*3
    b,f=fs.simplify(p,m.faces.astype('i'),target_count=n)
    b[:,0]-=np.maximum(b[:,0]-1320,0)*.75
    b[:,2]=np.maximum(0,b[:,2])
    mesh=trimesh.Trimesh(b,f,process=False)
    print(name,mesh.is_volume,mesh.euler_number,len(f),flush=True)
    assert mesh.is_volume and mesh.euler_number==2
    count=len(b)
    if name=='Close':
        whisk,tri=whiskers()
        f=np.vstack([f,tri+count])
        b=np.vstack([b,whisk])
        mesh=trimesh.Trimesh(b,f,process=False)
        assert mesh.is_winding_consistent and mesh.is_watertight
    drink=fit(b,mesh.edges_unique)
    ids,tr,uv,im=atlas(b,f,res)
    colors=paint(b[ids])
    if name=='Close':
        im=Image.fromarray(np.pad(np.asarray(im),((0,8),(0,0),(0,0)),mode='edge'))
        im.paste((245,214,172),(0,res+1,res,res+8))
        uv[:,1]*=res/(res+8)
        uv[ids>=count]=(.5,(res+5)/(res+8))
        colors[ids>=count]=[245,214,172]
    im.save(out/(name+'.png'))
    if name=='Close': im.save(D/'Close.png')
    data=dict(position=encode(b[ids].astype('f')),normal=encode(mesh.vertex_normals[ids].astype('f')),
        drink=encode(drink(1)[ids].astype('f')),uv=encode(uv.astype('f')),color=encode(colors),index=encode(tr.astype('H')))
    (out/(name+'.js')).write_text('export default '+json.dumps(data))
    counts.insert(0,len(f))
s=json.loads((D/'sculpt.json').read_text())
s.update(atlas='Close.png',triangles=counts,eyes='Recessed orbit and almond lid aperture sculpted on the same field as the brow. Amber iris and two-tone lid baked in oblique face coordinates.',muzzle='Paired whisker cushions and inset nares flow into the cheek. Chin and midline groove checked against front and profile.',reduction='Expanded face along the long axis during quadric collapse. Distant toe creases and whisker roots soften first.')
(D/'sculpt.json').write_text(json.dumps(s,indent=2))
