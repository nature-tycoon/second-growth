"""b.sh LEVEL.blend game.py -- LEVELS_DIR ASSETS_DIR NAME : write one level for the game (js/render3d/animals/raccoon-sculpt.js reads it).
Pixels: x forward, y to the side, h up. The drinking pose, the joint each point rides and how firmly it rides it are baked per point."""
import sys, os, json, base64, shutil, subprocess, numpy as np, bpy
from pathlib import Path
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here), str(here.parent)]
import form
from wildlife_drink import ramp
from pose import weights
S, A, NAME = sys.argv[sys.argv.index('--')+1:][:3]; d = np.load(f'{S}/{NAME}.npz'); px = lambda p: p*100+[800,0,0]
V, D, tri, N = px(d['position']), px(d['drink']), d['triangles'], d['normal']; w = weights(V); x, y, z = V.T; a = abs(y)
BODY, FL, FR, BL, BR, TAIL, HEAD = 0, 1, 2, 3, 4, 5, 8                    # model-core.js P; the game's left is +z, which is -y here
# The rump rises and tips as it drinks. Let the brush only follow its root, so it hangs as at rest and its rings stay straight.
near = (abs(x-505) < 45)&(abs(z-378) < 70); T = D[near].mean(0)-V[near].mean(0); T[1] = 0; T[2] += 18                  # (and clear of the ground)
lt = ramp(530,385,x+.35*(z-378))*np.maximum(ramp(470,440,x),ramp(230,300,z)); D = D+(V+T-D)*lt[:,None]; print('tail lowest', D[lt > .9][:,2].min().round(1), 'at rest', V[lt > .9][:,2].min().round(1))
def vn(P):
    f = np.cross(P[tri[:,1]]-P[tri[:,0]], P[tri[:,2]]-P[tri[:,0]]); n = np.zeros_like(P)
    for i in range(3): np.add.at(n, tri[:,i], f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
DN = vn(D)+N-vn(V); DN /= np.maximum(np.linalg.norm(DN,axis=1,keepdims=True),1e-9)
# each point rides one joint; where two would share it both have faded to nothing, so the skin never tears
tail = ramp(525,330,x+.35*(z-378))*np.maximum(ramp(470,440,x),ramp(230,300,z)); neck = ramp(1030,1170,x+.35*(z-450)); limb = w['limb']*(1-(1-ramp(330,190,z))*ramp(590,500,x)); other = np.maximum(tail,neck)
L, H, Q = np.maximum(limb-other,0), np.maximum(neck-limb,0), np.maximum(tail-limb,0)
part = np.where(L > 0, np.where(x > 795, np.where(y < 0,FL,FR), np.where(y < 0,BL,BR)), np.where(H > 0,HEAD,np.where(Q > 0,TAIL,BODY))); hold = L+H+Q
ea, eb, ec = form.ear_local(x, z, a); ear = (np.hypot(ea/62,eb/74) < 1.2)&(abs(ec-30*np.hypot(ea/62,eb/74)**2+16) < 26)&(eb > -52)&(z > 640)
part[ear] = 9; hold = np.where(ear, ramp(-52,-12,eb), hold)              # 9: an ear, on the head, held by how far up it is
im = bpy.data.images.load(f'{S}/{NAME}.png'); W = im.size[0]; P = np.empty(W*W*4,'f'); im.pixels.foreach_get(P); P = P.reshape(W,W,4)[...,:3]
uv = d['uv'].reshape(-1,2); key = np.c_[tri.ravel(), np.round(uv*32767).astype(int)]; u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); k = tri.ravel()[first]; UV = uv[first]; index = inv.reshape(-1,3)
out = [V[k], N[k], D[k], DN[k], part[k], hold[k], UV]
wo = bpy.data.objects.get('Whiskers')
if wo:                                                                   # rigid with the skull, coloured from one pale texel
    s = w['head'] > .999; c1, c2 = V[s].mean(0), D[s].mean(0); U_, _, Vt = np.linalg.svd((V[s]-c1).T@(D[s]-c2)); R = (Vt.T@U_.T)
    m = wo.data; p = np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',p); p = px(p.reshape(-1,3)); n = np.empty(len(p)*3,'f'); m.vertices.foreach_get('normal',n); n = n.reshape(-1,3)
    t = np.unravel_index(np.argmin(((P-np.array([.80,.70,.58]))**2).sum(2)),(W,W)); o = len(k); f = np.array([q.vertices[:] for q in m.polygons]); f = np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]]) if f.shape[1] == 4 else f
    index = np.concatenate([index,f+o]); q = len(p); add = [p,n,(p-c1)@R.T+c2,n@R.T,np.full(q,HEAD),np.ones(q),np.tile([(t[1]+.5)/W,(t[0]+.5)/W],(q,1))]; out = [np.concatenate(z2) for z2 in zip(out,add)]
Vo, No, Do, Mo, Po, Ho, UVo = out; assert len(Vo) < 65536
rgb = P[np.clip((UVo[:,1]*W).astype(int),0,W-1), np.clip((UVo[:,0]*W).astype(int),0,W-1)]
b = lambda q, t: base64.b64encode(q.astype(t).tobytes()).decode()
rec = dict(place=b(np.round(np.c_[Vo,Do]*16),'<i2'), uv=b(np.round(np.c_[UVo[:,0],1-UVo[:,1]]*65535),'<u2'), turn=b(np.round(np.c_[No,Mo]*127),'i1'), tag=b(np.c_[Po,np.round(Ho*255),np.round(rgb*255)],'u1'), index=b(index,'<u2'))
os.makedirs(A,exist_ok=True); open(f'{A}/{NAME}.js','w').write('export default '+json.dumps(rec,separators=(',',':'))+'\n'); shutil.copy(f'{S}/{NAME}.png', f'{A}/{NAME}.png')
print('GAME', NAME, len(index), 'triangles', len(Vo), 'points', {int(q): int((Po == q).sum()) for q in np.unique(Po)}, os.path.getsize(f'{A}/{NAME}.js')//1024, 'KB')
