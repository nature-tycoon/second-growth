# Salal, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: few, large, egg-shaped leaves
# with a clear point, on reddish zigzag shoots that lean different ways out of a solid dark mound, and big leaves hanging
# to the ground all round. A dense master in Blender, and the four light game models cut from the same shoots and leaves,
# their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/salal-studio/build.py -- tools/salal-studio/master
# Writes js/render3d/geometry/salalbush-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
R, HIGH = .265, .185                    # the dark mound the shoots leave: half its width, and its height
SHOOTS, NODES, COVER = 11, 3, 28       # leafy shoots, leaves on each, and leaves shingled over the mound between them, down to the ground
LEAF = [.237, .40, .268]               # the leaf colour the game draws (flora.js leafColor), which colours here multiply
STEM = [x / l for x, l in zip((.60, .10, .10), LEAF)]    # reddish (stronger than it looks: the game's warm sun browns it)
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]

class Mound:
    """A low, lopsided heap: a stretched dome, wider and higher on some sides."""
    def __init__(self, r): self.a, self.b, self.c = (r.random() * 6.28 for _ in range(3))
    def at(self, az, el, k=1.0):
        w = R * (1 + .16 * math.cos(az - self.a) + .09 * math.cos(2 * az - self.b) + .05 * math.cos(3 * az - self.c)) * k
        h = HIGH * (1 + (.30 * math.cos(az - self.a - .8) + .14 * math.cos(3 * az - self.b)) * math.cos(el) ** .7) * k
        return Vector((w * math.cos(el) * math.cos(az), w * math.cos(el) * math.sin(az), h * math.sin(el)))
    def face(self, p):                  # which way the mass as a whole faces there: level at its skirt, up on top (snow settles by this, and light falls off by it)
        up = min(.93, max(.02, p.z / .30 - .16)); q = Vector((p.x, p.y, 0)); return (q.normalized() if q.length > 1e-6 else Vector()) * math.sqrt(1 - up * up) + UP * up
    def out(self, p): return Vector((p.x / R ** 2, p.y / R ** 2, max(.02, p.z) / HIGH ** 2)).normalized()

class Shoot:
    """One leafy shoot out of the mound: straight pieces that change direction at every leaf, a salal's zigzag."""
    def __init__(self, foot, way, long, bend, side, thick):
        self.way = way = way.normalized(); s = way.cross(UP)
        s = (s if s.length > .1 else Vector((1, 0, 0))).normalized(); self.s = s = (s * math.cos(side) + way.cross(s) * math.sin(side)).normalized()
        self.q = [foot]; self.thick = thick; step = long / NODES
        for k in range(NODES): self.q.append(self.q[-1] + (way + s * bend * (1 if k % 2 else -1)).normalized() * step * (1.1, 1.0, .9)[k])

def leaf(foot, d, normal, size, tone, r, fresh=0):
    d = d.normalized(); n = (normal - d * normal.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size * r.uniform(.92, 1.08), lift=r.uniform(-.04, .08), tone=tone * r.uniform(.92, 1.08), fresh=fresh)

def on(f, u, q):
    """A point of a leaf: u from foot to tip, q -1..1 across. A broad egg, widest near its foot, folded up from its midrib, bowed over to its point."""
    w = .36 * math.sin(math.pi * min(1, u) ** .72) ** .8 if 0 < u < 1 else 0
    z = f['lift'] * u + .20 * u - .34 * u * u + abs(q) * w * .36
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * z

def plant(seed):
    r = random.Random(seed); m = Mound(r); shoots, leaves, spots = [], [], []; high = r.random() * 6.28
    for k in range(SHOOTS):                         # spiralling out from the top; the ones in the middle upright, the outer ones leaning away
        t = (k + .5) / SHOOTS; az = k * 2.39996 + r.uniform(-.2, .2); el = math.asin(1 - .72 * t) + r.uniform(-.05, .05)
        p = m.at(az, el, .86); out = Vector((math.cos(az), math.sin(az), 0)); lean = .12 + 1.1 * t
        way = UP + out * lean + Vector((r.uniform(-.25, .25), r.uniform(-.25, .25), 0))
        long = .145 * r.uniform(.75, 1.15) * (1 + .30 * math.cos(az - high) * min(1, t * 2)) * (1 - .15 * t)
        s = Shoot(p, way, long, r.uniform(.34, .46), r.uniform(-.5, .5), 1); shoots.append(s)
        face = (out * lean * .7 + UP).normalized()
        for j in range(1, NODES + 1):               # a leaf at each bend, to the outside of it, and one to finish
            foot = s.q[j]; side = s.s * (1 if j % 2 == 0 else -1); last = j == NODES
            d = s.way * .55 + out * .5 + s.s * r.uniform(-.5, .5) if last else side + s.way * .1 + out * .3
            n = (face * .7 + out * .5 + UP * .3) if last else face + UP * .3 + out * .2
            leaves.append(dict(f=leaf(foot, d, n, (.158, .150, .122)[j - 1], .80 + .10 * j, r, (0, .15, 1)[j - 1]), kind='shoot', rank=j, of=k))
            if j >= 2: spots.append(s.q[j] + face * .036 + side * .03)
    for k in range(COVER):                          # shingled up the mound, their points hanging out and down, so no stem foot and no bare mound shows
        t = (k + .5) / COVER; az = k * 2.39996 + 1.1 + r.uniform(-.2, .2); el = math.asin(min(.97, .16 + .80 * t ** 1.2)) + r.uniform(-.05, .05)
        p = m.at(az, el, r.uniform(1.0, 1.12)); out = Vector((math.cos(az), math.sin(az), 0)); turn = Vector((-math.sin(az), math.cos(az), 0)) * r.uniform(-.5, .5)
        d = out * (.55 + .5 * t) - UP * (.85 * (1 - t) ** 1.2) + turn; size = .168 * r.uniform(.92, 1.08) * (1 - .1 * t)
        leaves.append(dict(f=leaf(p - d.normalized() * size * .35, d, m.out(p) + UP * .5, size, .66 + .26 * t, r), kind='cover', rank=k, of=-1))
        if t > .4: spots.append(p + m.out(p) * .05)
    return m, shoots, leaves, spots

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face=None):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); want = face or self.nor[a] + self.nor[b] + self.nor[c]
        self.tri += [a, b, c] if n.dot(want) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        w = d.z * .6 + .4
        if d.dot(n) <= 0: continue
        all_ += w
        if tree.ray_cast(p + n * .006 + d * .004, d, .45)[0] is None: seen += w
    return seen / all_ if all_ else 0

def shade(f, u, light):
    """A leaf's colour: deep and cool in shadow and at its foot, dark leathery green over the blade, the newest leaf at a shoot's end fresher."""
    k = f['tone'] * (.34 + .84 * light) * (.80 + .26 * u)
    return [c * k for c in mix(mix([.62, .84, .60], [.92, .98, .62], min(1, u * .5 + light * .4)), [1.40, 1.24, .70], f['fresh'] * .75)]
def bark(light): return [c * (.45 + .65 * light) for c in STEM]
def deep(k): return [.17 * k, .25 * k, .17 * k]     # the shaded inside of the mound

def dome(M, m, sides, rings, k, tone, seed=0, lump=0):
    r = random.Random(seed); rows = []
    for e in rings: rows.append([M.v(p := m.at(2 * math.pi * (i + .5 * (len(rows) % 2)) / sides, e, k * (1 + r.uniform(-lump, lump))), m.face(p), tone(math.sin(e), r)) for i in range(sides)])
    top = M.v(m.at(0, math.pi / 2, k), UP, tone(1, r))
    for n, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(sides):
            j = (i + 1) % sides
            if n % 2: M.t(a[i], a[j], b[j]); M.t(a[i], b[j], b[i])
            else: M.t(a[i], a[j], b[i]); M.t(a[j], b[j], b[i])
    for i in range(sides): M.t(rows[-1][i], rows[-1][(i + 1) % sides], top)

def tube(M, s, frm, sides, fat, light):             # a shoot, with a corner at every leaf
    rows = []; S = s.s; U = S.cross(s.way).normalized()
    for k in range(frm, NODES + 1):
        p = s.q[k]; rad = .0085 * (1 - .13 * k) * fat; l = light(p, s.way); row = []
        for i in range(sides):
            a = 2 * math.pi * (i + .25) / sides; n = S * math.cos(a) + U * math.sin(a)
            row.append(M.v(p + n * rad, n + UP * .3, [x * (1.1 if n.z > 0 else .8) for x in bark(l)]))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides): j = (i + 1) % sides; M.t(a[i], a[j], b[i]); M.t(a[j], b[j], b[i])

def strip(M, s, m, wide):                           # a shoot's upper bends from afar: flat slivers facing up and out
    for a, b in ((1, 2), (2, 3)):
        p, q = s.q[a], s.q[b]; n = m.face(p) + UP * .4; x = (q - p).cross(n).normalized() * wide
        M.t(M.v(p - x, n, bark(.95)), M.v(p + x, n, bark(.95)), M.v(q, n, bark(1)), n)

def blade(M, f, level, light, m, under):
    """One leaf. Close: four triangles, a rounded egg folded along its rib. From play zoom out: two, a folded kite."""
    p = f['foot'] + f['d'] * f['L'] * .4; around = m.face(p)
    def v(u, q, l):
        n = f['n'] * .28 + around * .9 + f['s'] * (-q * .34) + f['d'] * (u - .4) * .3
        return M.v(on(f, u, q), n, shade(f, u, l))
    a, b = light(on(f, .12, 0), f['n']), light(on(f, .7, 0), f['n'])
    if level == 0:
        foot, tip = v(0, 0, a), v(1, 0, b)
        for s in (-1, 1): x, y = v(.24, s, (a + b) / 2), v(.62, s, b); M.t(foot, x, y, f['n']); M.t(foot, y, tip, f['n'])
    else:
        foot, tip = v(0, 0, a), v(1, 0, b)
        for s in (-1, 1): M.t(foot, v(.40, s * 1.14, (a + b) / 2), tip, f['n'])
    if under:                                       # its paler back, seen from eye level and through the gaps
        k = .42 + .3 * b; ids = [M.v(on(f, u, q) - f['n'] * .002, -f['n'] * .3 + around * .7 + UP * .2, [.98 * k, 1.05 * k, .82 * k]) for u, q in ((0, 0), (.4, -1), (1, 0), (.4, 1))]
        M.t(ids[0], ids[1], ids[2], -f['n']); M.t(ids[0], ids[2], ids[3], -f['n'])

def master(name, m, shoots, leaves):                # everything smooth, and every leaf a curved blade
    M = Mesh(); full = lambda p, n: 1
    dome(M, m, 32, [k * .19 for k in range(8)], .9, lambda e, r: deep(1))
    for s in shoots: tube(M, s, 0, 8, 1, full)
    for f in (l['f'] for l in leaves):
        grid = [[M.v(on(f, u / 10, q / 3), f['n'], shade(f, u / 10, 1)) for q in range(-3, 4)] for u in range(11)]
        for a, b in zip(grid, grid[1:]):
            for i in range(6): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); me.validate()
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)])

def cut(m, shoots, leaves, tree, level, seed):
    M = Mesh(); light = lambda p, n: sky(tree, p, n)
    if level == 0: dome(M, m, 9, [-.02, .6, 1.1], .84, lambda e, r: deep(.62 + .5 * e))
    elif level == 1: dome(M, m, 7, [-.02, .75], .88, lambda e, r: deep(.8 + .6 * e))
    elif level == 2: dome(M, m, 7, [-.02, .75], .92, lambda e, r: deep(1.1 + .7 * e))
    else:                                           # the whole valley in view: a leafy lump, mottled light and dark
        dome(M, m, 6, [.0, .75], 1.42, lambda e, r: [x * (.46 + .38 * e) * r.uniform(.84, 1.14) for x in (.86, 1.0, .78)], seed, .1); return M
    for k, s in enumerate(shoots):
        if level == 0: tube(M, s, 0, 3, 1.05, light)
        elif level == 1 and k % 2 == 0: strip(M, s, m, .0095)
    for l in leaves:
        if level == 2 and (l['kind'] == 'shoot' and l['rank'] == 1 and l['of'] % 3 or l['kind'] == 'cover' and l['rank'] in (3, 7, 11, 15)): continue
        blade(M, dict(l['f'], L=l['f']['L'] * (1, 1.05, 1.22)[level]), level, light, m, level == 0 and l['kind'] == 'shoot')
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((5, 12)):
    m, shoots, leaves, spots = plant(seed); ob, tree = master(f'salal-{v}', m, shoots, leaves); ob.location.x = v * 1.3
    levels = [cut(m, shoots, leaves, tree, k, seed) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in spots if p.z > .09 for c in game(p)]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/salalbush-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/salal-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its flowers and berries sit [xyz/10000].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'salal.blend'))
print('SALAL master, close, play, distant, far:', report, os.path.getsize(path))
