"""blender -b --python build.py -- PACKET REVISION : mesh the body, sculpt the face, save the master."""
import sys, os, numpy as np, bpy, openvdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form; from form import sm, GROUND
P, REV = sys.argv[sys.argv.index('--')+1:][:2]; assert not os.path.exists(f'{P}/{REV}.blend'), 'choose a new revision'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = float(os.environ.get('STEP', 2.2)); lo = np.array([84., -14., 0.]); hi = np.array([1462., 748., 262.]); n = np.ceil((hi-lo)/S).astype(int)
y = (lo[2]+np.arange(n[2])*S)[None,None,:].astype('f'); h = (lo[1]+np.arange(n[1])*S)[None,:,None].astype('f')
F = np.empty(n, 'f')
for i in range(0, n[0], 40):
    x = (lo[0]+np.arange(i, min(i+40, n[0]))*S)[:,None,None].astype('f')
    X, H, Y = np.broadcast_arrays(x, h, y); F[i:i+40] = form.surface(X, H, Y)
F = np.clip(np.concatenate([F[:,:,:0:-1], F], 2), -4*S, 4*S).astype('f')
# even out joins without softening ears, face or toes
xs = (lo[0]+np.arange(n[0])*S)[:,None,None]; hs = (lo[1]+np.arange(n[1])*S)[None,:,None]
rim = (sm(1105,1125,xs)*sm(1262,1245,xs)*sm(655,675,hs)).astype('f')    # ear rims
muz = (sm(1345,1368,xs)*sm(1418,1404,xs)*np.ones_like(hs)).astype('f')
soft = (sm(40,95,hs)*(1-sm(1100,1170,xs))).astype('f')
for i in range(16):
    for ax in range(3):
        G = F.copy(); a = [slice(None)]*3; b = a[:]; c = a[:]; a[ax], b[ax], c[ax] = slice(1,-1), slice(None,-2), slice(2,None)
        G[tuple(a)] = .5*F[tuple(a)]+.25*(F[tuple(b)]+F[tuple(c)]); F += (G-F)*(np.maximum(soft, .7) if i < 2 else np.maximum(np.maximum(soft, .8*rim), .9*muz) if i < 7 else np.maximum(soft, .9*muz) if i < 9 else soft)
g = openvdb.FloatGrid(4*S); g.copyFromArray(F); pts, quads = g.convertToQuads(isovalue=0.)
pts = pts*S+[lo[0], lo[1], -(n[2]-1)*S]; print('verts', len(pts), 'quads', len(quads), flush=True)
V = np.stack([pts[:,0]-800, pts[:,2], pts[:,1]], 1)/100
me = bpy.data.meshes.new('Raccoon'); me.from_pydata(V, [], quads.tolist()); me.update()
o = bpy.data.objects.new('Master', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
import bmesh
bm = bmesh.new(); bm.from_mesh(me)
seen = set(); parts = []                                        # keep the one connected skin
bm.verts.ensure_lookup_table()
for v in bm.verts:
    if v.index in seen: continue
    st = [v]; seen.add(v.index); part = []
    while st:
        q = st.pop(); part.append(q)
        for e in q.link_edges:
            w = e.other_vert(q)
            if w.index not in seen: seen.add(w.index); st.append(w)
    parts.append(part)
parts.sort(key=len); print('parts', [len(p) for p in parts])
for p in parts[:-1]: bmesh.ops.delete(bm, geom=p, context='VERTS')
face = [e for e in bm.edges if all(v.co.x > 4.72 and v.co.z > 4.55 for v in e.verts)]     # finer skin on the face
bmesh.ops.subdivide_edges(bm, edges=face, cuts=1, use_grid_fill=True, smooth=0)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.update()
def read(k='co'):
    p = np.empty(len(me.vertices)*3, 'f'); me.vertices.foreach_get(k, p); return p.reshape(-1,3).astype(float)
if read('normal')[np.argmax(read()[:,2])][2] < 0: me.flip_normals(); me.update()
for name in ('face.py',):
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
    if os.path.exists(f): exec(open(f).read())
p = read(); z = p[:,2]*100; p[:,2] = np.where(z < 6, 1.5+(z-1.5)*.25, z)/100; p[:,2] -= p[:,2].min()       # flat soles
me.vertices.foreach_set('co', p.astype('f').ravel()); me.update()
for f in me.polygons: f.use_smooth = True
print('MASTER', len(me.vertices), 'x', p[:,0].min()*100+800, p[:,0].max()*100+800, 'w', p[:,1].max()*100, 'h', p[:,2].max()*100)
import coat
q = read(); C = np.ones((len(q),4),'f'); C[:,:3] = coat.coat(q[:,0]*100+800, q[:,2]*100, q[:,1]*100)
a = me.color_attributes.new('Coat','FLOAT_COLOR','POINT'); a.data.foreach_set('color_srgb', C.ravel()); me.color_attributes.active_color = a
bpy.ops.wm.save_as_mainfile(filepath=f'{P}/{REV}.blend')
