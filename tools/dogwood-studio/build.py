# Red-osier dogwood, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: many thin, nearly
# straight red stems out of a wide patch, uneven in height and lean, bare at the foot, under a loose, lumpy crown of large
# pointed oval leaves in opposite pairs. Leaves and bare winter stems are cut from the same stems, so it is one plant all year.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/dogwood-studio/build.py -- tools/dogwood-studio/master
# Writes js/render3d/geometry/redosier-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STEMS = 14
LEAF = [.298, .522, .235]              # the leaf colour the game draws in summer (flora.js leafColor), which colours here multiply
RED = [x / l for x, l in zip((.62, .090, .075), LEAF)]   # so red bark is a share of it with the green taken out: red in every season
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))

class Stem:
    """One stem: nearly straight, bowing a little outward as it rises."""
    def __init__(self, foot, tip, bow, r): self.foot, self.tip, self.r0 = foot, tip, r; self.mid = foot.lerp(tip, .5) + bow
    def at(self, t): return self.foot * (1 - t) ** 2 + self.mid * 2 * t * (1 - t) + self.tip * t * t
    def way(self, t): return ((self.mid - self.foot) * (1 - t) + (self.tip - self.mid) * t).normalized()
    def on(self, t, cuts):              # the same place on a lighter level's straight pieces, so a twig never floats beside its stem
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def r(self, t): return self.r0 * (1 - .42 * t)
    def pair(self, spin):               # the two ways opposite leaves or twigs leave the stem there
        w = self.way(.7); x = w.cross(UP); x = (x if x.length > .05 else Vector((1, 0, 0))).normalized(); y = w.cross(x)
        return x * math.cos(spin) + y * math.sin(spin)

def leaf(foot, d, up, size, tone, r):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size * r.uniform(.92, 1.08), tone=tone * r.uniform(.90, 1.10), droop=r.uniform(.26, .42))

def plant(seed):
    """Stems; twigs (stem, where, tip) in opposite pairs; leaves (rank 0 matters most); where flowers sit."""
    r = random.Random(seed); stems, twigs, leaves, spots = [], [], [], []; high = r.random() * 6.28
    for k in range(STEMS):                          # spiralling out from the middle: the outer ones lean away and are mostly shorter
        t = (k + .5) / STEMS; az = k * 2.39996 + r.uniform(-.35, .35); out = polar(az); lop = math.cos(az - high)
        foot = out * .135 * math.sqrt(t) * r.uniform(.8, 1.2); tall = (.505 - .10 * t ** 2 + .055 * lop * min(1, t * 2)) * r.uniform(.84, 1.08)
        tip = foot + out * (.02 + .175 * t * r.uniform(.75, 1.25)) + polar(az + 1.57) * r.uniform(-.055, .055) + UP * tall
        s = Stem(foot, tip, (out * .012 + polar(r.random() * 6.28) * .010), .0098 * r.uniform(.8, 1.15) * (1 - .15 * t)); stems.append(s)
        spin = r.random() * 3.14; bright = .90 + .16 * tall / .5
        for j, u in enumerate((.60, .80)):          # winter's twigs: opposite pairs, narrow Vs, each pair turned a quarter from the last
            q = s.pair(spin + j * 1.57)
            for side in (1, -1): twigs.append((k, u, s.at(u) + (q * side * .62 + s.way(u) * .9 + UP * .15).normalized() * (.115, .085)[j] * r.uniform(.8, 1.2), j, side))
        # leaves: a pair spread flat at the tip, one leaf up between them, and pairs lower down reaching out and drooping
        q = s.pair(spin); up = (UP + out * .30 * t).normalized()
        for side in (1, -1): leaves.append(dict(f=leaf(tip - UP * .006, q * side + UP * (.62 if side > 0 else .16) + out * .15, up, .125, 1.0, r), of=k, rank=0))
        leaves.append(dict(f=leaf(tip, s.pair(spin + 1.57) * (1 if s.pair(spin + 1.57).dot(out) > 0 else -1) + UP * .45, up, .108, 1.08, r), of=k, rank=1))
        for j, u in enumerate((.82, .67, .54)):
            q = s.pair(spin + 1.57 * (j + 1))
            for side in (1, -1):
                d = q * side + out * (.35 + .25 * j) * t; d.z = ((.40, -.02), (.20, -.20), (.05, -.28))[j][side > 0]; inward = d.normalized().dot(out) < -.25
                if j == 2 and (inward or k < 3): continue            # (deep inside, nobody sees them)
                at = s.at(u) + (q * side).normalized() * .035
                leaves.append(dict(f=leaf(at, d, UP + out * (.45, .75, .9)[j], (.140, .142, .125)[j], (.90, .80, .72)[j], r), of=k, rank=(2 if not inward else 3, 2 if not inward else 4, 4)[j]))
        spots.append(tip + UP * .040 + out * .008)
        if k > 5: spots.append(s.at(.82) + out * .075 + UP * .035)
    return stems, twigs, leaves, spots

def on(f, u, q):
    """A point of a leaf: u from foot to tip, q -1..1 across. A pointed oval, folded up a little from its midrib and arching over."""
    w = .37 * math.sin(math.pi * u ** .85) ** .8 * (1 - .42 * u) if 0 < u < 1 else 0
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * (.10 * u - f['droop'] * u * u + abs(q) * w * .30)

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p.copy()); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        if d.dot(n) <= 0: continue
        w = d.z * .6 + .4; all_ += w
        if tree.ray_cast(p + n * .010 + d * .006, d, .4)[0] is None: seen += w
    return seen / all_ if all_ else 0

def face(f, p, q=0):                                # which way the crown faces there: up on top, outward down its sides (light and snow follow it)
    side = Vector((p.x, p.y, 0)); far = side.length; up = .30 + .62 * ramp(.22, .50, p.z) * (1 - .35 * ramp(.12, .40, far))
    side = (side.normalized() if far > 1e-5 else Vector()) + f['s'] * q * .45 + Vector((f['d'].x, f['d'].y, 0)) * .25
    return (side.normalized() if side.length > 1e-5 else Vector((1, 0, 0))) * math.sqrt(1 - up * up) + UP * up
def shade(f, u, q, light):                          # deep in the crown's shade, fresh on top; the midrib and its curved veins run paler
    k = f['tone'] * (.42 + .78 * light) * (1.10 - .16 * abs(q)) * (.88 + .20 * u)
    return [x * k for x in mix([.80, .76, .68], [1.12, 1.08, .78], light * .75 + u * .25)]
def bark(t, light, bare):                           # leafy: RED as a share of the leaf colour. Bare: of the game's STEM red, dull at the foot, brightest in the young wood on top
    k = .55 + .55 * light if bare else .85 + .35 * light   # (in leaf they stand in the crown's shade: lifted, or no red shows)
    return [x * k for x in (mix([1.15, 1.0, 1.0], [1.8, 1.45, 1.25], ramp(0, .9, t)) if bare else [c * (.80 + .35 * t) for c in RED])]

def tube(M, at, way, rad, cuts, sides, light, bare, point, tone=lambda t: t):
    rows = []
    for n, t in enumerate(cuts):
        T, p = way(t), at(t); S = T.orthogonal().normalized(); U = T.cross(S); l = light(p, UP)
        if point and n == len(cuts) - 1: rows.append([M.v(p, T + UP * .2, bark(tone(t), l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * rad(t), S * math.cos(a) + U * math.sin(a) + UP * .15, bark(tone(t), l, bare)) for a in [2 * math.pi * i / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)

FAT, THICK = (1, 1.35, 1.6, 2.4), (1, 1.65, 2.1, 2.8)   # in leaf, and bare: a stem thinner than a pixel is no stem, so thicker as the camera leaves
def wood(M, pl, level, light, bare):
    stems, twigs = pl[:2]; fat = (THICK if bare else FAT)[level]; cuts = [(0, .55, 1), (0, 1), (0, 1), (0, 1)][level]
    for s in stems: tube(M, s.at, s.way, lambda t: s.r(t) * fat, cuts, 3, light, bare, level in (0, 3))
    if bare: keep = [w for w in twigs if (w[3] == 0 or level == 1) and level < 3 and (level == 1 or w[0] % (7 if level == 0 else 2) or level == 2 and w[4] > 0)]
    else: keep = [w for w in twigs if w[3] == 0 and level == 0 and w[0] > 3 and w[4] * (1 if w[0] % 2 else -1) > 0]
    room = 176 - len(M.tri) // 3
    for k, u, q, j, side in keep[:room // 3] if bare else keep:
        s = stems[k]; p = s.on(u, cuts); tube(M, lambda t: p.lerp(q, t), lambda t: (q - p).normalized(), lambda t: s.r(u) * .72 * fat, (0, 1), 3, light, bare, True, lambda t: .8 + .2 * t)

def blade(M, f, level, light, under):
    """One leaf. Close: four triangles, a pointed oval folded along its midrib. Play zoom: two, a folded kite. Farther: one."""
    a, b = light(on(f, .25, 0), f['n']), light(on(f, .8, 0), f['n'])
    v = lambda u, q, w=1: M.v(on(f, u, q * w), face(f, on(f, u, q), q), shade(f, u, q, a + (b - a) * u))
    if level == 0:
        for q in (-1, 1): foot, l1, l2, tip = v(0, 0), v(.24, q), v(.64, q), v(1, 0); M.t(foot, l1, l2, f['n']); M.t(foot, l2, tip, f['n'])
    elif level == 1:
        for q in (-1, 1): M.t(v(0, 0), v(.42, q, 1.22), v(1, 0), f['n'])
    else: M.t(v(.0, 0), v(.62, -1, 1.55), v(.62, 1, 1.55), f['n'])
    if under:                                       # its paler back, seen from eye level; the sun's shadow comes from it too
        k = .42 + .30 * b; w = lambda u, q: M.v(on(f, u, q) - f['n'] * .003, face(f, on(f, u, q)) * .6 - UP * .1, [.98 * k, .92 * k, .92 * k])
        for q in (-1, 1): M.t(w(0, 0), w(.46, q), w(1, 0), -f['n'])

def master(name, pl):                               # everything smooth, every leaf a curved blade with its veins pressed in
    M = Mesh(); full = lambda p, n: 1; stems, twigs, leaves, _ = pl
    for s in stems: tube(M, s.at, s.way, s.r, [i / 16 for i in range(17)], 10, full, False, False)
    for f in (l['f'] for l in leaves):
        rows = []
        for i in range(21):
            u = i / 20; rows.append([M.v(on(f, u, q) - f['n'] * f['L'] * .008 * (math.sin((u - abs(q) * .22) * 34) > .75), f['n'] - f['s'] * q * .3, shade(f, u, q, 1)) for q in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)])
        for a, b in zip(rows, rows[1:]):
            for i in range(8): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

KEEP, GROW = (4, 2, 2), (1, 1.22, 1.42)             # the last rank of leaf each level keeps, and how much larger the ones left are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, twigs, leaves, _ = pl
    if level < 3:
        wood(M, pl, level, light, False); n = 0
        for l in leaves:
            if l['rank'] > KEEP[level]: continue
            n += 1; blade(M, dict(l['f'], L=l['f']['L'] * GROW[level]), level, light, level == 0 and n % 2 == 0)
        if level:                                   # a dark leaf-back under each stem's top: it casts the shadow, and fills the view from below
            for k, s in enumerate(stems):
                c = s.at(.86); d = polar(k * 2.4); M.t(*(M.v(c + polar(k * 2.4 + a) * .085, polar(k * 2.4 + a) + UP * .1, [.42, .42, .40]) for a in (0, 2.09, 4.19)), -UP)
        return M
    for g in range(3):                              # the whole valley in view: three pointed leafy roofs, and red under them
        some = [s for k, s in enumerate(stems) if k % 3 == g]; az = g * 2.0944 + .5; d = polar(az); s = UP.cross(d)
        c = d * .10 + UP * sum(q.tip.z for q in some) / len(some) * (.90, 1.14, .80)[g]; tone = (1.02, .92, .84)[g]
        top = M.v(c + UP * .03, UP, [tone * x for x in (1.0, 1.0, .86)])
        ring = [M.v(c + (d * math.cos(a) + s * math.sin(a)) * .27 - UP * (.17, .24, .13)[g], UP * .5 + d * math.cos(a) + s * math.sin(a) + d * .5, [tone * .62 * x for x in (.9, 1.0, .9)]) for a in (0, 2.09, 4.19)]
        for i in range(3): M.t(top, ring[i], ring[(i + 1) % 3], UP + d * .2)
        e = M.v(d * .14, d, [x * .9 for x in RED]); q = [M.v(d * .17 + s * w + UP * .27, d, RED) for w in (-.10, .10)]; M.t(e, *q, d)
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .45 + .55 * min(1, p.z / .22), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(seed); ob, tree = master(f'dogwood-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[3] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/redosier-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/dogwood-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its flowers and berries sit [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dogwood.blend'))
print('DOGWOOD master, close, play, distant, far:', report, os.path.getsize(path))
