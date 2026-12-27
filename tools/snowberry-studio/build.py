# Common snowberry, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: a low, wide, twiggy
# thicket. Many fine grey-brown stems out of a wide patch, uneven and leaning, arch outward under plain oval leaves in opposite
# pairs, and end in the tips its white berries hang from. Leaves and bare winter stems are cut from the same stems, and the
# berries keep the same tips, so it is one plant all year.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/snowberry-studio/build.py -- tools/snowberry-studio/master
# Writes js/render3d/geometry/snowberry-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STEMS = 14
LEAF = [.31, .47, .35]                  # about the leaf colour the game draws in summer
WOOD = [1.02, .68, .76]                 # grey-brown bark as a share of it
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))

class Stem:
    """One stem: up, then arching outward to its tip."""
    def __init__(self, foot, mid, tip, r): self.foot, self.mid, self.tip, self.r0 = foot, mid, tip, r
    def at(self, t): return self.foot * (1 - t) ** 2 + self.mid * 2 * t * (1 - t) + self.tip * t * t
    def way(self, t): return ((self.mid - self.foot) * (1 - t) + (self.tip - self.mid) * t).normalized()
    def on(self, t, cuts):              # the same place on a lighter level's straight pieces, so a twig never floats beside its stem
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def r(self, t): return self.r0 * (1 - .5 * t)
    def pair(self, spin):               # the two ways opposite leaves leave the stem there
        w = self.way(.7); x = w.cross(UP); x = (x if x.length > .05 else Vector((1, 0, 0))).normalized(); y = w.cross(x)
        return x * math.cos(spin) + y * math.sin(spin)

def leaf(foot, d, up, size, tone, r):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size * r.uniform(.9, 1.1), tone=tone * r.uniform(.88, 1.10), droop=r.uniform(.10, .26))

def plant(seed):
    """Stems; twigs (stem, where, tip); leaves (rank 0 matters most); the tips its flowers and berries sit on."""
    r = random.Random(seed); stems, twigs, leaves, spots = [], [], [], []; high = r.random() * 6.28
    for k in range(STEMS):                          # spiralling out from the middle: the outer ones shorter, bowing over farther
        t = (k + .5) / STEMS; az = k * 2.39996 + r.uniform(-.38, .38); out = polar(az); lop = math.cos(az - high)
        foot = out * .185 * math.sqrt(t) * r.uniform(.75, 1.25); tall = (.385 - .20 * t ** 1.3 + .045 * lop) * r.uniform(.84, 1.12)
        reach = (.035 + .235 * t) * r.uniform(.8, 1.2); swing = polar(az + 1.57) * r.uniform(-.06, .06)
        tip = foot + out * reach + swing + UP * tall; mid = foot + out * reach * .34 + swing * .3 + UP * tall * (.70 + .34 * t)
        s = Stem(foot, mid, tip, .0076 * r.uniform(.8, 1.15) * (1 - .15 * t)); stems.append(s); spots.append(tip + out * .012 + UP * .012)
        lit = .90 + .26 * tall / .4; skin = (UP + out * (.25 + .5 * t)).normalized(); spin = r.random() * 3.14
        # the leaves by the tip stand back from the berries: one pair spread wide, just under them
        side = s.way(1).cross(UP); side = (side if side.length > .05 else out.cross(UP)).normalized()
        for q in (1, -1): leaves.append(dict(f=leaf(s.at(.93), side * q + s.way(1) * .15 + UP * r.uniform(.05, .3), skin, .090, 1.05 * lit, r), rank=0))
        for j, u in enumerate((.76, .57, .38)):
            q = s.pair(spin + 1.57 * j)
            for w in (1, -1):
                d = q * w + out * (.25 + .30 * j) * (.3 + t) + UP * (.18, .0, -.10)[j]; inward = d.normalized().dot(out) < -.2
                if j == 2 and (inward or k < 4): continue        # (deep inside, nobody sees them)
                leaves.append(dict(f=leaf(s.at(u) + (q * w).normalized() * .012, d, (UP + out * (.4, .7, .9)[j]).normalized(), (.098, .104, .100)[j], (.96, .84, .74)[j] * lit, r), rank=(1, 1, 2)[j] + 2 * inward * (j > 0)))
        for w in ((1, -1) if k % 3 else (1 if k % 2 else -1,)):     # side twigs, one pair of leaves and a tip each
            u = r.uniform(.50, .70); d = (side * w * .9 + s.way(u) * .55 + UP * r.uniform(.05, .35)).normalized(); e = s.at(u) + d * r.uniform(.10, .145)
            e.z = max(e.z, .075); d = (e - s.at(u)).normalized(); twigs.append((k, u, e)); across = d.cross(UP).normalized()
            if k > 2: spots.append(e + d * .010 + UP * .012)
            for q in (1, -1): leaves.append(dict(f=leaf(s.at(u).lerp(e, .80), across * q + d * .25 + UP * r.uniform(.0, .25), (UP + d * .35).normalized(), .086, .98 * lit, r), rank=0 if q > 0 else 1))
    return stems, twigs, leaves, spots

def on(f, u, q):
    """A point of a leaf: u from foot to tip, q -1..1 across. A plain, blunt oval, folded up a little from its midrib."""
    w = .33 * math.sin(math.pi * u ** .95) ** .62 if 0 < u < 1 else 0
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * (.06 * u - f['droop'] * u * u + abs(q) * w * .20)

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

def face(f, p, q=0):                                # which way the thicket faces there: up on top, outward down its sides (light and snow follow it)
    side = Vector((p.x, p.y, 0)); far = side.length; up = .38 + .55 * ramp(.12, .36, p.z) * (1 - .3 * ramp(.15, .42, far))
    side = (side.normalized() if far > 1e-5 else Vector()) + f['s'] * q * .45 + Vector((f['d'].x, f['d'].y, 0)) * .25
    return (side.normalized() if side.length > 1e-5 else Vector((1, 0, 0))) * math.sqrt(1 - up * up) + UP * up
def shade(f, u, q, light):                          # dark in the heart, soft grey-green on top; the midrib runs paler
    k = f['tone'] * (.36 + .62 * light) * (1.08 - .14 * abs(q)) * (.90 + .16 * u)
    return [x * k for x in mix([.80, .88, .84], [.99, 1.07, 1.0], light * .75 + u * .25)]
def bark(t, light, bare):                           # leafy: WOOD as a share of the leaf colour. Bare: of the game's STEM colour, paler in the fine twigs
    k = .60 + .50 * light if bare else .70 + .40 * light
    return [x * k for x in (mix([.82, .80, .80], [1.18, 1.14, 1.10], ramp(0, .9, t)) if bare else [c * (.80 + .30 * t) for c in WOOD])]

def tube(M, at, way, rad, cuts, sides, light, bare, point, tone=lambda t: t):
    rows = []; S = None
    for n, t in enumerate(cuts):
        T, p = way(t), at(t); S = (S - T * S.dot(T) if S else T.orthogonal()).normalized(); U = T.cross(S); l = light(p, UP)
        if point and n == len(cuts) - 1: rows.append([M.v(p, T + UP * .2, bark(tone(t), l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * rad(t), S * math.cos(a) + U * math.sin(a) + UP * .15, bark(tone(t), l, bare)) for a in [2 * math.pi * i / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)

FAT, THICK = (1.15, 1.35, 1.6, 2.4), (1.15, 2.0, 2.5, 3.2)   # in leaf, and bare: a stem thinner than a pixel is no stem, so thicker as the camera leaves
def wood(M, pl, level, light, bare):
    stems, twigs = pl[:2]; fat = (THICK if bare else FAT)[level]; cuts = [(0, .55, 1), (0, .55, 1) if bare else (0, 1), (0, .6, 1) if bare else (0, 1), (0, 1)][level]
    straight = lambda k: (0, 1) if bare and k < 5 else cuts    # (the inner ones hardly bow: the triangles go to more twigs)
    for k, s in enumerate(stems):
        if level == 3 and k % 2: continue
        tube(M, s.at, s.way, lambda t: s.r(t) * fat, straight(k), 3, light, bare, True)
    if level < (3 if bare else 1):
        for k, u, e in twigs[:(176 - len(M.tri) // 3) // 3] if bare else twigs:
            s = stems[k]; p = s.on(u, straight(k)); tube(M, lambda t: p.lerp(e, t), lambda t: (e - p).normalized(), lambda t: s.r(u) * .7 * fat, (0, 1), 3, light, bare, True, lambda t: .75 + .25 * t)

def blade(M, f, level, light, under):
    """One leaf. Close: four triangles, an oval folded along its midrib. Play zoom: two, a folded kite. Farther: one."""
    a, b = light(on(f, .25, 0), f['n']), light(on(f, .8, 0), f['n'])
    v = lambda u, q, w=1: M.v(on(f, u, q * w), face(f, on(f, u, q), q), shade(f, u, q, a + (b - a) * u))
    if level == 0:
        for q in (-1, 1): foot, l1, l2, tip = v(0, 0), v(.24, q), v(.72, q), v(1, 0); M.t(foot, l1, l2, f['n']); M.t(foot, l2, tip, f['n'])
    elif level == 1:
        for q in (-1, 1): M.t(v(0, 0), v(.52, q, 1.28), v(1, 0), f['n'])
    else: M.t(v(0, 0), v(.68, -1, 1.65), v(.68, 1, 1.65), f['n'])
    if under:                                       # its paler back, seen from eye level; the sun's shadow comes from it too
        k = .46 + .30 * b; w = lambda u, q: M.v(on(f, u, q) - f['n'] * .002, face(f, on(f, u, q)) * .6 - UP * .1, [.98 * k, .96 * k, .98 * k])
        for q in (-1, 1): M.t(w(0, 0), w(.5, q), w(1, 0), -f['n'])

def master(name, pl):                               # everything smooth, every leaf a curved oval with its veins pressed in
    M = Mesh(); full = lambda p, n: 1; stems, twigs, leaves, _ = pl
    for s in stems: tube(M, s.at, s.way, s.r, [i / 16 for i in range(17)], 10, full, False, False)
    for k, u, e in twigs: p = stems[k].at(u); tube(M, lambda t: p.lerp(e, t), lambda t: (e - p).normalized(), lambda t: stems[k].r(u) * .7, (0, 1), 8, full, False, False)
    for f in (l['f'] for l in leaves):
        rows = []
        for i in range(17):
            u = i / 16; rows.append([M.v(on(f, u, q) - f['n'] * f['L'] * .006 * (math.sin((u - abs(q) * .22) * 34) > .75), f['n'] - f['s'] * q * .3, shade(f, u, q, 1)) for q in (-1, -.5, 0, .5, 1)])
        for a, b in zip(rows, rows[1:]):
            for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

KEEP, GROW = (3, 2, 1), (1, 1.18, 1.42)             # the last rank of leaf each level keeps, and how much larger the ones left are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, twigs, leaves, _ = pl
    if level < 3:
        wood(M, pl, level, light, False); n = 0
        for l in leaves:
            if l['rank'] > KEEP[level]: continue
            n += 1; blade(M, dict(l['f'], L=l['f']['L'] * GROW[level]), level, light, level == 0 and n % 2 == 0)
        if level:                                   # a dark leaf-back under each stem's top: it casts the shadow, and fills the view from below
            for k, s in enumerate(stems):
                c = s.at(.80); M.t(*(M.v(c + polar(k * 2.4 + a) * .085, polar(k * 2.4 + a) + UP * .1, [.44, .45, .44]) for a in (0, 2.09, 4.19)), -UP)
        return M
    for g in range(4):                              # the whole valley in view: four low leafy roofs, one in the middle, and bare feet under them
        az = g * 2.0944 + .5; d = polar(az) if g < 3 else Vector(); s = UP.cross(polar(az)); o = polar(az)
        some = [q for k, q in enumerate(stems) if (k < 5) == (g == 3) and (g == 3 or polar(math.atan2(q.tip.y, q.tip.x)).dot(d) > .3)] or stems
        top = sum(q.tip.z for q in some) / len(some); c = d * .20 + UP * top; tone = (.98, .88, .82, 1.04)[g]
        peak = M.v(c + UP * .02, UP, [tone] * 3)
        ring = [M.v(c + (o * math.cos(a) + s * math.sin(a)) * (.21 if g < 3 else .23) - UP * top * (.55 if g < 3 else .35), UP * .5 + o * math.cos(a) + s * math.sin(a) + d * .5, [tone * .62] * 3) for a in (0, 1.57, 3.14, 4.71)]
        for i in range(4): M.t(peak, ring[i], ring[(i + 1) % 4], UP + d * .2)
        e = M.v(d * .12, o, [x * .8 for x in WOOD]); q = [M.v(d * .15 + s * w + UP * top * .6, o, [x * .8 for x in WOOD]) for w in (-.10, .10)]; M.t(e, *q, o)
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .45 + .55 * min(1, p.z / .2), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(seed); ob, tree = master(f'snowberry-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[3] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter] + ['leaves', len(pl[2]), 'tips', len(pl[3])])
path = os.path.join(ROOT, 'js/render3d/geometry/snowberry-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/snowberry-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then the twig ends its flowers and berries sit on [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'snowberry.blend'))
print('SNOWBERRY master, close, play, distant, far:', report, os.path.getsize(path))
