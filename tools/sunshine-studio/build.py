# Oregon sunshine: a dense master in Blender, and the light game models cut from the same leaves and
# daisies, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/sunshine-studio/build.py -- tools/sunshine-studio/master [--render]
# Writes js/render3d/geometry/oregonsunshine-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi; GOLD = 2.399963
# The cushion's leaves, low skirt to crown: (how many, foot's distance out, foot's height, rise in degrees, length)
# (They lie over the cushion like shingles: a leaf that rises toward the game's camera shows it only its edge.)
TIERS = ((9, .064, .058, -14, .124), (7, .040, .092, 6, .116), (5, .012, .116, 36, .098))
LIGHT_LEAVES = 19
# The daisies: (direction, distance out, height). Uneven on purpose, some near the middle.
DAISIES = ((.4, .018, .212), (1.35, .092, .196), (2.35, .070, .204), (3.05, .148, .158), (3.85, .086, .200), (4.65, .150, .160), (5.35, .080, .206), (6.05, .140, .166), (1.95, .160, .150))
R, LIGHT_R = .043, .048

def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]
# Multipliers: the leaves' of the leaf colour, the rest of the flower colour (look.flower, a warm gold).
HEART, INNER, OUTER = (.56, .62, .54), (.74, .78, .73), (1.04, 1.03, 1.05)
STEM, PETAL_IN, PETAL_OUT, EYE, EYE_TOP = (.34, .62, 6.0), (.92, .98, .60), (1.0, 1.24, 1.1), (.74, .50, .30), (.86, .70, .40)

class Leaf:
    """A narrow foot opening into three blunt fingers. (u: along it, x: across it, both in leaf lengths)"""
    def __init__(self, a, out, z, rise, L, twist, tier):
        self.d = Vector((math.cos(a), math.sin(a), 0)); self.s = UP.cross(self.d); self.foot = self.d * out + UP * z; self.L = L; self.e = math.radians(rise); self.tw = twist; self.tier = tier
    def at(self, u, x):
        e = self.e; droop = .16 if self.tier else .10
        return self.foot + (self.d * (math.cos(e) * u + .10 * u * u * math.sin(e)) + UP * (math.sin(e) * u - droop * u * u + .30 * x * x) + self.s * (x + self.tw * u * u)) * self.L
    def up(self, u):
        t = (self.at(min(1, u + .05), 0) - self.at(max(0, u - .05), 0)).normalized(); n = t.cross(self.s); return n if n.z > 0 or (abs(n.z) < 1e-6 and n.dot(self.d) < 0) else -n
    def tone(self, u): return [c * (.92, 1.0, 1.06)[self.tier] for c in mix(INNER, OUTER, min(1, u * 1.25))]

def leaves(seed):
    r = random.Random(seed); out = []
    for tier, (n, o, z, rise, L) in enumerate(TIERS):
        a0 = r.uniform(0, TAU)
        for k in range(n): out.append(Leaf(a0 + (k + r.uniform(-.22, .22)) * TAU / n, o * r.uniform(.8, 1.15), z * r.uniform(.8, 1.2), rise + r.uniform(-7, 7), L * r.uniform(.84, 1.14), r.uniform(-.12, .12), tier))
    return out[:9] + out[9:16] + out[16:]

class Daisy:
    def __init__(self, k, a, out, z):
        o = Vector((math.cos(a), math.sin(a), 0)); self.c = o * out + UP * z; self.foot = o * out * .55; self.N = (UP + o * (out * 4.2 + .06)).normalized()
        self.A = o.cross(self.N).normalized(); self.B = self.N.cross(self.A); self.spin = k * 1.7; self.size = (1.06, .94, 1.0, .97, 1.08)[k % 5]; self.shade = (1.0, .95, 1.03)[k % 3]; self.o = o
    def ray(self, a): return self.A * math.cos(a + self.spin) + self.B * math.sin(a + self.spin)

def master(name, fs, ds):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    grid(10, 20, lambda t, s: Vector((math.cos(s * TAU) * .090 * math.sin(t * math.pi / 2), math.sin(s * TAU) * .090 * math.sin(t * math.pi / 2), .088 * math.cos(t * math.pi / 2))), lambda t, s: HEART)
    for f in fs:
        def finger(u0, x0, u1, x1, w):
            blunt = lambda t: w * (.72 + .28 * t) * math.sqrt(max(0, 1 - max(0, (t - .78) / .22) ** 2)); e = Vector((u1 - u0, x1 - x0)).normalized()
            def at(t, s): q = (s * 2 - 1) * blunt(t); return f.at(u0 + (u1 - u0) * t - e.y * q, x0 + (x1 - x0) * t + e.x * q) + f.up(.6) * f.L * .03 * (1 - (s * 2 - 1) ** 2)
            grid(14, 6, at, lambda t, s: f.tone(u0 + (u1 - u0) * t))
        finger(0, 0, .55, 0, .075); finger(.42, 0, 1, 0, .10); finger(.34, .03, .80, .42, .09); finger(.34, -.03, .80, -.42, .09)
    split = len(verts)
    for p in ds:
        r = R * p.size; X, Y = p.A, p.B
        grid(10, 8, lambda t, s: p.foot.lerp(p.c, t) + (X * math.cos(s * TAU) + Y * math.sin(s * TAU)) * .0045, lambda t, s: STEM)
        for k in range(8):
            e = p.ray(k * TAU / 8); q = p.N.cross(e)
            grid(10, 6, lambda t, s: p.c + e * r * (.22 + .78 * t) + q * r * .30 * (s * 2 - 1) * math.sqrt(max(0, 1 - (max(0, t - .62) / .38) ** 2)) * (.55 + .45 * min(1, t / .6)) + p.N * r * (.14 * t * (1 - t) + .02 * (k % 2)), lambda t, s: mix(PETAL_IN, PETAL_OUT, t))
        grid(6, 14, lambda t, s: p.c + p.ray(s * TAU) * r * .34 * math.sin(t * math.pi / 2) + p.N * r * .22 * math.cos(t * math.pi / 2), lambda t, s: mix(EYE_TOP, EYE, t))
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
        if tree.ray_cast(p + off * .010 + d * .004, d, .5)[0] is None: seen += weight
    return seen / total

class Mesh:
    def __init__(self, tree, dark): self.dark = dark; self.pos, self.nor, self.col, self.tri, self.up, self.tree = [], [], [], [], [], tree
    def put(self, p, n, c, up):
        light = self.dark + (1 - self.dark) * sky(self.tree, p, up); self.pos.append(p); self.nor.append(n.normalized()); self.col.append([x * light for x in c]); self.up.append(up); return len(self.pos) - 1
    def face(self, a, b, c):             # wound so its front is the side it faces
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def cushion(fs, tree, lo):
    """Light: a leaf is three wedges from its foot, widest at the blunt ends, 3 triangles. Close: a stalk and three square-ended fingers, 8. Both over a dark heart."""
    m = Mesh(tree, .50); n = 6 if lo else 8; top = m.put(UP * .100, UP, HEART, UP)
    ring = [m.put(Vector((math.cos(j / n * TAU), math.sin(j / n * TAU), 0)) * (.082 if lo else .090) + UP * .002, Vector((math.cos(j / n * TAU), math.sin(j / n * TAU), 1.0)), HEART, Vector((math.cos(j / n * TAU), math.sin(j / n * TAU), .5))) for j in range(n)]
    for j in range(n): m.face(top, ring[j], ring[(j + 1) % n])
    for f in (fs[:LIGHT_LEAVES] if lo else fs):
        def v(u, x, k=1.0):
            up = f.up(u); return m.put(f.at(u, x), up * .5 + UP * .7 + f.d * .25 + f.s * x * .5, [c * k for c in f.tone(u)], up)
        if lo:
            for x0, x1, u0, u1, k in ((-.13, .13, 1, 1, 1.05), (.24, .50, .93, .70, .97), (-.50, -.24, .70, .93, .93)): m.face(v(0, 0), v(u0, x0, k), v(u1, x1, k))
        else:
            def quad(a, b, c, d): m.face(a, b, c); m.face(b, d, c)
            quad(v(0, -.05), v(0, .05), v(.50, -.09), v(.50, .09))
            quad(v(.46, -.09), v(.46, .09), v(1, -.10, 1.05), v(1, .10, 1.05))
            for x in (-1, 1): quad(v(.30, .05 * x), v(.54, .06 * x), v(.68, .48 * x, .96), v(.88, .34 * x, 1.0))
    return m

def bloom(ds, tree, lo):
    """Light: a daisy is two crossed squares, eight points, and a darker square eye, 6 triangles and one for its stalk. Close: eight blunt petals and a domed eye."""
    m = Mesh(tree, .72)
    for p in ds:
        r = (LIGHT_R if lo else R) * p.size; nn = p.N * .6 + UP * .6; side = UP.cross(p.o) * (.0062 if lo else .0050)
        a, b, c = m.put(p.foot - side, p.o + UP, STEM, p.o), m.put(p.foot + side, p.o + UP, STEM, p.o), m.put(p.c - side * .8, p.o + UP, STEM, p.o); m.face(a, b, c)
        if not lo: m.face(b, m.put(p.c + side * .8, p.o + UP, STEM, p.o), c)
        tint = lambda c, k=1: [x * p.shade * k for x in c]
        if lo:
            for h in (0, 1):
                q = [m.put(p.c + p.ray((k + h * .5) * TAU / 4) * r * 1.06 + p.N * r * .05 * h, nn, tint(PETAL_OUT, 1.02 if h else .90), p.N) for k in range(4)]; m.face(*q[:3]); m.face(q[0], q[2], q[3])
            q = [m.put(p.c + p.ray((k + .25) * TAU / 4) * r * .40 + p.N * r * .14, nn, tint(EYE), p.N) for k in range(4)]; m.face(*q[:3]); m.face(q[0], q[2], q[3]); continue
        for k in range(8):
            e = p.ray(k * TAU / 8); q = p.N.cross(e); lift = p.N * r * .03 * (k % 2); s = 1.0 if k % 2 else .93
            f = [m.put(p.c + e * r * u + q * r * w + lift + p.N * r * h, nn, tint(mix(PETAL_IN, PETAL_OUT, u), s), p.N) for u, w, h in ((.18, 0, 0), (.72, -.29, .05), (.72, .29, .05), (1.02, -.13, .0), (1.02, .13, .0))]
            m.face(f[0], f[1], f[2]); m.face(f[1], f[3], f[2]); m.face(f[2], f[3], f[4])
        rim = [m.put(p.c + p.ray(k * TAU / 6) * r * .35 + p.N * r * .05, p.ray(k * TAU / 6) * .6 + nn, tint(EYE), p.N) for k in range(6)]; top = m.put(p.c + p.N * r * .24, nn, tint(EYE_TOP), p.N)
        for k in range(6): m.face(top, rim[k], rim[(k + 1) % 6])
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
daisies = [Daisy(k, *d) for k, d in enumerate(DAISIES)]; data, report, splits = [], [], {}
gap = min((p.c - q.c).length for i, p in enumerate(daisies) for q in daisies[:i])
for v, seed in enumerate((7, 23)):
    fs = leaves(seed); trees = []
    for part, ds in (('leaves', []), ('bloom', daisies)):    # (the leaves are lit without the daisies, which are only there in bloom)
        ob, split = master(f'sunshine-{v}-{part}', fs, ds); me = ob.data; splits[ob.name] = split
        trees.append(BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])); ob.location = (v * .5, 0 if part == 'bloom' else .6, 0)
        if ds: dense = sum(len(p.vertices) - 2 for p in me.polygons)
    levels = [cushion(fs, trees[0], False), cushion(fs, trees[0], True)]; data.append([pack(m) for m in levels])
    if not v: flowers = [bloom(daisies, trees[1], False), bloom(daisies, trees[1], True)]
    report.append(dict(master=dense, close=len(levels[0].tri), light=len(levels[1].tri), top=[round(max(p.z for p in l.pos), 3) for l in levels], low=[round(min(p.z for p in l.pos), 3) for l in levels]))
report.append(dict(bloom=[len(m.tri) for m in flowers], top=round(max(p.z for p in flowers[1].pos), 3), gap=round(gap, 3)))
path = os.path.join(ROOT, 'js/render3d/geometry/oregonsunshine-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/sunshine-studio/build.py. Two plants, each close then light, and the daisies both wear in bloom: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const bloom = ' + json.dumps([pack(m) for m in flowers], separators=(',', ':')) + ';\n')
print('SUNSHINE', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: silver leaf, or gold where the daisies are
    me = ob.data; at = me.color_attributes['Tone']
    for k in range(len(at.data)): g = (.42, .48, .36) if k < splits[ob.name] else (.888, .539, .03); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .7; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'sunshine.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'sunshine.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.3
    cam.location = (.25, -5 + .3, 3.5); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'sunshine-master.png'); bpy.ops.render.render(write_still=True)
