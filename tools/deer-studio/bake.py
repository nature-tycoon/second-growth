"""Reduce Blender exports, bake atlas and pack the existing instanced cervid format."""
from form import *
from pigment import colour,ramp
import fast_simplification as fs, xatlas,sys,base64,json
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
sys.path.insert(0,str(root/'tools/cougar-studio'))
from reduce_mesh import texels
dest=out/'sculpt/assets/elk'
unit=.0014
def encode(a):return base64.b64encode(a.tobytes()).decode()

def reduce(m,cap,body):
    v=m.vertices.copy()
    if body:v[:,0]+=2*np.maximum(v[:,0]-377,0)
    for agg in [7,6,8,5,9]:
        p,f=fs.simplify(v,m.faces,target_count=cap-24,agg=agg)
        if body:
            p[:,0]-=2/3*np.maximum(p[:,0]-377,0)
            p[p[:,2]<4,2]=0
        low=trimesh.Trimesh(p,f)
        if len(f)<=cap and low.is_volume and low.body_count==(1 if body else 2):return low
    raise ValueError((cap,len(f),low.body_count,low.is_volume))

def bodymesh(buck,cap,size):
    name='Buck' if buck else 'Doe'
    m=trimesh.load(out/(name+'02.ply'))
    m.apply_scale(1/unit)
    low=reduce(m,cap,True)
    v=np.array(low.vertices)
    a=xatlas.Atlas()
    a.add_mesh(v.astype('f'),low.faces.astype('u4'))
    pack=xatlas.PackOptions()
    pack.resolution,pack.padding=size,5
    a.generate(pack_options=pack)
    ids,f,uv=a[0]
    uv[:,1]*=.965
    tex=np.zeros((size,size,3),'u1')
    for xy,i,w in texels(uv[f]*size-.5):
        tex[xy[:,1],xy[:,0]]=colour(np.einsum('nij,ni->nj',v[ids[f[i]]],w),buck)
    nearest=distance_transform_edt(tex[:,:,0]==0,return_distances=False,return_indices=True)
    tex=tex[tuple(nearest)]
    normal=m.vertex_normals[cKDTree(m.vertices).query(v,k=6)[1]].mean(axis=1)
    normal/=np.maximum(1e-6,np.linalg.norm(normal,axis=1)[:,None])
    return v[ids],normal[ids],f,uv,tex

def skin(v,nbody):
    x,y,z=v.T
    w=np.zeros((len(v),16))
    s=x+.57*(z-470)
    neck=ramp(198,397,s)
    head=np.maximum(ramp(403,488,s),ramp(602,681,z)*ramp(292,347,x))
    w[:,1]=neck*(1-head)
    w[:,2]=head
    limb=ramp(500,333,z)*ramp(15,59,abs(y)+55*ramp(385,320,z))*ramp(66,143,abs(x))
    for i in range(4):
        front=i>=2
        leg=(ramp(390,212,z)*ramp(35,127,x)*ramp(3,40,abs(y)+40*ramp(352,284,z)) if front else limb)*((x>0)==front)*((y>0)==(i%2==1))
        knee=ramp(183,300,z)
        foot=ramp(65,143,z)
        j=3+i*3
        w[:,j]=leg*knee
        w[:,j+1]=leg*(1-knee)*foot
        w[:,j+2]=leg*(1-foot)
    w[:,0]=np.maximum(0,1-w.sum(1))
    w[nbody:]=0
    w[nbody:,2]=1
    joints=np.argsort(-w,axis=1)[:,:4]
    weights=np.take_along_axis(w,joints,1)
    tag=np.rint(weights/weights.sum(1)[:,None]*255).astype(int)
    tag[:,0]+=255-tag.sum(1)
    top=joints[:,0]
    part=np.zeros(len(v),'u1')
    for i,k in enumerate([3,4,1,2]):part[(top>=3+i*3)&(top<6+i*3)]=k
    part[(x<-317)&(z>370)]=5
    part[(top==1)|(top==2)]=8
    part[(z>748)&(abs(y)>45)&(x<413)]=9
    part[nbody:]=10
    return part,joints,tag

def pack(stage,level,body,cap):
    v,n,f,uv,tex=body
    size=len(tex)
    count=len(v)
    buck=stage!='cow'
    rgb=colour(v,buck)
    if buck:
        a=np.load(out/(stage+'.npz'))
        rack=reduce(trimesh.Trimesh(a['v'],a['f']),cap if stage!='bare' else 178,False)
        t=rack.vertices
        tex[-int(.022*size):]=colour(np.column_stack([np.zeros((size,2)),np.linspace(720,1020,size)]),True,stage)
        uv=np.vstack([uv,np.column_stack([np.clip((t[:,2]-720)/300,.01,.99),np.full(len(t),.989)])])
        f=np.vstack([f,rack.faces+count])
        n=np.vstack([n,rack.vertex_normals])
        v=np.vstack([v,t])
        rgb=np.vstack([rgb,colour(t,True,stage)])
    part,joints,tag=skin(v,count)
    order=np.argsort(part,kind='stable')
    inv=np.empty(len(order),'<u2')
    inv[order]=np.arange(len(order))
    def game(p):return np.ascontiguousarray(p[:,[0,2,1]]*[1,1,-1])
    packed=np.concatenate([np.rint(game(v)*unit*12000).astype('<i2').view('u1'),
        np.rint(game(n)*127).astype('i1').view('u1'),rgb,
        np.rint(uv*65535).astype('<u2').view('u1'),part[:,None],
        (joints[:,::2]*16+joints[:,1::2]).astype('u1'),tag[:,1:].astype('u1')],axis=1)[order]
    key='bt'+stage+'-'+level
    Image.fromarray(tex).save(dest/(key+'.webp'),quality=94)
    if level=='Elk' and stage in ['cow','hard']:Image.fromarray(tex).save(out/(stage+'.png'))
    model=[encode(packed),encode(inv[f])]
    (dest/(key+'.js')).write_text('export default '+json.dumps(model)+';\n')
    print(key,len(f),flush=True)

if __name__=='__main__':
    for level,size,cap,horns in [('Elk',1536,9600,1680),('Usual',768,3680,690),('Far',384,2510,536)]:
        for male in [False,True]:
            body=bodymesh(male,cap,size)
            for stage in (['hard','bare','v1','v2','v3'] if male else ['cow']):
                pack(stage,level,body,horns)
