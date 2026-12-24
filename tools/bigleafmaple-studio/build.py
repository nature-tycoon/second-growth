# Bigleaf maple, after the approved mock (mock-side.jpg, mock-prompt.md) and Cole's four fixes: one full, uneven dome
# of overlapping masses with a few huge lobes each, on a stout furrowed trunk that divides into five heavy mossy limbs,
# with no leader. Leaves, limbs and winter twigs come from one skeleton. Light and colour are baked from a dense master.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/bigleafmaple-studio/build.py -- tools/bigleafmaple-studio/master
# Writes js/render3d/geometry/bigleafmaple-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, TRUNK_R, FORK = 1.7, .075, .54     # height, trunkR (both as in tree-shapes.js), the fork. The game stretches all
                                      # below FORK about 2.6 times for the species' real height (liftTree in trees.js)
# Leafy masses by tier: height, distance from the middle, how many, size
TIERS = [(.80, .47, 5, .225), (1.02, .46, 5, .250), (1.26, .29, 4, .260), (1.47, .11, 2, .245)]
# Leaf colour multiples, deep cool shade to warm sunlit top; stored as shares of GAIN (see crownTint).
GAIN = [1.12, 1.06, .84]
SHADE, BODY, TIP = [.33, .41, .44], [.71, .77, .64], GAIN   # (warmer than the alder's, or its autumn gold turns mustard)
RIDGE, FURROW, MOSS = [1.38, 1.38, 1.38], [.52, .52, .54], [.86, 1.50, .34]   # (multiples of the bark colour)

def clamp(x): return min(1, max(0, x))
def ramp(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def turned(a, z=0): return Vector((math.cos(a), math.sin(a), z))
def apart(a, b): return abs((a - b + math.pi) % (2 * math.pi) - math.pi)

class Tree:
    def __init__(self, seed):
        r = self.r = random.Random(seed); self.masses = []; a = r.random() * 6.28; self.off = turned(r.random() * 6.28) * .05
        for k, (z, d, n, s) in enumerate(TIERS):
            a += math.pi / n + r.uniform(-.2, .2)                          # (each tier sits over the gaps of the one below)
            for j in range(n):
                az = a + (j + r.uniform(-.15, .15)) / n * 2 * math.pi; far = d * r.uniform(.86, 1.08) * (1.14 if k == 0 and j == 1 else 1)
                c = self.off * ramp(.8, 1.5, z) + turned(az) * far + Vector((0, 0, z + r.uniform(-.10, .10) * (1 if k else .5)))
                self.masses.append(Mass(c, az, s * r.uniform(.88, 1.12), min(.42, .42 * far / .30), r.random() * 6.28, (j * 3 + k * 2) % n + k * .1)); self.masses[-1].tier = k
        top = max(m.at(0, 0).z for m in self.masses)
        for m in self.masses: m.c.z += (H - .004 - top) * ramp(.8, 1.4, m.c.z)   # (exactly as tall as the species)
        a0 = r.random() * 6.28; self.mains = []; low = [m for m in self.masses if m.tier < 3]; heads = [m for m in self.masses if m.tier == 3]
        angles = [a0 + (k + r.uniform(-.12, .12)) * math.pi / 2 for k in range(4)]; groups = [[m for m in low if min(range(4), key=lambda q: apart(angles[q], m.az)) == k] for k in range(4)]
        for k, (g, az) in enumerate([*zip(groups, angles), (heads, None)]):
            mid = sum((m.c for m in g), Vector()) / len(g); start = Vector((0, 0, FORK + .012 * k)) + (turned(az) * .006 if az is not None else Vector())
            if az is None: pts = [start, Vector((self.off.x * .4, self.off.y * .4, .86)), Vector((mid.x * .6, mid.y * .6, 1.16))]
            else: d = Vector((mid.x, mid.y, 0)).normalized(); reach = math.hypot(mid.x, mid.y); pts = [start, start + d * reach * .42 + Vector((0, 0, .15 + r.uniform(-.015, .03))), start + d * reach * .74 + Vector((0, 0, .40 + r.uniform(-.03, .05)))]
            r0 = .024 + .0036 * len(g) if az is not None else .032
            self.mains.append(dict(pts=pts, r=[r0 * 1.18, r0 * .86, r0 * .52], masses=g))
        self.limbs = [self.limb(m, main) for main in self.mains for m in main['masses']]
    def limb(self, m, main):
        """A branch from its heavy limb, low masses from the elbow and high ones from the end, rising then levelling out."""
        foot = m.c - m.axis * m.s * .02; p, w = main['pts'], main['r']; t = clamp((foot.z - .10 - p[1].z) / (p[2].z - p[1].z)); a = p[1].lerp(p[2], t); ra = w[1] + (w[2] - w[1]) * t
        reach = (foot - a).length; b = a.lerp(foot, .52) + Vector((0, 0, -.10 * reach if m.tier else .02)); r0 = min(ra * .94, .010 + .055 * m.s); twigs = []
        for k in range(5):
            th = k * 2.4 + m.turn; q = .30 + .16 * k; tip = foot.lerp(m.at(th, q), .96); at = b.lerp(foot, .15 + .2 * k); twigs.append((at, tip, r0 * .36))
        for k in range(4): p, q, r = twigs[k + 1]; mid = p.lerp(q, .5); d = q - p; twigs.append((mid, mid + d * .42 + d.cross(m.axis) * (.38 if k % 2 else -.38), r * .7))
        return dict(pts=[a, b, foot], r=[r0, r0 * .74, r0 * .44], twigs=twigs, mass=m)

LOBES = 6
class Mass:
    """A thick, soft, rounded mound on the end of a limb, its rim cut into a few huge, broad, pointed lobes."""
    def __init__(self, c, az, s, tilt, turn, rank):
        self.c, self.az, self.s, self.turn, self.rank = c, az, s, turn, rank
        self.axis = (Vector((0, 0, 1)) + turned(az) * tilt).normalized(); self.side = self.axis.cross(turned(az)).normalized(); self.out = self.side.cross(self.axis)
    def at(self, th, q, cut=None):
        """th runs round, q from the crest (0) to the rim (1). cut: 1 a lobe's tip, 0 the notch between two."""
        f = .5 + .5 * math.cos(LOBES * th) if cut is None else cut
        lump = 1 + .09 * math.sin(2 * th + self.turn) + .05 * math.sin(3 * th - self.turn)
        d = q * self.s * lump * (1 + q ** 3 * (.26 * f - .11)); up = .74 * (1 - q ** 2.0) - .04 * f * q ** 6 + .035 * math.sin(3 * th + 5 * q + self.turn) * q * (1 - q) * 4
        return self.c + (self.out * math.cos(th) * 1.08 + self.side * math.sin(th) * .98) * d + self.axis * up * self.s
    def below(self, th, q): return self.c + (self.out * math.cos(th) + self.side * math.sin(th)) * q * self.s + self.axis * (-.24 + .20 * q * q) * self.s
    def normal(self, th, q):
        n = self.axis * (1.05 - .75 * q * q) + (self.out * math.cos(th) + self.side * math.sin(th)) * q
        away = self.c + self.axis * self.s * .3 - Vector((0, 0, 1.0)); return (n.normalized() + away.normalized() * .35).normalized()

def dense(tree):
    verts, faces = [], []; NU, NV = 72, 10
    for m in tree.masses:
        base = len(verts)
        for j in range(NV + 1):
            for i in range(NU): verts.append(m.at(i / NU * 2 * math.pi, max(.001, j / NV)))
        for j in range(NV):
            for i in range(NU): a, b = base + j * NU + i, base + j * NU + (i + 1) % NU; faces.append((a, a + NU, b + NU, b))
        verts.append(m.below(0, 0)); faces += [(len(verts) - 1, base + NV * NU + (i + 1) % NU, base + NV * NU + i) for i in range(NU)]
    return verts, faces

SKY = []
for k in range(140):
    z = 1 - (k + .5) / 140; a = k * 2.399963; SKY.append((turned(a) * math.sqrt(1 - z * z) + Vector((0, 0, z)), .4 + .6 * z))
def sky(bvh, p, n):
    seen = total = 0; p = p + n * .012
    for d, w in SKY:
        if d.dot(n) < 0: continue
        total += w
        if bvh.ray_cast(p + d * .003, d, .8)[0] is None: seen += w
    return seen / max(total, 1e-6)

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def put(self, p, n, c): self.pos.append(p); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def face(self, a, b, c, inside=None):
        """inside: a point the face must look away from; without one, it follows its corners' normals."""
        P = self.pos; n = (P[b] - P[a]).cross(P[c] - P[a]); way = (P[a] + P[b] + P[c]) / 3 - inside if inside else self.nor[a] + self.nor[b] + self.nor[c]
        self.tri += [a, b, c] if n.dot(way) >= 0 else [a, c, b]
    def between(self, inner, outer, inside, mass):
        """Triangles between two closed rings with any number of points, matched by their angle about the mass."""
        turn = lambda i: (lambda d: math.atan2(d.dot(mass.side), d.dot(mass.out)) % (2 * math.pi))(self.pos[i] - mass.c)
        inner, outer = sorted(inner, key=turn), sorted(outer, key=turn); n, m = len(inner), len(outer); i = j = 0
        while i < n or j < m:
            if j < m and (i >= n or turn(outer[(j + 1) % m]) + (j + 1 >= m) * 6.2832 <= turn(inner[(i + 1) % n]) + (i + 1 >= n) * 6.2832): self.face(inner[i % n], outer[j], outer[(j + 1) % m], inside); j += 1
            else: self.face(inner[i], outer[j % m], inner[(i + 1) % n], inside); i += 1
    def pack(self, gain=(1, 1, 1)):
        g = lambda v: (v[0], v[2], -v[1])
        return [[round(c * 10000) for p in self.pos for c in g(p)], [round(c * 100) for n in self.nor for c in g(n)], [round(min(1, x / k) * 250) if gain != (1, 1, 1) else round(x * 250) for c in self.col for x, k in zip(c, gain)], self.tri]

class Leaves(Mesh):
    def put(self, p, n, c): p.z = max(p.z, FORK + .002); return super().put(p, n, c)   # (no leaf below the fork, where liftTree starts the stretch)

def leaves(tree, bvh, level):
    me = Leaves(); two = 2 * math.pi
    def tint(p, n, tip=0):
        w = sky(bvh, p, n) * (.55 + .45 * clamp(n.z)); hi = ramp(.70, 1.62, p.z)
        c = mix(SHADE, BODY, ramp(.02, .62, w)); return mix(c, TIP, clamp(ramp(.42, .98, w) * (.45 + .55 * hi) + .22 * tip * w))
    for m in sorted(tree.masses, key=lambda m: m.rank)[:13 if level == 2 else None]:
        big = 1.10 if level == 2 else 1; heart = m.c + m.axis * m.s * .22
        def top(th, q, cut=None, up=0, tip=0, wide=1, lit=1):
            p = m.c + (m.at(th, q, cut) - m.c) * big * wide + m.axis * up * m.s; n = m.normal(th, q); return me.put(p, n, [x * lit for x in tint(p, n, tip)])
        def low(p, dark=.62): return me.put(p, (p - heart).normalized() * .6 - m.axis * .6, [x * dark for x in mix(SHADE, BODY, .45 * sky(bvh, p, -m.axis))])
        crest = top(0, 0)
        if level == 2:                                                     # closed: it casts every tree's shadow
            ring = [top((k + .5) / 7 * two, .97, .5) for k in range(7)]; foot = low(m.below(0, 0) - m.axis * m.s * .08)
            for k in range(7): me.face(crest, ring[k], ring[(k + 1) % 7], heart); me.face(foot, ring[k], ring[(k + 1) % 7], heart)
            continue
        # A cap of five huge lobes over a wider, lower skirt of six, so a mass reads as layered, hand-shaped leaves.
        if level == 1:
            for n, q, up, off in ((4, .74, .10, .3), (5, 1.04, -.06, .93)):
                hub = crest if up > 0 else top(0, 0, None, -.16); rim = [top((k / (2 * n)) * two + off + m.turn, q, 1 - k % 2, up - .05 * (1 - k % 2), 1 - k % 2, 1.07 - .11 * (k % 2), 1 if up > 0 else .84) for k in range(2 * n)]
                for k in range(2 * n): me.face(hub, rim[k], rim[(k + 1) % (2 * n)], heart)
            tips = [low(me.pos[i].copy(), 1.5) for i in rim[::2]]            # (closed below from tip to tip: Fast graphics shows this model at eye level)
            for k in (1, 2, 3): me.face(tips[0], tips[k], tips[k + 1], heart)
            continue
        def lobed(n, q, up, off, lit=1):                                          # (four points to a lobe: a notch, a shoulder, a blunt point, a shoulder)
            out = []
            for k in range(n):
                for at, cut, w in ((0, 0, .95), (.27, .52, 1.03), (.50, 1, 1.13), (.73, .52, 1.03)): out.append(top((k + at) / n * two + off, q, cut, up - .05 * cut, cut, w, lit))
            return out
        a = [top((k + .5) / 5 * two + m.turn, .40, None, .04) for k in range(5)]; cap = lobed(5, .72, .13, m.turn)
        for k in range(5): me.face(crest, a[k], a[(k + 1) % 5], heart)
        me.between(a, cap, heart, m)
        b = [top(k / 6 * two, .58, None, -.02, 0, 1, .66) for k in range(6)]; rim = lobed(6, 1.02, 0, m.turn + 1.3, .88); me.between(b, rim, heart, m)
        # underneath, a rounded belly, paler toward the leaf ends, so it looks full from the ground
        back = [low(me.pos[i].copy(), 2.3) for k, i in enumerate(rim) if k % 2 == 0]; belly = [low(m.below((k + .5) / 6 * two, .58) - m.axis * m.s * .10, 1.7) for k in range(6)]; foot = low(m.below(0, 0) - m.axis * m.s * .08, 1.3)
        for k in range(6): me.face(foot, belly[k], belly[(k + 1) % 6], heart)
        me.between(belly, back, heart, m)
    # a dark heart inside, so the gaps between the masses are shade, not sky
    n, zs = (4, (1.12,)) if level == 2 else (5, (.96, 1.28)) if level else (8, (.90, 1.08, 1.32)); rings = []
    def core(p): return me.put(p, turned(math.atan2(p.y, p.x), .3), [x * (.62 + .30 * ramp(.8, 1.4, p.z)) for x in SHADE])
    mid = tree.off * .6 + Vector((0, 0, 1.1)); at = lambda z: tree.off * ramp(.8, 1.5, z) + Vector((0, 0, z))
    for i, z in enumerate(zs): rings.append([core(at(z) + turned((k + .5 * i) / n * two) * ((.24 if z < 1.2 else .16) * (.8 if level == 2 else 1))) for k in range(n)])
    ends = [core(at(zs[0] - .08)), core(at(zs[-1] + .13))]
    for k in range(n): me.face(ends[0], rings[0][k], rings[0][(k + 1) % n], mid); me.face(ends[1], rings[-1][k], rings[-1][(k + 1) % n], mid)
    for lo, hi in zip(rings, rings[1:]):
        for k in range(n): me.face(lo[k], lo[(k + 1) % n], hi[k], mid); me.face(lo[(k + 1) % n], hi[k], hi[(k + 1) % n], mid)
    return me

def tube(me, pts, radii, sides, tone):
    """One smooth limb through the points, its first side turned to the sky; a radius of 0 ends it in a point. tone(p, n, side) colours it."""
    rows = []; steps = [(b - a).normalized() for a, b in zip(pts, pts[1:])]; along = lambda v: max(abs(d.dot(v)) for d in steps); up, x, y = Vector((0, 0, 1)), Vector((1, 0, 0)), Vector((0, 1, 0))
    ref = up if along(up) < .93 else min(x, y, key=along)                   # (one reference for the whole limb, never in line with any of it, or it pinches shut)
    for k, (p, r) in enumerate(zip(pts, radii)):
        d = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized(); s = d.cross(ref).normalized(); t = s.cross(d)
        if not r: rows.append([me.put(p, d, tone(p, d, 0))] * sides); continue
        ring = []
        for i in range(sides): a = i / sides * 2 * math.pi; n = t * math.cos(a) + s * math.sin(a); ring.append(me.put(p + n * r, n + Vector((0, 0, .06)), tone(p, n, i)))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; me.face(a[i], a[j], b[i])
            if b[i] != b[j]: me.face(a[j], b[j], b[i])

def trunk(me, tree, level, sides):
    """Straight to the fork, its sides ridge and furrow by turns, with moss coming down one side from the fork."""
    zs = [0, .018, .07, .30, FORK + .035, FORK + .13] if level == 0 else [0, .04, FORK + .035, FORK + .13] if level == 1 else [0, FORK + .02, FORK + .10]; rows = []; side = math.atan2(tree.mains[0]['pts'][1].y, tree.mains[0]['pts'][1].x)
    for z in zs:
        r = TRUNK_R * (1 - .30 * min(1, z / FORK) + .10 * ramp(FORK - .05, FORK + .03, z)) * (1.42 if z == 0 and level < 2 else 1.17 if z == .018 else 1.04) if z < FORK + .05 else 0; ring = []
        if not r: rows.append([me.put(Vector((0, 0, z)), Vector((0, 0, 1)), mix(FURROW, MOSS, .75))] * sides); continue
        for i in range(sides):
            a = side + i / sides * 2 * math.pi; ridge = i % 2 == 0; k = (1.06 if ridge else .88) if level == 0 else 1; c = mix(RIDGE, FURROW, 0 if ridge else 1) if level == 0 else mix(RIDGE, FURROW, .30 if ridge else .55)
            moss = clamp(1.1 * ramp(.24, FORK, z) * clamp(.15 + math.cos(a - side)) * (1 if ridge else .55) + .35 * ramp(FORK - .05, FORK + .02, z)); ring.append(me.put(turned(a) * r * k + Vector((0, 0, z)), turned(a), mix(c, MOSS, moss * .85)))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; me.face(a[i], a[j], b[i])
            if b[i] != b[j]: me.face(a[j], b[j], b[i])

def wood(tree, level, bare=False):
    """The trunk, the five heavy limbs with moss along their tops, the branches, and in winter the twigs."""
    me = Mesh(); trunk(me, tree, level, [10, 6, 4][level])
    dim = lambda z: 1 - .14 * ramp(FORK, 1.3, z)
    def heavy(p, n, i): return mix([x * dim(p.z) * .74 for x in RIDGE], MOSS, clamp((n.z - .05) * 1.6) * (1 - .55 * ramp(.75, 1.15, p.z)))
    def plain(p, n, i): return mix([x * dim(p.z) * .72 for x in RIDGE], MOSS, .30 * clamp(n.z) * (1 - ramp(.8, 1.2, p.z)))
    for l in tree.mains:
        p, r = (l['pts'], l['r']) if level < 2 else (l['pts'][::2], l['r'][::2]); tube(me, p, [r[0] * .70, *r[1:]], [5, 4, 3][level] if not bare else [5, 3, 3][level], heavy)
    if level == 2 and not bare: return me
    for l in tree.limbs:
        p, r = (l['pts'], l['r']) if level == 0 else (l['pts'][::2], l['r'][::2])
        if level == 2: r = [r[0] * 1.3, 0]; p = [p[0], p[1] + (p[1] - p[0]) * .25]   # (from afar, one spike for branch and twigs)
        tube(me, p, r, 3, plain)
        if bare and level < 2:
            for a, b, w in l['twigs'][:[9, 2][level]]: tube(me, [a, b], [w * (1 + .5 * level), 0], 3, lambda p, n, i: [x * .66 * dim(p.z) for x in RIDGE])
    return me

bpy.ops.wm.read_factory_settings(use_empty=True)
kinds, report = [], []
for v, seed in enumerate((11, 29)):
    tree = Tree(seed); verts, faces = dense(tree); bvh = BVHTree.FromPolygons(verts, faces)
    crowns = [leaves(tree, bvh, k) for k in range(3)]; woods = [wood(tree, k) for k in range(3)]; bares = [wood(tree, k, True) for k in range(3)]
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]; seg = lambda a, b, r0, r1: [*g(a), *g(b), round(r0, 4), round(r1, 4)]
    limbs = [seg(l['pts'][k], l['pts'][k + 1], l['r'][k], l['r'][k + 1]) for l in [*tree.mains, *tree.limbs] for k in (0, 1)]
    twigs = [seg(a, b, w, w * .3) for l in tree.limbs for a, b, w in l['twigs']]
    kinds.append(dict(crown=[m.pack(GAIN) for m in crowns], wood=[m.pack() for m in woods], bare=[m.pack() for m in bares], limbs=limbs, twigs=twigs))
    report.append([[len(m.tri) // 3 for m in ms] for ms in (crowns, woods, bares)])
    me = bpy.data.meshes.new(f'bigleafmaple-{v}'); me.from_pydata([p[:] for p in verts], [], faces); me.shade_smooth(); ob = bpy.data.objects.new(f'bigleafmaple-{v}', me); ob.location.x = v * 1.8; bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/bigleafmaple-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/bigleafmaple-studio/build.py. Two trees: crown, wood and winter wood, each close, play zoom, distant\n// ([xyz/10000, normal/100, colour/250, triangles]); then the limbs and twigs climbers and birds use ([from, to, r0, r1]).\n')
    fh.write('export default ' + json.dumps(dict(height=H, fork=FORK, gain=GAIN, kinds=kinds), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'bigleafmaple.blend'))
print('MAPLE crown, wood, bare [close, play, distant]:', report, os.path.getsize(path))
