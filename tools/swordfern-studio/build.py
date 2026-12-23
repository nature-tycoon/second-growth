# Western sword fern: a dense master (every leaflet) in Blender, and the two light game models cut
# from the same fronds, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/swordfern-studio/build.py -- <master folder> [--render]
# Writes js/render3d/geometry/swordfern-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAIRS = 32            # leaflet pairs on a master frond
CLOSE = 7             # teeth a side on the close model: 2 triangles a pair
BARE = 0.10           # the leafless foot of the stalk
WIDE = 0.034          # half the width of a frond at its widest

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t):         # widest a third of the way up, then a long taper to the tip
    if t <= BARE: return 0
    return ramp(BARE - 0.06, 0.36, t) * (1 - max(0, (t - 0.36) / 0.64) ** 1.7)

def fronds(seed):
    """Thirteen fronds in two whorls: an upright vase inside, arching ones outside reaching the ground."""
    r = random.Random(seed); out = []
    for ring, n, elev, droop, length in (('in', 5, 1.36, 1.05, 0.335), ('out', 8, 1.02, 1.42, 0.375)):
        turn = r.random() * 6.28
        for k in range(n):
            out.append(dict(ring=ring, az=turn + (k + r.uniform(-.24, .24)) / n * 2 * math.pi, elev=elev + r.uniform(-.13, .1),
                droop=droop + r.uniform(-.18, .2), L=length * r.uniform(.86, 1.1), bend=r.uniform(-.35, .35), wide=r.uniform(.92, 1.1), old=False))
    out[5 + r.randrange(8)]['old'] = True   # last year's frond, low and going brown
    return out

class Rib:
    """A frond's midrib: a smooth arc, with the sideways and upward directions along it."""
    N = 96
    def __init__(self, f):
        p = Vector((0.008 * math.cos(f['az']), 0.008 * math.sin(f['az']), 0.004)); self.p = [p.copy()]; self.t = []
        for k in range(self.N):
            u = (k + .5) / self.N; e = f['elev'] - f['droop'] * u ** 1.45 - (0.12 if f['old'] else 0); a = f['az'] + f['bend'] * u * u
            d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e))); self.t.append(d)
            p = p + d * f['L'] / self.N; p.z = max(p.z, 0.006); self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):
        T = self.t[min(self.N, int(t * self.N))]; S = T.cross(Vector((0, 0, 1))).normalized(); return T, S, S.cross(T)

FOLD = 0.30           # the two sides stand up from the midrib in a shallow V
def tip(rib, f, t, side, reach=1.0):
    """Where the leaflet springing at t ends: out, a little forward, drooping at its end."""
    T, S, U = rib.frame(t); w = width(t) * WIDE * f['wide'] * reach
    return rib.at(t) + (S * side * math.cos(FOLD) + U * math.sin(FOLD) + T * 0.32) * w - Vector((0, 0, w * 0.12))

def tone(f, t, edge):
    """Colour as a multiplier of the leaf colour: pale rib, fresh tips, a browned old frond."""
    rib = 1 - edge; v = 0.86 + 0.26 * t
    c = [v * (1 + .34 * rib), v * (1 + .20 * rib), v * (1 + .10 * rib)]
    if f['ring'] == 'in': c = [c[0] * 1.10, c[1] * 1.05, c[2] * .96]
    if f['old']: c = [c[0] * 1.6, c[1] * .98, c[2] * .75]
    return c

def master(name, fs):
    verts, faces, cols = [], [], []
    for f in fs:
        rib = Rib(f)
        for k in range(48):                                   # the stalk and rib: a thin three-sided rod
            a, b = k / 48, (k + 1) / 48; base = len(verts)
            for t in (a, b):
                T, S, U = rib.frame(t); q = .0026 * (1 - .75 * t)
                for ang in (.5, 2.6, 4.71): verts.append(rib.at(t) + S * math.cos(ang) * q + U * math.sin(ang) * q); cols.append(tone(f, t, 0))
            faces += [(base + j, base + (j + 1) % 3, base + 3 + (j + 1) % 3, base + 3 + j) for j in range(3)]
        for i in range(PAIRS):
            t = BARE + (1 - BARE) * (i + .5) / PAIRS
            for side in (-1, 1):
                A, B = rib.at(t), tip(rib, f, t, side); D = B - A
                if D.length < 1e-4: continue
                T, S, U = rib.frame(t); along = (T - D.normalized() * T.dot(D.normalized())).normalized(); up = D.normalized().cross(along) * (-side)
                half = f['L'] * (1 - BARE) / PAIRS * .47; base = len(verts); M = 7
                for j in range(M + 1):
                    u = j / M; c = A + D * u + up * (.16 * D.length * u * (1 - u))
                    w = half * (1 - u ** 2.6) * (1 if j else .55)
                    ear = half * .75 if j == 1 else 0         # the sword-hilt lobe at the leaflet's foot
                    for x, lift in ((-w, .10), (0, 0), (w + ear, .10)):
                        verts.append(c + along * x + up * abs(x) * lift); cols.append(tone(f, t, .25 + .75 * u if x else .1 + .7 * u))
                for j in range(M):
                    for q in (0, 1):
                        a = base + j * 3 + q; faces.append((a, a + 1, a + 4, a + 3))
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

# How much sky each point sees past the master's own leaves.
SKY = []
for k in range(160):
    z = 1 - (k + .5) / 160; a = k * 2.399963; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), z))
def sky(tree, p):
    seen = total = 0
    for d, z in SKY:
        weight = .35 + .65 * z; total += weight
        if tree.ray_cast(p + d * .006 + Vector((0, 0, .003)), d, .6)[0] is None: seen += weight
    return seen / total

def reduce(fs, tree, lo):
    pos, nor, col, tri = [], [], [], []
    def put(p, n, c): pos.append(p); nor.append(n); col.append(c); return len(pos) - 1
    for f in fs:
        rib = Rib(f)
        def vert(p, t, side):
            T, S, U = rib.frame(t); n = (U * .75 + S * side * -.35 + Vector((0, 0, .55))).normalized()
            light = .40 + .54 * sky(tree, p); return put(p, n, [c * light for c in tone(f, t, abs(side))])
        if lo:                                                 # a folded blade: foot, widest point, tip
            foot, mid, end = vert(rib.at(.02), .02, 0), vert(rib.at(.5), .5, 0), vert(rib.at(1), 1, 0)
            for s in (-1, 1):                                  # (one shoulder lower than the other: a frond, not an agave leaf)
                t = .34 if s < 0 else .52; e = vert(tip(rib, f, t, s, 1.0), t, s); tri += [[foot, mid, e], [mid, end, e]] if s > 0 else [[foot, e, mid], [mid, e, end]]
        else:                                                  # one triangle a tooth; each foot runs on under the next tooth, so the blade stays solid
            stops = [BARE + (1 - BARE) * (k / CLOSE) ** 1.0 for k in range(CLOSE + 1)]; stops[0] = 0.0
            line = [vert(rib.at(t), t, 0) for t in stops]
            half = [vert(rib.at((a + b) / 2), (a + b) / 2, 0) for a, b in zip(stops[1:], stops[2:])] + [line[-1]] # (where each tooth's foot ends: half way under the next)
            for k in range(CLOSE):
                a, b = max(stops[k], BARE), stops[k + 1]; t = a + (b - a) * .8
                for s in (-1, 1):
                    e = vert(tip(rib, f, t, s, 1.12), t, s); tri.append([line[k], half[k], e] if s > 0 else [line[k], e, half[k]])
    return pos, nor, col, tri

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    pos, nor, col, tri = m
    return [[round(c * 10000) for p in pos for c in game(p)], [round(c * 100) for n in nor for c in game(n)],
        [round(x * 100) for c in col for x in c], [i for t in tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((11, 29)):
    fs = fronds(seed); ob = master(f'swordfern-{v}', fs); ob.location.x = v * .95
    me = ob.data; tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [reduce(fs, tree, False), reduce(fs, tree, True)]
    data.append([pack(m) for m in levels])
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0][3]), light=len(levels[1][3])))
path = os.path.join(ROOT, 'js/render3d/geometry/swordfern-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/swordfern-studio/build.py. Two ferns, each close then light: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Frond'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .5
att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'; mix = nt.nodes.new('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY'
mix.inputs[1].default_value = (.028, .147, .042); nt.links.new(att.outputs['Color'], mix.inputs[0]); nt.links.new(mix.outputs[0], bsdf.inputs['Base Color'])
for ob in list(bpy.context.scene.objects): ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'swordfern.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'swordfern.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 560; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.9
    cam.location = (.475, -5, 3.45); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'swordfern-master.png'); bpy.ops.render.render(write_still=True)
print('SWORDFERN', json.dumps(report), os.path.getsize(path))
