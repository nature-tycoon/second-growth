# Dead wood as one set, after the approved mock (mock-deadwood.jpg, mock-prompt.md) with the fixes noted there: a tall thin
# snag, greyer browns, broad planes, moss as a faint patch of colour, a fuller brush pile.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/deadwood-studio/build.py -- tools/deadwood-studio/master
# Writes js/render3d/geometry/deadwood-data.js. Worked in the game's own axes (x, height, z); only the .blend is turned upright.
# Every shape is a function of (angle, length), sampled finely for the dense master (with grain), which the light is traced
# against, and at a few chosen angles for the game's cut.
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP, TAU = Vector((0, 1, 0)), math.tau
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def mul(c, k): return [x * k for x in c]
def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
# The snag's are shares of the tint flora.js gives it (a warm grey), so they lean to blue to come out silver.
SILVER, SPLIT, HOLE = [.98, 1.04, 1.14], [.95, .86, .72], [.05, .042, .035]
BARK, CREVICE, CUT, RING, MOSS = map(lin, ('9a7f68', '6f5a49', 'd9c09a', 'b2946c', '7d8b4c'))
STICK, STICKEND = lin('97836e'), lin('c9b292')

class Mesh:
    def __init__(self, dense): self.pos, self.nor, self.col, self.tri, self.dense = [], [], [], [], dense
    def sheet(self, grid, cols, loop=True, out=None):
        """Rows of points joined into a skin with soft normals; a row of one point is a tip. out: a point it faces away from, by row."""
        rows, k = [], len(self.pos); acc = {}
        for r, c in zip(grid, cols): rows.append(range(len(self.pos), len(self.pos) + len(r))); self.pos += [Vector(p) for p in r]; self.col += c
        tris = []
        for a, b in zip(rows, rows[1:]):
            n = max(len(a), len(b))
            for i in range(n if loop else n - 1):
                j = (i + 1) % n
                if len(a) > 1: tris.append((a[i], a[j], b[min(i, len(b) - 1)]))
                if len(b) > 1: tris.append((a[min(j, len(a) - 1)], b[j], b[i]))
        side = 0
        for t in tris:
            p, q, r = (self.pos[i] for i in t); m = (q - p).cross(r - p); side += m.dot((p + q + r) / 3 - out((p + q + r) / 3))
        for t in tris:
            if side < 0: t = (t[0], t[2], t[1])
            p, q, r = (self.pos[i] for i in t); m = (q - p).cross(r - p)
            if m.length < 1e-9: continue
            self.tri += t
            for i in t: acc[i] = acc.get(i, Vector()) + m
        self.nor += [acc.get(i, UP).normalized() for i in range(k, len(self.pos))]

def round_table(v):                     # values set at even angles round a trunk, eased between them
    n = len(v)
    def f(a): x = (a / TAU * n) % n; i = int(x); t = x - i; t = t * t * (3 - 2 * t); return v[i % n] + (v[(i + 1) % n] - v[i % n]) * t
    return f
def along(table, x):
    for (a, va), (b, vb) in zip(table, table[1:]):
        if x <= b: return va + (vb - va) * max(0, (x - a) / (b - a))
    return table[-1][1]
def angles(M, n): m = n * 8 if M.dense else n; return [TAU * k / m for k in range(m)]
def rows(M, ts): return [a + (b - a) * i / 8 for a, b in zip(ts, ts[1:]) for i in range(8)] + [ts[-1]] if M.dense else ts
def grain(M, a, t, amt): return amt * (math.sin(a * 23 + math.sin(t * 9) * 1.5) + .6 * math.sin(a * 41 + t * 5)) if M.dense else 0

def stick(M, a, b, r0, r1, col, end, sides=3, bend=None, roll=0, tip=None):
    """A branch from a to b; bend moves its middle; a flat broken end each way (tip: only the far one, run out to a splinter)."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(UP if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); v = u.cross(d); mid = (a + b) / 2 + (bend or Vector())
    path = [(a, r0), (mid, (r0 + r1) / 2), (b, r1)] if bend else [(a, r0), (b, r1)]
    n = sides * 4 if M.dense else sides; ring = lambda c, r: [c + (u * math.cos(TAU * k / n + roll) + v * math.sin(TAU * k / n + roll)) * r for k in range(n)]
    tone = [mul(col, .86 + .24 * max(0, (u * math.cos(TAU * k / n + roll) + v * math.sin(TAU * k / n + roll)).y)) for k in range(n)]
    axis = lambda p: a + d * (p - a).dot(d)
    M.sheet([ring(c, r) for c, r in path], [tone] * len(path), out=(lambda p: axis(p)) if not bend else (lambda p: min((s + (e - s) * max(0, min(1, (p - s).dot(e - s) / (e - s).length_squared)) for s, e in ((a, mid), (mid, b))), key=lambda q: (p - q).length)))
    if tip is None: cap(M, ring(a, r0), end, -d)
    if tip: M.sheet([ring(b, r1), [b + Vector(tip)]], [[end] * n, [mul(end, .85)]], out=lambda p: b - d * .1)
    else: cap(M, ring(b, r1), end, d)
def cap(M, ring, col, n):
    k = len(M.pos); M.pos += ring; M.col += [col] * len(ring); M.nor += [Vector(n)] * len(ring)
    for i in range(1, len(ring) - 1):
        flip = (ring[i] - ring[0]).cross(ring[i + 1] - ring[0]).dot(n) < 0; M.tri += [k, k + i + 1, k + i] if flip else [k, k + i, k + i + 1]

# ------------------------------------------------------------------ the snag: its axis, radii and 1.64 top are the old one's
def snag(M, kind):
    r = random.Random(31 + kind * 7); N = 7
    wide = round_table([(1.05 if k % 2 else .95) + (r.random() - .5) * .08 for k in range(N)]); foot = round_table([1.0 + (.34 if k % 2 else .06) * (.8 + r.random() * .4) for k in range(N)])
    streak = round_table([(.46, 1.0, .66, 1.08, .50, 1.04, .74)[(k + kind * 3) % N] for k in range(N)])
    high = [(1.67, 1.47, 1.62, 1.43, 1.56, 1.40, 1.64), (1.44, 1.62, 1.41, 1.58, 1.45, 1.67, 1.64)][kind]; top = round_table(high)
    radius = lambda y: along([(0, .092), (.12, .087), (.5, .077), (1, .063), (1.35, .054), (1.7, .056)], y)
    def P(a, t):                        # t 0..3 up to the last whole ring, 4 the splintered edge
        y = along([(0, -.02), (1, .13), (2, .66), (3, 1.32), (4, top(a))], t)
        q = radius(y) * (1 + (wide(a) - 1) * ramp(0, .2, y)) * (1 + (foot(a) - 1) * (1 - ramp(0, .16, y))) + grain(M, a, y, .0018)
        return Vector((math.cos(a) * q, y, math.sin(a) * q))
    def C(a, t): y = P(a, t).y; return mul(mix(SILVER, SPLIT, .30 * (1 - ramp(0, .5, y))), (1.20 + .26 * ramp(0, 1.2, y)) * (streak(a) if t < 4 else 1.04))
    A = angles(M, N); T = rows(M, [0, 1, 2, 3, 4])
    M.sheet([[P(a, t) for a in A] for t in T], [[C(a, t) for a in A] for t in T], out=lambda p: Vector((0, p.y, 0)))
    edge = [P(a, 4) for a in A]         # the broken wood inside, warmer; a splinter stands on the axis, where a bird's feet rest at 1.64
    M.sheet([edge, [Vector((0, 1.63, 0))]], [[mul(SPLIT, .55)] * len(A), [mul(SPLIT, .95)]], out=lambda p: Vector((0, .6, 0)))
    for a, y, l, rise in [((2.5, .98, .17, .09), (5.6, 1.17, .14, .10)), ((.4, 1.02, .15, .09), (3.3, .80, .18, .08))][kind]:
        d = Vector((math.cos(a), 0, math.sin(a))); p = d * radius(y) * .5 + UP * y; q = d * (radius(y) + l) + UP * (y + rise)
        stick(M, p, q, .027, .015, mul(SILVER, .92), mul(SPLIT, .95), tip=d * .035 + UP * .028)
    for k, y, big in ((1, .90, 1), (4, 1.10, .8)) if kind == 0 else ((4, 1.12, 1), (1, .84, .8)):   # a hole each side, or it's rarely seen; the first has a worn rim
        a = TAU * (k + .5) / N; d = Vector((math.cos(a), 0, math.sin(a))); s = d.cross(UP); n = 20 if M.dense else 5
        c = d * (radius(y) * math.cos(math.pi / N) + .013) + UP * y; ring = lambda k, o: [c + d * o + s * math.cos(TAU * i / n + .3) * .026 * k + UP * math.sin(TAU * i / n + .3) * .046 * k for i in range(n)]
        if big == 1: M.sheet([ring(1.55, -.014), ring(1, 0)], [[mul(SILVER, .80)] * n, [mul(SPLIT, .55)] * n], out=lambda p, d=d: p - d)
        cap(M, ring(big, 0), HOLE, d)

# ------------------------------------------------------------------ the log: along x, 0.95 long
def log(M):
    r = random.Random(5); N = 9; lump = round_table([(1.05, .95, 1.03, 1.07, .93, 1.05, .96, 1.06, .94)[k] + (r.random() - .5) * .04 for k in range(N)]); streak = round_table([1.10, .38, 1.02, 1.20, .36, 1.14, .42, 1.18, .40])
    off = TAU / 18; X = Vector((1, 0, 0))
    def P(a, t): q = (.121 - .013 * t) * lump(a + t * .2) * (1 + .03 * math.sin(t * math.pi)) + grain(M, a, t * 3, .0025); return Vector((-.475 + .95 * t, .102 + math.sin(a + off) * q, math.cos(a + off) * q))
    def C(a, t):
        moss = max(0, math.sin(a + off + .25)) ** 2 * (1 - abs(t - .5) * 1.7)
        return mix(mul(mix(CREVICE, BARK, .85), streak(a)), MOSS, .42 * max(0, moss))
    A = angles(M, N); T = rows(M, [0, .5, 1])
    M.sheet([[P(a, t) for a in A] for t in T], [[C(a, t) for a in A] for t in T], out=lambda p: Vector((p.x, .102, 0)))
    for t, s in ((0, -1), (1, 1)):
        edge = [P(a, t) for a in A]; c = sum(edge, Vector()) / len(edge)
        M.sheet([edge, [c + X * s * .004]], [[CUT] * len(A), [mul(RING, .92)]], out=lambda p, s=s: Vector((0, .1, 0)))

# ------------------------------------------------------------------ the stump: roots flaring out, a pale ringed face
def stump(M, kind):
    r = random.Random(12 + kind * 9); N = 15; reach = []
    for k in range(5): reach += [.205 + r.random() * .03, .122, .118 + r.random() * .008]   # a root, then the hollow beside it
    root = round_table(reach); ridge = round_table([1.16, .60, .72] * 5); lump = round_table([1 + (r.random() - .5) * .07 for _ in range(N)])
    def R(a, y): return root(a) + (.104 * lump(a) - root(a)) * along([(-.03, 0), (0, .06), (.055, .62), (.17, 1)], y)
    def P(a, y): q = R(a, y) + grain(M, a, y * 8, .002); return Vector((math.cos(a) * q, y + (.012 * math.sin(a + kind * 2) if y > .1 else 0), math.sin(a) * q))
    def C(a, y): return mul(mix(CREVICE, BARK, .45 + .55 * ramp(0, .1, y)), ridge(a))
    A = angles(M, N); T = rows(M, [-.03, .05, .17]); T = T if M.dense else [-.03, .05, .17]
    M.sheet([[P(a, y) for a in A] for y in T], [[C(a, y) for a in A] for y in T], out=lambda p: Vector((0, p.y, 0)))
    face = lambda k, h: [Vector((math.cos(a) * R(a, .17) * k, .17 + .012 * math.sin(a + kind * 2) * k + h, math.sin(a) * R(a, .17) * k)) for a in A]
    M.sheet([face(1, 0), face(.90, .003)], [[mul(BARK, 1.08)] * len(A), [mul(BARK, .8)] * len(A)], out=lambda p: p - UP)
    shades = [(.90, CUT), (.62, RING), (.40, CUT)]
    M.sheet([face(k, .003) for k, _ in shades] + [[Vector((0, .174, 0))]], [[c] * len(A) for _, c in shades] + [[mul(RING, .9)]], out=lambda p: p - UP)

# ------------------------------------------------------------------ the brush pile: crossed branches heaped in a low dome
def brush(M):
    r = random.Random(77)
    for k in range(18):
        big = k % 5 < 2; yaw = k * 2.39996 + r.random() * .5; l = (.29 + r.random() * .07) if big else (.23 + r.random() * .12); up = .035 + .012 * k * (.75 + r.random() * .3)
        d = Vector((math.cos(yaw), 0, math.sin(yaw))); s = Vector((-d.z, 0, d.x)); c = s * (r.random() - .5) * .22 + d * (r.random() - .5) * .12; tilt = (r.random() - .5) * (.30 - .010 * k)
        a, b = c - d * l + UP * max(.018, up - l * tilt - .03), c + d * l + UP * max(.018, up + l * tilt - .03); tone = mul(mix(STICK, CREVICE, r.random() * .4), .88 + r.random() * .3)
        w = .021 + r.random() * .006 if big else .012 + r.random() * .004
        stick(M, a, b, w, w * .6, tone, STICKEND, roll=r.random() * 2, bend=(UP * .03 + s * (r.random() - .5) * .07) if big else None)

# ------------------------------------------------------------------ the forest floor's litter: leaves, a dead branch, mushrooms, moss
LEAVES = [lin(h) for h in ('97704a', 'a57c50', '7d5f42', 'ad8d55', '706c46')]
def leaf(M, c, yaw, l, w, col, tilt, curl):
    f = Vector((math.cos(yaw), 0, math.sin(yaw))); s = Vector((-f.z, 0, f.x)); n = (UP + s * tilt).normalized()
    p = [c - f * l, c - f * l * .1 + s * w + UP * (curl + tilt * w), c + f * l + UP * curl * .7, c - f * l * .1 - s * w + UP * (curl - tilt * w)]; p = [Vector((q.x, max(.003, q.y), q.z)) for q in p]
    k = len(M.pos); M.pos += p; M.col += [mul(col, .82), col, mul(col, 1.1), mul(col, .92)]; M.nor += [(n - f * .2).normalized(), (n + s * .35).normalized(), (n + f * .2).normalized(), (n - s * .35).normalized()]
    for t in ((0, 1, 2), (0, 2, 3)): a, b, d = (p[i] for i in t); M.tri += [k + i for i in (t if (b - a).cross(d - a).y > 0 else (t[0], t[2], t[1]))]
def dome(M, c, rx, h, rz, col, edge, n, rim):
    m = n * 3 if M.dense else n; ring = lambda k, y: [c + Vector((math.cos(TAU * i / m) * rx * k, y, math.sin(TAU * i / m) * rz * k)) for i in range(m)]
    M.sheet([ring(1, 0), ring(.68, h * .72), [c + UP * h]] if rim else [ring(1, 0), [c + UP * h]], ([[edge] * m, [col] * m, [mul(col, 1.1)]] if rim else [[edge] * m, [col]]), out=lambda p: c - UP * .05)
def litter(M, kind):
    r = random.Random(60 + kind); n = (22, 20, 23, 21)[kind]
    for k in range(n):
        a = k * 2.39996 + r.random(); d = math.sqrt((k + .5) / n) * .225; l = .026 + r.random() * .016
        leaf(M, Vector((math.cos(a) * d, .005 + r.random() * .008, math.sin(a) * d * .8)), r.random() * TAU, l, l * (.40 + r.random() * .16), mul(LEAVES[int(r.random() * 5)], .9 + r.random() * .25), (r.random() - .5) * .5, .003 + r.random() * .008)
    if kind != 1:                       # a dead branch and its side twig
        y = (.5, 0, 2.2, 4.0)[kind]; d = Vector((math.cos(y), 0, math.sin(y))); s = Vector((-d.z, 0, d.x)); L = .19
        stick(M, d * -L + UP * .013, d * L + UP * .016, .016, .009, STICK, STICKEND, bend=s * .022 + UP * .004); stick(M, d * .02 + s * .015 + UP * .016, d * .11 + s * .095 + UP * .03, .008, .005, STICK, STICKEND, tip=False)
    if kind in (1, 2):                  # mushrooms
        cap_, x, z = (lin('dccdb0'), .07, -.05) if kind == 1 else (lin('b57a4f'), -.09, .05)
        for dx, dz, h, w in ((0, 0, .046, .024), (.036, .018, .031, .018), (-.012, .036, .024, .015)):
            p = Vector((x + dx, 0, z + dz)); stick(M, p, p + UP * h, .0065, .005, lin('e8dfca'), lin('e8dfca'), tip=False); dome(M, p + UP * (h - .003), w, w * .75, w, cap_, mul(cap_, .7), 6, False)
    if kind in (1, 3): dome(M, Vector((-.08 if kind == 1 else .1, -.002, .06)), .075, .026, .055, lin('75864a'), lin('5d6b3a'), 7, True)

# ------------------------------------------------------------------ light, traced against the dense master
RAYS = []
for k in range(64): z = math.sqrt((k + .5) / 64); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n, reach):
    t = n.cross(UP if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); open_ = 0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(p + n * .008, d, reach)[3]; h = max(0, p.y)
        open_ += 1 if hit is None else min(1, hit / reach) ** .7
        if hit is None and d.y < 0 and h / -d.y < reach: open_ -= .5 * (1 - h / -d.y / reach)   # the ground is near
    return max(0, open_ / len(RAYS))
def shade(M, tree, least, reach):
    parts = {}
    for i in range(0, len(M.tri), 3):
        for a in M.tri[i:i + 3]: parts.setdefault(a, []).append(sum((M.pos[j] for j in M.tri[i:i + 3]), Vector()) / 3)
    for v, c in parts.items(): p = M.pos[v].lerp(sum(c, Vector()) / len(c), .12); M.col[v] = mul(M.col[v], least + (1 - least) * light(tree, p, M.nor[v], reach))

def pack(M):
    seen, order, tri = {}, [], []
    for i in M.tri:
        key = tuple([round(c * 10000) for c in M.pos[i]] + [round(c * 100) for c in M.nor[i]] + [round(c * 1000) for c in M.col[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
def keep(name, M, x, y):                # into the .blend, stood upright
    me = bpy.data.meshes.new(name); me.from_pydata([(p.x, -p.z, p.y) for p in M.pos], [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob.location = (x, y, 0); me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
SET = [('snag', snag, 2, .42, .5), ('log', lambda M, k: log(M), 1, .45, .3), ('stump', stump, 2, .42, .25), ('brush', lambda M, k: brush(M), 1, .32, .25), ('litter', litter, 4, .6, .06)]
data, x = {}, 0
for name, make, kinds, least, reach in SET:
    data[name] = []
    for k in range(kinds):
        dense, cut = Mesh(True), Mesh(False); make(dense, k); make(cut, k)
        shade(cut, BVHTree.FromPolygons(dense.pos, [dense.tri[i:i + 3] for i in range(0, len(dense.tri), 3)]), least, reach)
        data[name].append(pack(cut)); keep(f'{name}{k}-master', dense, x, 0); keep(f'{name}{k}-game', cut, x, -1.2); x += 1.1
        print('DEADWOOD', name, k, 'master', len(dense.tri) // 3, 'game', len(cut.tri) // 3)
path = os.path.join(ROOT, 'js/render3d/geometry/deadwood-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/deadwood-studio/build.py. Dead wood, a list of shapes each [xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'deadwood.blend'))
print('DEADWOOD bytes', os.path.getsize(path))
