"""Inspect baked glTF transforms, independently of the gait generator."""
from pathlib import Path
import json
import struct
import numpy as np
from scipy.spatial.transform import Rotation

OUT = Path(__file__).resolve().parent.parent/'release-output/cougar-studio'


def read_clip(path,name,also_exclude=(),rotations=None):
    blob = path.read_bytes()
    end = 20+struct.unpack_from('<I',blob,12)[0]
    doc = json.loads(blob[20:end])
    def values(i):
        a = doc['accessors'][i]
        n = dict(SCALAR=1,VEC3=3,VEC4=4)[a['type']]
        offset = end+8+doc['bufferViews'][a['bufferView']]['byteOffset']
        return np.frombuffer(blob,dtype='<f4',count=a['count']*n,offset=offset).reshape(-1,n)
    clip = next(a for a in doc['animations'] if a['name']==name)
    t = values(clip['samplers'][0]['input']).ravel()
    tracks = {(c['target']['node'],c['target']['path']):values(clip['samplers'][c['sampler']]['output'])
              for c in clip['channels']}
    poses = {}
    def visit(i,p,r):
        node = doc['nodes'][i]
        p = p+r.apply(tracks[i,'translation'])
        r = r*Rotation.from_quat(tracks[i,'rotation'])
        poses[node['name']] = p
        if rotations is not None:
            rotations[node['name']] = r.as_matrix()
        for j in node.get('children',[]):
            visit(j,p,r)
    visit(doc['skins'][0]['skeleton'],np.zeros(3),Rotation.identity())
    other = [blob[end+8+v['byteOffset']:end+8+v['byteOffset']+v['byteLength']] for i,v in enumerate(doc['bufferViews'])
            if i not in {doc['accessors'][s[k]]['bufferView'] for c in doc['animations'] if c['name'] in (name,*also_exclude)
                       for s in c['samplers'] for k in ['input','output']}]
    return doc,t,poses,other


def inspect(path):
    doc,t,poses,other = read_clip(path,'Run',('Walk',))
    feet = ['hindR3','hindL3','frontL3','frontR3']
    ground = np.stack([poses[f][:-1,1] for f in feet])
    contact = ground<ground.min(axis=1,keepdims=True)+.001
    landings = np.nonzero((contact & ~np.roll(contact,1,axis=1)).T)
    order = [feet[i] for i in landings[1]]
    flight = ~contact.any(axis=0)
    airborne = np.sum(flight & ~np.roll(flight,1))
    bob = np.ptp(poses['Skull'][:,1])
    change = np.ptp(poses['Chest'][:,0]-poses['Pelvis'][:,0])
    print(path.parent.name,order,'flights',airborne,'head/trunk range mm',round(bob*1000),round(change*1000))
    if path.parent==OUT:
        assert order==feet and airborne==2
        assert bob<.065 and change<.09
        for f,on in zip(feet,contact):
            x=poses[f][:-1,0]+t[:-1]*(2.16/t[-1])
            assert np.ptp(x[on])<.001
        for pos in poses.values():
            assert np.allclose(pos[0],pos[-1],atol=1e-6)
        triangles = sum(doc['accessors'][p['indices']]['count']//3 for mesh in doc['meshes'] for p in mesh['primitives'])
        assert triangles==19704
    return other


if __name__ == '__main__':
    current = inspect(OUT/'Cougar-Motion.glb')
    prior = OUT/'pre-gallop/Cougar-Motion.glb'
    if prior.exists():
        # Verify the later neck edit separately before comparing historical buffers.
        from check_neck import verify_join
        prior_neck = verify_join()
        if prior_neck:
            current = inspect(prior_neck)
        assert current==inspect(prior), 'A buffer outside Run and Walk changed'
