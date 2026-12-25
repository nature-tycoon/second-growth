# Sitka willow, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: slim, steep, yellow-brown
# stems out of a wide patch, uneven in height, some forking, each ending in its own loose plume of long leaves widest toward the
# tip, grey-green with many turned to show their silver backs. Leaves and bare winter stems are cut from the same stems.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/willow-studio/build.py -- tools/willow-studio/master
# Writes js/render3d/geometry/sitkawillow-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STEMS = 8
LEAF = [.511, .621, .482]              # the leaf colour the game draws in summer (flora.js leafColor), which colours here multiply
BARK = [x / l for x, l in zip((.47, .33, .13), LEAF)]    # yellow-brown bark as a share of it
SILVER = [x / l for x, l in zip((.98, 1.03, 1.0), LEAF)]  # the silky back of a leaf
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

def leaf(foot, d, up, size, tone, r, silver):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size * 1.18 * r.uniform(.90, 1.10), tone=tone * r.uniform(.90, 1.10), droop=r.uniform(.10, .24), silver=silver)

def plant(seed):
    """Stems; twigs (stem, where, tip, kind: 0 a fork that carries leaves, 1 winter's only); leaves (rank 0 matters most)."""
    r = random.Random(seed); stems, twigs, leaves, spots = [], [], [], []; high = r.random() * 6.28; count = 0
    def add(p, d, up, size, tone, rank, k):
        nonlocal count; count += 1; leaves.append(dict(f=leaf(p, d, up, size, tone, r, count % 7 in (2, 5)), of=k, rank=rank))
    for k in range(STEMS):                          # spiralling out from the middle: the tallest inside, all steep, one side of the bush higher
        t = (k + .5) / STEMS; az = k * 2.39996 + r.uniform(-.4, .4); out = polar(az); lop = math.cos(az - high)
        foot = out * .115 * math.sqrt(t) * r.uniform(.75, 1.2); tall = (.80 - .24 * t + .09 * lop * min(1, t * 2)) * r.uniform(.88, 1.08)
        tip = foot + out * (.03 + .17 * t * r.uniform(.7, 1.3)) + polar(az + 1.57) * r.uniform(-.09, .09) + UP * tall
        s = Stem(foot, tip, out * .035 + polar(r.random() * 6.28) * .035, .0120 * r.uniform(.72, 1.2) * (1 - .15 * t)); stems.append(s); spin = r.random() * 6.28
        # leaves climb the stem in a spiral, reaching up and out, shorter to the tip: a plume
        add(tip - UP * .065, UP + out * .25, out + UP * .2, .125, 1.12, 0, k)
        for j, u in enumerate((.93, .85, .76, .67, .57, .47, .38)):
            q = polar(spin + j * 2.4); inward = q.dot(out) < -.2 and t > .35
            if j > 3 and inward: q = (q * .3 + out).normalized()     # (deep inside, nobody sees them)
            add(s.at(u), q + UP * (1.0, .80, .62, .50, .40, .32, .25)[j] + out * .25 * t, UP + q * -.55, (.125, .142, .155, .160, .152, .145, .130)[j], (1.08, 1.0, .94, .88, .82, .76, .70)[j], (1, 0, 1, 2 if inward else 0, 2, 1 if t > .3 else 3, 4)[j], k)
        # a fork low on the outer stems, with a small plume of its own
        if k > 1:
            u = r.uniform(.36, .52); at = s.at(u); d = (out * .62 + polar(az + r.choice((-1, 1)) * 1.1) * .30 + UP * .92).normalized(); end = at + d * r.uniform(.17, .23); twigs.append((k, u, end, 0))
            add(end - d * .006, d + UP * .25, UP + out * -.5, .125, .98, 0, k)
            for j, w in enumerate((.80, .55, .30)):
                q = polar(az + (1.25, -1.25, .5)[j]); add(at.lerp(end, w), d * .5 + q * .8 + UP * .15, UP - q * .4, (.130, .130, .115)[j], (.92, .86, .78)[j], (1, 2, 3)[j], k)
        for j, u in enumerate((.60, .74, .86)):     # winter's twigs: alternate and steep
            q = polar(spin + j * 2.4); twigs.append((k, u, s.at(u) + (q * .50 + UP * .95).normalized() * (.125, .105, .080)[j] * r.uniform(.8, 1.2), 1 + j))
        spots += [tip] + [w[2] for w in twigs if w[0] == k and w[3] == 0]
    return stems, twigs, leaves, spots

def on(f, u, q):
    """A point of a leaf: u from foot to tip, q -1..1 across. Narrow at the foot, widest at two thirds, folded a little along its midrib."""
    w = .235 * math.sin(math.pi * u ** 1.55) ** .8 if 0 < u < 1 else 0
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * (.06 * u - f['droop'] * u * u + abs(q) * w * .35)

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
def shade(f, u, q, light):                          # deep in the shade, fresh on top; a leaf turned over shows its silver
    k = f['tone'] * (.50 + .66 * light) * (1.08 - .14 * abs(q)) * (.90 + .16 * u)
    return [x * k for x in (SILVER if f['silver'] else mix([.66, .82, .70], [1.06, 1.18, 1.0], light * .75 + u * .25))]
def bark(t, light, bare):                           # leafy: BARK as a share of the leaf colour. Bare: of the game's STEM colour, dull at the foot, brightest in the young wood on top
    k = .60 + .50 * light if bare else .80 + .35 * light
    return [x * k for x in (mix([.60, .76, 1.05], [.92, 1.22, 1.55], ramp(0, .9, t)) if bare else [c * (.80 + .35 * t) for c in BARK])]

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

FAT, THICK = (1, 1.3, 1.6, 2.4), (1, 1.35, 1.75, 2.6)   # in leaf, and bare: a stem thinner than a pixel is no stem, so thicker as the camera leaves
def wood(M, pl, level, light, bare):
    stems, twigs = pl[:2]; fat = (THICK if bare else FAT)[level]; cuts = (0, .55, 1) if level == 0 or bare and level == 1 else (0, 1)
    for s in stems: tube(M, s.at, s.way, lambda t: s.r(t) * fat, cuts, 3, light, bare, True)
    keep = sorted(twigs, key=lambda w: w[3]) if bare else [w for w in twigs if w[3] == 0 and level == 0]
    if bare: keep = keep[:((176 - len(M.tri) // 3) // 3, (176 - len(M.tri) // 3) // 3, 28, 0)[level]]
    for k, u, q, kind in keep:
        s = stems[k]; p = s.on(u, cuts); tube(M, lambda t: p.lerp(q, t), lambda t: (q - p).normalized(), lambda t: s.r(u) * .74 * fat, (0, 1), 3, light, bare, True, lambda t: .75 + .25 * t)

def blade(M, f, level, light, under):
    """One leaf. Close: four triangles, folded along its midrib. Farther: two, a folded kite."""
    a, b = light(on(f, .25, 0), f['n']), light(on(f, .8, 0), f['n'])
    v = lambda u, q, w=1: M.v(on(f, u, q * w), face(f, on(f, u, q), q), shade(f, u, q, a + (b - a) * u))
    if level == 0:
        for q in (-1, 1): foot, l1, l2, tip = v(0, 0), v(.42, q), v(.78, q), v(1, 0); M.t(foot, l1, l2, f['n']); M.t(foot, l2, tip, f['n'])
    else:
        for q in (-1, 1): M.t(v(0, 0), v(.62, q, 1.4), v(1, 0), f['n'])
    if under:                                       # its silver back, seen from eye level; the sun's shadow comes from it too
        k = .50 + .30 * b; w = lambda u, q: M.v(on(f, u, q) - f['n'] * .003, face(f, on(f, u, q)) * .6 - UP * .1, [x * k for x in SILVER])
        for q in (-1, 1): M.t(w(0, 0), w(.62, q), w(1, 0), -f['n'])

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

KEEP, GROW, MOST = (4, 2, 2), (1, 1.40, 1.50), (560, 140, 140)   # the last rank of leaf each level keeps, how much larger the ones left are, and today's triangles
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, twigs, leaves, _ = pl
    if level < 3:
        wood(M, pl, level, light, False); each = 4 if level == 0 else 2; hearts = 0 if level == 0 else 6
        some = sorted((l for l in leaves if l['rank'] <= KEEP[level]), key=lambda l: l['rank'])[:(MOST[level] - len(M.tri) // 3 - hearts * 6) // each]
        spare = (MOST[level] - len(M.tri) // 3 - len(some) * each) // 2 if level == 0 else 0
        for n, l in enumerate(some): f = l['f']; more = f['L'] * (GROW[level] - 1); blade(M, dict(f, L=f['L'] + more, foot=f['foot'] - UP * more * max(0, f['d'].z)), level, light, n * spare // len(some) != (n + 1) * spare // len(some))
        for k, s in list(enumerate(stems))[STEMS - hearts:]:     # a slim dark heart in each plume holds its leaves together from afar and casts the shadow
            a, c, b = s.at(.97), s.at(.66) + Vector((s.tip.x, s.tip.y, 0)) * .12, s.at(.30); tone = .52 + .22 * s.tip.z
            top, foot = M.v(a, UP, [.80 * tone, .98 * tone, .82 * tone]), M.v(b, Vector((a.x, a.y, .1)), [.40, .46, .40])
            ring = [M.v(c + polar(k + w) * .058, polar(k + w) + UP * .35, [.72 * tone, .88 * tone, .74 * tone]) for w in (0, 2.09, 4.19)]
            for i in range(3): out = polar(k + 1.05 + i * 2.09); M.t(top, ring[i], ring[(i + 1) % 3], out); M.t(foot, ring[i], ring[(i + 1) % 3], out)
        return M
    for g in range(2):                              # the whole valley in view: two narrow leafy plumes of different heights
        mine = [s for k, s in enumerate(stems) if k % 2 == g]; c = sum((q.at(.8) for q in mine), Vector()) / len(mine); z = max(q.tip.z for q in mine) + (.06, -.03)[g]
        c = Vector((c.x + (.075, -.075)[g], c.y + (.05, -.05)[g], 0)); d = polar(g * 1.2 + .5); s = UP.cross(d); tone = (1.04, .92)[g]; way = lambda a: d * math.cos(a) + s * math.sin(a)
        top, foot = M.v(c + UP * z, UP, [tone * 1.05] * 3), M.v(c * .4, d + UP * .2, [tone * .45] * 3)
        ring = [M.v(c + way(a) * .165 + UP * z * .5, UP * .35 + way(a), [tone * .82] * 3) for a in (0, 2.0944, 4.1888)]
        for i in range(3): out = way(1.0472 + i * 2.0944); M.t(top, ring[i], ring[(i + 1) % 3], out); M.t(foot, ring[i], ring[(i + 1) % 3], out)
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .45 + .55 * min(1, p.z / .22), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(seed); ob, tree = master(f'willow-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[3] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/sitkawillow-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/willow-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then the tips of its stems [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'willow.blend'))
print('WILLOW master, close, play, distant, far:', report, os.path.getsize(path))
