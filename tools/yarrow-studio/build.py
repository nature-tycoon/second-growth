# Common yarrow: a dense master in Blender, and the light game models cut from the same leaves and
# stems, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/yarrow-studio/build.py -- tools/yarrow-studio/master [--render]
# Writes js/render3d/geometry/yarrow-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi; GOLD = 2.399963
# The flower stems: (direction, how far out they root, lean outward, height of the plate, its radius)
STEMS = ((.6, .012, .03, .335, .050), (2.3, .060, .07, .262, .042), (3.5, .075, .10, .300, .046), (4.6, .050, .06, .215, .036), (5.7, .085, .09, .245, .041))
LEAVES, LIGHT_LEAVES, PAIRS = 14, 16, 6

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]

# Multipliers: the leaves' of the leaf colour, the rest of the flower colour (look.flower, a creamy white).
STEM, FROND, UNDER = (.30, .42, .26), (.27, .40, .25), (.86, 1.02, .74)
CREAM, WHITE, HEART = (.71, .77, .80), (1.02, 1.09, 1.30), (.62, .66, .52)

def leaves(seed):
    """Narrow feathers from the ground: most sprawl as an untidy mat, every third stands up in the middle."""
    r = random.Random(seed); out = []; a0 = r.uniform(0, TAU)
    for k in range(LIGHT_LEAVES):
        heart = k % 3 == 2
        out.append(dict(a=a0 + k * GOLD + r.uniform(-.3, .3), out=r.uniform(.004, .02), L=r.uniform(.165, .19) if heart else r.uniform(.135, .205),
            rise=r.uniform(.90, 1.02) if heart else r.uniform(.42, .66), droop=r.uniform(.04, .12) if heart else r.uniform(.24, .46),
            reach=r.uniform(.30, .48) if heart else r.uniform(.80, .94), bend=r.uniform(-.22, .22), heart=heart))
    return out

class Leaf:
    def __init__(self, f):
        self.f = f; self.d = Vector((math.cos(f['a']), math.sin(f['a']), 0)); self.s = UP.cross(self.d); self.foot = self.d * f['out']
    def mid(self, t):
        f = self.f; return self.foot + self.d * f['L'] * f['reach'] * t + UP * f['L'] * (f['rise'] * t - f['droop'] * t ** 2.2) + self.s * f['L'] * f['bend'] * t * t
    def along(self, t): return (self.mid(min(1, t + .03)) - self.mid(max(0, t - .03))).normalized()
    def up(self, t): n = self.along(t).cross(self.s).normalized(); return n if n.z >= 0 else -n
    def wide(self, t): return .021 * ramp(-.05, .42, t) * (1 - .80 * ramp(.45, 1, t))    # half its width, tooth tips included
    def tooth(self, t, side, w=1.0):     # the tip of a tooth whose foot is at t: out, forward, and a little up
        return self.mid(t) + (self.s * side * .92 + self.along(t) * .55) * self.wide(t) * w + self.up(t) * self.wide(t) * .28
def leaf_tone(f, t, edge):
    """Deep and green in the heart of the mat, silvery grey toward the teeth."""
    v = .60 + .42 * ramp(0, .75, t) + (.05 if f['heart'] else 0) + .10 * edge
    return [v * (.98 + .06 * edge), v, v * (.92 + .12 * edge)]

class Stem:
    def __init__(self, k, az, out, lean, top, R):
        o = Vector((math.cos(az), math.sin(az), 0)); self.k = k; self.O = o; self.foot = o * out; self.tip = o * (out + lean * top) + UP * top; self.R = R
        self.N = (UP + o * .10).normalized(); self.A = self.N.cross(Vector((.3, .9, .1))).normalized(); self.B = self.N.cross(self.A)
    def on(self, s): return self.foot.lerp(self.tip, s)
    def way(self, a): return self.A * math.cos(a) + self.B * math.sin(a)
    def rim(self, a):                    # seven uneven lobes round the plate
        return self.R * (1 + .035 * math.cos(7 * a + self.k) + .05 * math.sin(2 * a + self.k * 2.1))
    def plate(self, r, a, bump=0.0):     # r: 0 the middle, 1 the rim; nearly flat, turned down at the very edge
        return self.tip + self.way(a) * self.rim(a) * r + self.N * (self.R * (.17 * (1 - r ** 2.4)) + bump)
    def fronds(self):                    # the small feathers up the stem
        return [(.30 + .22 * i, self.k * 1.9 + i * 2.5, .062 - .013 * i) for i in range(3)]
def pebble(k, i): return mix(CREAM, WHITE, (.10, .95, .45, 1.0, .25)[(i * 3 + k) % 5])

def master(name, fs, stems):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    def blade(a, b, side, w, ca, cb): grid(6, 2, lambda t, s: a.lerp(b, t) + side * w * (s * 2 - 1) * math.sin(math.pi * (.16 + .84 * t)), lambda t, s: mix(ca, cb, t))
    for f in fs:
        lf = Leaf(f); grid(18, 2, lambda t, s: lf.mid(t) + lf.s * .0018 * (s * 2 - 1) * (1 - .7 * t), lambda t, s: leaf_tone(f, t, 0))
        for j in range(22):
            t = .10 + .88 * j / 21
            for side in (-1, 1): blade(lf.mid(t), lf.tooth(t, side), lf.along(t), .0028, leaf_tone(f, t, .2), leaf_tone(f, t, 1))
    split = len(verts)
    for p in stems:
        grid(12, 8, lambda t, s: p.on(t * .93) + p.way(s * TAU) * .0042 * (1 - .3 * t), lambda t, s: STEM)
        for i in range(7): a = (i + .3) * TAU / 7; grid(4, 5, lambda t, s: p.on(.90).lerp(p.plate(.70, a, -p.R * .18), t) + p.way(s * TAU) * .0016, lambda t, s: UNDER)
        for t, a, L in p.fronds():
            d = p.way(a); q = p.N.cross(d); e = (d * .8 + UP * .6).normalized(); foot = p.on(t); blade(foot, foot + e * L, q, .0014, FROND, FROND)
            for j in range(9):
                at = foot + e * L * (.15 + .8 * j / 8)
                for side in (-1, 1): blade(at, at + (q * side + e * .6) * L * .22 * math.sin(math.pi * (.2 + .7 * j / 8)), e, .0016, FROND, FROND)
        n = 150
        for i in range(n):                # the tiny flowers, each a low dome
            r = math.sqrt((i + .5) / n) * .97; a = i * GOLD; c = p.plate(r, a); size = p.R * .092; tone = pebble(p.k, i)
            grid(3, 6, lambda t, s: c + p.way(s * TAU) * size * math.sin(t * math.pi / 2 + .02) + p.N * size * .8 * math.cos(t * math.pi / 2), lambda t, s: mix(HEART, tone, ramp(.1, .6, t)))
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for q in me.polygons: q.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob, split

# How much sky each point sees past the master.
SKY = []
for k in range(160):
    z = 1 - (k + .5) / 160; a = k * GOLD; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), z))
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
    def face(self, a, b, c):             # wound so its front is the side it faces
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def clump(fs, tree, lo):
    """Light: a leaf is four arrowheads strung nose to tail, so its edge is notched for 4 triangles. Close: twelve teeth and a tip on the midrib's own points, 13."""
    m = Mesh(tree)
    for f in fs[:LIGHT_LEAVES if lo else LEAVES]:
        lf = Leaf(f)
        def vert(p, t, edge, side=0):
            u = lf.up(t); return m.put(p, (u * .5 + UP * .65 + lf.s * side * .3).normalized(), [c * (1.10 if lo else 1.04) for c in leaf_tone(f, t, edge)], u)
        if lo:
            for t0, t1, w in ((.02, .46, .62), (.24, .66, 1.18), (.46, .84, 1.18), (.64, 1.0, 1.18)):
                m.face(vert(lf.mid(t0) - lf.s * lf.wide(t0 + .1) * w, t0, .6, -1), vert(lf.mid(t0) + lf.s * lf.wide(t0 + .1) * w, t0, .6, 1), vert(lf.mid(t1), t1, .3))
            continue
        ts = [.06 + .82 * (j / PAIRS) for j in range(PAIRS + 1)]; rib = [vert(lf.mid(t), t, 0) for t in ts]
        for j in range(PAIRS):
            for side in (-1, 1): t = ts[j] + .06; far = min(.97, ts[j + 1] + .075); m.face(rib[j], vert(lf.mid(far), far, .3), vert(lf.tooth(t, side, 1.12), t, 1, side))    # (a foot runs on under the next tooth, so the blade stays whole)
        w = lf.s * .007
        m.face(vert(lf.mid(ts[-1]) - w, ts[-1], .5, -1), vert(lf.mid(ts[-1]) + w, ts[-1], .5, 1), vert(lf.mid(1), 1, 1))
    return m

def bloom(stems, tree, lo):
    """Each plate is one shape. Light: a seven-cornered low dome. Close: three rings, pebbled by height and tone, over a pale green cone."""
    m = Mesh(tree, .74)
    for p in stems:
        n = (p.O * .6 + UP * .6).normalized(); side = UP.cross(p.O) * (.0062 if lo else .0046); top = p.on(.97)
        a, b, c = m.put(p.foot - side, n, STEM, p.O), m.put(p.foot + side, n, STEM, p.O), m.put(top if lo else top - side * .7, n, STEM, p.O); m.face(a, b, c)
        if not lo: m.face(b, m.put(top + side * .7, n, STEM, p.O), c)
        for t, az, L in p.fronds()[:1 if lo else 3]:
            d = p.way(az); q = p.N.cross(d); e = (d * .8 + UP * .6).normalized(); foot = p.on(t); nn = (UP - e * e.z + UP * .3).normalized()
            for s0, s1, w in (((0, 1, .24),) if lo else ((0, .55, .17), (.28, .80, .25), (.55, 1, .20))):
                g = foot + e * L * s0; m.face(m.put(g - q * L * w, nn, FROND, nn), m.put(g + q * L * w, nn, FROND, nn), m.put(foot + e * L * s1, nn, FROND, nn))
        def spot(r, a, tone, bump=0.0): return m.put(p.plate(r, a, bump), (p.N + p.way(a) * .45 * r).normalized(), tone, p.N)
        if lo:
            mid = spot(0, 0, mix(CREAM, WHITE, .35)); rim = [spot(1.04, (j + .5) * TAU / 7 - p.k / 7, mix(CREAM, WHITE, (.95, .6, 1, .7, .9, .55, .8)[j])) for j in range(7)]
            for j in range(7): m.face(mid, rim[j], rim[(j + 1) % 7])
            continue
        mid = spot(0, 0, CREAM); inner = [spot(.36, j * TAU / 6, pebble(p.k, j), p.R * (.07 if j % 2 else -.03)) for j in range(6)]
        outer = [spot(.72, j * TAU / 12, pebble(p.k, j * 2 + 1), p.R * (.07 if j % 2 else -.05)) for j in range(12)]
        rim = [spot(1.04 if j % 2 else .93, j * TAU / 14 - (p.k + math.pi) / 7, pebble(p.k, j) if j % 2 else mix(CREAM, HEART, .5)) for j in range(14)]
        for j in range(6): m.face(mid, inner[j], inner[(j + 1) % 6])
        def zip_rings(A, B):              # joins two rings of different counts, always taking the shorter step
            i = j = 0; na, nb = len(A), len(B); o = min(range(nb), key=lambda k: (m.pos[B[k]] - m.pos[A[0]]).length)
            while i < na or j < nb:
                a, b, a1, b1 = A[i % na], B[(o + j) % nb], A[(i + 1) % na], B[(o + j + 1) % nb]
                if j >= nb or i < na and (m.pos[a1] - m.pos[b]).length < (m.pos[b1] - m.pos[a]).length: m.face(a, a1, b); i += 1
                else: m.face(a, b1, b); j += 1
        zip_rings(inner, outer); zip_rings(outer, rim)
        cup = m.put(p.on(.90), UP, STEM, -UP); low = [m.put(p.plate(1.0, (j + .5) * TAU / 7 - p.k / 7, -p.R * .03), (p.way((j + .5) * TAU / 7) + UP * .25).normalized(), UNDER, -UP) for j in range(7)]
        for j in range(7): m.face(cup, low[j], low[(j + 1) % 7])
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
stems = [Stem(k, *s) for k, s in enumerate(STEMS)]; data, report, splits = [], [], {}
for v, seed in enumerate((11, 29)):
    fs = leaves(seed); trees = []
    for part, ps in (('leaves', []), ('bloom', stems)):    # (the leaves are lit without the stems, which are only there in bloom)
        ob, split = master(f'yarrow-{v}-{part}', fs, ps); me = ob.data; splits[ob.name] = split
        trees.append(BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])); ob.location = (v * .5, 0 if part == 'bloom' else .6, 0)
        if ps: dense = sum(len(p.vertices) - 2 for p in me.polygons)
    levels = [clump(fs, trees[0], False), clump(fs, trees[0], True)]; data.append([pack(m) for m in levels])
    if not v: flowers = [bloom(stems, trees[1], False), bloom(stems, trees[1], True)]
    report.append(dict(master=dense, close=len(levels[0].tri), light=len(levels[1].tri), top=round(max(p.z for p in levels[1].pos), 3)))
report.append(dict(bloom=[len(m.tri) for m in flowers]))
path = os.path.join(ROOT, 'js/render3d/geometry/yarrow-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/yarrow-studio/build.py. Two plants, each close then light, and the flower stems both wear in bloom: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const bloom = ' + json.dumps([pack(m) for m in flowers], separators=(',', ':')) + ';\n')
print('YARROW', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or flower cream where the stems are
    me = ob.data; at = me.color_attributes['Tone']
    for k in range(len(at.data)): g = (.254, .352, .202) if k < splits[ob.name] else (.896, .871, .716); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'yarrow.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'yarrow.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.3
    cam.location = (.25, -5 + .3, 3.5); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'yarrow-master.png'); bpy.ops.render.render(write_still=True)
