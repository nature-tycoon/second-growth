"""Check normals and joint blending near the two-shell neck intersection."""
import json
import struct
import numpy as np
from scipy.spatial import cKDTree
from check_gallop import OUT


def inspect(path):
    raw = path.read_bytes()
    end = 20+struct.unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:end])
    buffers = [raw[end+8+v['byteOffset']:end+8+v['byteOffset']+v['byteLength']]
               for v in doc['bufferViews']]
    editable = {doc['images'][0]['bufferView']}
    parts = []
    for mesh in doc['meshes']:
        if mesh['name'] not in ('Body','Head'):
            continue
        attrs = mesh['primitives'][0]['attributes']
        def field(name):
            a = doc['accessors'][attrs[name]]
            if name!='POSITION':
                editable.add(a['bufferView'])
            return np.frombuffer(buffers[a['bufferView']],'<u2' if name=='JOINTS_0' else '<f4').reshape(a['count'],-1)
        p,n = field('POSITION'),field('NORMAL')
        j,w = field('JOINTS_0'),field('WEIGHTS_0')
        weights = np.zeros((len(p),len(doc['skins'][0]['joints'])))
        np.add.at(weights,(np.arange(len(p))[:,None],j),w)
        assert np.allclose(weights.sum(1),1)
        parts.append((p,n,weights))
    (p,n,w),(q,m,v) = parts
    distance,near = cKDTree(q).query(p)
    ids = np.flatnonzero(distance<.009)
    angles = np.degrees(np.arccos(np.clip((n[ids]*m[near[ids]]).sum(1),-1,1)))
    gap = abs(w[ids]-v[near[ids]]).sum(1)/2
    print(path.parent.name,len(ids),'pairs, mean angle and weight difference',round(angles.mean(),2),round(gap.mean(),3))
    assert len(ids)>20
    return angles.mean(),gap.mean(),[b for i,b in enumerate(buffers) if i not in editable]


def verify_join():
    angle,gap,rest = inspect(OUT/'Cougar-Motion.glb')
    assert angle<5 and gap<.1
    prior = OUT/'pre-neck/Cougar-Motion.glb'
    if prior.exists():
        old_angle,old_gap,baseline = inspect(prior)
        assert rest==baseline, 'Data outside normals, skinning or coat changed'
        assert angle<old_angle and gap<old_gap
        return prior


if __name__=='__main__':
    verify_join()
