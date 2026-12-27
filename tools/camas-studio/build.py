# Common camas: a dense master in Blender, and the light game models cut from the same leaves and
# stalks, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/camas-studio/build.py -- tools/camas-studio/master [--render]
# Writes js/render3d/geometry/camas-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi; GOLD = 2.399963
# The flower stalks: (direction, how far out they root, lean outward, height of the tip, stars close up, stars at play zoom)
STALKS = ((.5, .022, .04, .400, 8, 7), (2.4, .078, .07, .325, 7, 6), (3.9, .058, .05, .365, 8, 6), (5.5, .092, .08, .275, 6, 5))
START = .50                         # where on a stalk the stars begin
LEAVES, LIGHT_LEAVES = 14, 14

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]

# Multipliers: the leaves' of the leaf colour, the rest of the flower colour (look.flower, a clear blue).
STEM, BUD, EYE = (.72, 1.35, .08), (.82, .86, .80), (5.8, 3.6, .10)
PETAL_IN, PETAL_OUT = (.92, .95, .92), (1.45, 1.45, 1.02)

def leaves(seed):
    """Narrow, grassy blades from the ground: most rise and arch over, every third stands nearly straight."""
    r = random.Random(seed); out = []; a0 = r.uniform(0, TAU)
    for k in range(LEAVES):
        stiff = k % 3 == 2
        out.append(dict(a=a0 + k * GOLD + r.uniform(-.25, .25), out=r.uniform(.006, .026), L=r.uniform(.19, .25) * (1 if stiff else .96),
            reach=r.uniform(.26, .40) if stiff else r.uniform(.60, .84), droop=r.uniform(.10, .22) if stiff else r.uniform(.42, .74), bend=r.uniform(-.12, .12), heart=stiff))
    return out

class Leaf:
    def __init__(self, f):
        self.f = f; self.d = Vector((math.cos(f['a']), math.sin(f['a']), 0)); self.s = UP.cross(self.d); self.foot = self.d * f['out']
    def mid(self, t):
        f = self.f; return self.foot + self.d * f['L'] * f['reach'] * (.35 * t + .65 * t * t) + UP * f['L'] * (.98 * t - f['droop'] * t ** 2.4) + self.s * f['L'] * f['bend'] * t * t
    def up(self, t):
        e = (self.mid(min(1, t + .03)) - self.mid(max(0, t - .03))).normalized(); return self.s.cross(e).normalized() * -1 if self.s.cross(e).z < 0 else self.s.cross(e).normalized()
    def skin(self, t, x, wide=1.0):      # t: 0 the ground, 1 the tip; x: -1 one edge, 0 the keel, 1 the other
        w = .0085 * wide * (.72 + .28 * ramp(0, .35, t)) * (1 - ramp(.45, 1.0, t)); return self.mid(t) + self.s * x * w + self.up(t) * abs(x) * w * .5
def leaf_tone(f, t, x):
    """Deep in the heart of the tuft, fresh toward the tips, a paler keel."""
    v = .66 + .40 * ramp(0, .8, t) + (.05 if f['heart'] else 0); pale = .4 * (1 - ramp(0, .6, abs(x)))
    return [v * .86 * (1 + .4 * pale), v * 1.0 * (1 + .2 * pale), v * .86 * (1 + .25 * pale)]

class Stalk:
    def __init__(self, k, az, out, lean, top, n, few):
        o = Vector((math.cos(az), math.sin(az), 0)); self.k = k; self.O = o; self.foot = o * out; self.tip = o * (out + lean * top) + UP * top; self.n = n; self.few = few
        self.axis = (self.tip - self.foot).normalized(); self.X = self.axis.cross(Vector((.3, .9, .1))).normalized(); self.Y = self.axis.cross(self.X)
    def on(self, s): return self.foot.lerp(self.tip, s)
    def way(self, a): return self.X * math.cos(a) + self.Y * math.sin(a)
    def stars(self, few):
        """Loose stars in a spiral, the lowest the largest and farthest out, all tipped up toward the sky (the game looks down)."""
        n = self.few if few else self.n; out = []
        for i in range(n):
            t = i / (n - 1); a = self.k * 1.3 + i * GOLD; d = self.way(a)
            N = (d * .80 + UP * .72).normalized(); A = (UP - N * UP.dot(N)).normalized()
            out.append(dict(c=self.on(START + (.84 - START) * t) + d * (.030 - .012 * t) + UP * .004, N=N, A=A, B=N.cross(A), R=(.034 - .009 * t) * (1.26 if few else 1), spin=.5 * math.sin(i * 2.1 + self.k), d=d, t=t))
        return out
def ray(st, a): return st['A'] * math.cos(a + st['spin']) + st['B'] * math.sin(a + st['spin'])

def master(name, fs, stalks):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    def spindle(foot, tip, r, c):
        e = (tip - foot).normalized(); X = e.cross(Vector((.31, .9, .2))).normalized(); Y = e.cross(X)
        grid(8, 8, lambda t, s: foot.lerp(tip, t) + (X * math.cos(s * TAU) + Y * math.sin(s * TAU)) * r * math.sin(math.pi * t ** .8), lambda t, s: c)
    for f in fs:
        lf = Leaf(f); grid(18, 6, lambda t, s: lf.skin(t, s * 2 - 1), lambda t, s: leaf_tone(f, t, s * 2 - 1))
    split = len(verts)
    for p in stalks:
        grid(14, 8, lambda t, s: p.on(t * .97) + p.way(s * TAU) * .0036 * (1 - .4 * t), lambda t, s: STEM)
        for st in p.stars(False):
            R = st['R']; grid(3, 6, lambda t, s: p.on(START + (.84 - START) * st['t']).lerp(st['c'], t) + p.way(s * TAU) * .0013, lambda t, s: STEM)
            for k in range(6):
                e = ray(st, k * TAU / 6); q = st['N'].cross(e)
                grid(8, 4, lambda t, s: st['c'] + e * R * t + q * R * .17 * (s * 2 - 1) * math.sin(math.pi * (.10 + .90 * t) ** .9) + st['N'] * R * .20 * t * t, lambda t, s: mix(PETAL_IN, PETAL_OUT, t))
                e = ray(st, (k + .5) * TAU / 6); spindle(st['c'], st['c'] + e * R * .42 + st['N'] * R * .34, R * .028, EYE)
            spindle(st['c'] - st['N'] * R * .05, st['c'] + st['N'] * R * .24, R * .13, EYE)
        for i in range(7):
            t = i / 7; d = p.way(i * GOLD + 1); foot = p.on(.86 + .13 * t); spindle(foot, foot + d * .014 * (1.1 - t) + p.axis * .026 * (1.1 - .5 * t), .0052 * (1.15 - .5 * t), BUD)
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
    """Close: blades folded along the keel, 10 triangles each. Light: as many, broader and flat, of 3."""
    m = Mesh(tree)
    for f in (fs[:LIGHT_LEAVES] if lo else fs):
        lf = Leaf(f)
        def vert(t, x, wide=1.0):
            u = lf.up(t); return m.put(lf.skin(t, x, wide), (u * .55 + UP * .6 - lf.s * x * .3).normalized(), [c * (1.10 if lo else 1.04) for c in leaf_tone(f, t, .35 if lo else x)], u)
        if lo:
            a, b, c, d, tip = vert(0, -1, 1.5), vert(0, 1, 1.5), vert(.55, -1, 1.75), vert(.55, 1, 1.75), vert(1, 0); m.face(a, b, c); m.face(b, d, c); m.face(c, d, tip)
        else:
            rows = [[vert(t, x, 1.12) for x in (-1, 0, 1)] for t in (0, .42, .74)]; tip = vert(1, 0)
            for p, q in zip(rows, rows[1:]):
                for j in (0, 1): m.face(p[j], p[j + 1], q[j]); m.face(p[j + 1], q[j + 1], q[j])
            for j in (0, 1): m.face(rows[-1][j], rows[-1][j + 1], tip)
    return m

def bloom(stalks, tree, lo):
    """Light: a six-pointed star is two crossed triangles, and one more for the buds. Close: six petals and a six-sided yellow eye."""
    m = Mesh(tree, .66)
    for p in stalks:
        n = (p.O * .6 + UP * .6).normalized(); side = UP.cross(p.O) * (.0052 if lo else .0040); top = p.on(.90)
        a, b, c = m.put(p.foot - side, n, STEM, p.O), m.put(p.foot + side, n, STEM, p.O), m.put(top if lo else top - side * .6, n, STEM, p.O); m.face(a, b, c)
        if not lo: m.face(b, m.put(top + side * .6, n, STEM, p.O), c)
        for i, st in enumerate(p.stars(lo)):
            R = st['R']; nn = (st['N'] * .7 + UP * .5).normalized(); shade = (.94, 1.06, 1.0)[i % 3]
            if lo:
                for h in (0, 1):
                    m.face(*[m.put(st['c'] + ray(st, (2 * k + h) * TAU / 6) * R + st['N'] * R * .06 * h, nn, [x * shade * (1.0 if h else .90) for x in mix(PETAL_IN, PETAL_OUT, .75)], st['N']) for k in range(3)])
                continue
            for k in range(6):
                e = ray(st, k * TAU / 6); q = st['N'].cross(e); w = R * .27
                f = [m.put(st['c'] + e * R * .16 + q * w * x, nn, [y * shade for y in PETAL_IN], st['N']) for x in (-1, 1)]
                m.face(*f, m.put(st['c'] + e * R * 1.06 + st['N'] * R * .20, nn, [y * shade * (1.0 if k % 2 else .92) for y in PETAL_OUT], st['N']))
            q = [m.put(st['c'] + ray(st, (k + .5) * TAU / 6) * R * .22 + st['N'] * R * .10, nn, EYE, st['N']) for k in range(6)]
            for k in range(1, 5): m.face(q[0], q[k], q[k + 1])
        foot, tip = p.on(.84), p.on(1.04)
        ring = [m.put(p.on(.91) + p.way(j / 3 * TAU + p.k) * (.0120 if lo else .0082), (p.way(j / 3 * TAU + p.k) * .8 + UP * .5).normalized(), BUD, p.way(j / 3 * TAU + p.k)) for j in range(3)]
        f, t = m.put(foot, UP, BUD, UP * 0), m.put(tip, UP, [c * 1.25 for c in BUD], UP * 0)
        for j in range(3):
            e = (j + 1) % 3; m.face(ring[j], ring[e], t)
            if not lo: m.face(ring[j], ring[e], f)
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
stalks = [Stalk(k, *s) for k, s in enumerate(STALKS)]; data, report, splits = [], [], {}
for v, seed in enumerate((11, 29)):
    fs = leaves(seed); trees = []
    for part, ps in (('leaves', []), ('bloom', stalks)):    # (the leaves are lit without the stalks, which are only there in bloom)
        ob, split = master(f'camas-{v}-{part}', fs, ps); me = ob.data; splits[ob.name] = split
        trees.append(BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])); ob.location = (v * .5, 0 if part == 'bloom' else .6, 0)
        if ps: dense = sum(len(p.vertices) - 2 for p in me.polygons)
    levels = [clump(fs, trees[0], False), clump(fs, trees[0], True)]; data.append([pack(m) for m in levels])
    if not v: flowers = [bloom(stalks, trees[1], False), bloom(stalks, trees[1], True)]
    report.append(dict(master=dense, close=len(levels[0].tri), light=len(levels[1].tri), top=round(max(p.z for p in levels[1].pos), 3)))
report.append(dict(bloom=[len(m.tri) for m in flowers]))
path = os.path.join(ROOT, 'js/render3d/geometry/camas-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/camas-studio/build.py. Two plants, each close then light, and the starry stalks both wear in bloom: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const bloom = ' + json.dumps([pack(m) for m in flowers], separators=(',', ':')) + ';\n')
print('CAMAS', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or flower blue where the stalks are
    me = ob.data; at = me.color_attributes['Tone']
    for k in range(len(at.data)): g = (.159, .323, .078) if k < splits[ob.name] else (.125, .191, .761); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'camas.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'camas.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.3
    cam.location = (.25, -5 + .3, 3.5); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'camas-master.png'); bpy.ops.render.render(write_still=True)
