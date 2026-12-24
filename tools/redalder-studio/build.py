# Red alder, after the approved mock (mock-side.jpg, mock-prompt.md): a rounded dome of separate leafy masses,
# each on the end of its own limb, on one grey trunk with lichen patches. Leaves, limbs and winter twigs come from
# one skeleton, so the tree keeps its limbs when the leaves fall. Light and colour are baked from a dense master.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/redalder-studio/build.py -- tools/redalder-studio/master
# Writes js/render3d/geometry/redalder-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, TRUNK_R, FORK = 1.6, .045, .60     # height, trunkR (both as in tree-shapes.js), lowest limb. The game stretches all
STRETCH = 2.2                         # below FORK about this much for the species' real height (liftTree in trees.js)
# Leafy masses by tier: height, distance from the stem, how many, size
TIERS = [(.780, .215, 4, .160), (.925, .258, 4, .180), (1.10, .245, 4, .182), (1.27, .180, 3, .178), (1.415, .098, 2, .178)]
# Leaf colour multiples, deep cool shade to warm sunlit top; stored as shares of GAIN (see crownTint).
GAIN = [1.04, 1.05, .88]
SHADE, BODY, TIP = [.29, .41, .46], [.64, .76, .68], GAIN
GREY, LICHEN, MARK = [.84, .85, .87], [1.38, 1.39, 1.34], [.40, .39, .39]   # (multiples of the bark colour)

def clamp(x): return min(1, max(0, x))
def ramp(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def turned(a, z=0): return Vector((math.cos(a), math.sin(a), z))

class Tree:
    def __init__(self, seed):
        r = self.r = random.Random(seed); self.bend = r.random() * 6.28; self.masses = []; a = r.random() * 6.28
        for k, (z, d, n, s) in enumerate(TIERS):
            a += math.pi / n + r.uniform(-.2, .2)                          # (each tier sits over the gaps of the one below)
            for j in range(n):
                az = a + (j + r.uniform(-.13, .13)) / n * 2 * math.pi; far = d * r.uniform(.88, 1.12)
                c = self.stem(z) + turned(az) * far + Vector((0, 0, r.uniform(-.045, .045) * (1 if k < 4 else .3)))
                self.masses.append(Mass(c, az, s * r.uniform(.90, 1.12), .52 * far / .26, r.random() * 6.28, (j * 3 + k * 2) % n + k * .1))
        top = max(m.at(0, 0).z for m in self.masses)
        for m in self.masses: m.c.z += (H - .004 - top) * ramp(.8, 1.4, m.c.z)   # (exactly as tall as the species)
        self.limbs = [self.limb(m) for m in self.masses]
    def stem(self, z):                                                     # straight to the first limb, then a slight wander
        t = clamp((z - FORK) / (H - FORK)); return turned(self.bend + 1.6 * t) * (.030 * t) + Vector((0, 0, z))
    def width(self, z): return TRUNK_R * (1 - .42 * z / FORK) if z < FORK else TRUNK_R * .58 * (1 - .80 * (z - FORK) / (1.38 - FORK))
    def limb(self, m):
        foot = m.c - m.axis * m.s * .02; reach = math.hypot(foot.x, foot.y)
        z = min(1.30, max(FORK + self.r.uniform(0, .09), foot.z - .10 - .42 * reach)); a = self.stem(z)
        b = a.lerp(foot, .5) - Vector((0, 0, .10 * reach)); r0 = min(self.width(z) * .72, .010 + .05 * m.s)   # (rises, then levels out)
        twigs = []
        for k in range(5):
            th = k * 2.4 + m.turn; q = .30 + .16 * k; tip = foot.lerp(m.at(th, q), .96); at = b.lerp(foot, .15 + .2 * k); twigs.append((at, tip, r0 * .34))
        for k in range(4): p, q, r = twigs[k + 1]; mid = p.lerp(q, .5); d = q - p; twigs.append((mid, mid + d * .42 + d.cross(m.axis) * (.38 if k % 2 else -.38), r * .7))
        return dict(pts=[a, b, foot], r=[r0, r0 * .72, r0 * .42], twigs=twigs, mass=m)

LOBES = 9
class Mass:
    """A soft, slightly flattened mound on the end of a limb, its rim cut into a few leaf-pointed lobes."""
    def __init__(self, c, az, s, tilt, turn, rank):
        self.c, self.s, self.turn, self.rank = c, s, turn, rank
        self.axis = (Vector((0, 0, 1)) + turned(az) * tilt).normalized(); self.side = self.axis.cross(turned(az)).normalized(); self.out = self.side.cross(self.axis)
    def at(self, th, q, cut=None):
        """th runs round, q from the crest (0) to the rim (1). cut: 1 a leaf's tip, 0 the notch between two."""
        f = .5 + .5 * math.cos(LOBES * th) if cut is None else cut
        lump = 1 + .10 * math.sin(2 * th + self.turn) + .05 * math.sin(3 * th - self.turn)
        d = q * self.s * lump * (1 + q ** 3 * (.17 * f - .07)); up = .62 * (1 - q ** 2.4) - .13 * f * q ** 6 + .035 * math.sin(3 * th + 5 * q + self.turn) * q * (1 - q) * 4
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
    def put(self, p, n, c): p.z = max(p.z, FORK + .002); return super().put(p, n, c)   # (no leaf below the first limb, where liftTree starts the stretch)

def leaves(tree, bvh, level):
    me = Leaves(); two = 2 * math.pi
    def tint(p, n, tip=0):
        w = sky(bvh, p, n) * (.55 + .45 * clamp(n.z)); hi = ramp(.70, 1.52, p.z)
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
        # A cap of leaves over a wider, lower skirt of them, each with its own lobes, so a mass reads as layered foliage.
        if level == 1:
            for n, q, up, off in ((4, .74, .10, .3), (5, 1.04, -.06, .93)):
                hub = crest if up > 0 else top(0, 0, None, -.16); rim = [top((k / (2 * n)) * two + off, q, 1 - k % 2, up - .05 * (1 - k % 2), 1 - k % 2, 1.06 - .09 * (k % 2), 1 if up > 0 else .84) for k in range(2 * n)]
                for k in range(2 * n): me.face(hub, rim[k], rim[(k + 1) % (2 * n)], heart)
            if m not in tree.masses[-2:]:                                  # (closed below from tip to tip, but for the topmost two: Fast graphics shows this model at eye level)
                tips = [low(me.pos[i].copy(), 1.5) for i in rim[::2]]
                for k in (1, 2, 3): me.face(tips[0], tips[k], tips[k + 1], heart)
            continue
        def lobed(n, q, up, off, lit=1):                                          # (three points to a lobe: a notch, then a blunt leaf end)
            out = []
            for k in range(n):
                for at, cut, w in ((0, 0, .97), (.30, .8, 1.06), (.70, .8, 1.06)): out.append(top((k + at) / n * two + off, q, cut, up - .055 * cut, cut, w, lit))
            return out
        a = [top((k + .5) / 6 * two, .40, None, .04) for k in range(6)]; cap = lobed(6, .72, .13, m.turn)
        for k in range(6): me.face(crest, a[k], a[(k + 1) % 6], heart)
        me.between(a, cap, heart, m)
        b = [top(k / 6 * two, .58, None, -.02, 0, 1, .66) for k in range(6)]; rim = lobed(8, 1.02, 0, m.turn + 1.3, .88); me.between(b, rim, heart, m)
        back = [low(me.pos[i].copy(), 1.6) for k, i in enumerate(rim) if k % 3]; foot = low(m.below(0, 0), 1.35)
        for k in range(len(back)): me.face(foot, back[k], back[(k + 1) % len(back)], heart)
    # a dark heart inside, so the gaps between the masses are shade, not sky
    n, zs = (4, (1.05,)) if level else (8, (.84, 1.04, 1.26)); rings = []
    def core(p): return me.put(p, turned(math.atan2(p.y, p.x), .3), [x * (.62 + .30 * ramp(.8, 1.4, p.z)) for x in SHADE])
    for i, z in enumerate(zs): rings.append([core(tree.stem(z) + turned((k + .5 * i) / n * two) * (.135 if z < 1.2 else .10)) for k in range(n)])
    ends = [core(tree.stem(zs[0] - (.22 if level == 1 else .10))), core(tree.stem(zs[-1] + (.28 if level == 1 else .13)))]; mid = tree.stem(1.05)
    for k in range(n): me.face(ends[0], rings[0][k], rings[0][(k + 1) % n], mid); me.face(ends[1], rings[-1][k], rings[-1][(k + 1) % n], mid)
    for lo, hi in zip(rings, rings[1:]):
        for k in range(n): me.face(lo[k], lo[(k + 1) % n], hi[k], mid); me.face(lo[(k + 1) % n], hi[k], hi[(k + 1) % n], mid)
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
    """The trunk and its leader as one tapering stem, the limbs, and in winter the twigs."""
    me = Mesh(); sides = ([8, 6, 4] if not bare else [8, 5, 3])[level]
    zs = [0, .02, .06, .30, FORK, .86, 1.12, 1.38] if level == 0 else [0, .04, FORK, .95, 1.38] if level == 1 else [0, FORK, 1.38]
    dim = lambda z: [x * (1 - .16 * ramp(FORK, 1.3, z)) for x in GREY]
    tube(me, [tree.stem(z) for z in zs], [tree.width(z) * ((1.42 if level == 0 else 1.25) if z == 0 and level < 2 else 1.13 if z == .02 else 1.04) if z < 1.38 else 0 for z in zs], sides, [dim(z) for z in zs], 1 if level == 0 else 0)
    limbs = tree.limbs if level < 2 or bare else sorted(tree.limbs, key=lambda l: l['pts'][0].z)[:9]
    for l in limbs:
        whole = level == 0 or (level == 1 and not bare); p, r = (l['pts'], l['r']) if whole else (l['pts'][::2], l['r'][::2])
        if bare and level == 2: p = [p[0], p[1] + (p[1] - p[0]) * .22]; r = [r[0] * 1.2, 0]   # (from afar, one spike for limb and twigs)
        tube(me, p, r, 4 if level == 0 else 3, [dim(q.z) for q in p])
        if bare:
            for a, b, w in l['twigs'][:[9, 3, 1][level]] if level < 2 or l['mass'].rank < 2.5 else []: tube(me, [a, b], [w * (1 + .5 * level), 0], 3, [[x * .86 for x in dim(a.z)]] * 2)
    if level == 0: bark(me, tree)
    return me

def bark(me, tree):
    """Soft-edged white lichen and a few dark marks, laid just proud of the trunk."""
    r = random.Random(5); a = tree.bend
    def on(a, z, up=1.05): p = turned(a) * tree.width(z) * 1.04 * up; p.z = z; return p
    for z, wide, tall in ((.085, .95, .050), (.20, .80, .040), (.30, .95, .052), (.43, .80, .038), (.53, .85, .034)):
        a += 2.3; cols = []                                                # (narrow columns, so no patch cuts through the round of the trunk)
        for k in range(5): d = (k / 4 * 2 - 1) * wide; h = tall * (.45 + .55 * (1 - (d / wide) ** 2)) * r.uniform(.65, 1.2); y = z + r.uniform(-.007, .007); cols.append([me.put(on(a + d, max(.05, y + e)), turned(a + d), mix(GREY, LICHEN, .9)) for e in (h, -h)])
        for p, q in zip(cols, cols[1:]):
            me.face(p[0], p[1], q[0]); me.face(p[1], q[1], q[0])
    for k in range(5):
        z = .13 + k * .085; b = a + 1.1 + k * 2.0; me.face(*[me.put(on(b + d, z + e), turned(b), MARK) for d, e in ((-.34, 0), (.34, .001), (0, .0055))])

bpy.ops.wm.read_factory_settings(use_empty=True)
kinds, report = [], []
for v, seed in enumerate((11, 29)):
    tree = Tree(seed); verts, faces = dense(tree); bvh = BVHTree.FromPolygons(verts, faces)
    crowns = [leaves(tree, bvh, k) for k in range(3)]; woods = [wood(tree, k) for k in range(3)]; bares = [wood(tree, k, True) for k in range(3)]
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]
    stem = [(FORK, .86), (.86, 1.12), (1.12, 1.36)]; seg = lambda a, b, r0, r1: [*g(a), *g(b), round(r0, 4), round(r1, 4)]
    limbs = [seg(tree.stem(a), tree.stem(b), tree.width(a), tree.width(b)) for a, b in stem]
    for l in tree.limbs: limbs += [seg(l['pts'][k], l['pts'][k + 1], l['r'][k], l['r'][k + 1]) for k in (0, 1)]
    twigs = [seg(a, b, w, w * .3) for l in tree.limbs for a, b, w in l['twigs']]
    kinds.append(dict(crown=[m.pack(GAIN) for m in crowns], wood=[m.pack() for m in woods], bare=[m.pack() for m in bares], limbs=limbs, twigs=twigs))
    report.append([[len(m.tri) // 3 for m in ms] for ms in (crowns, woods, bares)])
    me = bpy.data.meshes.new(f'redalder-{v}'); me.from_pydata([p[:] for p in verts], [], faces); me.shade_smooth(); ob = bpy.data.objects.new(f'redalder-{v}', me); ob.location.x = v * 1.2; bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/redalder-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/redalder-studio/build.py. Two trees: crown, wood and winter wood, each close, play zoom, distant\n// ([xyz/10000, normal/100, colour/250, triangles]); then the limbs and twigs climbers and birds use ([from, to, r0, r1]).\n')
    fh.write('export default ' + json.dumps(dict(height=H, fork=FORK, gain=GAIN, kinds=kinds), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'redalder.blend'))
print('ALDER crown, wood, bare [close, play, distant]:', report, os.path.getsize(path))
