"""Check actual skinned tail triangles in the exported gallop."""
import numpy as np
from check_gallop import OUT, read_clip


def measure(path):
    rotations = {}
    doc,t,poses,other = read_clip(path,'Run',rotations=rotations)
    raw = path.read_bytes()
    offset = len(raw)-doc['buffers'][0]['byteLength']

    def get(i):
        a = doc['accessors'][i]
        view = doc['bufferViews'][a['bufferView']]
        size = dict(SCALAR=1,VEC3=3,VEC4=4,MAT4=16)[a['type']]
        dtype = {5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(raw,dtype,a['count']*size,offset+view['byteOffset']).reshape(-1,size)

    clip = next(c for c in doc['animations'] if c['name']=='Run')
    for channel in clip['channels']:
        node = doc['nodes'][channel['target']['node']]
        if not node['name'].startswith('Tail'):
            index = clip['samplers'][channel['sampler']]['output']
            other.append(get(index).tobytes())

    skin = doc['skins'][0]
    joints = [doc['nodes'][i]['name'] for i in skin['joints']]
    prim = next(m for m in doc['meshes'] if m['name']=='Body')['primitives'][0]
    attr = prim['attributes']
    joint = get(attr['JOINTS_0'])
    weight = get(attr['WEIGHTS_0'])
    tail = np.array([j.startswith('Tail') for j in joints])
    faces = get(prim['indices']).reshape(-1,3)
    contribution = (weight*tail[joint]).sum(axis=1)
    faces = faces[contribution[faces].max(axis=1)>.05]
    ids,reverse = np.unique(faces,return_inverse=True)
    faces = reverse.reshape(-1,3)
    p = get(attr['POSITION'])[ids]
    local = p[:,None,:]+get(skin['inverseBindMatrices'])[joint[ids],12:15]
    r = np.stack([rotations[n] for n in joints],axis=1)
    pos = np.stack([poses[n] for n in joints],axis=1)
    vertices = np.einsum('tvkij,vkj->tvki',r[:,joint[ids]],local)+pos[:,joint[ids]]
    moved = np.sum(vertices*weight[ids][None,:,:,None],axis=2)
    edges = np.vstack([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
    a,b = edges.T
    strain = np.linalg.norm(moved[:,a]-moved[:,b],axis=-1)/np.linalg.norm(p[a]-p[b],axis=-1)
    print(path.parent.name,len(t),'frames, tail edge ratios',np.round(np.percentile(strain,[0,1,99,100]),3))
    # At the crotch, triangles shared with the moving thigh can stretch
    # even with the tail fixed. Check collapse everywhere, and stretch
    # separately where the tail controls both endpoints of an edge.
    core = strain[:,contribution[ids][edges].min(axis=1)>.5]
    print('Free tail edge range',np.round([core.min(),core.max()],3))
    return strain,core,other


if __name__=='__main__':
    prior = OUT/'pre-tail/Cougar-Motion.glb'
    if prior.exists():
        old,old_core,baseline = measure(prior)
    current,core,other = measure(OUT/'Cougar-Motion.glb')
    if prior.exists():
        # Verify the later neck edit separately before comparing historical buffers.
        from check_neck import verify_join
        prior_neck = verify_join()
        if prior_neck:
            other = measure(prior_neck)[2]
        assert baseline==other, 'Data outside galloping tail changed'
    assert current.min()>.5 and core.max()<1.8
