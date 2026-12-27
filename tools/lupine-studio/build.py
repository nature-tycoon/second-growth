# Large-leaf lupine: a dense master in Blender, and the light game models cut from the same leaves
# and spires, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/lupine-studio/build.py -- tools/lupine-studio/master [--render]
# Writes js/render3d/geometry/lupine-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi
LEAFLETS = 11                      # to a leaf, close and in the master; the light leaf has 7 broader ones
# The spires: (direction, how far out they root, lean outward, height of the tip, where the flowers start, widest radius, rings of flowers close up)
SPIRES = ((.5, .018, .05, .425, .215, .026, 9), (1.9, .045, .13, .365, .190, .023, 8), (3.3, .050, .10, .335, .180, .022, 7),
    (4.4, .042, .16, .385, .195, .024, 8), (5.6, .055, .12, .295, .175, .019, 6))
SIDES = 5

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]

def leaves(seed):
    """Six low leaves all the way round, tipped outward, and four higher ones over the heart."""
    r = random.Random(seed); out = []; turn = r.uniform(0, 1)
    for k in range(6):
        out.append(dict(ring='out', az=turn + (k + r.uniform(-.17, .17)) / 6 * TAU, reach=.108 * r.uniform(.88, 1.12), h=.085 * r.uniform(.7, 1.35),
            R=.082 * r.uniform(.9, 1.1), tilt=.50 + r.uniform(-.14, .16), spin=r.uniform(0, TAU)))
    turn = r.uniform(0, 1.5)
    for k in range(4):
        out.append(dict(ring='in', az=turn + (k + r.uniform(-.18, .18)) / 4 * TAU, reach=.055 * r.uniform(.8, 1.25), h=.165 * r.uniform(.86, 1.14),
            R=.068 * r.uniform(.88, 1.1), tilt=.24 + r.uniform(-.12, .16), spin=r.uniform(0, TAU)))
    return out

class Leaf:
    def __init__(self, f):
        self.f = f; o = Vector((math.cos(f['az']), math.sin(f['az']), 0)); self.o = o
        self.foot = o * .010; self.hub = o * f['reach'] + UP * f['h']
        self.N = (UP * math.cos(f['tilt']) + o * math.sin(f['tilt'])).normalized()    # the way the open hand faces
        self.A = (o - self.N * o.dot(self.N)).normalized(); self.B = self.N.cross(self.A)
    def stalk(self, t): return self.foot.lerp(self.hub, t) + UP * .03 * math.sin(math.pi * t) * (1 - t)
    def dirs(self, k, n):
        a = self.f['spin'] + (k + .12 * math.sin(k * 2.4 + self.f['spin'])) / n * TAU
        d = self.A * math.cos(a) + self.B * math.sin(a); return d, self.N.cross(d), .92 + .10 * math.cos(a) + .05 * math.sin(k * 5.1)
    def skin(self, k, n, t, x, wide=1.0):    # t: 0 the hub, 1 the tip; x: -1 one edge, 0 the midrib, 1 the other
        d, s, l = self.dirs(k, n); R = self.f['R'] * l; w = R * .135 * wide * max(0, math.sin(math.pi * t ** 1.25)) ** .8
        return self.hub + d * R * t + self.N * R * (.42 * t - .34 * t * t) + s * x * w + self.N * abs(x) * w * .45

def leaf_tone(f, t, x):
    """A multiplier of the leaf colour: pale where the leaflets meet and along each midrib, fresh at the tips, deep in the heart."""
    v = (.96 if f['ring'] == 'out' else 1.08) + .16 * t; pale = max(.8 * (1 - ramp(0, .30, t)), .45 * (1 - ramp(0, .5, abs(x))))
    c = [v * .74, v * .92, v * .84]
    return [c[0] * (1 + .5 * pale), c[1] * (1 + .26 * pale), c[2] * (1 + .3 * pale)]
STALK = (.80, .92, .66)

# ---- a spire: a bare stem, a column of flowers in rings, a green point. Colours multiply the flower colour (violet).
STEM, LOW, HIGH, BUD = (.42, 2.1, .12), (.80, 1.20, 1.10), (1.35, 2.75, 1.38), (1.05, 4.9, .24)
class Spire:
    def __init__(self, az, out, lean, top, start, r, rings):
        self.O = Vector((math.cos(az), math.sin(az), 0)); self.foot = self.O * out; self.tip = self.O * (out + lean * top) + UP * top
        self.axis = (self.tip - self.foot).normalized(); self.X = self.axis.cross(Vector((.3, .9, .1))).normalized(); self.Y = self.axis.cross(self.X)
        self.s = start / top; self.r = r; self.rings = rings; self.len = (self.tip - self.foot).length
    def at(self, u): return self.foot.lerp(self.tip, self.s + (1 - self.s) * u)    # u: 0 the lowest flowers, 1 the point
    def width(self, u): return self.r * (.90 + .10 * ramp(0, .15, u)) * (1 - .86 * max(0, u) ** 1.7)
    def way(self, a): return self.X * math.cos(a) + self.Y * math.sin(a)
    def tone(self, u): return mix(mix(LOW, HIGH, ramp(.05, .85, u)), BUD, ramp(.70, .90, u))

def master(name, fs, spires):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for f in fs:
        lf = Leaf(f)
        for k in range(LEAFLETS): grid(12, 6, lambda t, s: lf.skin(k, LEAFLETS, t, s * 2 - 1), lambda t, s: leaf_tone(f, t, s * 2 - 1))
        grid(12, 6, lambda t, s: lf.stalk(t) + (lf.B * math.cos(s * TAU) + lf.o * math.sin(s * TAU)) * .0035, lambda t, s: STALK)
    for p in spires:
        grid(12, 6, lambda t, s: p.foot.lerp(p.tip, t * .97) + p.way(s * TAU) * .0045, lambda t, s: STEM)
        rows = 13
        for i in range(rows):                # each flower a plump bead, rings turned half a step
            u = (i + .3) / rows; w = p.width(u); n = 8 if u < .6 else 6
            for j in range(n):
                d = p.way((j + .5 * (i % 2)) / n * TAU); c = p.at(u) + d * w * .62; a, b = w * .42, p.len * (1 - p.s) / rows * .72; side = p.axis.cross(d)
                tone = [x * (.92 + .16 * ((i * 7 + j * 3) % 5) / 4) for x in p.tone(u)]
                grid(6, 8, lambda t, s: c + p.axis * b * -math.cos(t * math.pi) + (d * math.cos(s * TAU) + side * math.sin(s * TAU)) * a * math.sin(t * math.pi), lambda t, s: tone)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for q in me.polygons: q.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

# How much sky each point sees past the master.
SKY = []
for k in range(160):
    z = 1 - (k + .5) / 160; a = k * 2.399963; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), z))
def sky(tree, p, off):
    seen = total = 0
    for d, z in SKY:
        weight = .35 + .65 * z; total += weight
        if tree.ray_cast(p + off * .008 + d * .004, d, .6)[0] is None: seen += weight
    return seen / total

class Mesh:
    def __init__(self, tree, dark=.42): self.dark = dark; self.pos, self.nor, self.col, self.tri, self.up, self.tree = [], [], [], [], [], tree
    def put(self, p, n, c, up):
        light = self.dark + (.98 - self.dark) * sky(self.tree, p, up); self.pos.append(p); self.nor.append(n); self.col.append([x * light for x in c]); self.up.append(up); return len(self.pos) - 1
    def face(self, a, b, c):             # wound so its front is the blade's upper side
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def clump(fs, tree, lo):
    """Light: 7 leaflets of one triangle each. Close: 11 of two, folded along the midrib. A stalk of 1 or 2 under each leaf."""
    m = Mesh(tree)
    for f in (fs[:6] + fs[6:8] if lo else fs):    # (light: two of the four high leaves)
        lf = Leaf(f); n = 7 if lo else LEAFLETS
        def vert(k, t, x, wide=1.0):
            d, s, _ = lf.dirs(k, n); return m.put(lf.skin(k, n, t, x, wide), (lf.N * .75 + UP * .5 - s * x * .28 + d * .15 * t).normalized(), leaf_tone(f, t, x), lf.N)
        hub = vert(0, 0, 0)
        for k in range(n):
            if lo: m.face(hub, vert(k, .62, -1.25, 1.45), vert(k, .80, 1.25, 1.45))
            else:
                l, r, tip = vert(k, .56, -1, 1.12), vert(k, .56, 1, 1.12), vert(k, 1, 0); m.face(hub, l, tip); m.face(hub, tip, r)
        side = lf.B * .0045; q = [m.put(lf.stalk(t) + side * x, (lf.o * .5 + UP).normalized(), STALK, lf.o) for t, x in ((0, -1), (0, 1), (.97, 0) if lo else (.97, -.7), (.97, .7))]
        m.face(q[0], q[1], q[2])
        if not lo: m.face(q[1], q[3], q[2])
    return m

def bloom(spires, tree, lo):
    """All five spires as one piece. Light: a three-sided column, 9 triangles, and 1 of stem. Close: the same column, darker, inside
    rings of single-triangle flowers, and 2 of stem. Lit more evenly than the leaves: the violet has to carry at play zoom."""
    m = Mesh(tree, .60)
    for h, p in enumerate(spires):
        def around(u, a, k, c, up=.55):
            d = p.way(a); return m.put(p.at(u) + d * p.width(u) * k, (d * .8 + UP * up).normalized(), c, d)
        wide, deep = (1.22, 1) if lo else (.80, .55); rows = [[around(u, j / 3 * TAU + h, wide, [c * deep for c in p.tone(u)]) for j in range(3)] for u in (0, .72)]
        tip = m.put(p.tip, (UP + p.O * .1).normalized(), p.tone(.84 if lo else 1), UP)
        for j in range(3):
            e = (j + 1) % 3; m.face(rows[0][j], rows[0][e], rows[1][j]); m.face(rows[0][e], rows[1][e], rows[1][j]); m.face(rows[1][j], rows[1][e], tip)
        if not lo:
            for i in range(p.rings):         # each flower hangs its broad end outward, its point tucked against the column above
                u = .90 * (i / p.rings) ** .93; step = .98 / p.rings
                for j in range(SIDES):
                    a = (j + .5 * (i % 2)) / SIDES * TAU + h; c = [x * (.90, 1.0, 1.12)[(i + 2 * j) % 3] for x in p.tone(u + .02)]
                    m.face(around(u, a - .56, 1.10, c), around(u, a + .56, 1.10, c), around(min(.99, u + step * 1.25), a, .72, [x * .62 for x in c], .9))
        n = (UP + p.O).normalized(); side = p.X * .005; top = p.at(.04); q = [m.put(x, n, STEM, p.O) for x in (p.foot - side, p.foot + side, top - side * (0 if lo else .8))]
        m.face(*q)
        if not lo: m.face(q[1], m.put(top + side * .8, n, STEM, p.O), q[2])
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
spires = [Spire(*s) for s in SPIRES]; data, report = [], []
for v, seed in enumerate((7, 23)):
    fs = leaves(seed); trees = []
    for part, ps in (('leaves', []), ('bloom', spires)):    # (the leaves are lit without the spires, which are only there in bloom)
        ob = master(f'lupine-{v}-{part}', fs, ps); me = ob.data
        trees.append(BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])); ob.location = (v * .6, 0 if part == 'bloom' else .75, 0)
    levels = [clump(fs, trees[0], False), clump(fs, trees[0], True)]; data.append([pack(m) for m in levels])
    if not v: flowers = [bloom(spires, trees[1], False), bloom(spires, trees[1], True)]
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri)))
report.append(dict(bloom=[len(m.tri) for m in flowers]))
path = os.path.join(ROOT, 'js/render3d/geometry/lupine-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/lupine-studio/build.py. Two plants, each close then light, and the spires both wear in bloom: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const bloom = ' + json.dumps([pack(m) for m in flowers], separators=(',', ':')) + ';\n')
print('LUPINE', json.dumps(report), os.path.getsize(path))

LEAF_VERTS = 10 * (LEAFLETS * 13 * 7 + 13 * 7)
for ob in list(bpy.context.scene.objects):    # one material: leaf green, or flower violet where the spires are
    me = ob.data; at = me.color_attributes['Tone']
    for k in range(len(at.data)): g = (.114, .283, .084) if k < LEAF_VERTS else (.258, .114, .631); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'lupine.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'lupine.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.6
    cam.location = (.3, -5 + .3, 3.5); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'lupine-master.png'); bpy.ops.render.render(write_still=True)
