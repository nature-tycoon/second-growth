"""Transfer the final stance across the UV-preserving reductions and check Blender parity."""
import json,base64,trimesh,numpy as np
from pose import D,test
from stance import stance
from reduce_common import encode
m=np.load(D/'form.npz')
test(m['v'],m['f'],long=True)
master=trimesh.load(D/'Ripple-v03.ply',process=False)
assert np.max(abs(master.vertices*1000-stance(m['v'],m['v'])))<.001
for name in ['Far','Usual','Close']:
    path=D/f'lab/assets/ripple/{name}.js'
    obj=json.loads(path.read_text()[15:])
    def get(k,dtype='f'):
        return np.frombuffer(base64.b64decode(obj[k]),dtype=dtype).reshape(-1,3)
    v=get('position')
    assert v[:,0].min()>90, 'replay reduce.py from v02 first'
    new=stance(v,v)
    target=stance(v,get('drink'),1)
    faces=get('index','H')
    tri,ids=np.unique(v,axis=0,return_inverse=True)
    ids=ids.ravel()
    mesh=trimesh.Trimesh(stance(tri,tri),ids[faces],process=False)
    assert mesh.is_watertight and mesh.is_winding_consistent
    obj.update(rest=obj['position'],position=encode(new.astype('f')),drink=encode(target.astype('f')),
               normal=encode(mesh.vertex_normals[ids].astype('f')))
    path.write_text('export default '+json.dumps(obj))
    print(name,'paw drift',np.max(abs(new[v[:,2]<5]-target[v[:,2]<5])),'lip',target[v[:,0]>1500,2].min())
