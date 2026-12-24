# Western redcedar crown, after the approved mock (mock-side.jpg, mock-prompt.md): long boughs that arch out and
# down, some hooking up at the tip, hung with fringed curtains. A dense smooth master in Blender, and the three
# light game models cut from the same boughs, their light and colour baked from the master into the vertices.
# The trunk is the game's own.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/redcedar-studio/build.py -- tools/redcedar-studio/master [--render]
# Writes js/render3d/geometry/redcedar-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, R, FOOT = 3.02, 0.55, 1.14         # height, widest reach, height of the lowest boughs on the trunk
WHORLS = [5, 5, 4, 4, 4, 4, 4, 3, 3]
CORE = 0.20                           # the dark heart of the crown, as a share of its width
UNDER = [0.95, 1, 1]                  # how dark a bough's underside is, by level (1: lit like its top, so it never flecks the distant tree)
# The brightest colour on the tree, as a multiple of the leaf colour. Vertices store their share of it,
# 0..1, because the zoomed-out tree pictures can't hold more than 1; the game multiplies it back in.
GAIN = [1.62, 1.29, 0.92]           # (judge it in the game, whose sun is far stronger than Blender's or the review page's)
SHADE, BODY, TIP = [.22, .30, .45], [.58, .67, .75], GAIN

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]

def boughs(seed):
    r = random.Random(seed); out = []; turn = r.random() * 6.28
    for k, n in enumerate(WHORLS):
        t = k / (len(WHORLS) - 1); turn += math.pi / n + r.uniform(-.25, .25)
        for j in range(n):
            L = (R * 1.36 * (1 - t) ** .80 + .13) * r.choice((.88, .97, 1.03, 1.10))
            out.append(dict(t=t, az=turn + (j + r.uniform(-.16, .16)) / n * 2 * math.pi, L=L,
                z=FOOT + (H * .95 - FOOT) * t ** .95 + r.uniform(-.09, .09) * (1 - .8 * t),
                rise=-.12 + r.uniform(-.10, .08), fall=r.uniform(.90, 1.12), hook=r.choice((.3, .8, 2.0, 2.4)), wide=r.uniform(.20, .25), rank=(j * 5 + k * 3) % n / n))
    return out

FINGERS = 4.2                         # hanging fingers down each side of a bough
class Bough:
    """A ridge that arches out and down, then lifts at its very tip, with a fingered curtain hanging from either side."""
    N = 48
    def __init__(self, b):
        self.b = b; p = Vector((0, 0, b['z'])); self.p = [p.copy()]; self.t = []
        for k in range(self.N):
            u = (k + .5) / self.N; e = b['rise'] - b['fall'] * ramp(0, .60, u) + b['hook'] * ramp(.66, .95, u)
            d = Vector((math.cos(e) * math.cos(b['az']), math.cos(e) * math.sin(b['az']), math.sin(e))); self.t.append(d); p = p + d * b['L'] / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1]); self.out = Vector((math.cos(b['az']), math.sin(b['az']), 0)); self.side = Vector((-math.sin(b['az']), math.cos(b['az']), 0))
    def at(self, u):
        x = min(self.N - 1e-6, max(0, u * self.N)); k = int(x); return self.p[k].lerp(self.p[k + 1], x - k)
    def spread(self, u): return self.b['L'] * self.b['wide'] * (.30 + .70 * ramp(0, .40, u)) * (1 - .93 * ramp(.38, .90, u))
    def hang(self, u): return self.b["L"] * .56 * (.45 + .55 * ramp(0, .40, u)) * (1 - .94 * ramp(.50, .90, u))
    def finger(self, u): return .5 + .5 * math.cos((u * FINGERS - .55) * 2 * math.pi)       # 1 down the middle of a finger, 0 between two
    def curtain(self, u, v, cut=None):
        """v runs from the ridge (0) to the hem (1) on side +1, to -1 on the other. cut: 1 a fingertip, 0 a notch."""
        q = abs(v); f = self.finger(u) if cut is None else cut; long = .34 + .66 * f ** .7
        return self.at(u) + self.side * math.copysign(math.sin(min(q, 1) * 1.45), v) * self.spread(u) * (.90 + .10 * f) + (self.out * .10 * q * q - Vector((0, 0, q ** 1.5))) * self.hang(u) * (1 + (long - 1) * q)
    def normal(self, u, v):
        a = abs(v) * 1.25; return (self.side * math.copysign(math.sin(a), v) * .9 + self.out * (.35 + .35 * abs(v)) + Vector((0, 0, .35 + .75 * math.cos(a)))).normalized()

def tone(b, u, q, f=1):
    """Deep green by the trunk, forest green over the bough, a little lighter at the hanging ends and the tip."""
    c = mix(SHADE, BODY, ramp(.02, .62, u * .75 + q * .30)); c = mix(c, TIP, ramp(.45, 1.05, .80 * q * q * (.25 + .75 * f) + .55 * u * u))
    return [x * (.90 + .12 * b['t']) * (1 - .62 * min(1, q * 1.8) * (1 - f)) for x in c]   # (dark between the fingers, so they read as hanging strands)

def core(sides):                                               # the heart, its point the tree's leader
    z = FOOT - .10; ring = [Vector((math.cos(a) * R * CORE, math.sin(a) * R * CORE, z)) for a in (k / sides * 2 * math.pi for k in range(sides))]
    return ring + [Vector((0, 0, H))], [(k, (k + 1) % sides, sides) for k in range(sides)] + [(0, k + 1, k) for k in range(1, sides - 1)]

# Close up, the heart is instead the stem, carrying on the game's trunk: it leaves the trunk's top (furrowed in
# js/render3d/geometry/trees.js) at the same width, with the same eight ridges and furrows and the bark's own colour,
# and thins to the green leader. The bark is given as a multiple of the leaf colour, so its red is far above GAIN.
TRUNK_TOP, TRUNK_R = H * .10 + .35, .052 * 1.06
def linear(h): return [((c / 255 + .055) / 1.055) ** 2.4 for c in bytes.fromhex(h)]
BARK = [.6 * b / l for b, l in zip(linear('7c4d3c'), linear('46763b'))]  # (.6: leaves catch more light than bark)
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

# Close up, each finger ends in two points and each notch is one; a small bough near the top has two fingers fewer.
PEAKS = [(k + .55) / FINGERS for k in range(4)]
HEM = [h for k, p in enumerate(PEAKS) for h in ([(p - .055, .86), (p + .035, 1)] + ([(p + .5 / FINGERS, .02)] if k < 3 else []))]
SMALL = [(.13, .9), (.24, .1), (.37, 1), (.52, .1), (.68, .95)]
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
    if level == 2: bs = [dict(b, wide=b['wide'] * .96) for b in sorted(bs, key=lambda b: b['rank'])[:36]]
    for b in bs:
        B = Bough(b); small = b['t'] > .7
        def vert(u, v, cut=1):
            n = B.normal(u, v); p = B.curtain(u, v, cut); lo, hi = (.48, .58) if level else (.40, .74); return put(p, n, [x * (lo + hi * sky(tree, p, n)) for x in tone(b, u, abs(v), cut)])
        root, end = vert(0, 0), vert(1, 0)
        if level == 2:                                         # a closed wedge
            l, r = vert(.5, 1, .9), vert(.5, -1, .9); top += [[root, r, end], [root, end, l]]; under += [[root, r, l], [r, end, l]]; continue
        if level:
            hem = [(.13, 1), (.25, .05), (.40, 1), (.53, .05), (.70, 1)]; ridge = [(0, root), (.35, vert(.35, 0)), (.72, vert(.72, 0)), (1, end)]
            if small: hem, ridge = [(.20, 1), (.38, .05), (.60, 1)], [ridge[0], ridge[2], ridge[3]]
            for q in (1, -1): top += stitch(ridge, [(u, vert(u, q, cut)) for u, cut in hem])
            continue
        # Close up: a row of points halfway down the curtain rounds the bough over. They lie in the dark creases
        # above the notches, so each finger reads as a hanging strand.
        ridge = [(0, root), (.35, vert(.35, 0)), (.72, vert(.72, 0)), (1, end)]
        if small: ridge = [ridge[0], ridge[2], ridge[3]]
        for q in (1, -1):
            row = [(u, vert(u, q * .5, cut)) for u, cut in (((.12, 1), (.24, 0), (.52, 0)) if small else ((.06, .6), (.25, 0), (.49, 0), (.73, 0)))]; hem = [(u, vert(u, q, cut)) for u, cut in (SMALL if small else HEM)]
            over = stitch(ridge, row); top += over; mid = [(0, root)] + row + [(1, end)]; top += stitch(mid, hem)
            under += over + stitch(mid, hem if small else [hem[k] for k in (1, 2, 4, 5, 7, 8, 10)]) # (its back: the same round form, fingers and gaps)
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
    bs = boughs(seed); ob = master(f'redcedar-{v}', bs); ob.location.x = v * 1.4; me = ob.data
    tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
    levels = [reduce(bs, tree, k) for k in (0, 1, 2)]; data.append([pack(m, k) for k, m in enumerate(levels)])
    report.append([sum(len(p.vertices) - 2 for p in me.polygons)] + [len(m[3]) + len(m[4]) for m in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/redcedar-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/redcedar-studio/build.py. Two crowns, each close, play zoom, distant: [xyz/10000, normal/100, colour/250 of the gain, triangles, undersides].\n')
    fh.write('export default ' + json.dumps({'height': H, 'under': UNDER, 'gain': GAIN, 'kinds': data}, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Sprays'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .7
att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'; mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
mul.inputs[1].default_value = (.061, .181, .044); nt.links.new(att.outputs['Color'], mul.inputs[0]); nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
for ob in list(bpy.context.scene.objects): ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'redcedar.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'redcedar.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 900, 900; sc.view_settings.view_transform = 'Standard'
    for x in (0, 1.4): bpy.ops.mesh.primitive_cylinder_add(radius=.055, depth=1.2, location=(x, 0, .6))
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (.7, .1, .6); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.7, .8, 1, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.2; cam.location = (.7, -5, 4.75); cam.rotation_euler = (math.radians(56), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'redcedar-master.png'); bpy.ops.render.render(write_still=True)
print('CEDAR master, close, play, distant:', report, os.path.getsize(path))
