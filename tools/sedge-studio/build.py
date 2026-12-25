# Slough sedge: a dense master in Blender, and the light game models cut from the same blades
# and stalks, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/sedge-studio/build.py -- tools/sedge-studio/master [--render]
# Writes js/render3d/geometry/sloughsedge-data.js; the masters (.blend, .ply) and picture go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
# The fescue's script again (one model is a whole clump), for a wide, dark fountain: long creased leaves
# that climb, then bend over near the tip, and short near-black spikes hanging among the leaf ends.
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi
# Rings of leaves for each of the two clumps, inside out: (how many, distance out at the foot, angle up
# from the ground at the foot, how much of it the tip loses, length). Steep in the middle, wide all round.
RINGS = (((3, .010, 1.42, 1.00, .325), (6, .024, 1.20, 1.90, .365), (5, .036, .88, 1.75, .315)),
         ((3, .012, 1.36, 1.25, .345), (5, .026, 1.12, 1.75, .375), (7, .038, .90, 1.60, .290)))
LIGHT = (3, 4, 4)                   # of each ring's leaves, how many the play zoom clump keeps (wider)
W = .0125                           # half a leaf's width at its widest
# The flower stalks: (direction, distance out at the foot, height, lean outward)
STALKS = ((.4, .012, .325, .22), (2.5, .018, .285, .34), (4.5, .016, .305, .28))
# Each stalk's spikes: (how far up the stalk, length), hanging outward from it; the tip bends over
SPIKES = ((1.0, .078), (.87, .080), (.74, .068))
R = .0070                           # half a spike's width

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t): return (.66 + .34 * ramp(0, .4, t)) * (1 - ramp(.5, 1.05, t))

def blades(seed, rings):
    r = random.Random(seed); out = []
    for ring, (n, foot, elev, droop, L) in enumerate(rings):
        turn = r.uniform(0, TAU)
        for k in range(n):
            out.append(dict(az=turn + (k + r.uniform(-.28, .28)) / n * TAU, foot=foot * r.uniform(.8, 1.2), elev=elev + r.uniform(-.1, .1),
                droop=droop * r.uniform(.75, 1.2), L=L * r.uniform(.84, 1.1), W=W * r.uniform(.9, 1.12), roll=r.uniform(-.35, .35),
                shade=r.uniform(.92, 1.08), odd=r.choice((-1, 1)), ring=ring, light=k * LIGHT[ring] // n != (k - 1) * LIGHT[ring] // n))
    return out

class Blade:
    N = 64
    def __init__(self, f):
        a = f['az']; out = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-math.sin(a), math.cos(a), 0)); p = out * f['foot'] + UP * .001
        self.f, self.side, self.p, self.t = f, side, [p.copy()], []
        for k in range(self.N):
            u = (k + .5) / self.N; e = f['elev'] - f['droop'] * u ** 2.2
            d = out * math.cos(e) + UP * math.sin(e); self.t.append(d); p = p + d * f['L'] / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):                   # along, across, and the face that looks outward and up
        T = self.t[min(self.N, int(t * self.N))]; q = self.f['roll'] * t; F = -T.cross(self.side).normalized()
        if F.z < 0: F = -F
        return T, self.side * math.cos(q) + F * math.sin(q), F * math.cos(q) - self.side * math.sin(q)
    def skin(self, t, x, reach=1.0):      # x: -1 one edge, 1 the other
        T, S, F = self.frame(t); w = width(t) * self.f['W'] * reach; return self.at(t) + S * x * w - F * w * .45 * (1 - abs(x))

def tone(f, t):
    """Colour as a multiplier of the leaf colour: a little brown at the foot, a satin light along the bend."""
    foot, sheen, v = 1 - ramp(.0, .2, t), ramp(.3, .62, t) * (1 - .55 * ramp(.72, 1, t)), (.66 + .16 * t) * f['shade']
    return [v * (1 + .30 * foot + .22 * sheen), v * (1 + .22 * sheen), v * (1 - .20 * foot + .26 * sheen)]

# ---- stalks: their colours multiply the head colour (a dull olive); the spikes near black, the stem green
STEM, SPIKE = (.62, 1.00, .62), (.34, .25, .27)
class Stalk:
    def __init__(self, az, foot, top, lean):
        self.O = Vector((math.cos(az), math.sin(az), 0)); self.S = Vector((-math.sin(az), math.cos(az), 0)); self.foot = self.O * foot + UP * .001; self.L, self.lean = top, lean
    def at(self, t): return self.foot + UP * self.L * (t - .10 * t ** 5) + self.O * self.L * self.lean * (.55 * t + .45 * t ** 4)   # (the top bends outward)
    def spike(self, i):                   # where it hangs from, and which way: down, a little out and to one side
        t, L = SPIKES[i]; side = (i - 1) * .5; d = (self.O * .34 + self.S * side * .8 - UP).normalized()
        return self.at(t) + UP * .004, d, L

def master(name, fs, stalks):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for f in fs:
        b = Blade(f)
        for back in (0, 1):               # a folded blade: a front, and a back that bulges at the foot
            def skin(t, s): T, S, F = b.frame(t); return b.skin(t, s * 2 - 1) - F * back * .005 * (1 - .8 * t) * math.sin(math.pi * s)
            grid(48, 6, skin, lambda t: tone(f, t))
    leafy = len(verts)
    for k in stalks:
        ring = lambda p, r, a: p + (k.O * math.cos(a) + k.S * math.sin(a)) * r
        grid(24, 8, lambda t, s: ring(k.at(t), .0032 - .0014 * t, s * TAU), lambda t: STEM)
        for i in range(len(SPIKES)):
            p, d, L = k.spike(i)
            grid(28, 12, lambda t, s: ring(p + d * L * t, R * math.sin(math.pi * min(1, t * .9 + .08)) ** .5 * (.9 + .1 * math.sin(t * 60 + s * TAU)) + .0003, s * TAU), lambda t: SPIKE)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob['leafy'] = leafy; bpy.context.scene.collection.objects.link(ob); return ob

# How much sky each point sees past the master.
SKY = []
for k in range(160):
    z = 1 - (k + .5) / 160; a = k * 2.399963; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), z))
def sky(tree, p, off):
    seen = total = 0
    for d, z in SKY:
        weight = .35 + .65 * z; total += weight
        if tree.ray_cast(p + off * .008 + d * .003, d, .5)[0] is None: seen += weight
    return seen / total

class Mesh:
    def __init__(self, tree, dark): self.dark = dark; self.pos, self.nor, self.col, self.tri, self.up, self.tree = [], [], [], [], [], tree
    def put(self, p, n, c, up):
        light = self.dark + (1 - self.dark) * sky(self.tree, p, up); self.pos.append(p); self.nor.append(n.normalized()); self.col.append([x * light for x in c]); self.up.append(up); return len(self.pos) - 1
    def face(self, a, b, c):              # wound so its front is the blade's upper side
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def bunch(fs, tree, lo):
    """Light: 1 triangle a leaf: the inner ones wide at the foot, for a solid heart; the rest foot to tip with a broad shoulder at the bend. Close: 5 a leaf of the middle ring, 3 the others."""
    m = Mesh(tree, .40)
    for f in fs:
        if lo and not f['light']: continue
        b = Blade(f); o = f['odd']
        def vert(t, x, reach=1.0):
            T, S, F = b.frame(t); return m.put(b.skin(t, x, reach), F * .6 + UP * .75 + S * x * .2, tone(f, t), F)
        if lo and not f['ring']: m.face(vert(.02, -1, 2.1), vert(.02, 1, 2.1), vert(.92, 0))
        elif lo: m.face(vert(0, -o, 1.8), vert(.5, o, 1.15), vert(1, 0))
        else:
            rows = [(vert(t, -1, k), vert(t, 1, k)) for t, k in (((0, 1), (.46, 1.08), (.78, 1.15)) if f['ring'] == 1 else ((0, 1), (.60, 1.15)))]
            for A, B in zip(rows, rows[1:]): m.face(A[0], A[1], B[0]); m.face(A[1], B[1], B[0])
            m.face(rows[-1][0], rows[-1][1], vert(1, 0))
    return m

def heads(stalks, tree, lo):
    """All three stalks as one piece. Light: stems and five one-triangle spikes, 8. Close: a bent stem and three crossed spikes, 33."""
    m = Mesh(tree, .7)
    for i, k in enumerate(stalks):
        turn = 1.2 + i * .9
        def side(a): return k.O * math.cos(a) + k.S * math.sin(a), k.S * math.cos(a) - k.O * math.sin(a)
        w, n = side(turn); r = .0050 if lo else .0034
        def put(p, c, n): return m.put(p, n * .35 + UP, c, n)
        a, b = put(k.foot - w * r, STEM, n), put(k.foot + w * r, STEM, n)
        if lo: m.face(a, b, put(k.at(1), STEM, n))
        else:
            c, d = put(k.at(.72) - w * r * .8, STEM, n), put(k.at(.72) + w * r * .8, STEM, n); m.face(a, b, c); m.face(c, d, put(k.at(1) + UP * .004, STEM, n))
        for q in (((0, 2) if i else (0,)) if lo else (0, 1, 2)):
            p, d, L = k.spike(q)
            for a in ((turn,) if lo else (turn, turn + math.pi / 2)):
                w, n = side(a)
                if lo: m.face(put(p, SPIKE, n), put(p + d * L * .85 - w * R * 1.7, SPIKE, n), put(p + d * L * .85 + w * R * 1.7, SPIKE, n))
                elif a != turn: m.face(put(p, SPIKE, n), put(p + d * L * .8 - w * R, SPIKE, n), put(p + d * L * .8 + w * R, SPIKE, n))
                else:
                    A, B, C, D = put(p, SPIKE, n), put(p + d * L * .62 - w * R * 1.15, SPIKE, n), put(p + d * L * .62 + w * R * 1.15, SPIKE, n), put(p + d * L, SPIKE, n)
                    m.face(A, C, B); m.face(B, C, D)
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
stalks = [Stalk(*s) for s in STALKS]; data, tops, report = [], None, []
for v, seed in enumerate((7, 23)):
    fs = blades(seed, RINGS[v]); ob = master(f'sedge-{v}', fs, stalks); me = ob.data; ob.location = (v * .5, 0, 0)
    tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [bunch(fs, tree, False), bunch(fs, tree, True)]; data.append([pack(m) for m in levels])
    if not v: tops = [heads(stalks, tree, False), heads(stalks, tree, True)]
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri)))
report.append(dict(heads=[len(m.tri) for m in tops]))
path = os.path.join(ROOT, 'js/render3d/geometry/sloughsedge-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/sedge-studio/build.py. Two bunches, each close then light, and the seed stalks both wear: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const heads = ' + json.dumps([pack(m) for m in tops], separators=(',', ':')) + ';\n')
print('SEDGE', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or straw where the stalks are
    me = ob.data; at = me.color_attributes['Tone']; n = ob['leafy']
    for k in range(len(at.data)): g = (.10, .21, .09) if k < n else (.20, .19, .09); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'sedge.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'sedge.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1000, 640; sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, -.4, .3); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .55, .55, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.15
    cam.location = (.25, -5, 2.2); cam.rotation_euler = (math.radians(68), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'sedge-master.png'); bpy.ops.render.render(write_still=True)
