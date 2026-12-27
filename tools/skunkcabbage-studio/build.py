# Western skunk cabbage: a dense master in Blender, and the light game models cut from the same
# leaves and hoods, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/skunkcabbage-studio/build.py -- tools/skunkcabbage-studio/master [--render]
# Writes js/render3d/geometry/skunkcabbage-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1))
STALK = 0.14                       # the short, thick foot of a leaf
CUP = 0.30                         # the blade's sides stand up from the midrib in a shallow channel
HOODS = ((0.45, 0.25), (3.75, 0.215))  # (direction, height) of the two flowers: opposite sides, so one is always in view

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t):                      # a long oval, widest just past the middle, on a narrow stalk
    if t < STALK: return .13
    u = (t - STALK) / (1 - STALK); return .13 * (1 - ramp(0, .25, u)) + max(0, math.sin(math.pi * u ** 1.12)) ** .72 * (1 - .12 * u)

def leaves(seed):
    """Five arching leaves all the way round, leaving the hoods their gaps, and three upright ones in the heart."""
    r = random.Random(seed); out = []
    for base in (1.15, 2.05, 2.95, 4.65, 5.75):
        out.append(dict(ring='out', az=base + r.uniform(-.16, .16), elev=1.0 + r.uniform(-.12, .14), droop=1.25 + r.uniform(-.25, .2),
            L=.275 * r.uniform(.86, 1.12), W=.072 * r.uniform(.92, 1.1), bend=r.uniform(-.3, .3), odd=r.choice((-1, 1)), roll=r.uniform(-.18, .18)))
    turn = r.uniform(.9, 1.5)
    for k in range(3):
        out.append(dict(ring='in', az=turn + (k + r.uniform(-.15, .15)) / 3 * 2 * math.pi, elev=1.36 + r.uniform(-.08, .06), droop=.42 + r.uniform(-.12, .15),
            L=.250 * r.uniform(.84, 1.1), W=.063 * r.uniform(.92, 1.08), bend=r.uniform(-.25, .25), odd=r.choice((-1, 1)), roll=r.uniform(-.15, .15)))
    return out

class Rib:
    N = 96
    def __init__(self, f):
        a = f['az']; p = Vector((.014 * math.cos(a), .014 * math.sin(a), .002)); self.f = f; self.p = [p.copy()]; self.t = []
        for k in range(self.N):
            u = (k + .5) / self.N; e = f['elev'] - f['droop'] * u ** 1.5; b = a + f['bend'] * u * u
            d = Vector((math.cos(e) * math.cos(b), math.cos(e) * math.sin(b), math.sin(e))); self.t.append(d)
            p = p + d * f['L'] / self.N; p.z = max(p.z, .008); self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):
        T = self.t[min(self.N, int(t * self.N))]; S = T.cross(UP).normalized(); U = S.cross(T); q = self.f['roll'] * t
        return T, S * math.cos(q) + U * math.sin(q), U * math.cos(q) - S * math.sin(q)
    def skin(self, t, x, reach=1.0):    # x: -1 one edge, 0 the midrib, 1 the other
        T, S, U = self.frame(t); w = width(t) * self.f['W'] * reach; wave = .10 * math.sin(t * 11 + self.f['az'] * 3 + x) * x * x
        return self.at(t) + S * x * w * math.cos(CUP) + U * w * (math.sin(CUP) * abs(x) ** 1.4 + wave)

def tone(f, t, x):
    """Colour as a multiplier of the leaf colour: pale rib and stalk, a deep heart, fresh tips."""
    rib = 1 - ramp(0, .16, abs(x)); v = .88 + .22 * t
    if f['ring'] == 'in': v *= 1.04
    pale = max(rib * 1.25, 1 - ramp(.06, .26, t))
    c = [v * (.60 + .10 * t), v * .86, v * .92]    # (deeper and cooler than the leaf colour: the game's sun is strong, and its autumn turns it straw)
    return [c[0] * (1 + .75 * pale), c[1] * (1 + .34 * pale), c[2] * (1 + .5 * pale)]

# ---- a flower: stalk, a hood open on its outer side, and the spike inside. Its colours multiply the flower colour (yellow).
STEM, DEEP, HOOD, SPIKE = (.34, .68, 1.9), (.98, .86, .6), (1.16, 1.12, 1.0), (.86, 1.12, 3.2)
def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]
class Hood:
    def __init__(self, az, h):
        self.O = Vector((math.cos(az), math.sin(az), 0)); self.S = Vector((-math.sin(az), math.cos(az), 0)); self.h = h; self.size = h * .64
        self.foot = self.O * .030; self.neck = self.O * .082 + UP * h * .36
    def skin(self, u, x):               # u: 0 the throat, 1 the point; x: -1 and 1 the two lips, 0 the back
        w = self.size * .40 * math.sin(math.pi * min(1, u * .93 + .07) ** .82) ** .8
        a = x * 1.9                      # the hood wraps past half way round
        return self.neck + UP * u * self.size + self.O * (u * .012 + .010 * math.sin(math.pi * u) - w * .62 * math.cos(a) + .030 * u * u) + self.S * w * math.sin(a)
    def tone(self, u, x): return mix(mix(DEEP, HOOD, .45 + .55 * abs(x)), HOOD, u * .6)

def master(name, fs, hoods):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for f in fs:
        rib = Rib(f)
        grid(48, 16, lambda t, s: rib.skin(t, s * 2 - 1), lambda t, s: tone(f, t, s * 2 - 1))
        def rod(t, s, q=1):              # the fleshy rib and stalk
            T, S, U = rib.frame(t); r = .0085 * (1 - .85 * ramp(0, .8, t)); return rib.at(t) + (S * math.cos(s * 6.283) + U * (math.sin(s * 6.283) - .4)) * r
        grid(32, 8, rod, lambda t, s: tone(f, t, 0))
    for h in hoods:
        grid(8, 8, lambda t, s: h.foot.lerp(h.neck, t) + (h.O * math.cos(s * 6.283) + h.S * math.sin(s * 6.283)) * .0085, lambda t, s: STEM)
        grid(28, 20, lambda t, s: h.skin(t, s * 2 - 1), lambda t, s: h.tone(t, s * 2 - 1))
        def spike(t, s):
            r = .0095 * math.sqrt(max(0, 1 - max(0, (t - .7) / .3) ** 2)); return h.neck + UP * (.02 + t * h.size * .55) + h.O * .004 + (h.O * math.cos(s * 6.283) + h.S * math.sin(s * 6.283)) * r
        grid(16, 10, spike, lambda t, s: SPIKE)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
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

def rosette(fs, tree, lo):
    """Light: 5 triangles a leaf, round a point on its midrib (the channel and the pale rib). Close: 12, three rows across."""
    m = Mesh(tree)
    for f in fs:
        rib = Rib(f); o = f['odd']
        def vert(t, x, reach=1.0):
            T, S, U = rib.frame(t); return m.put(rib.skin(t, x, reach), (U * .8 - S * x * .3 + UP * .5).normalized(), tone(f, t, x), U)
        foot, tip = vert(.03, 0), vert(1, 0)
        if lo:
            mid, ring = vert(.56, 0), [foot, vert(.38, o, 1.08), vert(.74, o, .98), tip, vert(.56, -o, 1.10)]
            for k in range(5): m.face(mid, ring[k], ring[(k + 1) % 5])
        else:
            rows = [(vert(t - .03, -1, k), vert(t, 0), vert(t + .03, 1, k)) for t, k in ((.30, 1.05), (.56, 1.05), (.81, .92))]
            for s in (0, 1):
                m.face(foot, rows[0][s], rows[0][s + 1]); m.face(tip, rows[-1][s], rows[-1][s + 1])
                for p, q in zip(rows, rows[1:]): m.face(p[s], p[s + 1], q[s + 1 - (s == 0)]); m.face(q[s], q[s + 1], p[s + (s == 0)])
    return m

def bloom(hoods, tree, lo):
    """Both flowers as one piece. Light: 10 triangles each (stalk 2, hood 6, spike 2). Close: 42 (stalk 4, hood 32, spike 6).
    Lit more evenly than the leaves: the yellow has to carry at play zoom."""
    m = Mesh(tree, .66)
    for h in hoods:
        def skin(u, x): n = (h.O * .7 + UP * .7 + h.S * x * -.2).normalized(); return m.put(h.skin(u, x), n, h.tone(u, x), h.O)
        def rod(p, q, r, c, sides, blunt=.8):    # flat, or two faces meeting in a front edge
            rows = []
            for at, k in ((p, r), (q, r * blunt)): rows.append([m.put(at + h.S * x * k + h.O * k * (1 - abs(x)) * (sides > 1), (h.O * .6 + UP * .8 + h.S * x * .4).normalized(), c, h.O) for x in ((-1, 1) if sides == 1 else (-1, 0, 1))])
            for k in range(sides): m.face(rows[0][k], rows[0][k + 1], rows[1][k]); m.face(rows[0][k + 1], rows[1][k + 1], rows[1][k])
            return rows[1]
        rod(h.foot, h.neck + UP * .012, .0095, STEM, 1 if lo else 2)
        top = h.neck + UP * h.size * (.62 if lo else .54) + h.O * .010
        end = rod(h.neck + UP * .014 + h.O * .010, top, .011, SPIKE, 1 if lo else 2, .8 if lo else 1)
        throat, point = skin(0, 0), skin(1, 0)
        if lo:
            l, r, back = skin(.42, -.85), skin(.42, .85), skin(.45, 0); L, R = skin(.74, -.62), skin(.74, .62)
            for t in ((throat, l, back), (throat, back, r), (back, l, L), (back, R, r), (back, L, point), (back, point, R)): m.face(*t)
        else:
            cap = m.put(top + UP * .012, (h.O * .4 + UP).normalized(), SPIKE, h.O)
            for k in (0, 1): m.face(end[k], end[k + 1], cap)
            rows = [[skin(u, x) for x in (-1, -.5, 0, .5, 1)] for u in (.17, .42, .66, .86)]
            for k in range(4):
                m.face(throat, rows[0][k], rows[0][k + 1]); m.face(point, rows[-1][k], rows[-1][k + 1])
                for p, q in zip(rows, rows[1:]): m.face(p[k], p[k + 1], q[k]); m.face(p[k + 1], q[k + 1], q[k])
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
hoods = [Hood(*h) for h in HOODS]; data, flower, report = [], None, []
for v, seed in enumerate((11, 29)):
    fs = leaves(seed); trees = []
    for part, hs in (('leaves', []), ('bloom', hoods)):    # (the leaves are lit without the flowers, which are only there in spring)
        ob = master(f'skunkcabbage-{v}-{part}', fs, hs); me = ob.data
        trees.append(BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])); ob.location = (v * .75, 0 if part == 'bloom' else .75, 0)
    levels = [rosette(fs, trees[0], False), rosette(fs, trees[0], True)]; data.append([pack(m) for m in levels])
    if not v: flowers = [bloom(hoods, trees[1], False), bloom(hoods, trees[1], True)]; flower = [pack(m) for m in flowers]
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri)))
report.append(dict(bloom=[len(m.tri) for m in flowers]))
path = os.path.join(ROOT, 'js/render3d/geometry/skunkcabbage-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/skunkcabbage-studio/build.py. Two plants, each close then light, and the flowers both wear in bloom: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const bloom = ' + json.dumps(flower, separators=(',', ':')) + ';\n')
print('SKUNKCABBAGE', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or flower yellow where the hoods are
    me = ob.data; at = me.color_attributes['Tone']; n = 8 * (49 * 17 + 33 * 9)
    for k in range(len(at.data)): g = (.074, .254, .042) if k < n else (.871, .645, .045); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'skunkcabbage.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'skunkcabbage.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.6
    cam.location = (.375, -5 + .3, 3.45); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'skunkcabbage-master.png'); bpy.ops.render.render(write_still=True)
