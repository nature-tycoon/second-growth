"""Pack the three studio GLBs into instanced skins. Run from the repo root."""
import base64, io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

source = Path(sys.argv[1] if len(sys.argv)>1 else 'tools/release-output/bear-studio')
dest = Path('assets/bear')
dest.mkdir(exist_ok=True)

def encoded(a):
    return base64.b64encode(a.tobytes()).decode()

for name in ['Bear','Usual','Far']:
    level = 'Close' if name == 'Bear' else name
    file = (source / (name+'.glb')).read_bytes()
    size = struct.unpack_from('<I',file,12)[0]
    doc = json.loads(file[20:20+size])
    mesh = doc['meshes'][0]['primitives'][0]

    def view(i):
        v = doc['bufferViews'][i]
        offset = 28 + size + v['byteOffset']
        return file[offset:offset+v['byteLength']]

    def attr(key,n):
        a = doc['accessors'][mesh['attributes'][key]]
        return np.frombuffer(view(a['bufferView']),'<f4').reshape(-1,n)

    image = Image.open(io.BytesIO(view(doc['images'][0]['bufferView']))).convert('RGB')
    image.save(dest/(level+'.webp'),quality=95,method=6)
    uv = attr('TEXCOORD_0',2)
    u,v = ((uv%1)*image.size).astype(int).T
    rgb = np.asarray(image)[v,u]
    data = np.column_stack([attr('POSITION',3)*25000,attr('NORMAL',3)*32767,uv*32767])
    assert np.abs(data).max() < 32768
    index = view(doc['accessors'][mesh['indices']]['bufferView'])
    # Keep the two ear ranges contiguous for the mood and head-pose checks.
    data = data.round().astype('<i2')
    x,y,z = data[:,:3].astype(float).T / 100
    ear = (x >= 99) & (x < 133) & (y > 240) & (abs(z) > 18)
    order = np.argsort(np.sign(z)*ear,kind='stable')
    index = np.argsort(order)[np.frombuffer(index,'<u2')].astype('<u2').tobytes()
    record = dict(data=encoded(data[order]),rgb=encoded(rgb[order]),
                  index=base64.b64encode(index).decode())
    (dest/(level+'.js')).write_text('export default '+json.dumps(record)+';\n')
