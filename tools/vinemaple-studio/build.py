# Vine maple, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: about as tall as wide,
# six uneven green stems that lean and cross out of one foot, and few, large, round leaves of seven to nine points in
# level layers with air between. Leaves and bare winter wood are cut from the same stems, so it is one plant all year.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/vinemaple-studio/build.py -- tools/vinemaple-studio/master
# Writes js/render3d/geometry/vinemaple-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HIGH = .6
LEAF = [.16, .36, .09]                 # the leaf colour the game draws in midsummer, for the .blend's own picture only
UP = Vector((0, 0, 1))
def mix(a, b, t): t = min(1, max(0, t)); return [x + (y - x) * t for x, y in zip(a, b)]
def flat(v): v = Vector((v.x, v.y, 0)); return v.normalized() if v.length > 1e-6 else Vector((1, 0, 0))
def polar(a): return Vector((math.cos(a), math.sin(a), 0))

class Stem:
    """One arching stem: a cubic curve out of the foot, leaning, bending sideways as it goes, over and down."""
    def __init__(self, foot, az, reach, peak, end, bend, r):
        d, s = polar(az), polar(az + math.pi / 2); self.r0 = r
        self.q = [foot, foot + d * reach * .20 + UP * peak * .60 - s * bend * .6, d * reach * .62 + UP * peak * 1.24 + s * bend * .3, d * reach + s * bend + UP * end]
    def at(self, t):
        a, b, c, d = self.q; u = 1 - t; return a * u ** 3 + b * 3 * u * u * t + c * 3 * u * t * t + d * t ** 3
    def on(self, t, cuts):               # the same place on a lighter level's straight pieces, so a twig never floats beside its stem
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def way(self, t): return (self.at(min(1, t + .01)) - self.at(max(0, t - .01))).normalized()
    def r(self, t): return self.r0 * .9 * (1 - .72 * t)

# azimuth (turns), reach, peak, end height, sideways bend, thickness; then where along it a side layer leaves, and which side
KINDS = [
    [(.02, .19, .57, .555, .07, .0155, (.60, 1)), (.20, .30, .43, .40, -.12, .012, (.60, -1)), (.37, .33, .31, .235, .08, .0115, (.58, 1)),
     (.56, .27, .49, .465, .11, .014, (.55, -1)), (.72, .37, .24, .11, -.09, .0105, None), (.88, .33, .36, .31, .11, .012, None)],
    [(.10, .22, .54, .52, -.09, .015, (.60, -1)), (.27, .36, .29, .165, .10, .011, (.56, 1)), (.45, .29, .45, .43, .10, .013, (.62, 1)),
     (.60, .16, .60, .585, -.08, .0155, (.52, -1)), (.79, .34, .37, .32, -.12, .012, None), (.95, .37, .23, .11, .08, .0105, None)],
]

def plant(v, seed):
    """Stems; layers of leaves (where, which way, its leaves); twigs from a stem to a layer, and the finer ones only winter shows."""
    r = random.Random(seed); stems, layers, twigs = [], [], []
    for k, (turn, reach, peak, end, bend, thick, side) in enumerate(KINDS[v]):
        foot = polar(turn * 6.283 + r.uniform(-.5, .5)) * r.uniform(.018, .04); s = Stem(foot, turn * 6.283, reach, peak, end, bend, thick); stems.append(s)
        layers.append(dict(at=s.at(1) + UP * .012, way=flat(s.way(.95)), size=r.uniform(.128, .142), stem=k))
        if side:
            t, q = side; p = s.at(t); w = flat(s.way(t)); out = (w * .45 + Vector((-w.y, w.x, 0)) * q).normalized()
            to = p + out * r.uniform(.12, .15) + UP * r.uniform(.015, .045)
            layers.append(dict(at=to + UP * .006, way=out, size=r.uniform(.112, .128), stem=k)); twigs.append((k, t, to, s.r(t) * .72))
    for n, l in enumerate(layers):
        l['leaves'] = []                                # maples leaf in pairs: one ahead, a pair to the sides, one trailing
        for j, (turn, along, big) in enumerate(((0, .035, 1), (1.45, .0, .94), (-1.45, -.012, .94), (2.9, -.03, .82))):
            if j == 3 and n in (1, 4): continue         # (the triangles stop there)
            a = turn + r.uniform(-.22, .22); d = (l['way'] * math.cos(a) + Vector((-l['way'].y, l['way'].x, 0)) * math.sin(a)).normalized()
            l['leaves'].append(dict(o=l['at'] + l['way'] * along + UP * ((-.004, .012, -.012, .022)[j] + r.uniform(-.004, .004)), d=d, L=l['size'] * big * r.uniform(.94, 1.06), tone=r.uniform(.92, 1.08), droop=r.uniform(.16, .28)))
    for k, s in enumerate(stems):                       # winter's fine twigs, level like the layers they carried
        for t, q in ((.70, 1), (.84, -1)):
            p = s.at(t); w = flat(s.way(t)); out = (w * .8 + Vector((-w.y, w.x, 0)) * q * (1 if k % 2 else -1)).normalized()
            twigs.append((k, t, p + out * r.uniform(.07, .11) + UP * r.uniform(.02, .05), max(.0035, s.r(t) * .62)))
    return stems, layers, twigs

def edge(a, R=.6, k=.4): return k * math.cos(a) + math.sqrt(R * R - (k * math.sin(a)) ** 2)  # a round leaf, its stalk set well back from the middle
TIPS = [-2.0, -1.25, -.6, 0, .6, 1.25, 2.0]
def lobed(f, a, rad):                                   # a point of a leaf by its angle from the stalk and share of the way out
    s = UP.cross(f['d']); L = f['L'] * rad * edge(a); u = rad * edge(a)
    return f['o'] + (f['d'] * math.cos(a) + s * math.sin(a)) * L + UP * f['L'] * (.04 * u - .24 * u * math.cos(a) - f['droop'] * u * u)
def facing(p, f, a=0, tilt=.3):                         # up, falling away from the plant's middle, so light and snow settle by the whole plant
    s = UP.cross(f['d']); return UP + flat(p) * .34 * min(1, Vector((p.x, p.y, 0)).length / .3) + (f['d'] * math.cos(a) + s * math.sin(a)) * tilt

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(Vector(p)); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                    # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        w = d.z * .6 + .4
        if d.dot(n) <= 0: continue
        all_ += w
        if tree.ray_cast(p + n * .012 + d * .006, d, .5)[0] is None: seen += w
    return seen / all_ if all_ else 0

def green(f, rad, light):                               # deep by the stalk and in shade, fresher at the points
    k = f['tone'] * (.20 + .60 * light) * (.62 + .46 * rad); return [c * k for c in mix([.78, .90, .80], [1.08, 1.06, .82], rad * .5 + light * .5)]
def bark(t, light, bare):
    k = .5 + .6 * light                                 # in leaf: a share of the leaf colour, dark green in summer and wine brown in autumn; bare: of STEM, browner at the foot
    return [c * k for c in (mix([.86, .72, .74], [1.02, 1.06, .92], t * 1.5) if bare else mix([.66, .56, .74], [.62, .74, .70], t * 1.5))]

def tube(M, at, way, rad, cuts, sides, light, bare, point=True, tone=lambda t: t):
    rows = []
    for n, t in enumerate(cuts):
        T, p = way(t), at(t); S = T.cross(UP); S = S.normalized() if S.length > .05 else Vector((1, 0, 0)); U = S.cross(T); l = light(p, U)
        if point and n == len(cuts) - 1: rows.append([M.v(p, T + UP * .3, bark(tone(t), l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * rad(t), S * math.cos(a) + U * math.sin(a), [x * (1.1 if math.sin(a) > .2 else .8) for x in bark(tone(t), l, bare)]) for a in [2 * math.pi * (i + .25) / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)
def spike(M, p, q, r0, light, bare, tone): tube(M, lambda t: p.lerp(q, t), lambda t: (q - p).normalized(), lambda t: r0, (0, 1), 3, light, bare, tone=lambda t: tone)

def star(M, c, d, R, up, face, colour, n=3, slope=.38):    # a round leaf of 3n points from n crossed triangles
    s = UP.cross(d)
    for k in range(n):
        ids = []
        for j in range(3): a = (k / n + j) * 2.0944; o = d * math.cos(a) + s * math.sin(a); ids.append(M.v(c + o * R * (1 + .1 * math.cos(a)) + UP * (.0015 * k - slope * R * math.cos(a) - .1 * R), face(o), colour(k)))
        M.t(*ids, UP * up)

def leaf(M, f, level, light):
    mid = f['o'] + f['d'] * f['L'] * .4; l = light(mid, UP)
    if level: star(M, mid, f['d'], f['L'] * (.76 if level == 1 else .82), 1, lambda o: facing(mid, f) + o * .25, lambda k: [c * (1 if level == 1 else .86) for c in green(f, .4 + .35 * k, l)], 3 if level == 1 else 2); return
    o = M.v(f['o'], facing(f['o'], f), green(f, 0, l)); ring = []
    for i in range(13):
        a = TIPS[i // 2] if i % 2 == 0 else (TIPS[i // 2] + TIPS[i // 2 + 1]) / 2; rad = 1.06 if i % 2 == 0 else .74
        p = lobed(f, a, rad); ring.append(M.v(p, facing(p, f, a, .42 if i % 2 == 0 else .16), green(f, rad if i % 2 == 0 else .5, l)))
    for a, b in zip(ring, ring[1:]): M.t(o, a, b, UP)
    back = [M.v(lobed(f, a, .86) - UP * .004, -UP + f['d'] * .3, [c * (.95 + .5 * l) for c in (.92, .98, .60)]) for a in (-1.5, -.5, .5, 1.5)]; o = M.v(f['o'] - UP * .004, -UP, [c * .8 for c in (.92, .98, .60)])
    for a, b in zip(back, back[1:]): M.t(o, a, b, -UP)

def wood(M, plant_, level, light, bare):
    stems, layers, twigs = plant_
    cuts = [[(0, .3, .56, .8, 1), (0, .28, .52, .76, 1)], [(0, .45, 1), (0, .42, 1)], [(0, .5, 1)] * 2, [(0, .55, 1)] * 2][level]
    if bare and level == 1: cuts = [(0, .35, .68, 1), (0, .32, .62, 1)]
    fat = (1, 1.2, 1.45, 1.7)[level]
    for k, s in enumerate(stems): tube(M, s.at, s.way, lambda t: s.r(t) * fat, cuts[0 if s.r0 > .012 else 1], 3, light, bare)
    first = sum(1 for l in layers) - len(stems)         # (the twigs that carry a layer)
    keep = [] if level == 3 else twigs if bare and level < 2 else twigs[:first] + (twigs[first::2] if bare else [])
    for k, t, q, r0 in keep: s = stems[k]; spike(M, s.on(t, cuts[0 if s.r0 > .012 else 1]), q, r0 * fat, light, bare, .8)

def master(name, pl):                                   # everything smooth, every leaf a curved, scalloped blade
    M = Mesh(); full = lambda p, n: 1; stems, layers, twigs = pl
    for s in stems: tube(M, s.at, s.way, s.r, [k / 24 for k in range(25)], 10, full, False)
    for k, at, q, r0 in twigs[:len(layers) - len(stems)]: p = stems[k].at(at); tube(M, lambda t: p.lerp(q, t), lambda t: (q - p).normalized(), lambda t: r0 * (1 - .5 * t), (0, .5, 1), 8, full, False)
    for f in (f for l in layers for f in l['leaves']):
        rows = []
        for u in range(7):
            row = []
            for i in range(49):
                a = -2.0 + 4.0 * i / 48; near = min(abs(a - t) for t in TIPS); rad = (1.06 - .34 * min(1, near / .32) ** .8) * u / 6; p = lobed(f, a, rad); row.append(M.v(p, facing(p, f, a), green(f, rad, 1)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(48): M.t(a[i], a[i + 1], b[i], UP); M.t(a[i + 1], b[i + 1], b[i], UP)
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); me.validate()
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)])

def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, layers, twigs = pl
    if level < 3:
        wood(M, pl, level, light, False)
        for l in layers:
            for f in l['leaves'][:4 if level == 0 else 3]: leaf(M, dict(f, L=f['L'] * (1, 1.12, 1.16)[level]), level, light)
            if level: star(M, l['at'] - UP * .012, l['way'], l['size'] * 1.05, -1, lambda o: -UP + o * .4, lambda k: [.86, .92, .56], 2, .1)
        return M
    tops = sorted(layers, key=lambda l: -l['at'].z); groups = [[], [], []]   # the whole valley in view: three pointed leafy roofs
    seeds = [tops[0]]                                   # (spread as far apart as the layers go)
    while len(seeds) < 3: seeds.append(max(layers, key=lambda l: min((l['at'] - s['at']).length for s in seeds)))
    for l in layers: groups[min(range(3), key=lambda k: (l['at'] - seeds[k]['at']).length)].append(l)
    for g in groups:
        c = sum((l['at'] for l in g), Vector()) / len(g); c = Vector((c.x * .52, c.y * .52, c.z)); wide = FAR * math.sqrt(sum(l['size'] ** 2 * 2.3 for l in g) / 2); d = flat(c); s = UP.cross(d)
        tone = lambda k: [x * k * (.46 + .36 * c.z / HIGH) for x in (.94, .98, .80)]
        top = M.v(c + UP * .05, UP, tone(1.05)); ring = [M.v(c + (d * math.cos(a) + s * math.sin(a)) * wide - UP * .03, UP * .8 + (d * math.cos(a) + s * math.sin(a)) * .5 + flat(c) * .3, tone(.88)) for a in (0, 1.57, 3.14, 4.71)]
        if g is min(groups, key=lambda q: sum(l['at'].z for l in q) / len(q)): M.pos[ring[2]] = Vector((0, 0, 0))  # (the lowest reaches in to the foot, so the plant stands on the ground)
        for i in range(4): M.t(top, ring[i], ring[(i + 1) % 4], UP)
    return M
FAR = 1.12
def bare(pl, tree, level): M = Mesh(); wood(M, pl, level, lambda p, n: .55 + .45 * min(1, p.z / .2), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(v, seed); ob, tree = master(f'vinemaple-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, tree, k) for k in range(4)]
    spots = [f['o'] + f['d'] * f['L'] * .5 + UP * .012 for l in pl[1] for f in l['leaves']]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in spots for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/vinemaple-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/vinemaple-studio/build.py. Two plants, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where flowers would sit [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'vinemaple.blend'))
print('VINEMAPLE master, close, play, distant, far:', report, os.path.getsize(path))
