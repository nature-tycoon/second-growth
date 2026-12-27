# Hardstem bulrush: a dense master in Blender, and the light game models cut from the same stems and
# tufts, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/bulrush-studio/build.py -- tools/bulrush-studio/master [--render]
# Writes js/render3d/geometry/bulrush-data.js; the masters (.blend, .ply) and picture go to <master folder>.
# One loose stand (the game turns and sizes it), so it and its tufts are two draw calls, as the coded pair was.
# Game units: one tile is 1. Blender is z-up; the game's (x, y, z) is Blender's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1))
STEMS, SPREAD, SINK = 10, .17, .045    # how many, how far apart their feet stand, how far each foot runs into the bed (it slopes)
R, TIP, TUFT = .0058, .86, .885        # a rod's radius, where its point begins, where the tuft hangs (shares of its length)
SPIKELETS = 6

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

class Stem:
    """A bare round rod: straight, leaning a little, or (the last) folded over partway up."""
    N = 96
    def __init__(self, k, r):
        a = k * 2.399963 + r.uniform(-.3, .3); d = SPREAD * math.sqrt((k + .5) / STEMS)
        self.fold = k == STEMS - 1; self.tuft = not self.fold and k != 4      # (one more is too young to flower)
        lean = r.uniform(.02, .09) + (.16 if k in (6, 8) else 0); b = a + r.uniform(-.8, .8)
        self.out = Vector((math.cos(b), math.sin(b), 0)); self.side = Vector((-math.sin(b), math.cos(b), 0))
        self.L = (.60 if self.fold else r.uniform(.47, .64) * (.78 if k == 4 else 1)) + SINK; self.r = R * r.uniform(.9, 1.1); self.turn = r.uniform(0, 6.283)
        p = Vector((math.cos(a) * d, math.sin(a) * d, 0)) - UP * SINK; self.p, self.t = [p.copy()], []
        for i in range(self.N):
            u = (i + .5) / self.N; e = lean + .10 * u * u + (2.15 * ramp(.60, .64, u) if self.fold else 0)
            t = self.out * math.sin(e) + UP * math.cos(e); self.t.append(t); p = p + t * self.L / self.N; self.p.append(p.copy())
        self.t.append(self.t[-1])
    def at(self, t): x = min(self.N - 1e-6, max(0, t * self.N)); i = int(x); return self.p[i].lerp(self.p[i + 1], x - i)
    def ring(self, a):          # which way is out from the rod at this angle round it (level: the light is baked, the sun does the rest)
        return self.out * math.cos(a + self.turn) + self.side * math.sin(a + self.turn)
    def width(self, t): return self.r * (1 - .22 * t) * (1 - ramp(TIP - .02, 1.03, t))

def tone(t):
    """Colour as a multiplier of the leaf colour: dark, a little paler at the foot and the point. Neutral, so winter's straw stays straw."""
    foot, tip = 1 - ramp(.05, .34, t), ramp(.84, 1, t); v = .66 + .14 * t
    return [v * (1 + .34 * foot + .16 * tip), v * (1 + .26 * foot + .12 * tip), v * (1 + .10 * foot)]

BROWN, DARK = (.80, .90, 1.0), (.52, .60, .70)     # (multipliers of look.head)
def spikelets(s, r):
    """The tuft: little egg-shaped spikelets on short stalks, on one side of the stem just under its point."""
    hub = s.at(TUFT); face = r.uniform(0, 6.283); out = []
    for k in range(SPIKELETS):
        a = face + (k / (SPIKELETS - 1) - .5) * 2.5; e = (.75, -.35, .25, -.75, .5, -.15)[k] + r.uniform(-.15, .15)
        d = (s.ring(a) * math.cos(e) + UP * math.sin(e)).normalized(); near = hub + d * r.uniform(.010, .017)
        out.append((hub, near, near + (d - UP * .35).normalized() * r.uniform(.026, .034), d))
    return out

def master(name, stems, tufts):
    verts, faces, cols = [], [], []
    def grid(rows, cs, at, colour):
        base = len(verts)
        for i in range(rows + 1):
            for j in range(cs + 1): verts.append(at(i / rows, j / cs)); cols.append(colour(i / rows))
        for i in range(rows):
            for j in range(cs): a = base + i * (cs + 1) + j; faces.append((a, a + 1, a + cs + 2, a + cs + 1))
    for s in stems: grid(72, 12, lambda t, x: s.at(t) + s.ring(x * 6.283) * s.width(t), tone)
    stem = len(verts)
    for group in tufts:
        for hub, a, b, d in group:
            x = (b - a).cross(UP).normalized(); y = x.cross(b - a).normalized()
            grid(10, 10, lambda t, u: a.lerp(b, t) + (x * math.cos(u * 6.283) + y * math.sin(u * 6.283)) * .0075 * math.sin(math.pi * min(1, .06 + t * .94)) ** .7, lambda t: BROWN)
            grid(2, 5, lambda t, u: hub.lerp(a, t) + (x * math.cos(u * 6.283) + y * math.sin(u * 6.283)) * .0014, lambda t: DARK)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in verts], [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    at = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for k, c in enumerate(cols): at.data[k].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob, stem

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

def stand(stems, tree, lo):
    """Light: 2 crossed slivers a stem, so it never vanishes edge-on. Close: a three-sided rod, 6, and its point, 3 (the folded one's point is all beyond the fold)."""
    m = Mesh(tree, .5)
    for s in stems:
        bend = .62 if s.fold else TIP
        def vert(t, d, w, n): return m.put(s.at(t) + d * w, n * .8 + UP * .6, tone(t), n)
        if lo and s.fold:                 # (one sliver up to the fold, one down from it, each across the plane it folds in)
            d, n, w = s.side, s.out, R * 1.9
            m.face(vert(0, d, -w, n), vert(0, d, w, n), vert(.64, d, 0, n)); m.face(vert(.60, d, -w, n), vert(.60, d, w, n), vert(1, d, 0, n))
        elif lo:
            for a in (0, math.pi / 2):
                d, n = s.ring(a), s.ring(a + math.pi / 2); o = 1 if a else -1; w = R * 1.75
                m.face(vert(0, d, -o * w * .8, n), vert(.72, d, o * w * .8, n), vert(1, d, -o * w * .2, n))
        else:
            w = [s.r * 1.4, s.r * (1.25 if s.fold else 1.1)]; rows = [[vert(t, s.ring(j * 2.0944), w[i], s.ring(j * 2.0944)) for j in range(3)] for i, t in enumerate((0, bend))]
            for j in range(3):
                i = (j + 1) % 3; m.face(rows[0][j], rows[0][i], rows[1][j]); m.face(rows[0][i], rows[1][i], rows[1][j])
                m.face(rows[1][j], rows[1][i], vert(1, s.ring(0), 0, s.ring(j * 2.0944 + 1.0472)))
    return m

def tuftpiece(tufts, tree, lo):
    """Light: 2 triangles a tuft, one drooping brown shape. Close: 4, a spikelet each."""
    m = Mesh(tree, .62)
    for group in tufts:
        hub = group[0][0]; face = sum((g[3] for g in group), Vector()); face.z = 0; face.normalize(); side = face.cross(UP)
        if lo:
            for d, n in ((face, side), (side, face)):
                c = hub + face * .016; ps = (c - d * .021 + UP * .014, c + d * .021 + UP * .019, c + face * .008 - UP * .031)
                m.face(*(m.put(p, n * .4 + UP, BROWN, n) for p in ps))
        else:
            for k in (0, 1, 2, 3):
                _, a, b, d = group[k]; ax = (b - a).normalized(); w = ax.cross(UP if k % 2 else face).normalized() * .0088; n = ax.cross(w).normalized(); n = n if n.z >= 0 else -n
                wide = a.lerp(b, .12); end = b + ax * .008
                m.face(m.put(wide + w, n * .5 + UP, BROWN, n), m.put(wide - w, n * .5 + UP, DARK, n), m.put(end, n * .5 + UP, BROWN, n))
    return m

def game(v): return (v[0], v[2], -v[1])
def pack(m):
    return [[round(c * 10000) for p in m.pos for c in game(p)], [round(c * 100) for n in m.nor for c in game(n)],
        [round(x * 100) for c in m.col for x in c], [i for t in m.tri for i in t]]

bpy.ops.wm.read_factory_settings(use_empty=True)
r = random.Random(11); stems = [Stem(k, r) for k in range(STEMS)]; tufts = [spikelets(s, r) for s in stems if s.tuft]
ob, green = master('bulrush', stems, tufts); me = ob.data
tree = BVHTree.FromPolygons([p.co for p in me.vertices], [tuple(p.vertices) for p in me.polygons])
levels = [stand(stems, tree, lo) for lo in (False, True)]; tops = [tuftpiece(tufts, tree, lo) for lo in (False, True)]
path = os.path.join(ROOT, 'js/render3d/geometry/bulrush-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/bulrush-studio/build.py. One loose stand of stems, close then light, and the brown tufts it wears: [xyz/10000, normal/100, colour/100, triangles].\n')
    fh.write('export default ' + json.dumps([[pack(m) for m in levels]], separators=(',', ':')) + ';\nexport const heads = ' + json.dumps([pack(m) for m in tops], separators=(',', ':')) + ';\n')
print('BULRUSH', json.dumps(dict(master=sum(len(p.vertices) - 2 for p in me.polygons), stems=[len(m.tri) for m in levels], tufts=[len(m.tri) for m in tops])), os.path.getsize(path))

at = me.color_attributes['Tone']          # one material: leaf green, or tuft brown
for k in range(len(at.data)): g = (.050, .147, .072) if k < green else (.144, .069, .025); c = at.data[k].color; at.data[k].color = (c[0] * g[0], c[1] * g[1], c[2] * g[2], 1)
mat = bpy.data.materials.new('Plant'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .6
a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Tone'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color']); me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'bulrush.blend'))
bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'bulrush.ply'), export_colors='LINEAR')
if '--render' in args:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = 1000, 800; sc.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.9, -.4, .3); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('Sky'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .55, .55, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = .95
    cam.location = (0, -5, .3); cam.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.filepath = os.path.join(OUT, 'bulrush-master.png'); bpy.ops.render.render(write_still=True)
