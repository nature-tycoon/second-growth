"""Pack approved studio GLBs for the instanced renderer. No build step at play time."""
import base64, io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
root = here.parents[1]
output = root/'assets/elk'
output.mkdir(parents=True, exist_ok=True)

def encode(a):
    return base64.b64encode(a.tobytes()).decode()

def read(path):
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    def view(i):
        v=doc['bufferViews'][i]
        k=28+n+v.get('byteOffset',0)
        return raw[k:k+v['byteLength']]
    def attr(i):
        a=doc['accessors'][i]
        return np.frombuffer(view(a['bufferView']),'<f4' if a['componentType']==5126 else '<u2').reshape(a['count'],-1)
    prim=doc['meshes'][0]['primitives'][0]
    attrs={k:attr(i) for k,i in prim['attributes'].items()}
    image=Image.open(io.BytesIO(view(doc['images'][0]['bufferView']))).convert('RGB')
    return doc,attr,attrs,attr(prim['indices']).ravel(),image

def palette(doc,attr):
    # The approved rigs move in the sagittal plane. Each joint needs only
    # cos, sin, x, y. Precompose parent and inverse bind once, offline.
    nodes=doc['nodes'][:-1]
    parent={c:i for i,node in enumerate(nodes) for c in node.get('children',[])}
    rest=np.array([node['translation'][:2] for node in nodes])
    bind=rest.copy()
    for i,j in parent.items(): bind[i]+=bind[j]
    clips={}
    for animation in doc['animations']:
        pos=np.tile(rest,(81,1,1))
        rot=np.zeros((81,len(nodes)))
        for channel in animation['channels']:
            values=attr(animation['samplers'][channel['sampler']]['output'])
            j=channel['target']['node']
            if channel['target']['path']=='translation': pos[:,j]=values[:,:2]
            else: rot[:,j]=2*np.arctan2(values[:,2],values[:,3])
        frames=np.zeros((81,16,4))
        frames[:,:,0]=1
        for i in range(len(nodes)):
            if i:
                j=parent[i]
                c,s=np.cos(rot[:,j]),np.sin(rot[:,j])
                x,y=pos[:,i].T.copy()
                pos[:,i]=pos[:,j]+np.stack([c*x-s*y,s*x+c*y],1)
                rot[:,i]+=rot[:,j]
            c,s=np.cos(rot[:,i]),np.sin(rot[:,i])
            x,y=bind[i]
            frames[:,i]=np.stack([c,s,pos[:,i,0]-c*x+s*y,pos[:,i,1]-s*x-c*y],1)
        clips[animation['name']]=frames
    data=np.concatenate([clips[k] for k in ['Walk','Run','Bugle'] if k in clips])
    assert abs(data).max()<3
    return {'frames':encode(np.rint(data*10000).astype('<i2')), 'bind':bind.round(5).tolist()}

def pack(stage,path,level):
    doc,attr,a,index,image=read(path/(level+'.glb'))
    p=a['POSITION']
    x,y,z=p.T
    male=stage!='cow'
    # Classify the sculpt's regions for the existing carcass, ear, pose and contact code.
    X=x/.002+(850 if male else 862)
    Y=(898 if male else 884)-y/.002
    Z=abs(z)/.002
    joints,w=a['JOINTS_0'],a['WEIGHTS_0']
    top=joints[:,0]
    part=np.zeros(len(p),'u1')
    part[(top==1)|(top==2)|(top==15)]=8
    for i,k in enumerate([3,4,1,2]):
        part[(top>=3+i*3)&(top<6+i*3)]=k
    # 30.8 is 35 in the sculpt, after the studios' 12% slimming.
    tail=(X<(399 if male else 387))&(Z<30.8)&(Y<(498 if male else 430))
    part[tail]=5
    if male:
        ear=(Y<242)&(Z>51)&(X<1165)
        rack=(Y<222)&~((X>1060)&(X<1162)&(Z>50)&(Y>170))
        if stage=='bare': rack=(Y<223)&(X>1150)&(X<1194)&(Z>17)&(Z<48)
    else:
        ear=(Y<118)&(Z>49)&(X<1232)
        rack=np.zeros(len(p),bool)
    part[ear & ~rack]=9
    part[rack]=10
    # Group ears and rack into contiguous ranges. UV copies must keep identical skin weights.
    order=np.argsort(part,kind='stable')
    inv=np.empty(len(order),'<u2')
    inv[order]=np.arange(len(order))
    uv=a['TEXCOORD_0']
    pix=np.minimum((uv*image.size).astype(int),np.array(image.size)-1)
    color=np.asarray(image)[pix[:,1],pix[:,0]]
    tag=np.rint(w*255).astype(int)
    tag[:,0]+=255-tag.sum(1)
    weights=tag[:,1:].astype('u1')
    assert (tag>=0).all() and joints.max()<16
    packed=np.concatenate([np.rint(p*12000).astype('<i2').view('u1'),
        np.rint(a['NORMAL']*127).astype('i1').view('u1'),color,
        np.rint(uv*65535).astype('<u2').view('u1'),part[:,None],
        (joints[:,::2]*16+joints[:,1::2]).astype('u1'),weights],axis=1)[order]
    assert packed.shape[1]==22
    # The runtime uses vertex pigment immediately, then the UV coat for detail.
    name=stage+'-'+level
    image.save(output/(name+'.webp'),'WEBP',quality=86,method=4)
    return [encode(packed),encode(inv[index])],palette(doc,attr) if level=='Elk' and stage in ('cow','hard') else None

looks={}
for stage in ['cow','hard','bare','v1','v2','v3']:
    base=here.parent/'release-output'
    path=base/'elk-studio/cow-approved' if stage=='cow' else base/'elk-bull-studio'/('' if stage=='hard' else stage)
    if stage=='cow' and not path.exists(): path=base/'elk-studio'
    looks[stage]={}
    for level in ['Usual','Far','Elk']:
        model,clips=pack(stage,path,level)
        if level=='Usual': looks[stage][level]=model
        else:
            (output/(stage+'-'+level+'.js')).write_text('export default '+json.dumps(model,separators=(',',':'))+';\n')
        if clips: looks[stage]['rig']=clips
    print(stage,flush=True)
(output/'models.js').write_text('// Generated by tools/elk-studio/pack.py from the approved elk.\nexport default '+json.dumps(looks,separators=(',',':'))+';\n')
