# Fireweed: a dense master in Blender, and the light game models cut from the same stems, leaves
# and spires, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/fireweed-studio/build.py -- tools/fireweed-studio/master [--render]
# Writes js/render3d/geometry/fireweed-data.js; the masters (.blend, .ply) and pictures go to <master folder>.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1)); TAU = 2 * math.pi; GOLD = 2.399963
# The stems, tallest first, the same in both variants because one bloom piece fits them all:
# (direction, how far out they root, lean outward, height of the tip, widest radius of the spire)
STEMS = ((.6, .020, .04, .500, .034), (2.5, .070, .05, .455, .032), (4.5, .062, .07, .420, .031), (5.7, .105, .05, .375, .029), (1.5, .110, .06, .345, .028), (3.5, .118, .08, .300, .026))
START = .52                        # of its height, where a stem's flowers begin (longer than the mock's, so a stand reads as pink)

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [p + (q - p) * t for p, q in zip(a, b)]

# Multipliers. Leaves and the stem below the flowers multiply the leaf colour; the spire multiplies the flower colour; the seed heads carry their own.
STEM, STEM_IN_FLOWER = (1.25, .25, .75), (.24, .72, .15)
LOW, HIGH, BUD = (1.12, 1.5, 1.35), (1.02, 1.05, 1.12), (.66, .42, .45)
FLUFF, POD = (.74, .66, .62), (.36, .13, .12)

class Stem:
    def __init__(self, k, az, out, lean, top, r):
        self.k = k; o = Vector((math.cos(az), math.sin(az), 0)); self.O = o; self.foot = o * out; self.tip = o * (out + lean * top) + UP * top
        self.axis = (self.tip - self.foot).normalized(); self.X = self.axis.cross(Vector((.3, .9, .1))).normalized(); self.Y = self.axis.cross(self.X)
        self.r = r; self.top = top; self.len = (self.tip - self.foot).length
    def on(self, s): return self.foot.lerp(self.tip, s)                 # s: 0 the ground, 1 the tip
    def at(self, u): return self.on(START + (1 - START) * u)            # u: 0 the lowest flowers, 1 the tip
    def width(self, u): return self.r * (.88 + .12 * ramp(0, .15, u)) * (1 - .80 * ramp(.38, .80, u) - .14 * u)
    def way(self, a): return self.X * math.cos(a) + self.Y * math.sin(a)
    def tone(self, u): return mix(mix(LOW, HIGH, ramp(0, .6, u)), BUD, ramp(.55, .82, u))

def leaves(st, seed, n):
    """Willow leaves in a spiral from near the ground to the lowest flowers, longest a third of the way up."""
    r = random.Random(seed * 100 + st.k); a0 = r.uniform(0, TAU); out = []
    for i in range(n):
        t = i / (n - 1); long = (.074 + .030 * math.sin(math.pi * min(1, t * 1.15 + .12))) * (1 - .42 * ramp(.55, 1, t)) * (.72 + .28 * st.top / .45)
        out.append(dict(s=(.10 + (START - .09) * t), a=a0 + i * GOLD + r.uniform(-.25, .25), L=long * r.uniform(.88, 1.12), rise=.52 + .30 * t + r.uniform(-.14, .14), t=t))
    return out

class Leaf:
    def __init__(self, st, f):
        self.f = f; self.foot = st.on(f['s']); d = st.way(f['a']); self.d = Vector((d.x, d.y, 0)).normalized(); self.side = UP.cross(self.d)
        self.N = (UP * .9 + self.d * -.15).normalized()
    def skin(self, t, x, wide=1.0):      # t: 0 the stem, 1 the tip; x: -1 one edge, 0 the midrib, 1 the other
        L = self.f['L']; w = L * .115 * wide * max(0, math.sin(math.pi * t ** .85)) ** .8
        return self.foot + self.d * L * t * (1 - .08 * t) + UP * L * (self.f['rise'] * t - .62 * t * t) + self.side * x * w + UP * abs(x) * w * .45
def leaf_tone(f, t, x):
    """Deep near the ground, fresh at the top, with a paler midrib."""
    v = .74 + .34 * f['t'] + .16 * t; pale = .5 * (1 - ramp(0, .5, abs(x))) * (1 - .5 * t)
    return [v * .84 * (1 + .45 * pale), v * .98 * (1 + .24 * pale), v * .84 * (1 + .3 * pale)]

def master(name, seed, dress):
    """dress: None (in leaf), 'bloom' or 'seed'."""
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows, j / cs))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for st in STALKS:
        grid(16, 6, lambda t, s: st.on(t * START) + st.way(s * TAU) * .0042 * (1 - .3 * t), lambda t, s: STEM)
        for f in leaves(st, seed, 14):
            lf = Leaf(st, f); grid(12, 6, lambda t, s: lf.skin(t, s * 2 - 1), lambda t, s: leaf_tone(f, t, s * 2 - 1))
        if dress: grid(12, 6, lambda t, s: st.at(t) + st.way(s * TAU) * .003 * (1 - .6 * t), lambda t, s: STEM_IN_FLOWER if dress == 'bloom' else POD)
        if dress == 'bloom':
            for i in range(34):
                u = i / 34; a = i * GOLD; d = st.way(a); w = st.width(u); side = st.axis.cross(d); c = st.at(u) + d * w * .8; col = st.tone(u)
                if u < .56:                # an open flower, four round petals in a cross
                    for q in range(4):
                        b = (q + .5) / 4 * TAU; e = side * math.cos(b) + st.axis * math.sin(b); g = side * -math.sin(b) + st.axis * math.cos(b); R = st.r * .62
                        grid(5, 4, lambda t, s: c + e * R * t + g * R * .5 * (s * 2 - 1) * math.sin(math.pi * min(1, .12 + .78 * t)) + d * R * .3 * t, lambda t, s: [x * (.8 + .3 * t) for x in col])
                else:                      # a hanging bud
                    L = .016 * (1.3 - u); grid(6, 6, lambda t, s: c + (d * .5 - UP * .8) * L * (t - .3) + (side * math.cos(s * TAU) + UP * math.sin(s * TAU) * .6) * L * .28 * math.sin(math.pi * t), lambda t, s: col)
        if dress == 'seed':
            for i in range(60):
                u = i / 60; a = i * GOLD; d = st.way(a); w = st.width(u * .8) * 1.05; side = st.axis.cross(d); c = st.at(u)
                grid(3, 2, lambda t, s: c + d * w * t + UP * w * .5 * t * t + side * w * .30 * (s * 2 - 1) * t, lambda t, s: mix(POD, FLUFF, ramp(0, .5, t)))
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for q in me.polygons: q.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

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

def stalk(m, st, s0, s1, wide, c, two):
    """A flat ribbon of 1 or 2 triangles, its face turned to the outside of the clump."""
    d = (st.O + UP * .3).normalized(); side = UP.cross(st.O) * wide; top = st.on(s1)
    a, b = m.put(st.on(s0) - side, d, c, st.O), m.put(st.on(s0) + side, d, c, st.O); e = m.put(top - side * .7 if two else top, d, c, st.O); m.face(a, b, e)
    if two: m.face(b, m.put(top + side * .7, d, c, st.O), e)

def clump(seed, tree, lo):
    """Close: 14 leaves to a stem, folded along the midrib and arching over. Light: 9 broader, paler ones, a triangle each."""
    m = Mesh(tree)
    for st in STALKS:
        stalk(m, st, 0, START + .02, .0062 if lo else .0050, STEM, not lo)
        for f in leaves(st, seed, 9 if lo else 14):
            lf = Leaf(st, f)
            def vert(t, x, wide=1.0): return m.put(lf.skin(t, x, wide), (lf.N * .8 + UP * .3 - lf.side * x * .3 + lf.d * .25 * t).normalized(), [x_ * (1.28 if lo else 1.12) for x_ in leaf_tone(f, t, x)], lf.N)
            if lo: foot, tip = vert(0, 0), vert(1, 0); m.face(vert(.28, -1.0, 2.3), vert(.28, 1.0, 2.3), tip)
            else: foot, l, r, tip = vert(0, 0), vert(.46, -1, 1.15), vert(.46, 1, 1.15), vert(1, 0); m.face(foot, l, tip); m.face(foot, tip, r)
    return m

def around(m, st, u, a, k, c, up=.5):
    d = st.way(a); return m.put(st.at(u) + d * st.width(u) * k, (d * .85 + UP * up).normalized(), c, d)
def column(m, st, wide, tone, cut):
    """The spire's body: three sides, widest low down, closed to the tip. 9 triangles."""
    rows = [[around(m, st, u, j / 3 * TAU + st.k, wide, tone(u)) for j in range(3)] for u in (0, cut)]; tip = m.put(st.tip, (UP + st.O * .2).normalized(), tone(1), UP)
    for j in range(3):
        e = (j + 1) % 3; m.face(rows[0][j], rows[0][e], rows[1][j]); m.face(rows[0][e], rows[1][e], rows[1][j]); m.face(rows[1][j], rows[1][e], tip)

def bloom(tree, lo):
    """Light: the column alone. Close: a darker, slimmer one inside 14 four-pointed flowers, with hanging buds up to the tip."""
    m = Mesh(tree, .62)
    for st in STALKS:
        if lo: column(m, st, 1.20, st.tone, .56); continue
        column(m, st, .62, lambda u: [c * .60 for c in st.tone(u)], .60)
        for i in range(14):
            u = .02 + .56 * i / 14; a = i * GOLD + st.k; d = st.way(a); side = st.axis.cross(d); c = [x * y for x, y in zip(st.tone(u), ((1.08, 1.5, 1.2), (1.18, 1.9, 1.32), (1.28, 2.5, 1.5))[i % 3])]
            R = st.r * .64 * (1 - .25 * i / 14); mid = st.at(u) + d * st.width(u) * .86; n = (d * .85 + UP * .5).normalized(); b = .35 * math.sin(i * 1.7)
            q = [m.put(mid + (side * math.cos(b + k * TAU / 4) + st.axis * math.sin(b + k * TAU / 4)) * R + d * R * .25 * (1 if k % 2 else -.6), n, [x * (1.08 if k == 1 else .92 if k == 3 else 1) for x in c], d) for k in range(4)]
            m.face(q[0], q[1], q[2]); m.face(q[0], q[2], q[3])
        for i in range(10):
            u = .58 + .34 * i / 10; a = i * GOLD + st.k; d = st.way(a); side = st.axis.cross(d); L = .024 * (1.25 - u); c = st.tone(u); p = st.at(u) + d * .003
            m.face(m.put(p, (d + UP * .4).normalized(), c, d), m.put(p + d * L - UP * L * .25 + side * L * .26, (d + UP * .4).normalized(), c, d), m.put(p + d * L * .8 - UP * L * .75 - side * L * .2, (d + UP * .4).normalized(), c, d))
    return m

def seeds(tree, lo):
    """Split pods letting go of their down. Light: an open three-sided plume on the five tallest stems. Close: a slim core with 18 wisps."""
    m = Mesh(tree, .66)
    for st in (STALKS[:5] if lo else STALKS):
        if lo:
            tip = m.put(st.tip, (UP + st.O * .2).normalized(), mix(FLUFF, POD, .5), UP); ring = [around(m, st, .10, j / 3 * TAU + st.k, 1.0, FLUFF) for j in range(3)]
            for j in range(3): m.face(ring[j], ring[(j + 1) % 3], tip)
            continue
        foot = [around(m, st, 0, j / 3 * TAU + st.k, .42, POD) for j in range(3)]; tip = m.put(st.tip, UP, POD, UP)
        for j in range(3): m.face(foot[j], foot[(j + 1) % 3], tip)
        for i in range(18):
            u = .04 + .84 * i / 18; a = i * GOLD + st.k; d = st.way(a); side = st.axis.cross(d); w = st.width(u * .75) * (1.15 + .25 * math.sin(i * 2.3)); n = (d * .7 + UP * .6).normalized(); p = st.at(u)
            m.face(m.put(p, n, mix(FLUFF, POD, .35), d), m.put(p + d * w + UP * w * .15 + side * w * .34, n, FLUFF, d), m.put(p + d * w * .8 + UP * w * .80 - side * w * .26, n, FLUFF, d))
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
STALKS = [Stem(k, *s) for k, s in enumerate(STEMS)]; data, report, masters = [], [], []
def treed(name, seed, dress, at):
    ob = master(name, seed, dress); ob.location = at; me = ob.data; masters.append((ob, dress))
    return BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons]), sum(len(p.vertices) - 2 for p in me.polygons)
for v, seed in enumerate((7, 23)):       # (the leaves are lit without the spires, which are only there in bloom)
    tree, n = treed(f'fireweed-{v}', seed, None, (v * .6, .7, 0)); levels = [clump(seed, tree, False), clump(seed, tree, True)]; data.append([pack(m) for m in levels])
    report.append(dict(master=n, close=len(levels[0].tri), light=len(levels[1].tri)))
extra = {}
for j, (dress, make) in enumerate((('bloom', bloom), ('seed', seeds))):
    tree, n = treed(f'fireweed-{dress}', 7, dress, (j * .6, 0, 0)); ms = [make(tree, False), make(tree, True)]; extra[dress] = [pack(m) for m in ms]; report.append({dress: [len(m.tri) for m in ms], 'master': n})
path = os.path.join(ROOT, 'js/render3d/geometry/fireweed-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/fireweed-studio/build.py. Two plants, each close then light, the spires both wear in bloom and the down both wear after it: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n' + ''.join(f'export const {k} = ' + json.dumps(m, separators=(',', ':')) + ';\n' for k, m in extra.items()))
print('FIREWEED', json.dumps(report), os.path.getsize(path))

LEAF, FLOWER = (.107, .254, .060), (.723, .078, .332)
for ob, dress in masters:                # one material: leaf green up to the flowers, flower pink above, the down in its own white
    me = ob.data; at = me.color_attributes['Tone']; n = 17 * 7 + 14 * 13 * 7; per = len(at.data) // len(STALKS)
    for k in range(len(at.data)):
        g = LEAF if k % per < n else FLOWER if dress == 'bloom' else (1, 1, 1); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
    mat = bpy.data.materials.get('Plant') or bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    if not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Roughness'].default_value = .5; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'fireweed.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'fireweed.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1100, 900; sc.view_settings.view_transform = 'Standard'
    bpy.ops.mesh.primitive_plane_add(size=8); g = bpy.data.materials.new('Soil'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .06, .035, 1); bpy.context.object.data.materials.append(g)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.6
    cam.location = (.3, -5 + .4, 3.6); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'fireweed-master.png'); bpy.ops.render.render(write_still=True)
