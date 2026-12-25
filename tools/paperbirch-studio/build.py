# Paper birch, after the approved mock (mock-side.jpg, mock-prompt.md) and its fixes: a narrow, airy oval of many small
# rounded tufts with a short droop at the rim, each on its own rising white branch, on one straight chalk-white trunk
# with dark marks, brows over the branches and a few curls of loose bark. Leaves, limbs and winter twigs come from one
# skeleton, so the tree keeps its limbs when the leaves fall. Light and colour are baked from a dense master.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/paperbirch-studio/build.py -- tools/paperbirch-studio/master
# Writes js/render3d/geometry/paperbirch-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, TRUNK_R, FORK = 1.6, .045, .45     # height, trunkR (both as in tree-shapes.js), lowest limb. The game stretches all
STEM = 1.46                           # below FORK about 2.1 times for the species' real height (liftTree in trees.js). STEM: the leader's tip
TUFTS, SEEDS = 27, (11, 29)
# Leaf colour multiples, cool shade to warm sunlit top; stored as shares of GAIN (see crownTint).
GAIN = [1.15, 1.10, .86]
SHADE, BODY, TIP = [.43, .52, .46], [.82, .86, .66], GAIN
WHITE, MARK, CURL, TWIG = [1.20, 1.20, 1.21], [.20, .19, .19], [.86, .66, .50], [.50, .40, .37]   # (multiples of the bark colour)

def clamp(x): return min(1, max(0, x))
def ramp(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def turned(a, z=0): return Vector((math.cos(a), math.sin(a), z))

class Tree:
    """Tufts wound up the stem by the golden angle in a narrow oval, every third one nearer the stem, so no two sides match."""
    def __init__(self, seed):
        r = self.r = random.Random(seed); self.bend = r.random() * 6.28; self.masses = []; a = r.random() * 6.28
        for k in range(TUFTS):
            t = k / (TUFTS - 1); z = .575 + .93 * t ** .94 + r.uniform(-.025, .025); az = a + k * 2.39996 + r.uniform(-.3, .3)
            wide = math.sqrt(max(.02, 1 - ((t - .34) / .70) ** 2)); d = .235 * wide * r.uniform(.86, 1.14) * (.62 if k % 3 == 2 else 1)
            if k == TUFTS - 1: d = .02
            self.masses.append(Mass(self.stem(z) + turned(az) * d, az, (.132 - .026 * t) * r.uniform(.88, 1.14), .62 * d / .25, r.random() * 6.28))
        top = max(m.at(0, 0).z for m in self.masses)
        for m in self.masses: m.c.z += (H - .004 - top) * ramp(.8, 1.4, m.c.z)   # (exactly as tall as the species)
        self.limbs = [self.limb(m) for m in self.masses]
    def spread(self):
        """The tufts from the top one on, each as far as it can be from those before: the first six are what the farthest zoom keeps (its biggest)."""
        out = [self.masses[-1]]; rest = self.masses[:-1]
        while rest: m = max(rest, key=lambda m: min((m.c - o.c).length for o in out)); out.append(m); rest.remove(m)
        return out
    def stem(self, z):                                                     # straight to the first limb, then a slight wander
        t = clamp((z - FORK) / (H - FORK)); return turned(self.bend + 1.6 * t) * (.030 * t) + Vector((0, 0, z))
    def width(self, z): return TRUNK_R * (1 - .34 * z / FORK) if z < FORK else TRUNK_R * .66 * (1 - .84 * (z - FORK) / (STEM - FORK))
    def limb(self, m):                                                     # (rises steeply, then arches over into the tuft)
        foot = m.c - m.axis * m.s * .04; reach = math.hypot(foot.x, foot.y)
        z = min(STEM - .06, max(FORK + self.r.uniform(0, .05), foot.z - .05 - .95 * reach)); a = self.stem(z)
        b = a.lerp(foot, .58) + Vector((0, 0, .10 * reach)); r0 = min(self.width(z) * .62, .007 + .045 * m.s)
        twigs = []
        for k in range(5):                                                 # (up and out through the tuft, then thin ones that hang from the ends)
            th = k * 2.4 + m.turn; q = .42 + .13 * k; twigs.append((b.lerp(foot, .25 + .18 * k), foot.lerp(m.at(th, q), .97), r0 * .40))
        for k in range(4): p, q, r = twigs[k + 1]; mid = p.lerp(q, .72); d = q - p; twigs.append((mid, mid + Vector((d.x, d.y, 0)) * .42 + Vector((0, 0, -.55 * m.s)), r * .7))
        return dict(pts=[a, b, foot], r=[r0, r0 * .70, r0 * .40], twigs=twigs, mass=m, inner=len(self.masses) > 1 and self.masses.index(m) % 3 == 2, az=math.atan2(foot.y - a.y, foot.x - a.x))

LOBES = 6
class Mass:
    """A soft, rounded tuft on the end of a branch, wider than tall, its rim cut into blunt lobes that droop a little."""
    def __init__(self, c, az, s, tilt, turn):
        self.c, self.s, self.turn = c, s, turn
        self.axis = (Vector((0, 0, 1)) + turned(az) * tilt).normalized(); self.side = self.axis.cross(turned(az)).normalized(); self.out = self.side.cross(self.axis)
    def at(self, th, q, cut=None):
        """th runs round, q from the crest (0) to the rim (1). cut: 1 a lobe's tip, 0 the notch between two."""
        f = .5 + .5 * math.cos(LOBES * th) if cut is None else cut
        lump = 1 + .11 * math.sin(2 * th + self.turn) + .06 * math.sin(3 * th - self.turn)
        d = q * self.s * lump * (1 + q ** 3 * (.20 * f - .14)); up = .70 * (1 - q ** 2.2) - .20 * f * q ** 5
        p = self.c + (self.out * math.cos(th) * 1.06 + self.side * math.sin(th)) * d + self.axis * up * self.s
        p.z -= .16 * self.s * q ** 4 * max(0, math.cos(th)); return p        # (the outer side hangs lowest)
    def below(self, th, q): return self.c + (self.out * math.cos(th) + self.side * math.sin(th)) * q * self.s + self.axis * (-.20 + .16 * q * q) * self.s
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
    def put(self, p, n, c): p.z = max(p.z, FORK + .002); return super().put(p, n, c)   # (no leaf below the first limb, where liftTree starts the stretch)

def leaves(tree, bvh, level):
    me = Leaves(); two = 2 * math.pi
    def tint(p, n, tip=0):
        w = sky(bvh, p, n) * (.55 + .45 * clamp(n.z)); hi = ramp(.70, 1.52, p.z)
        c = mix(SHADE, BODY, ramp(.02, .62, w)); return mix(c, TIP, clamp(ramp(.42, .98, w) * (.45 + .55 * hi) + .22 * tip * w))
    for m in tree.spread()[:14] if level == 2 else tree.masses:
        big = (1.34 if m in tree.spread()[:6] else 1.16) if level == 2 else 1.06 if level == 1 else 1; heart = m.c + m.axis * m.s * .22
        def top(th, q, cut=None, up=0, tip=0, wide=1, lit=1):
            p = m.c + (m.at(th, q, cut) - m.c) * big * wide + m.axis * up * m.s; n = m.normal(th, q); return me.put(p, n, [x * lit for x in tint(p, n, tip)])
        def low(p, dark=.62): return me.put(p, (p - heart).normalized() * .6 - m.axis * .6, [x * dark for x in mix(SHADE, BODY, .45 * sky(bvh, p, -m.axis))])
        crest = top(0, 0)
        if level == 2:                                                     # closed: it casts every tree's shadow
            ring = [top((k + .5) / 7 * two, .97, .5) for k in range(7)]; foot = low(m.below(0, 0) - m.axis * m.s * .08, 1.7)
            for k in range(7): me.face(crest, ring[k], ring[(k + 1) % 7], heart); me.face(foot, ring[k], ring[(k + 1) % 7], heart)
            continue
        def ring(n, pts, q, up, off, wide=1, lit=1):                               # (n lobes: a notch, then a blunt end of one or two points)
            return [top((k + at) / n * two + off, q, cut, up, cut * .8, wide, lit) for k in range(n) for at, cut in ([(0, 0), (.5, 1)] if pts == 2 else [(0, 0), (.32, .85), (.68, .85)])]
        if level == 1:                                                             # one dome of five lobes, closed below from tip to tip
            rim = ring(5, 2, 1.0, 0, m.turn); tips = [low(me.pos[i].copy(), 1.5) for i in rim[1::2]]
            for k in range(10): me.face(crest, rim[k], rim[(k + 1) % 10], heart)
            for k in (1, 2, 3): me.face(tips[0], tips[k], tips[k + 1], heart)
            continue
        # A cap of leaves over a wider, lower skirt of them, each with its own lobes, so a tuft reads as layered foliage.
        a = [top((k + .5) / 5 * two + m.turn, .46, None, .05) for k in range(5)]; cap = ring(5, 2, .80, .17, m.turn)
        for k in range(5): me.face(crest, a[k], a[(k + 1) % 5], heart)
        me.between(a, cap, heart, m)
        b = [top(k / 5 * two + m.turn, .62, None, -.03, 0, 1, .60) for k in range(5)]; rim = ring(6, 3, 1.03, 0, m.turn + 1.3, 1, .90); me.between(b, rim, heart, m)
        back = [low(me.pos[i].copy(), 1.5) for k, i in enumerate(rim) if k % 3]
        for k in range(1, len(back) - 1): me.face(back[0], back[k], back[k + 1], heart)
    return me

def tube(me, pts, radii, sides, tones, flare=0):
    """One smooth limb through the points; a radius of 0 ends it in a point."""
    rows = []
    for k, (p, r) in enumerate(zip(pts, radii)):
        d = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized(); s = d.cross(Vector((0, 1, 0)) if abs(d.z) > .8 else Vector((0, 0, 1))).normalized(); t = s.cross(d)
        if not r: rows.append([me.put(p, d, tones[k])] * sides); continue
        ring = []
        for i in range(sides):
            a = i / sides * 2 * math.pi; n = s * math.cos(a) + t * math.sin(a); ring.append(me.put(p + n * r * (1 + (flare * (.34 if i % 2 else 0) if k == 0 else 0)), n + Vector((0, 0, .06)), tones[k]))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; me.face(a[i], a[j], b[i])
            if b[i] != b[j]: me.face(a[j], b[j], b[i])

def wood(tree, level, bare=False):
    """The trunk and its leader as one tapering stem, the limbs, their marks, and in winter the twigs."""
    me = Mesh(); sides = ([8, 6, 4] if not bare else [8, 5, 3])[level]
    zs = [0, .035, FORK, .95, STEM] if level == 0 else [0, FORK, .95, STEM] if level == 1 else [0, FORK, STEM]
    dim = lambda z: [x * (1 - .13 * ramp(FORK, 1.4, z)) for x in WHITE]
    tube(me, [tree.stem(z) for z in zs], [tree.width(z) * (1.22 if z == 0 and level == 0 else 1) if z < STEM else 0 for z in zs], sides, [dim(z) for z in zs], (.4 if level == 0 else 0))
    limbs = tree.limbs if level < 2 or bare else sorted(tree.limbs, key=lambda l: l['pts'][0].z)[:9]
    for l in limbs:
        whole = (level == 0 or (level == 1 and not bare)) and not l['inner']; p, r = (l['pts'], l['r']) if whole else (l['pts'][::2], l['r'][::2])
        if bare and level == 2: p = [p[0], p[1] + (p[1] - p[0]) * .22]; r = [r[0] * 1.2, 0]   # (from afar, one spike for limb and twigs)
        tube(me, p, r, 3, [mix(dim(q.z), TWIG, .55 * k / (len(p) - 1) if bare else 0) for k, q in enumerate(p)])
        if bare:
            for a, b, w in l['twigs'][:[6 - l['inner'], 0 if l['inner'] else 2, 0][level]]: tube(me, [a, b], [w * (1 + .6 * level), 0], 3, [TWIG] * 2)
    if level < 2: bark(me, tree, sides, 2 if bare and level else level)
    return me

def bark(me, tree, sides, level):
    """Dark marks across the bark, a brow under each low limb, and curls of loose bark. Each lies on one flat side of the
    trunk, so it can't cut through; below FORK the game stretches it to about twice as tall."""
    r = random.Random(7); step = 2 * math.pi / sides
    corner = lambda i, z: Vector((-math.cos(i * step), math.sin(i * step), 0)) * tree.width(z)
    def on(i, u, z, up=1.012): p = tree.stem(z) + corner(i, z).lerp(corner(i + 1, z), u) * up; p.z = z; return p
    def facing(i): return (corner(i, .2) + corner(i + 1, .2)).normalized()
    def mark(i, z, u, v, tall, c=MARK, brow=0):
        """A thin dash round the corner between two flat sides, from u along one to v along the next; a brow's ends hang."""
        h = tall * (1 if z < FORK else 1.8); a, b = on(i, u, z - h * brow), on(i + 1, v, z - h * brow)
        q = [me.put(p, n, c) for p, n in ((a, facing(i)), (on(i, 1, z - h, 1.02), facing(i) + facing(i + 1)), (on(i, 1, z + h, 1.02), facing(i) + facing(i + 1)), (b, facing(i + 1)))]; me.face(*q[:3]); me.face(*q[1:])
    n = [33, 13, 2][level]; big = [1, 1.5, 2.2][level]
    for k in range(n):
        z = .05 + (k + r.uniform(.1, .9)) / n * .93; i = (k * 3 + k // sides) % sides; mark(i, z, r.uniform(.05, .55), r.uniform(.45, .95), r.uniform(.0022, .0046) * big, mix(MARK, WHITE, r.uniform(0, .30)))
    if level: return
    for l in tree.limbs[:7]:                                               # brows
        z = l['pts'][0].z - .012; i = min(range(sides), key=lambda i: -facing(i).dot(turned(l['az']))); mark(i - 1 if (i + (l['az'] > 0)) % 2 else i, z, .1, .9, .0065, MARK, 1.6)
    for k, z in enumerate((.17, .29, .41)):                                # curls: a flap standing off the trunk, tan inside, over a dark tear
        i = (k * 3 + 1) % sides; mark(i, z - .003, .1, .7, .007); q = [on(i, .05, z), on(i, .95, z + .004), on(i, .85, z + .013, 1.75), on(i, .1, z + .011, 1.6)]
        for flip in (1, -1):
            f = [me.put(p, facing(i) * flip + Vector((0, 0, .3 * flip)), CURL if flip > 0 else WHITE) for p in q]; me.tri += [f[0], f[1], f[2], f[0], f[2], f[3]] if flip > 0 else [f[0], f[2], f[1], f[0], f[3], f[2]]

bpy.ops.wm.read_factory_settings(use_empty=True)
kinds, report = [], []
for v, seed in enumerate(SEEDS):
    tree = Tree(seed); verts, faces = dense(tree); bvh = BVHTree.FromPolygons(verts, faces)
    crowns = [leaves(tree, bvh, k) for k in range(3)]; woods = [wood(tree, k) for k in range(3)]; bares = [wood(tree, k, True) for k in range(3)]
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]
    stem = [(FORK, .86), (.86, 1.12), (1.12, STEM - .02)]; seg = lambda a, b, r0, r1: [*g(a), *g(b), round(r0, 4), round(r1, 4)]
    limbs = [seg(tree.stem(a), tree.stem(b), tree.width(a), tree.width(b)) for a, b in stem]
    for l in tree.limbs: limbs += [seg(l['pts'][k], l['pts'][k + 1], l['r'][k], l['r'][k + 1]) for k in (0, 1)]
    twigs = [seg(a, b, w, w * .3) for l in tree.limbs for a, b, w in l['twigs']]
    kinds.append(dict(crown=[m.pack(GAIN) for m in crowns], wood=[m.pack() for m in woods], bare=[m.pack() for m in bares], limbs=limbs, twigs=twigs))
    report.append([[len(m.tri) // 3 for m in ms] for ms in (crowns, woods, bares)])
    me = bpy.data.meshes.new(f'paperbirch-{v}'); me.from_pydata([p[:] for p in verts], [], faces); me.shade_smooth(); ob = bpy.data.objects.new(f'paperbirch-{v}', me); ob.location.x = v * 1.2; bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/paperbirch-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/paperbirch-studio/build.py. Two trees: crown, wood and winter wood, each close, play zoom, distant\n// ([xyz/10000, normal/100, colour/250, triangles]); then the limbs and twigs climbers and birds use ([from, to, r0, r1]).\n')
    fh.write('export default ' + json.dumps(dict(height=H, fork=FORK, gain=GAIN, kinds=kinds), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'paperbirch.blend'))
print('BIRCH crown, wood, bare [close, play, distant]:', report, os.path.getsize(path))
