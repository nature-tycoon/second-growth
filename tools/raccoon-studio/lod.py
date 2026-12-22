"""b.sh MASTER.blend lod.py -- OUTDIR NAME CAP SIZE : reduce the sculpt, unwrap, bake the coat, check it. One detail level per run, so levels run side by side."""
import bpy, sys, os, json, numpy as np
from pathlib import Path
from mathutils.kdtree import KDTree
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here), str(here.parent)]
import coat, form, marks; from form import sm, GROUND
from pose import raccoon_pose, weights
D, NAME, CAP, SIZE = sys.argv[sys.argv.index('--')+1:][:4]; CAP, SIZE = int(CAP), int(SIZE); far = CAP < 5000
o = bpy.data.objects['Master']; bpy.context.view_layer.objects.active = o; o.select_set(True)
if o.data.shape_keys: o.shape_key_clear()
me = o.data
def arr(m, k='co'): a = np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get(k, a); return a.reshape(-1,3).astype(float)
P0, N0 = arr(me), arr(me,'normal'); V = P0*100+[800,0,0]; x, y, z = V.T; a = abs(y)
u, v, q, rho = marks.eye(x, z, a); no, fr = marks.nose(x, z, a)
ea, eb, ec = form.ear_local(x, z, a); er = np.hypot(ea/62, eb/74); isear = (er < 1.2)&(abs(ec-30*er**2+16) < 26)&(z > 610)
w = np.zeros(len(V)); w[(z < 60)&(x > 500)] = .22; w[(x > 1115)&(z > 440)] = .15; w[(x > 1300)&(z > 465)] = .45; w[isear] = .3; w[isear&(er > .82)] = .5
w[(rho < 1.5)&(abs(q) < 30)] = .93; w[(fr > .3)] = .88
g = o.vertex_groups.new(name='Keep')
for lv in np.unique(w): 
    if lv: g.add(np.where(w == lv)[0].tolist(), float(lv), 'REPLACE')
def reduce(target, factor):
    m = o.modifiers.new('r','DECIMATE'); m.vertex_group = 'Keep'; m.invert_vertex_group = True; m.vertex_group_factor = factor; m.use_collapse_triangulate = True; m.use_symmetry = False
    tri = sum(len(f.vertices)-2 for f in o.data.polygons); m.ratio = target/tri; r = m.ratio
    for _ in range(10):
        n = len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
        if n <= target: break
        r *= min(.985, target/n); m.ratio = r; bpy.context.view_layer.update()
    bpy.ops.object.modifier_apply(modifier='r')
WH = 180 if NAME == 'Close' else 0; reduce(70000, .3); reduce(CAP-WH, .16 if far else .24); me = o.data
co = arr(me); tri = np.array([f.vertices[:] for f in me.polygons]); assert tri.shape[1] == 3 and len(tri) <= CAP, len(tri)
E = np.sort(np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),1); ue, cnt = np.unique(E, axis=0, return_counts=True)
# smooth shading taken from the full sculpt
kd = KDTree(len(P0[::2])); [kd.insert(p, i) for i, p in enumerate(P0[::2])]; kd.balance(); nn = np.array([N0[kd.find(p)[1]*2] for p in co]); own = arr(me,'normal'); flip = (nn*own).sum(1) < .5; nn[flip] = own[flip]; print('normals kept from the reduced skin', int(flip.sum()))   # on thin ears the nearest point can be the other side; nn /= np.linalg.norm(nn,axis=1)[:,None]
me.normals_split_custom_set_from_vertices(nn.tolist())
# unwrap: the face gets its own, denser islands
cen = co[tri].mean(1)*100+[800,0,0]; face = (cen[:,0] > 1112)&(cen[:,2] > 470-.9*np.maximum(0,1180-cen[:,0])*0)
if not me.uv_layers: me.uv_layers.new(name='UV')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
for pick in (face, ~face):
    bpy.ops.object.mode_set(mode='OBJECT'); me.polygons.foreach_set('select', pick); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=np.radians(72), island_margin=.004, area_weight=.4)
bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(me.loops)*2,'f'); L = me.uv_layers.active.data; L.foreach_get('uv', uv); uv = uv.reshape(-1,3,2); uv[face] *= 2.1; L.foreach_set('uv', uv.ravel())
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=3/SIZE, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
L = me.uv_layers.active.data; uv = np.empty(len(me.loops)*2,'f'); L.foreach_get('uv', uv); uv = uv.reshape(-1,3,2)
# bake: ask the coat for each texel's resting point, twice as fine, then average down
R = SIZE*2; img = np.zeros((R,R,3)); hit = np.zeros((R,R),bool); pos = np.zeros((R,R,3),'f')
for t, p in zip(uv*R-.5, co[tri]):
    lo = np.maximum(np.floor(t.min(0)).astype(int),0); hi = np.minimum(np.ceil(t.max(0)).astype(int)+1,R); X, Y = np.meshgrid(np.arange(lo[0],hi[0]), np.arange(lo[1],hi[1]))
    A, B, C = t; d = (B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
    if abs(d) < 1e-9: continue
    l0 = ((B[1]-C[1])*(X-C[0])+(C[0]-B[0])*(Y-C[1]))/d; l1 = ((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/d; l2 = 1-l0-l1; k = (l0 >= -1e-3)&(l1 >= -1e-3)&(l2 >= -1e-3)
    pos[Y[k],X[k]] = l0[k][:,None]*p[0]+l1[k][:,None]*p[1]+l2[k][:,None]*p[2]; hit[Y[k],X[k]] = True
q = pos[hit].astype(float); img[hit] = np.concatenate([coat.coat(c[:,0]*100+800, c[:,2]*100, c[:,1]*100) for c in np.array_split(q, 12)])
for _ in range(8):                                                       # bleed past the island edges
    s = np.zeros_like(img); n = np.zeros((R,R))
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)): h2 = np.roll(hit,(dy,dx),(0,1)); s += np.roll(img,(dy,dx),(0,1))*h2[...,None]; n += h2
    f = ~hit&(n > 0); img[f] = (s[f]/n[f][:,None]); hit |= f
img[~hit] = coat.rgb('7a6050'); img = img.reshape(SIZE,2,SIZE,2,3).mean((1,3))
im = bpy.data.images.new(NAME, SIZE, SIZE); px = np.ones((SIZE,SIZE,4),'f'); px[...,:3] = img; im.pixels.foreach_set(px.ravel()); im.filepath_raw = f'{D}/{NAME}.png'; im.file_format = 'PNG'; im.save()
# checks on the real reduced mesh
VV = co*100+[800,0,0]; pose = raccoon_pose(VV, ue, 14); base = np.linalg.norm(VV[ue[:,0]]-VV[ue[:,1]],axis=1); worst = 1; drift = 0; ww = weights(VV); sole = VV[:,2] < 14
for t in np.linspace(0,1,13):
    p = pose(t); r = np.linalg.norm(p[ue[:,0]]-p[ue[:,1]],axis=1)/base; worst = max(worst, r.max(), 1/r.min()); drift = max(drift, abs(p-VV)[sole&(ww['limb'] > .5)].max())
low = pose(1)[VV[:,0] > 1380][:,2].min(); used = hit.mean()
rep = dict(level=NAME, triangles=len(tri)+WH, cap=CAP, vertices=len(co), badEdges=int((cnt != 2).sum()), worstEdge=round(float(worst),2), pawDrift=round(float(drift),2), muzzleGap=round(float(low),2), atlas=SIZE, atlasUsed=round(float(used),2))
print('LEVEL', json.dumps(rep)); json.dump(rep, open(f'{D}/{NAME}.json','w'))
np.savez_compressed(f'{D}/{NAME}.npz', position=co, normal=nn, uv=uv, triangles=tri, drink=(pose(1)-[800,0,0])/100)
for n in list(me.color_attributes): me.color_attributes.remove(n)
mt = bpy.data.materials.new('Coat'); mt.use_nodes = True; nt = mt.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; bs = nt.nodes['Principled BSDF']; nt.links.new(tx.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .85; bs.inputs['Specular IOR Level'].default_value = .12
me.materials.clear(); me.materials.append(mt); im.pack()
if WH:                                                                   # five tapering whiskers a side, up close only
    vs, fs = [], []; near = P0[(V[:,0] > 1340)&(V[:,2] > 480)&(V[:,2] < 540)]
    for sd in (1,-1):
        for i,(x0,h0,L,up,fall) in enumerate(((1372,521,105,.30,46),(1386,517,112,.12,46),(1377,509,110,-.06,42),(1366,507,98,-.24,34),(1392,506,88,-.36,26))):
            pick = np.argmin((near[:,0]*100+800-x0)**2+(near[:,2]*100-h0)**2+1e6*(near[:,1]*sd < 0)); y0 = near[pick,1]*100*sd; b = len(vs)
            for s in range(4):
                t = s/3; rr = .95*(1-t)+.08; c0 = np.array([x0-L*t*(.55+.05*i), h0+L*up*t-fall*t*t, y0-1+L*.80*t])
                vs += [((c0[0]+rr*np.cos(q*2.0944)-800)/100, sd*c0[2]/100, (c0[1]+rr*np.sin(q*2.0944))/100) for q in range(3)]
                if s: fs += [(b+3*s-3+q, b+3*s-3+(q+1)%3, b+3*s+(q+1)%3, b+3*s+q)[::sd] for q in range(3)]
    wm = bpy.data.meshes.new('Whiskers'); wm.from_pydata(vs, [], fs); wo = bpy.data.objects.new('Whiskers', wm); bpy.context.scene.collection.objects.link(wo); wo.select_set(True); assert 2*len(fs) == WH, len(fs)
    ma = bpy.data.materials.new('Whisker'); ma.use_nodes = True; ma.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.80,.70,.58,1); wm.materials.append(ma)
bpy.ops.wm.save_as_mainfile(filepath=f'{D}/{NAME}.blend'); bpy.ops.export_scene.gltf(filepath=f'{D}/{NAME}.glb', use_selection=True, export_normals=True)
assert rep['badEdges'] == 0 and worst < 8 and drift < 6 and abs(low) < 8, rep
