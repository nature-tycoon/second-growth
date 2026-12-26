"""Pack the signed-off animated GLB, preserving all close vertices and UVs."""
import base64, io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import fast_simplification as fs

here = Path(__file__).resolve().parent
out = here.parents[1]/'assets/cougar'
raw = (here/'Cougar.glb').read_bytes()
length, = struct.unpack_from('<I',raw,12)
doc = json.loads(raw[20:20+length])

def view(i):
    v = doc['bufferViews'][i]
    start = 28+length+v.get('byteOffset',0)
    return raw[start:start+v['byteLength']]

def read(i):
    a = doc['accessors'][i]
    dtype = {5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(view(a['bufferView']),dtype).reshape(a['count'],-1)

def encode(a):
    return base64.b64encode(a.tobytes()).decode()

coat = Image.open(io.BytesIO(view(doc['images'][0]['bufferView']))).convert('RGB')
# Whiskers sample a reserved cream texel in the atlas margin.
coat.paste((235,219,187),(0,0,5,5))
coat.save(out/'Close.webp',quality=94)
pixels = np.array(coat)
for level,limits in [('Usual',[4200,2400]),('Far',[1250,550]),('Close',[None]*8)]:
    rows,indices,colours = [],[],[]
    for mesh,limit in zip(doc['meshes'],limits):
        p = mesh['primitives'][0]
        attr = {k:read(i) for k,i in p['attributes'].items()}
        xyz = attr['POSITION']
        faces = read(p['indices']).reshape(-1,3)
        uv = attr.get('TEXCOORD_0',np.full((len(xyz),2),2/coat.width))
        rgb = pixels[tuple((uv[:,::-1]*pixels.shape[:2]).astype(int).clip(0,coat.width-1).T)]
        if limit:
            # Weld UV splits first. Lower levels use colour sampled on the source.
            unique,inv = np.unique(xyz,axis=0,return_inverse=True)
            xyz2,faces = fs.simplify(unique.astype(float),inv.reshape(-1)[faces].astype(np.int32),target_count=limit)
            sel = cKDTree(xyz).query(xyz2)[1]
            xyz = xyz2
        else:
            sel = np.arange(len(xyz))
        # Pack each joint and its influence together in a signed short.
        skin = attr['JOINTS_0'][sel].astype(int)*1024+np.rint(attr['WEIGHTS_0'][sel]*1023)
        data = np.column_stack([np.rint(xyz*30000),np.rint(attr['NORMAL'][sel]*32767),skin])
        if not limit:
            data = np.column_stack([data,np.rint(uv*32767)])
        indices.append(faces+sum(map(len,rows)))
        rows.append(data)
        colours.append(rgb[sel])
    # Contiguous ear ranges let the mood rig measure each pinna as a whole.
    rows = np.vstack(rows).astype('<i2')
    x,y,z = rows[:,:3].T/30000
    ear = (x<.565)&(x>.41)&(y>.775)&(abs(z)>.05)
    order = np.argsort(ear*(1+(z>0)),kind='stable')
    faces = np.argsort(order)[np.vstack(indices)]
    result = dict(data=encode(rows[order]),index=encode(faces.astype('<u2')),rgb=encode(np.vstack(colours)[order]))
    print(level,len(np.vstack(indices)),len(np.vstack(rows)))
    (out/(level+'.js')).write_text('export default '+json.dumps(result)+';\n')
