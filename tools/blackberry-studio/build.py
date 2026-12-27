# Himalayan blackberry, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: few, large,
# smooth leaves of five folded leaflets shingled over a solid dark mound, and thorny wine-red canes that arch out of it
# and come down to the ground. A dense master in Blender, and the four light game models cut from the same canes and
# leaves, their light and colour baked from the master into the vertices.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/blackberry-studio/build.py -- tools/blackberry-studio/master
# Writes js/render3d/geometry/blackberry-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
R, HIGH = .335, .25                    # the mound: half its width, and its height
LEAVES = 29                            # leaves on the mound at the close level
LEAF = [.29, .46, .28]                 # the leaf colour the game draws in midsummer (flora.js leafColor), which colours here multiply
CANE = [x / l for x, l in zip((.56, .085, .15), LEAF)]   # wine red (stronger than it looks: the game's warm sun browns it)
GREEN_CANE = [1.0, .95, .6]            # ... going green at the tip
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
        up = min(.96, max(.02, p.z / HIGH * .92 - .1)); q = Vector((p.x, p.y, 0)); return (q.normalized() if q.length > 1e-6 else Vector()) * math.sqrt(1 - up * up) + UP * up
    def out(self, p): return Vector((p.x / R ** 2, p.y / R ** 2, max(.02, p.z) / HIGH ** 2)).normalized()

class Cane:
    """One arching cane: a cubic curve out of the mound, over, and down."""
    def __init__(self, az, reach, peak, end, bend):
        d, s = Vector((math.cos(az), math.sin(az), 0)), Vector((-math.sin(az), math.cos(az), 0))
        self.q = [d * .09 - s * bend * .4 + UP * .1, d * reach * .34 + UP * peak * 1.36 - s * bend * .2, d * reach * .92 + UP * (peak * 1.02) + s * bend * .4, d * reach + s * bend + UP * end]
    def at(self, t):
        a, b, c, d = self.q; u = 1 - t; return a * u ** 3 + b * 3 * u * u * t + c * 3 * u * t * t + d * t ** 3
    def frame(self, t):
        T = (self.at(min(1, t + .01)) - self.at(max(0, t - .01))).normalized(); S = T.cross(UP).normalized(); return T, S, S.cross(T)
    def r(self, t): return .0135 * (1 - .62 * t)

def leaf(hub, normal, ahead, size, n, tone, r, pale=-1):
    """A hand of n leaflets round its hub. Each: foot, its two shoulders and widest points, its tip, and which way it faces."""
    normal = normal.normalized(); ahead = (ahead - normal * ahead.dot(normal)).normalized(); side = normal.cross(ahead); fingers = []
    for k, (turn, long) in enumerate(((0, 1), (1.08, .84), (-1.08, .84), (2.12, .62), (-2.12, .62))[:n]):
        a = turn + r.uniform(-.1, .1); d = ahead * math.cos(a) + side * math.sin(a); s = normal.cross(d); L = size * long * r.uniform(.93, 1.07)
        lift = r.uniform(-.05, .1)
        fingers.append(dict(foot=hub + d * L * (.2 if k == 0 else .1), d=d, s=s, n=normal, L=L, lift=lift, tone=tone * r.uniform(.93, 1.07), pale=k == pale))
    return fingers

def on(f, u, q):
    """A point of a leaflet: u from foot to tip, q -1..1 across. Broad and oval, folded up from its midrib, bowed over to a drooping tip."""
    w = .285 * math.sin(math.pi * min(1, u) ** .82) ** .72 if 0 < u < 1 else 0
    z = f['lift'] * u + .16 * u - .34 * u * u + abs(q) * w * .42
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * z

def plant(seed):
    r = random.Random(seed); m = Mound(r); canes, leaves, spots = [], [], []
    turn = r.random() * 6.28                        # one tall cane leaping over the rest, two that touch down far out, and shorter ones between
    for k, (reach, peak, end) in enumerate(((.47, .46, .21), (.54, .30, .012), (.43, .33, .1), (.56, .27, .012), (.42, .38, .16), (.51, .29, .012))):
        canes.append(Cane(turn + k * 2.39996 + r.uniform(-.2, .2), reach * r.uniform(.94, 1.05), peak * r.uniform(.95, 1.05), end, r.choice((-1, 1)) * r.uniform(.05, .16)))
    for k in range(LEAVES):                         # spiralling up the mound, so they overlap like shingles without ever lining up
        t = (k + .5) / LEAVES; az = k * 2.39996 + r.uniform(-.2, .2); el = math.asin(min(.985, .10 + .90 * t ** 1.18)) + r.uniform(-.06, .06)
        p = m.at(az, el, r.uniform(1.0, 1.17)); o = m.out(p); down = Vector((p.x, p.y, 0)).normalized() * .8 - UP * (.75 * (1 - t))
        if t > .85: down = Vector((math.cos(az), math.sin(az), 0))
        size = .165 * r.uniform(.88, 1.1) * (1 - .1 * t); hub = p - down.normalized() * size * .3
        leaves.append(dict(f=leaf(hub, o + UP * .45, down, size, 5, .74 + .34 * t, r, r.randrange(1, 5) if k in (6, 17) else -1), cane=False, low=t < .55, rank=k)); spots.append(hub + o * .05)
    for k, c in enumerate(canes):                   # smaller leaves of three along the canes, turned out to either side, fresher toward the tip
        for j, t in enumerate((.36, .58, .78, .97)):
            T, S, U = c.frame(t); q = (1 if (j + k) % 2 else -1) * (.7 if j < 3 else .1); hub = c.at(t) + U * .012
            hub.z = max(hub.z, .025); size = (.128, .115, .096, .072)[j] * r.uniform(.92, 1.08)
            leaves.append(dict(f=leaf(hub, U + UP * .7 + S * q * .5, T + S * q - UP * .15, size, 3, 1.0 + .07 * j, r), cane=True, low=True, rank=j, of=k)); spots.append(hub + UP * .035)
    return m, canes, leaves, spots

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

def shade(f, u, light, level=0):
    """A leaflet's colour: deep and cool at its foot and in shadow, mid green over the blade, fresher at the tip."""
    k = f['tone'] * (.30 + .78 * light) * (.74 + .34 * u)
    if f['pale'] and not level: return [1.75 * k, 1.42 * k, 1.95 * k]
    return [c * k for c in mix([.60, .82, .74], [.90, 1.02, .70], min(1, u * .65 + light * .35))]
def bark(t, light): return [c * (.45 + .65 * light) for c in mix(CANE, GREEN_CANE, ramp(.68, 1, t))]
def deep(k): return [.24 * k, .34 * k, .32 * k]     # the shaded inside of the mound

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

def tube(M, c, cuts, sides, fat, light):
    rows = []
    for t in cuts:
        T, S, U = c.frame(t); p = c.at(t); rad = max(.0045, c.r(t) * fat); l = light(p, U); row = []
        for i in range(sides):
            a = 2 * math.pi * (i + .25) / sides; n = S * math.cos(a) + U * math.sin(a)
            row.append(M.v(p + n * rad, n, [x * (1.12 if n.dot(UP) > .2 else .72) for x in bark(t, l)]))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides): j = (i + 1) % sides; M.t(a[i], a[j], b[i]); M.t(a[j], b[j], b[i])

def ribbon(M, c, cuts, wide):                       # a cane from afar: a flat strip facing the sky
    rows = []
    for t in cuts: T, S, U = c.frame(t); rows.append([M.v(c.at(t) + S * q * wide * (1.15 - .6 * t), U + UP, bark(t, .95)) for q in (-1, 1)])
    for a, b in zip(rows, rows[1:]): M.t(a[0], a[1], b[0]); M.t(a[1], b[1], b[0])

def thorn(M, c, t, turn, light):
    T, S, U = c.frame(t); n = S * math.cos(turn) + U * math.sin(turn); p = c.at(t) + n * c.r(t) * .8; k = [x * 1.25 for x in bark(min(t, .6), light)]
    ids = [M.v(p - T * .011, n, k), M.v(p + T * .009, n, k), M.v(p + n * .021 - T * .013, n, [x * 1.2 for x in k])]; face = T.cross(n)
    M.t(*ids, face=face); M.t(*ids, face=-face)

def blade(M, f, level, light, m, under):
    """One leaflet. Close: four triangles, a rounded oval folded along its rib. Play zoom: two. Distant: one."""
    p = f['foot'] + f['d'] * f['L'] * .4; around = m.face(p)
    def v(u, q, l):
        n = f['n'] * .22 + around * .9 + f['s'] * (-q * .34) + f['d'] * (u - .4) * .3
        return M.v(on(f, u, q), n, shade(f, u, l, level))
    a, b = light(on(f, .12, 0), f['n']), light(on(f, .75, 0), f['n'])
    if level == 0:
        foot, tip = v(0, 0, a), v(1, 0, b)
        for s in (-1, 1):
            x, y = v(.3, s, (a + b) / 2), v(.68, s, b); M.t(foot, x, y, f['n']); M.t(foot, y, tip, f['n'])
    elif level == 1:
        foot, tip = v(0, 0, a), v(1, 0, b)
        for s in (-1, 1): M.t(foot, M.v(on(f, .5, s * 1.12), f['n'] * .22 + around * .9 - f['s'] * s * .34, shade(f, .55, (a + b) / 2, level)), tip, f['n'])
    else: M.t(v(.3, -1, a), v(.3, 1, a), v(1.06, 0, b), f['n'])
    if under:                                       # its silvery back, seen from eye level and through the gaps
        k = .55 + .3 * b; ids = [M.v(on(f, u, q) - f['n'] * .002, -f['n'] * .3 + around * .7 + UP * .2, [.80 * k, .92 * k, .78 * k]) for u, q in ((0, 0), (.5, -1), (1, 0), (.5, 1))]
        M.t(ids[0], ids[1], ids[2], -f['n']); M.t(ids[0], ids[2], ids[3], -f['n'])

def master(name, m, canes, leaves):                 # everything smooth, and every leaflet a curved blade
    M = Mesh(); full = lambda p, n: 1
    dome(M, m, 32, [k * .19 for k in range(8)], .84, lambda e, r: deep(1))
    for c in canes:
        tube(M, c, [k / 24 for k in range(25)], 8, 1, full)
        for k in range(8): thorn(M, c, .2 + k * .09, k * 2.2, 1)
    for f in (f for l in leaves for f in l['f']):
        grid = [[M.v(on(f, u / 10, q / 3), f['n'], shade(f, u / 10, 1)) for q in range(-3, 4)] for u in range(11)]
        for a, b in zip(grid, grid[1:]):
            for i in range(6): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); me.validate()
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)])

def cut(m, canes, leaves, tree, level, seed):
    M = Mesh(); light = lambda p, n: sky(tree, p, n)
    inner = lambda e, r: deep(.62 + .5 * e)
    if level == 0: dome(M, m, 9, [-.02, .55, 1.05], .86, inner)
    elif level == 1: dome(M, m, 8, [-.02, .8], .9, lambda e, r: deep(.85 + .65 * e))
    elif level == 2: dome(M, m, 8, [-.02, .8], .96, lambda e, r: deep(1.0 + .5 * e))
    else:                                           # the whole valley in view: a leafy lump, mottled light and dark
        dome(M, m, 7, [.0, .5, 1.0], 1.16, lambda e, r: [x * (.52 + .36 * e) * r.uniform(.84, 1.14) for x in (.84, 1.05, .66)], seed, .1); return M
    for k, c in enumerate(canes):
        if level == 0:
            tube(M, c, (.12, .32, .5, .66, .83, 1), 3, 1.05, light)
            for j in range(3): thorn(M, c, .3 + j * .17 + .03 * (k % 3), .5 + j * 2.1 + k, 1)
        elif level == 1 and k < 5: tube(M, c, (.16, .44, .7, 1), 3, 1.12, light)
        elif level == 2 and k < 3: ribbon(M, c, (.2, .5, .75, 1), .0145)
    for l in leaves:
        if l['cane']:
            if l['of'] >= (6, 5, 3)[level] or level == 1 and l['rank'] == 0 or level == 2 and l['rank'] in (0, 2): continue
        elif level == 1 and l['rank'] in (8, 14, 19, 24, 27) or level == 2 and l['rank'] % 9 == 8: continue
        for f in l['f']:
            g = dict(f, L=f['L'] * (1, 1.2, 1.22)[level]); blade(M, g, level, light, m, level == 0 and (l['cane'] and l['rank'] < 3 or l['low'] and l['rank'] % 3 == 0))
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((5, 12)):
    m, canes, leaves, spots = plant(seed); ob, tree = master(f'blackberry-{v}', m, canes, leaves); ob.location.x = v * 1.3
    levels = [cut(m, canes, leaves, tree, k, seed) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in spots if p.z > .09 for c in game(p)]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/blackberry-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/blackberry-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its flowers and berries sit [xyz/10000].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'blackberry.blend'))
print('BLACKBERRY master, close, play, distant, far:', report, os.path.getsize(path))
