# Reed canarygrass: a dense master in Blender, and the light game models cut from the same stems,
# blades and plume, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/canarygrass-studio/build.py -- tools/canarygrass-studio/master [--render]
# Writes js/render3d/geometry/reedcanary-data.js; the masters (.blend, .ply) and picture go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
# Not a bunch: the model is a small square of mat, stems standing apart from feet of their own, so
# neighbours close up into one stand with no tufts in it.
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi
# One shape, turned every way in the game (as the bulrush): the plume's draw call takes the place of a second shape's.
# Its stems: (foot x, foot y, height, turn of its blades, blades up its length)
STEMS = ((.040, .030, .390, .3, 3), (-.130, .070, .345, 1.5, 3), (.085, -.135, .365, 2.4, 3), (-.075, -.105, .325, .9, 2), (.150, .115, .335, 2.0, 2))
LIGHT, LIGHT_BLADES = 3, 2           # stems kept at play zoom, and the blades on each
PLUME = (-.030, .050, .545, .4)      # foot x, foot y, height, turn: one on every plant, about one stem in five
HEAD = .150                          # the plume's length
W = .0165                            # half a blade's width at its widest

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t): return (.55 + .45 * ramp(0, .3, t)) * (1 - ramp(.42, 1.04, t))

class Stem:
    def __init__(self, x, y, top, turn, lean=.02):
        self.foot = Vector((x, y, .001)); self.top, self.turn = top, turn
        self.lean = Vector((math.cos(turn * 2.3), math.sin(turn * 2.3), 0)) * lean
    def at(self, t): return self.foot + UP * self.top * t + self.lean * self.top * t * t

class Blade:
    N = 48
    def __init__(self, stem, t0, az, elev, droop, L, shade, roll):
        out = Vector((math.cos(az), math.sin(az), 0)); self.side = Vector((-math.sin(az), math.cos(az), 0)); p = stem.at(t0)
        self.high, self.shade, self.roll, self.p, self.t = p.z, shade, roll, [p.copy()], []
        for k in range(self.N):
            u = (k + .5) / self.N; e = elev - droop * u ** 1.7; d = out * math.cos(e) + UP * math.sin(e)
            self.t.append(d); p = p + d * L / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):                   # along, across, and the face that looks up
        T = self.t[min(self.N, int(t * self.N))]; q = self.roll * t; F = -T.cross(self.side).normalized()
        if F.z < 0: F = -F
        return T, self.side * math.cos(q) + F * math.sin(q), F * math.cos(q) - self.side * math.sin(q)
    def skin(self, t, x, w=None):         # x: -1 one edge, 1 the other
        T, S, F = self.frame(t); w = width(t) * W if w is None else w; return self.at(t) + S * x * w - F * w * .2 * (1 - x * x)

def sward():
    """A square of mat: its stems, and each stem's blades, one above another on alternate sides."""
    r = random.Random(31); out = []
    for x, y, top, turn, n in STEMS:
        s = Stem(x, y, top, turn); bl = []
        for k in range(n):                # from the top down: the lower ones stand out wider
            t0 = .74 - k * .25 + r.uniform(-.03, .03)
            bl.append(Blade(s, t0, turn + k * math.pi + r.uniform(-.35, .35), .92 - .17 * k + r.uniform(-.08, .08), .80 + r.uniform(-.1, .15), (.215 + .012 * k) * r.uniform(.9, 1.08), r.uniform(.93, 1.07), r.uniform(-.3, .3)))
        out.append((s, bl))
    return out

def tone(z, tip=0, shade=1):
    """Colour as a multiplier of the leaf colour: dead straw at the ground, darker low in the stand, pale at the tips."""
    straw, v = 1 - ramp(.0, .085, z), (.70 + .46 * ramp(.03, .30, z) + .10 * tip) * shade
    return [v * (1 + .42 * straw), v * (1 + .10 * straw), v * (1 - .12 * straw)]

STALK, SEED = (.74, .92, .66), (1.02, .98, 1.0)   # (multiply the plume's colour)

def master(name, sw, plume):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): p = at(i / rows, j / cs); verts.append(p); cols.append(colour(i / rows, p))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    ring = lambda p, r, a: p + Vector((math.cos(a), math.sin(a), 0)) * r
    for s, bl in sw:
        grid(40, 8, lambda t, j: ring(s.at(t), .0052 * (1 - .75 * t), j * TAU), lambda t, p: tone(p.z))
        for b in bl:
            for back in (0, 1):
                def skin(t, j): return b.skin(t, j * 2 - 1) - b.frame(t)[2] * back * .003 * math.sin(math.pi * j)
                grid(48, 6, skin, lambda t, p: tone(p.z, t, b.shade))
    leafy = len(verts)
    for k in (plume,):
        low = 1 - HEAD / k.top
        grid(24, 8, lambda t, j: ring(k.at(t * low), .0030 - .0010 * t, j * TAU), lambda t, p: STALK)
        grid(80, 14, lambda t, j: ring(k.at(low + (1 - low) * t), .0130 * swell(t) * (.72 + .28 * abs(math.sin(t * 34 + round(j * 3) * 1.1))) + .0004, j * TAU), lambda t, p: SEED)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob['leafy'] = leafy; bpy.context.scene.collection.objects.link(ob); return ob
def swell(t): return math.sin(math.pi * min(1, t * .88 + .10)) ** .8

# How much sky each point sees past the master and the stand all round it.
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
    def face(self, a, b, c):              # wound so its front is the upper side
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def mat(sw, tree, lo):
    """Light, 9: three stems and six blades, a triangle each, broad enough to close the stand. Close, 44: five stems and thirteen bending blades of 3."""
    m = Mesh(tree, .5)
    for s, bl in sw[:LIGHT] if lo else sw:
        a = s.turn + math.pi / 2; w = Vector((math.cos(a), math.sin(a), 0)); n = Vector((math.cos(s.turn), math.sin(s.turn), 0)); r = .021 if lo else .0085
        def put(p): return m.put(p, n * .3 + UP, tone(p.z), n)
        m.face(put(s.foot - w * r), put(s.foot + w * r), put(s.at(1)))
        for b in bl[:LIGHT_BLADES] if lo else bl:
            def vert(t, x, w=None): T, S, F = b.frame(t); p = b.skin(t, x, w); return m.put(p, F * .5 + UP * .8 + S * x * .12, tone(p.z, t, b.shade), F)
            if lo: m.face(vert(.0, -1, .030), vert(.30, 1, .032), vert(.98, 0))
            else:
                A, B = (vert(0, -1), vert(0, 1)), (vert(.46, -1, W * 1.08), vert(.46, 1, W * 1.08))
                m.face(A[0], A[1], B[0]); m.face(A[1], B[1], B[0]); m.face(*B, vert(1, 0))
    return m

def head(k, tree, lo):
    """The plume on its stalk. Light, 3: a stalk and a two-triangle plume. Close, 12: a crossed plume with loose side tufts."""
    m = Mesh(tree, .7); low = 1 - HEAD / k.top
    def side(a): return Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    def put(p, c, n): return m.put(p, n * .35 + UP, c, n)
    w, n = side(k.turn); r = .0050 if lo else .0038
    m.face(*(put(p, STALK, n) for p in (k.foot - w * r, k.foot + w * r, k.at(low + .05))))
    for a in ((k.turn,) if lo else (k.turn, k.turn + math.pi / 2)):
        w, n = side(a); R = .0230 if lo else .0112; c = low + (1 - low) * .36
        A, B, C, D = put(k.at(low), SEED, n), put(k.at(c) - w * R, SEED, n), put(k.at(c) + w * R, SEED, n), put(k.at(1), SEED, n)
        m.face(A, C, B); m.face(B, C, D)
    if not lo:
        for j in range(7):                # tufts that stand off the plume, so its edge is soft
            w, n = side(k.turn + .8 + j * 2.4); t = low + (1 - low) * (.06 + .10 * j)
            m.face(put(k.at(t), SEED, n), put(k.at(t + .055), SEED, n), put(k.at(t + .110) + w * (.0150 - .0013 * j), SEED, n))
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
plume, sw = Stem(*PLUME, lean=.02), sward()
ob = master('canarygrass', sw, plume); me = ob.data
vs, fs = [p.co.copy() for p in me.vertices], [tuple(p.vertices) for p in me.polygons]; near, nf = [], []
for ox, oy in ((0, 0), (.3, .06), (-.3, -.06), (.05, .3), (-.05, -.3)):   # the stand goes on all round
    base = len(near); near += [p + Vector((ox, oy, 0)) for p in vs]; nf += [tuple(i + base for i in f) for f in fs]
tree = BVHTree.FromPolygons(near, nf)
levels = [mat(sw, tree, lo) for lo in (False, True)]; tops = [head(plume, tree, lo) for lo in (False, True)]
report = dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri), heads=[len(m.tri) for m in tops])
path = os.path.join(ROOT, 'js/render3d/geometry/reedcanary-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/canarygrass-studio/build.py. One square of mat, close then light, and the plume it wears: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps([[pack(m) for m in levels]], separators=(',', ':')) + ';\nexport const heads = ' + json.dumps([pack(m) for m in tops], separators=(',', ':')) + ';\n')
print('CANARYGRASS', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or dusty purple where the plumes are
    me = ob.data; at = me.color_attributes['Tone']; n = ob['leafy']
    for k in range(len(at.data)): g = (.30, .46, .16) if k < n else (.42, .27, .33); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mt = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mt.use_nodes = True; nt = mt.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .7; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mt)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'canarygrass.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'canarygrass.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1000, 640; sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, -.4, .3); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .55, .55, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = .95
    cam.location = (0, -5, 2.2); cam.rotation_euler = (math.radians(68), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'canarygrass-master.png'); bpy.ops.render.render(write_still=True)
