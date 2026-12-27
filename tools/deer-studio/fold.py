"""Transfer locked clay motion onto compact skins, preserving offsets from the master."""
from bake import *
for name in ['Doe','Buck']:
    keys=np.load(out/(name+'Keys.npy'))
    tree=cKDTree(keys[0])
    for level in ['Usual','Far','Elk']:
        stage='cow' if name=='Doe' else 'hard'
        module=(dest/f'bt{stage}-{level}.js').read_text()
        raw=json.loads(module[15:-2])[0]
        a=np.frombuffer(base64.b64decode(raw),'u1').reshape(-1,22)
        p=a[a[:,16]<10,:6].copy().view('<i2')[:,[0,2,1]]*[1,-1,1]/(12000*unit)
        dist,ids=tree.query(p,k=12)
        # Local least-squares fit of displacement, keeping a small ridge on the normal axis.
        basis=np.concatenate([keys[0,ids]-p[:,None],np.ones((*ids.shape,1))],axis=2)
        bt=basis.transpose(0,2,1)
        weights=(np.linalg.inv(bt@basis+np.diag([1,1,1,0]))@bt)[:,3]
        delta=np.array([np.einsum('ij,ijk->ik',weights,(k-keys[0])[ids]) for k in keys[1:]])
        delta[:,p[:,2]<24]=0
        from relax import relax
        from stance import planted
        faces=np.frombuffer(base64.b64decode(json.loads(module[15:-2])[1]),"<u2").reshape(-1,3)
        # Start from the packed 03 motion, then protect the shoulder seam again.
        original=np.rint(relax(p,delta,faces)*32)/32
        delta=relax(p,planted(p,original),faces)
        data=np.rint(delta[:,:,[0,2,1]]*[1,1,-1]*32).astype('<i2')
        (dest/f'bt{stage}-{level}-fold.js').write_text('export default "'+encode(data)+'";\n')
