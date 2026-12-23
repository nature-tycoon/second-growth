# Douglas-fir crown, after the approved mock (mock-side.jpg, mock-prompt.md): drooping, fingered boughs with
# upturned tips. A dense smooth master in Blender, and the three light game models cut from the same
# boughs, their light and colour baked from the master into the vertices. The trunk is the game's own.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/douglasfir-studio/build.py -- tools/douglasfir-studio/master [--render]
# Writes js/render3d/geometry/douglasfir-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, R, FOOT = 2.95, 0.56, 0.86         # height, widest reach, height of the lowest whorl on the trunk
WHORLS = [5, 4, 4, 4, 4, 4, 3, 3, 3, 3]
CORE = 0.17                           # the dark heart of the crown, as a share of its width
UNDER = [0.95, 1, 1]                  # how dark a bough's underside is, by level (1: lit like its top, so it never flecks the distant tree)
# The brightest colour on the tree, as a multiple of the leaf colour. Vertices store their share of it,
# 0..1, because the zoomed-out tree pictures can't hold more than 1; the game multiplies it back in.
GAIN = [2.15, 1.62, 0.95]           # (judge it in the game, whose sun is far stronger than Blender's or the review page's)
SHADE, BODY, TIP = [.30, .42, .58], [.82, .92, .86], GAIN

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]

def boughs(seed):
    r = random.Random(seed); out = []; turn = r.random() * 6.28
    for k, n in enumerate(WHORLS):
        t = k / (len(WHORLS) - 1); turn += math.pi / n + r.uniform(-.25, .25)
        for j in range(n):
            L = (R * (1 - t) ** .92 + .085) * r.choice((.88, .97, 1.03, 1.12))
            out.append(dict(t=t, az=turn + (j + r.uniform(-.16, .16)) / n * 2 * math.pi, L=L,
                z=FOOT + (H * .915 - FOOT) * t ** .95 + r.uniform(-.04, .04) * (1 - .7 * t),
                rise=-.40 + .08 * t + r.uniform(-.08, .08), hook=1.0 + r.uniform(-.15, .2), wide=r.uniform(.50, .58), rank=(j * 5 + k * 3) % n / n))
    return out

FINGERS = 3.4                         # drooping fingers down each side of a bough, the tip one more
class Bough:
    """A ridge that runs out and down, then turns up at its tip, with a rounded, fingered curtain hanging either side."""
    N = 48
    def __init__(self, b, fine=False):                         # fine: the close-up cut, with slimmer ends and deeper fingers
        self.b = b; self.fine = fine; p = Vector((0, 0, b['z'])); self.p = [p.copy()]; self.t = []
        for k in range(self.N):
            u = (k + .5) / self.N; e = b['rise'] + b['hook'] * u ** 3
            d = Vector((math.cos(e) * math.cos(b['az']), math.cos(e) * math.sin(b['az']), math.sin(e))); self.t.append(d); p = p + d * b['L'] / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, u):
        x = min(self.N - 1e-6, max(0, u * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def frame(self, u):
        T = self.t[min(self.N, int(u * self.N))]; S = T.cross(Vector((0, 0, 1))).normalized(); return T, S, S.cross(T)
    def half(self, u): return self.b['L'] * self.b['wide'] * (.26 + .74 * ramp(0, .36, u)) * (1 - max(0, (u - .36) / .64) ** 1.15 * .93) * (1 - .55 * ramp(.45, .85, u) if self.fine else 1)
    def finger(self, u): return .5 + .5 * math.cos((u * FINGERS - .55) * 2 * math.pi)       # 1 down the middle of a finger, 0 between two
    def curtain(self, u, v, cut=None):
        """v runs from the ridge (0) to the hem (1) on side +1, to -1 on the other. cut: 1 a fingertip, 0 a notch."""
        T, S, U = self.frame(u); q = abs(v); f = self.finger(u) if cut is None else cut
        w = self.half(u) * (.40 + .66 * f ** .8 if self.fine else .56 + .44 * f ** .6); a = q * 1.25                        # (round over, then hang)
        return self.at(u) + (S * math.copysign(math.sin(a) / 1.25, v) + T * q * q * .60 - Vector((0, 0, (1 - math.cos(a)) * .84))) * w + U * (.10 * w * f * math.sin(q * math.pi) if q else 0)
    def normal(self, u, v):
        T, S, U = self.frame(u); a = abs(v) * 1.25; out = Vector((math.cos(self.b['az']), math.sin(self.b['az']), 0))
        return (U * math.cos(a) + S * math.copysign(math.sin(a), v) * .85 + out * .25 + Vector((0, 0, .55))).normalized()

def tone(b, u, q, f=1, fine=False):
    """Blue shade by the trunk, forest green over the bough, bright at the fingertips and the turned-up end."""
    c = mix(SHADE, BODY, ramp(.05, .72, u * .9 + q * .25)); c = mix(c, TIP, ramp(.30 if fine else .42, .84 if fine else 1.10, .72 * q * q * (.30 + .70 * f) + .66 * u * u))
    return [x * (.92 + .10 * b['t']) for x in c]

def core(sides):                                               # the heart, its point the tree's leader
    z = FOOT - .16; ring = [Vector((math.cos(a) * R * CORE, math.sin(a) * R * CORE, z)) for a in (k / sides * 2 * math.pi for k in range(sides))]
    return ring + [Vector((0, 0, H))], [(k, (k + 1) % sides, sides) for k in range(sides)] + [(0, k + 1, k) for k in range(1, sides - 1)]

# Close up, the heart is instead the stem, carrying on the game's trunk: it leaves the trunk's top (furrowed in
# js/render3d/geometry/trees.js) at the same width, with the same eight ridges and furrows and the bark's own colour,
# and thins to the green leader. The bark is given as a multiple of the leaf colour, so its red is far above GAIN.
TRUNK_TOP, TRUNK_R = H * .15 + .35, .035 * 1.06
def linear(h): return [((c / 255 + .055) / 1.055) ** 2.4 for c in bytes.fromhex(h)]
BARK = [.6 * b / l for b, l in zip(linear('6b4a34'), linear('2d5a38'))]  # (.6: leaves catch more light than bark)
def stem():
    z = TRUNK_TOP - .05; out = (H - z) / (H - TRUNK_TOP); pts = []      # (starts just inside the trunk, flush with it at its top)
    for s in range(8):
        a = s * math.pi / 4 + .12 * math.sin(6.3 + s); r = TRUNK_R * out * (.76 if s % 2 else 1.14); v = .62 if s % 2 else 2.1
        n = Vector((math.cos(a), -math.sin(a), 0)); pts.append((n * r + Vector((0, 0, z)), (n + Vector((0, 0, .1))).normalized(), [v * BARK[0], v * 1.02 * BARK[1], v * 1.06 * BARK[2]]))
    return pts + [(Vector((0, 0, H)), Vector((0, 0, 1)), [.35, .55, .45])]
def heart(top): return [1.1, 1.1, .8] if top else [.55, .34, .42]

def master(name, bs):
    verts, faces, cols, NU, NV = [], [], [], 56, 9
    for b in bs:
        B = Bough(b); base = len(verts)
        for i in range(NU + 1):
            u = i / NU
            for j in range(-NV, NV + 1): v = j / NV; verts.append(B.curtain(u, v)); cols.append(tone(b, u, abs(v), B.finger(u)))
        W = 2 * NV + 1
        for i in range(NU):
            for j in range(W - 1): a = base + i * W + j; faces.append((a, a + W, a + W + 1, a + 1))
    c = core(16); base = len(verts); verts.extend(c[0]); cols.extend(heart(k == 16) for k in range(17)); faces.extend(tuple(i + base for i in f) for f in c[1])
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update(); me.shade_smooth()
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, col in enumerate(cols): at.data[k].color = (*col, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

SKY = []
for k in range(120):
    z = 1 - (k + .5) / 120; a = k * 2.399963; s = math.sqrt(1 - z * z); SKY.append((Vector((s * math.cos(a), s * math.sin(a), z)), .4 + .6 * z))
def sky(tree, p, n):
    seen = total = 0; p = p + n * .02
    for d, w in SKY:
        if d.dot(n) < 0: continue
        total += w
        if tree.ray_cast(p + d * .004, d, .9)[0] is None: seen += w
    return seen / max(total, 1e-6)

HEM = [(.09, .80), (.16, 1), (.235, .80), (.30, .02), (.375, .80), (.455, 1), (.53, .80), (.60, .02), (.69, .95), (.80, .85)]
def stitch(ridge, edge):
    """Triangles between two rows of (u, point), the first running past the second at both ends."""
    out, i = [], 0
    for k in range(len(edge)):
        if k: out.append([ridge[i][1], edge[k - 1][1], edge[k][1]])
        nxt = edge[k + 1][0] if k + 1 < len(edge) else 2
        while i + 1 < len(ridge) and (ridge[i + 1][0] <= (edge[k][0] + nxt) / 2 or nxt == 2): out.append([ridge[i][1], edge[k][1], ridge[i + 1][1]]); i += 1
    return out

def reduce(bs, tree, level):
    pos, nor, col, top, under = [], [], [], [], []
    def put(p, n, c, bark=False): pos.append(p); nor.append(n); col.append([x / g if bark else min(1, x / g) for x, g in zip(c, GAIN)]); return len(pos) - 1
    if level:
        c, f = core(5); ids = [put(v, (Vector((v.x, v.y, 0)).normalized() + Vector((0, 0, .3))).normalized() if k < 5 else Vector((0, 0, 1)), [x * (.7 if k < 5 else 1) for x in heart(k == 5)]) for k, v in enumerate(c)]
        top += [[ids[i] for i in t] for t in f]
    else:
        ids = [put(p, n, c, True) for p, n, c in stem()]; top += [[ids[k], ids[(k + 1) % 8], ids[8]] for k in range(8)]
    if level == 2: bs = [dict(b, wide=b['wide'] * .96) for b in sorted(bs, key=lambda b: b['rank'])[:34]]
    for b in bs:
        B = Bough(b, not level)
        def vert(u, v, cut=1):
            n = B.normal(u, v); p = B.curtain(u, v, cut); lo, hi = (.48, .58) if level else (.36, .78); return put(p, n, [x * (lo + hi * sky(tree, p, n)) for x in tone(b, u, abs(v), cut, not level)])
        root, end = vert(0, 0), vert(1, 0)
        if level == 2:                                         # a closed wedge
            l, r = vert(.36, 1, .8), vert(.36, -1, .8); top += [[root, r, end], [root, end, l]]; under += [[root, r, l], [r, end, l]]; continue
        if level:
            hem = [(.24, 1), (.41, 0), (.58, 1), (.76, 0)]; ridge = [(0, root), (.5, vert(.5, 0)), (1, end)]
            for q in (1, -1):
                top += stitch(ridge, [(u, vert(u, q, cut)) for u, cut in hem])
            continue
        # Close up: a row of points halfway down the curtain rounds the bough over, and each finger ends in three.
        ridge = [(0, root), (.55, vert(.55, 0)), (1, end)]
        for q in (1, -1):
            row = [(u, vert(u, q * .5)) for u in (.16, .46, .73)]; hem = [(u, vert(u, q, cut)) for u, cut in HEM]
            over = stitch(ridge, row); top += over; mid = [(0, root)] + row + [(1, end)]; top += stitch(mid, hem)
            under += over + stitch(mid, [hem[k] for k in (1, 3, 5, 7, 8)]) # (its back: the same round form, fingers and gaps)
    return pos, nor, col, top, under

def game(v): return (v[0], v[2], -v[1])
def pack(m, level):
    pos, nor, col, top, under = m
    def face(t):
        a, b, c = (pos[i] for i in t); n = (b - a).cross(c - a); return t if n.dot(sum((nor[i] for i in t), Vector())) >= 0 else [t[0], t[2], t[1]]
    fixed = [face(t) for t in top]
    if level: fixed[5:8] = top[5:8]                            # (the core's own base faces down)
    return [[round(c * 10000) for p in pos for c in game(p)], [round(c * 100) for n in nor for c in game(n)],
        [round(x * 250) for c in col for x in c], [i for t in fixed for i in t], [i for t in under for i in face(t)]]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((7, 23)):
    bs = boughs(seed); ob = master(f'douglasfir-{v}', bs); ob.location.x = v * 1.4; me = ob.data
    tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [reduce(bs, tree, k) for k in (0, 1, 2)]; data.append([pack(m, k) for k, m in enumerate(levels)])
    report.append([sum(len(p.vertices) - 2 for p in me.polygons)] + [len(m[3]) + len(m[4]) for m in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/douglasfir-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/douglasfir-studio/build.py. Two crowns, each close, play zoom, distant: [xyz/10000, normal/100, colour/250 of the gain, triangles, undersides].\n')
    fh.write('export default ' + json.dumps({'height': H, 'under': UNDER, 'gain': GAIN, 'kinds': data}, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Needles'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .7
att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'; mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
mul.inputs[1].default_value = (.026, .102, .04); nt.links.new(att.outputs['Color'], mul.inputs[0]); nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
for ob in list(bpy.context.scene.objects): ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'douglasfir.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'douglasfir.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 900, 900; sc.view_settings.view_transform = 'Standard'
    for x in (0, 1.4): bpy.ops.mesh.primitive_cylinder_add(radius=.055, depth=1.2, location=(x, 0, .6))
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.2; cam.location = (.7, -5, 4.75); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'douglasfir-master.png'); bpy.ops.render.render(write_still=True)
print('FIR master, close, play, distant:', report, os.path.getsize(path))
