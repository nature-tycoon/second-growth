# Blue wildrye: a dense master in Blender, and the light game models cut from the same blades
# and stalks, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/wildrye-studio/build.py -- tools/wildrye-studio/master [--render]
# Writes js/render3d/geometry/wildrye-data.js; the masters (.blend, .ply) and picture go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
# The second bunchgrass, after the fescue's script: taller, looser, broad flat blades that only bend over
# at the tips, leaves partway up the stems and straight, upright, wheat-like spikes.
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi
# Rings of blades for each of the two bunches, inside out: (how many, distance out at the foot, angle up
# from the ground at the foot, how much of it the tip loses, length). Steep, then only the tips bend.
RINGS = (((3, .012, 1.44, .30, .335), (5, .026, 1.25, 1.75, .365), (3, .036, 1.02, 1.65, .270)),
         ((3, .012, 1.40, .45, .365), (5, .030, 1.20, 1.45, .335), (3, .040, .95, 1.50, .250)))
W = .0116                           # half a blade's width at its widest
# The seed stalks: (direction, distance out at the foot, height, lean outward, how far up its leaf sits or 0)
STALKS = ((.4, .012, .560, .035, .50), (1.9, .024, .500, .085, .44), (3.6, .020, .525, .060, .54), (5.1, .028, .455, .110, 0))
HEAD = .125                         # the spike's length

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t): return (.66 + .34 * ramp(0, .4, t)) * (1 - ramp(.5, 1.05, t))

def blades(seed, rings):
    r = random.Random(seed); out = []
    for ring, (n, foot, elev, droop, L) in enumerate(rings):
        turn = r.uniform(0, TAU)
        for k in range(n):
            out.append(dict(az=turn + (k + r.uniform(-.28, .28)) / n * TAU, foot=foot * r.uniform(.8, 1.2), elev=elev + r.uniform(-.1, .1),
                droop=droop * r.uniform(.75, 1.2), L=L * r.uniform(.84, 1.1), W=W * r.uniform(.9, 1.12), roll=r.uniform(-.35, .35),
                shade=r.uniform(.92, 1.08), odd=r.choice((-1, 1)), ring=ring))
    return out

class Blade:
    N = 64
    def __init__(self, f):
        a = f['az']; out = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-math.sin(a), math.cos(a), 0)); p = out * f['foot'] + UP * .001
        self.f, self.side, self.p, self.t = f, side, [p.copy()], []
        for k in range(self.N):
            u = (k + .5) / self.N; e = f['elev'] - f['droop'] * u ** 2.6
            d = out * math.cos(e) + UP * math.sin(e); self.t.append(d); p = p + d * f['L'] / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):                   # along, across, and the face that looks outward and up
        T = self.t[min(self.N, int(t * self.N))]; q = self.f['roll'] * t; F = -T.cross(self.side).normalized()
        if F.z < 0: F = -F
        return T, self.side * math.cos(q) + F * math.sin(q), F * math.cos(q) - self.side * math.sin(q)
    def skin(self, t, x, reach=1.0):      # x: -1 one edge, 1 the other
        T, S, F = self.frame(t); w = width(t) * self.f['W'] * reach; return self.at(t) + S * x * w - F * w * .16 * (1 - x * x)

def tone(f, t):
    """Colour as a multiplier of the leaf colour: a little straw at the foot, paler at the tip."""
    foot, tip, v = 1 - ramp(.02, .28, t), ramp(.55, 1, t), (.74 + .20 * t) * f['shade']
    return [v * (1 + .14 * foot + .10 * tip), v * (1 + .04 * foot + .09 * tip), v * (1 - .22 * foot + .05 * tip)]

# ---- stalks: their colours multiply the head colour (straw); the stem and its leaf greener
STEM, SEED, LEAF = (.70, .86, .74), (1.04, 1.0, .92), (.56, .84, .68)
class Stalk:
    def __init__(self, az, foot, top, lean, leaf):
        self.leaf = Blade(dict(az=az + .5, foot=0, elev=1.12, droop=.9, L=.125, W=.0088, roll=.2)) if leaf else None; self.knot = leaf
        self.O = Vector((math.cos(az), math.sin(az), 0)); self.S = Vector((-math.sin(az), math.cos(az), 0)); self.foot = self.O * foot + UP * .001; self.L, self.lean = top, lean
        self.low = self.at(1 - HEAD / top)
    def at(self, t): return self.foot + UP * self.L * t + self.O * self.L * self.lean * (t + .12 * t ** 3)   # (straight, the spike upright)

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
        low = 1 - HEAD / k.L
        grid(24, 8, lambda t, s: ring(k.at(t * low), .0028 - .0009 * t, s * TAU), lambda t: STEM)
        grid(60, 12, lambda t, s: ring(k.at(low + (1 - low) * t), .0066 * math.sin(math.pi * min(1, t * .9 + .1)) ** .6 * (.80 + .20 * abs(math.sin(t * 30 + (s > .5) * math.pi / 2))) + .0004, s * TAU), lambda t: SEED)
        if k.leaf: grid(24, 4, lambda t, s: k.leaf.skin(t, s * 2 - 1) + k.at(k.knot), lambda t: LEAF)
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
    """Light: 1 triangle a blade: the inner ones wide at the foot, for a solid heart; the rest foot to tip with a broad shoulder at the bend. Close: 5 a long bending blade, 3 the others."""
    m = Mesh(tree, .42)
    for f in fs:
        b = Blade(f); o = f['odd']
        def vert(t, x, reach=1.0):
            T, S, F = b.frame(t); return m.put(b.skin(t, x, reach), F * .55 + UP * .8 + S * x * .12, tone(f, t), F)
        if lo and not f['ring']: m.face(vert(.02, -1, 2.2), vert(.02, 1, 2.2), vert(.97, 0))
        elif lo: m.face(vert(0, -o, 2.2), vert(.46, o, 1.55), vert(.98, 0))
        else:
            rows = [(vert(t, -1, k), vert(t, 1, k)) for t, k in (((0, 1), (.52, 1.08), (.80, 1.15)) if f['ring'] == 1 else ((0, 1), (.62, 1.1)))]
            for A, B in zip(rows, rows[1:]): m.face(A[0], A[1], B[0]); m.face(A[1], B[1], B[0])
            m.face(rows[-1][0], rows[-1][1], vert(1, 0))
    return m

def heads(stalks, tree, lo):
    """All four stalks as one piece. Light: a stem and a two-triangle spike each, 12. Close: crossed spikes, and a leaf partway up three of the stems, 26."""
    m = Mesh(tree, .7)
    for i, k in enumerate(stalks):
        low = 1 - HEAD / k.L; turn = 1.2 + i * .9
        def side(a): return k.O * math.cos(a) + k.S * math.sin(a), k.S * math.cos(a) - k.O * math.sin(a)
        w, n = side(turn); r = .0046 if lo else .0036
        def put(p, c, n): return m.put(p, n * .35 + UP, c, n)
        m.face(*(put(p, STEM, n) for p in (k.foot - w * r, k.foot + w * r, k.at(low + .05))))
        for a in ((turn,) if lo else (turn, turn + math.pi / 2)):   # a spike: widest low down, a long taper to the tip
            w, n = side(a); R = .0090 if lo else .0076; c = low + (1 - low) * .30
            A, B, C, D = put(k.at(low), SEED, n), put(k.at(c) - w * R, SEED, n), put(k.at(c) + w * R, SEED, n), put(k.at(1.0), SEED, n)
            m.face(A, C, B); m.face(B, C, D)
        if k.leaf and not lo:
            def leaf(t, x): T, S, F = k.leaf.frame(t); return m.put(k.leaf.skin(t, x) + k.at(k.knot), F * .55 + UP * .8, LEAF, F)
            a, b, c, d = leaf(0, 0), leaf(.5, -1), leaf(.5, 1), leaf(1, 0); m.face(a, b, c); m.face(b, c, d)
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
stalks = [Stalk(*s) for s in STALKS]; data, tops, report = [], None, []
for v, seed in enumerate((7, 23)):
    fs = blades(seed, RINGS[v]); ob = master(f'wildrye-{v}', fs, stalks); me = ob.data; ob.location = (v * .5, 0, 0)
    tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [bunch(fs, tree, False), bunch(fs, tree, True)]; data.append([pack(m) for m in levels])
    if not v: tops = [heads(stalks, tree, False), heads(stalks, tree, True)]
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri)))
report.append(dict(heads=[len(m.tri) for m in tops]))
path = os.path.join(ROOT, 'js/render3d/geometry/wildrye-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/wildrye-studio/build.py. Two bunches, each close then light, and the seed stalks both wear: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const heads = ' + json.dumps([pack(m) for m in tops], separators=(',', ':')) + ';\n')
print('WILDRYE', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or straw where the stalks are
    me = ob.data; at = me.color_attributes['Tone']; n = ob['leafy']
    for k in range(len(at.data)): g = (.20, .38, .20) if k < n else (.60, .47, .23); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .7; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'wildrye.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'wildrye.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1000, 640; sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, -.4, .3); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .55, .55, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.25
    cam.location = (.25, -5, 2.2); cam.rotation_euler = (math.radians(68), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'wildrye-master.png'); bpy.ops.render.render(write_still=True)
