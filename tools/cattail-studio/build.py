# Broadleaf cattail: a dense master in Blender, and the light game models cut from the same leaves
# and stalks, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/cattail-studio/build.py -- tools/cattail-studio/master [--render]
# Writes js/render3d/geometry/cattail-data.js; the masters (.blend, .ply) and picture go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1))
# The two flowering stalks: (direction, distance out at the foot, height of the head's top, lean outward)
STALKS = ((.9, .016, .555, .035), (3.7, .036, .455, .07))
HEAD, FAT, SPIKE = .125, .0185, .062      # the brown head's length and radius, the thin spike above it

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def width(t): return (.72 + .28 * ramp(0, .3, t)) * (1 - ramp(.62, 1.04, t))   # a strap: one width most of the way, then a point

def leaves(seed):
    """Six straps all the way round one narrow foot: five nearly upright, one bent over near its tip."""
    r = random.Random(seed); out = []; turn = r.uniform(0, 6.28); bent = r.randrange(6)
    for k in range(6):
        b = k == bent
        out.append(dict(az=turn + (k + r.uniform(-.25, .25)) / 6 * 2 * math.pi, foot=r.uniform(.012, .034), bent=b,
            elev=(1.30 if b else 1.42) + r.uniform(-.09, .05), droop=r.uniform(.10, .22), L=(.51 if b else .545) * r.uniform(.86, 1.08),
            W=.0165 * r.uniform(.92, 1.12), roll=r.uniform(-.7, .7), twist=r.uniform(-.5, .5), odd=r.choice((-1, 1))))
    return out

class Leaf:
    N = 96
    def __init__(self, f):
        a = f['az']; out = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-math.sin(a), math.cos(a), 0)); p = out * f['foot'] + UP * .001
        self.f, self.out, self.side, self.p, self.t = f, out, side, [p.copy()], []
        for k in range(self.N):
            u = (k + .5) / self.N; e = f['elev'] - f['droop'] * u * u - (1.95 * ramp(.62, .86, u) if f['bent'] else 0)
            d = out * math.cos(e) + UP * math.sin(e); self.t.append(d); p = p + d * f['L'] / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t):
        x = min(self.N - 1e-6, max(0, t * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, t):                   # along, across, and the face that looks outward and up
        T = self.t[min(self.N, int(t * self.N))]; q = self.f['roll'] + self.f['twist'] * t
        F = T.cross(self.side).normalized()    # (outward at the foot, and still the same face past the bend)
        return T, self.side * math.cos(q) + F * math.sin(q), F * math.cos(q) - self.side * math.sin(q)
    def skin(self, t, x, reach=1.0):      # x: -1 one edge, 1 the other
        T, S, F = self.frame(t); w = width(t) * self.f['W'] * reach; return self.at(t) + S * x * w - F * w * .35 * (1 - x * x)

def tone(f, t):
    """Colour as a multiplier of the leaf colour: blue-green, pale at the foot, yellower at the tip."""
    foot, tip, v = 1 - ramp(.02, .3, t), ramp(.66, 1, t), .80 + .24 * t
    c = [v * .82, v * .92, v * .98]    # (nearly neutral: the green is look.leaf and the winter straw look.dry, which a bluer model would turn steel blue)
    return [c[0] * (1 + .55 * foot + .55 * tip), c[1] * (1 + .28 * foot + .16 * tip), c[2] * (1 + .4 * foot - .18 * tip)]

# ---- stalks. Their colours multiply the head colour (brown): the stem is an olive that suits winter too.
STEM, BROWN, TAN = (1.15, 2.4, 2.6), (.74, .84, .98), (2.0, 2.9, 3.6)    # (darker than the mock: the game's sun turns a mid brown orange)
class Stalk:
    def __init__(self, az, foot, top, lean):
        self.O = Vector((math.cos(az), math.sin(az), 0)); self.S = Vector((-math.sin(az), math.cos(az), 0)); self.foot = self.O * foot + UP * .001
        self.d = (UP + self.O * lean).normalized(); self.top = self.foot + self.d * top; self.low = self.top - self.d * HEAD
    def ring(self, at, r, a): return at + (self.O * math.cos(a) + self.S * math.sin(a)) * r

def master(name, fs, stalks):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for f in fs:
        leaf = Leaf(f)
        for back in (0, 1):               # a thick, spongy blade: a front, and a back that bulges at the foot
            def blade(t, s): T, S, F = leaf.frame(t); return leaf.skin(t, s * 2 - 1) - F * back * .006 * (1 - .8 * t) * math.sin(math.pi * s)
            grid(64, 8, blade, lambda t: tone(f, t))
    for k in stalks:
        grid(12, 12, lambda t, s: k.ring(k.foot.lerp(k.low, t), .0055 - .0015 * t, s * 6.283), lambda t: STEM)
        def head(t, s): e = min(t, 1 - t) * HEAD; r = FAT * (1 if e > FAT * .7 else math.sqrt(max(0, 1 - (1 - e / (FAT * .7)) ** 2))); return k.ring(k.low.lerp(k.top, t), r, s * 6.283)
        grid(48, 24, head, lambda t: BROWN)
        grid(8, 10, lambda t, s: k.ring(k.top + k.d * t * SPIKE, .0045 * math.sqrt(max(0, 1 - t ** 3)), s * 6.283), lambda t: TAN)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

# How much sky each point sees past the master.
SKY = []
for k in range(160):
    z = 1 - (k + .5) / 160; a = k * 2.399963; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), z))
def sky(tree, p, off):
    seen = total = 0
    for d, z in SKY:
        weight = .35 + .65 * z; total += weight
        if tree.ray_cast(p + off * .010 + d * .004, d, .6)[0] is None: seen += weight
    return seen / total

class Mesh:
    def __init__(self, tree, dark): self.dark = dark; self.pos, self.nor, self.col, self.tri, self.up, self.tree = [], [], [], [], [], tree
    def put(self, p, n, c, up):
        light = self.dark + (1 - self.dark) * sky(self.tree, p, up); self.pos.append(p); self.nor.append(n.normalized()); self.col.append([x * light for x in c]); self.up.append(up); return len(self.pos) - 1
    def face(self, a, b, c):              # wound so its front is the blade's outer side
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri.append((a, b, c) if n.dot(self.up[a] + self.up[b] + self.up[c]) >= 0 else (a, c, b))

def clump(fs, tree, lo):
    """Light: 1 triangle a leaf, foot to tip with a shoulder (the bent one's shoulder is its bend). Close: 3 a leaf, 5 for the bent one."""
    m = Mesh(tree, .45)
    for f in fs:
        leaf = Leaf(f); o = f['odd']
        def vert(t, x, reach=1.0):
            T, S, F = leaf.frame(t); return m.put(leaf.skin(t, x, reach), F * .7 + UP * .7 + S * x * .15, tone(f, t), F)
        if lo and f['bent']: m.face(vert(0, -o, 1.1), vert(.74, o, 1.9), vert(1, 0))
        elif lo: m.face(vert(0, -o, 1.1), vert(.5, o, 1.75), vert(1, 0))
        else:
            rows = [(vert(t, -1, k), vert(t, 1, k)) for t, k in (((0, 1), (.62, 1.05), (.80, 1.25)) if f['bent'] else ((0, 1), (.62, 1.08)))]
            for p, q in zip(rows, rows[1:]): m.face(p[0], p[1], q[0]); m.face(p[1], q[1], q[0])
            m.face(rows[-1][0], rows[-1][1], vert(1, 0))
    return m

def heads(stalks, tree, lo):
    """Both stalks as one piece, 10 triangles each light, 11 close: a crossed stem 2, a three-sided head 6, its top 1, the spike 1 or 2."""
    m = Mesh(tree, .62)
    for k in stalks:
        for a, sides in ((.4, 1), (.4 + math.pi / 2, 1)):   # (crossed, so the stem never vanishes edge-on)
            w = Vector(k.O * math.cos(a) + k.S * math.sin(a)); n = k.O * -math.sin(a) + k.S * math.cos(a); r = .0062 if lo else .0052
            m.face(*(m.put(p, n * .4 + UP, STEM, n) for p in (k.foot - w * r, k.foot + w * r, k.low + k.d * .02)))
        ring = []
        for at, r in ((k.low, FAT * 1.08), (k.top, FAT * 1.02)):
            ring.append([m.put(k.ring(at, r * 1.12, j * 2.0944), (k.O * math.cos(j * 2.0944) + k.S * math.sin(j * 2.0944)) + UP * .45, BROWN, (k.O * math.cos(j * 2.0944) + k.S * math.sin(j * 2.0944))) for j in range(3)])
        for j in range(3): i = (j + 1) % 3; m.face(ring[0][j], ring[0][i], ring[1][j]); m.face(ring[0][i], ring[1][i], ring[1][j])
        m.tri.append(tuple(ring[1]))
        for a in ((.9,) if lo else (.9, .9 + math.pi / 2)):
            w = k.O * math.cos(a) + k.S * math.sin(a); n = k.O * -math.sin(a) + k.S * math.cos(a); r = .0075 if lo else .006
            m.face(*(m.put(p, n * .4 + UP, TAN, n) for p in (k.top - w * r, k.top + w * r, k.top + k.d * SPIKE * 1.1)))
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
stalks = [Stalk(*s) for s in STALKS]; data, flower, report = [], None, []
for v, seed in enumerate((7, 23)):
    fs = leaves(seed); ob = master(f'cattail-{v}', fs, stalks); me = ob.data; ob.location = (v * .6, 0, 0)
    tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [clump(fs, tree, False), clump(fs, tree, True)]; data.append([pack(m) for m in levels])
    if not v: tops = [heads(stalks, tree, False), heads(stalks, tree, True)]; flower = [pack(m) for m in tops]
    report.append(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), close=len(levels[0].tri), light=len(levels[1].tri)))
report.append(dict(heads=[len(m.tri) for m in tops]))
path = os.path.join(ROOT, 'js/render3d/geometry/cattail-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/cattail-studio/build.py. Two clumps, each close then light, and the stalks and heads both wear: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const heads = ' + json.dumps(flower, separators=(',', ':')) + ';\n')
print('CATTAIL', json.dumps(report), os.path.getsize(path))

for ob in list(bpy.context.scene.objects):    # one material: leaf green, or head brown where the stalks are
    me = ob.data; at = me.color_attributes['Tone']; n = 6 * 2 * 65 * 9
    for k in range(len(at.data)): g = (.147, .275, .060) if k < n else (.144, .069, .025); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .6; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cattail.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'cattail.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1000, 800; sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, -.4, .3); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .55, .55, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.25
    cam.location = (.3, -5, .3); cam.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'cattail-master.png'); bpy.ops.render.render(write_still=True)
