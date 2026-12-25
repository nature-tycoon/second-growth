# Tall Oregon grape, after the approved mock (mock-side-first.jpg, mock-prompt.md) with the fixes noted there: stiff,
# upright, thin stems of uneven heights, each topped with a star of long leaves held out and a little up, every leaf made
# of clearly separate spiny leaflets, more leaves low down, a few bronze. A dense master in Blender, and the four light
# game models cut from the same stems and leaves, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/oregongrape-studio/build.py -- tools/oregongrape-studio/master
# Writes js/render3d/geometry/oregongrape-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STEMS, STAR, LOW = 7, 4, 2             # stems, leaves in the star at each tip, and leaves lower down each stem
PAIRS = (.36, .58, .80)                # where along a leaf's rib its pairs of leaflets spring, the last leaflet at its end
LEAF = [.226, .396, .263]              # the leaf colour the game draws (flora.js leafColor), which colours here multiply
WOOD = [x / l for x, l in zip((.30, .20, .13), LEAF)]
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def flat(a): return Vector((math.cos(a), math.sin(a), 0))

def leaf(foot, d, up, size, tone, r, home, bronze=0, star=True):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size, tone=tone * r.uniform(.90, 1.10), home=home, star=star, bronze=bronze, bow=r.uniform(.12, .22), cup=r.uniform(.18, .34))

def rib(f, u): return f['foot'] + f['d'] * f['L'] * u + f['n'] * f['L'] * f['bow'] * (u - 1.25 * u * u)
def leaflets(f, pairs=PAIRS):
    """Each leaflet of a leaf: (foot, way it points, across it, its face, length, how far along the rib)."""
    out = []
    for k, u in enumerate(pairs):
        for s in (-1, 1):
            w = (f['s'] * s * .88 + f['d'] * .47 + f['n'] * f['cup']).normalized(); c = f['n'].cross(w).normalized()
            out.append((rib(f, u), w, c, w.cross(c).normalized() if w.cross(c).dot(f['n']) > 0 else c.cross(w).normalized(), f['L'] * (.39, .41, .35)[k], u))
    w = (rib(f, 1) - rib(f, .85)).normalized(); c = f['n'].cross(w).normalized()
    return out + [(rib(f, .86), w, c, f['n'], f['L'] * .40, .95)]

def plant(seed):
    r = random.Random(seed); stems, leaves, spots = [], [], []; turn = r.random() * 6.28
    highs = [.40, .33, .29, .35, .23, .26, .19]
    for k in range(STEMS):                          # one near the middle, the rest round it, the short ones leaning farther out
        az = turn + (k - 1) * 2 * math.pi / (STEMS - 1) * 1.0 + r.uniform(-.22, .22) if k else turn; high = highs[k] * r.uniform(.94, 1.06)
        reach = .03 if k == 0 else (.135 + (.36 - high) * .36) * r.uniform(.92, 1.08)
        foot = flat(az) * (.02 if k == 0 else .062 * r.uniform(.8, 1.2)); tip = flat(az) * reach + UP * high
        stems.append((foot, tip)); way = (tip - foot).normalized(); spin = r.random() * 6.28; out = flat(az)
        for j in range(STAR):                       # the star: evenly round the tip, stiff, held a little up
            a = spin + j * 2 * math.pi / STAR + r.uniform(-.16, .16); d = flat(a); lift = (.62, .12)[j % 2] + r.uniform(-.10, .14)
            leaves.append(dict(f=leaf(tip - way * .008 * j, d + UP * lift, UP + out * .15, .200 * r.uniform(.92, 1.10), .98, r, tip, 0), kind='star', of=k))
        for j in range(LOW):                        # lower down, on the plant's outer side, so little bare stem shows
            t = (.66, .30)[j]; a = az + (1 if (j + k) % 2 else -1) * r.uniform(.45, 1.0) + (r.uniform(-1, 1) if k == 0 else 0); p = foot + (tip - foot) * t
            leaves.append(dict(f=leaf(p, flat(a) + UP * (-.10, -.22)[j], UP + flat(a) * .25, (.190, .175)[j] * r.uniform(.92, 1.08), (.86, .76)[j], r, p, 1 if j == 1 and k in (2, 5) else .35 if r.random() < .15 else 0, False), kind='low', of=k))
        spots += [tip + way * .100, tip + way * .085 + flat(spin + .8) * .030]
    return stems, leaves, spots

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p.copy()); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face=None):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); want = face or self.nor[a] + self.nor[b] + self.nor[c]
        self.tri += [a, b, c] if n.dot(want) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        if d.dot(n) <= 0: continue
        w = d.z * .6 + .4; all_ += w
        if tree.ray_cast(p + n * .008 + d * .004, d, .4)[0] is None: seen += w
    return seen / all_ if all_ else 0

def shade(f, u, light):
    """A leaf's colour: deep and cool low down and at its foot, glossy deep green over the leaflets, a few leaves bronze."""
    k = f['tone'] * (.46 + 1.40 * light) * (.66 + .60 * u)
    c = mix(mix([.66, .84, .60], [1.22, 1.10, .84], min(1, u * .5 + light * .4)), [1.75, .62, .50], f['bronze'] * .85)
    return [x * k for x in c]
def wood(light): return [c * (.45 + .60 * light) for c in WOOD]
def face(f, p, n):                                  # which way the leafy star faces there: up over its heart, outward at the leaves' ends (light and snow follow it)
    away = p - f['home']; away.z = 0; far = away.length; up = .92 - .66 * ramp(.03, .12, far) if f['star'] else .24
    side = away.normalized() if far > 1e-5 else Vector((f['d'].x, f['d'].y, 0)).normalized(); side = (side + Vector((n.x, n.y, 0)) * .5).normalized()
    return side * math.sqrt(1 - up * up) + UP * up

def pole(M, foot, tip, sides, fat, light, cone):
    way = (tip - foot).normalized(); x = way.orthogonal().normalized(); y = way.cross(x); rows = []
    for p, rad in ((foot, .0105), (tip, .0058)):
        if cone and p is tip: top = M.v(tip + way * .055, way + UP * .3, wood(.8)); break
        l = light(p + way * .02, UP); row = []
        for i in range(sides):
            n = x * math.cos(2 * math.pi * i / sides) + y * math.sin(2 * math.pi * i / sides)
            row.append(M.v(p + n * rad * fat, n + UP * .25, wood(l)))
        rows.append(row)
    for i in range(sides):
        j = (i + 1) % sides; a = rows[0]; n = M.nor[a[i]] + M.nor[a[j]]
        if cone: M.t(a[i], a[j], top, n)
        else: b = rows[1]; M.t(a[i], a[j], b[i], n); M.t(a[j], b[j], b[i], n)

def blade(M, f, level, light, low, under):
    """One leaf. Close: a thin rib and separate leaflets, each two triangles, broad at its spines and drawn to a point.
    Play zoom: three triangles, two pairs of leaflets as open barbs and the end one. Farther: two, then one."""
    def v(p, n, u, l): return M.v(p, face(f, p, n), shade(f, u, l))
    L, n0 = f['L'], f['n']; a, b = light(rib(f, .3), n0), light(rib(f, .9), n0)
    side = lambda u, q, rise=0: rib(f, u) + f['s'] * q * L + n0 * rise * L
    if level == 0:
        r0, r1, r2 = (v(side(u, q), n0, .2, a) for u, q in ((0, -.018), (0, .018), (.95, 0))); M.t(r0, r1, r2, n0)
        for p, w, c, n, long, u in leaflets(f, PAIRS[1:] if low else PAIRS):
            l = a + (b - a) * u; wide = long * .35
            for foot, base, end in ((0, 0, 0), (.34, .74, 1)):
                if not end: M.t(v(p, n, u * .5, l), v(p + w * long * .46 - c * wide + n * wide * .22, n - c * .3, u, l), v(p + w * long * .46 + c * wide + n * wide * .22, n + c * .3, u, l), n)
                else: M.t(v(p + w * long * foot - c * wide * base, n - c * .2, u * .8, l), v(p + w * long * foot + c * wide * base, n + c * .2, u * .8, l), v(p + w * long, n, min(1.1, u + .35), l), n)
    else:
        wide = .36 if level < 3 else .30
        if level == 1:
            for u0, u1, q in ((.10, .50, wide), (.40, .80, wide * .96)): M.t(v(side(u0, 0), n0, .15, a), v(side(u1, -q, f['cup'] * .30), n0 - f['s'] * .3, .8, b), v(side(u1, q, f['cup'] * .30), n0 + f['s'] * .3, .8, b), n0)
            M.t(v(side(.62, -.13), n0, .6, b), v(side(.62, .13), n0, .6, b), v(rib(f, 1.18), n0, 1, b), n0)
        elif level == 2:
            M.t(v(side(.05, 0), n0, .2, a), v(side(.62, -wide), n0 - f['s'] * .3, .8, b), v(side(.62, wide), n0 + f['s'] * .3, .8, b), n0)
            M.t(v(side(.48, -.17), n0, .6, b), v(side(.48, .17), n0, .6, b), v(rib(f, 1.18), n0, 1, b), n0)
        else: M.t(v(side(0, -.24), n0, .4, a), v(side(0, .24), n0, .4, a), v(rib(f, 1.12), n0, .8, b), n0)
    if under:                                       # its paler back, seen from eye level
        k = .40 + .25 * b; back = lambda p: M.v(p - n0 * .003, face(f, p, n0) * .5 + UP * .1, [.66 * k, .92 * k, .58 * k])
        for u0, u1, q in ((.14, .50, .32), (.42, .84, .33)): M.t(back(side(u0, 0)), back(side(u1, -q)), back(side(u1, q)), -n0)

def master(name, stems, leaves):                    # smooth stems, and every leaflet a curved, spiny blade
    M = Mesh(); full = lambda p, n: 1
    for foot, tip in stems: pole(M, foot, tip, 10, 1, full, False)
    for f in (l['f'] for l in leaves):
        for p, w, c, n, long, u in leaflets(f):
            rows = []
            for i in range(25):
                t = i / 24; half = long * .31 * math.sin(math.pi * min(1, t) ** .8) ** .7 * (.80 + .34 * (1 - (t * 4 % 1))) if 0 < i < 24 else 0
                rows.append([M.v(p + w * long * t + c * half * q + n * (abs(q) * half * .3 - long * .10 * t * t), n + c * q * .3, shade(f, u, 1)) for q in (-1, -.5, 0, .5, 1)])
            for a, b in zip(rows, rows[1:]):
                for i in range(4): M.t(a[i], a[i + 1], b[i], n); M.t(a[i + 1], b[i + 1], b[i], n)
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

def cut(stems, leaves, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n)
    if level < 3:
        for foot, tip in stems: pole(M, foot, tip, 3, (1, 1.35, 1.7)[level], light, True)
    n = 0
    for l in leaves:
        if level == 3 and l['kind'] == 'low' and l['of'] % 2: continue
        under = level == 0 and l['kind'] == 'star' and n % 4 != 3; n += l['kind'] == 'star'
        blade(M, dict(l['f'], L=l['f']['L'] * (1, 1.04, 1.10, 1.22)[level]), level, light, l['kind'] == 'low', under)
    if level in (1, 2):                             # a dark leaf-back under each star: it casts the star's shadow, and fills the view from below
        for k, (foot, tip) in enumerate(stems):
            star = [l['f'] for l in leaves if l['kind'] == 'star' and l['of'] == k]; at = [rib(f, .80) - UP * .012 for f in (star[0], star[1], star[3])]
            for p in ([at, [at[2], at[1], rib(star[2], .80) - UP * .012]] if k < 6 and level == 1 else [at]): M.t(*(M.v(q, (q - tip) * 4 + UP * .2, [.40, .50, .36]) for q in p), -UP)
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    stems, leaves, spots = plant(seed); ob, tree = master(f'oregongrape-{v}', stems, leaves); ob.location.x = v * 1.3
    levels = [cut(stems, leaves, tree, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in spots for c in game(p)]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/oregongrape-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/oregongrape-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its flowers and berries sit [xyz/10000].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'oregongrape.blend'))
print('OREGONGRAPE master, close, play, distant, far:', report, os.path.getsize(path))
