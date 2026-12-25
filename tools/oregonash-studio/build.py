# Oregon ash, after the approved mock (mock-side.jpg, mock-prompt.md) and its fixes: an upright, uneven egg of leafy
# masses, big ones with smaller ones joined to them, their rims cut into pointed, feathered sprays (its compound leaves),
# on stout limbs that leave one straight trunk in opposite pairs and curve up like a candelabra. Leaves, limbs and winter
# twigs come from one skeleton, so the tree keeps its limbs when the leaves fall. Light and colour are baked from a dense master.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/oregonash-studio/build.py -- tools/oregonash-studio/master
# Writes js/render3d/geometry/oregonash-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, TRUNK_R, FORK = 1.8, .055, .52      # height, trunkR (both as in tree-shapes.js), lowest limb. The game stretches all
STEM = 1.56                            # below FORK about 1.5 times for the species' real height (liftTree in trees.js). STEM: the leader's tip
SEEDS = (11, 29)
# Pairs of limbs up the trunk: where they leave it, how far out and how high they end, the size of the mass there
PAIRS = [(.52, .28, .93, .205), (.66, .35, 1.12, .225), (.88, .31, 1.36, .220), (1.12, .20, 1.55, .190)]
# Leaf colour multiples, cool shade to warm sunlit top; stored as shares of GAIN (see crownTint).
GAIN = [1.06, 1.06, .84]
SHADE, BODY, TIP = [.38, .46, .43], [.71, .79, .62], GAIN
RIDGE, FURROW, TWIG = [1.52, 1.50, 1.46], [.62, .60, .59], [.98, .95, .92]   # (multiples of the bark colour)

def clamp(x): return min(1, max(0, x))
def ramp(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def turned(a, z=0): return Vector((math.cos(a), math.sin(a), z))

class Tree:
    """Each pair of limbs is set across the one below, as an ash's are; a limb carries a big mass at its end and most a smaller one part way."""
    def __init__(self, seed):
        r = self.r = random.Random(seed); self.bend = r.random() * 6.28; self.masses = []; self.mains = []; a = r.random() * 6.28
        for k, (z, reach, up, s) in enumerate(PAIRS):
            a += math.pi / 2 + r.uniform(-.28, .28)
            for side in (0, 1):
                az = a + math.pi * side + r.uniform(-.16, .16); long = r.uniform(.80, 1.16); z0 = z + side * .022; top = up + (.07 if (side + k) % 2 else -.07) + r.uniform(-.05, .05)
                p0 = self.stem(z0); d = turned(az); end = Vector((p0.x, p0.y, 0)) + d * reach * long + Vector((0, 0, top - .05))
                rise = end.z - z0; pts = [p0, p0 + d * reach * long * .50 + Vector((0, 0, rise * .22)), p0 + d * reach * long * .86 + Vector((0, 0, rise * .58)), end]   # (out, then up)
                r0 = self.width(z0) * (.62 if k < 2 else .56); main = dict(pts=pts, r=[r0, r0 * .78, r0 * .58, r0 * .40], az=az, limbs=[]); self.mains.append(main)
                big = Mass(end + Vector((0, 0, .05)), az, s * r.uniform(.90, 1.12), .16, r.random() * 6.28, k); self.masses.append(big); main['limbs'].append(self.branch(pts[2], big, r0 * .5))
                if k < 3:                                                  # the smaller one: beside the big one and lower, or above it nearer the trunk
                    turn = (1 if (side + k) % 2 else -1) * r.uniform(.62, .95); inner = (k + side) % 3 == 1
                    c = Vector((p0.x, p0.y, 0)) + turned(az + turn) * reach * long * (.60 if inner else 1.0) + Vector((0, 0, top + (.15 if inner else -.12) + r.uniform(-.04, .04)))
                    small = Mass(c, az + turn, s * r.uniform(.70, .90), .16, r.random() * 6.28, k + .5); self.masses.append(small); main['limbs'].append(self.branch(pts[1], small, r0 * .5))
        for d, z, s, q in ((.03, 1.70, .185, .1), (.13, 1.38, .19, 3.5), (.08, 1.10, .21, 3.6)):   # the crest, and two that fill the heart
            az = r.random() * 6.28; m = Mass(self.stem(z) + turned(az) * d, az, s, .15, r.random() * 6.28, q); self.masses.append(m); z0 = min(STEM - .10, z - .20); self.crown = getattr(self, 'crown', []) + [self.branch(self.stem(z0), m, self.width(z0) * .55)]
        top = max(m.at(0, 0).z for m in self.masses)
        for m in self.masses:                                              # (exactly as tall as the species)
            if m.c.z > 1.3: m.c.z += (H - .004 - top) * ramp(1.3, 1.65, m.c.z)
        self.limbs = [l for main in self.mains for l in main['limbs']] + self.crown
        for l in self.limbs: self.twigs(l)
    def stem(self, z):                                                     # straight to the first limb, then a slight wander
        t = clamp((z - FORK) / (H - FORK)); return turned(self.bend + 1.8 * t) * (.035 * t) + Vector((0, 0, z))
    def width(self, z): return TRUNK_R * (1 - .28 * z / FORK) if z < FORK else TRUNK_R * .72 * (1 - .82 * (z - FORK) / (STEM - FORK))
    def branch(self, a, m, r0): return dict(a=a.copy(), r0=max(.007, r0), mass=m)
    def twigs(self, l):
        """The branch to a mass, and its few thick twigs: opposite pairs, then one at the end, curving up."""
        m, a = l['mass'], l['a']; foot = m.c - m.axis * m.s * .05; b = a.lerp(foot, .55) + Vector((foot.x - a.x, foot.y - a.y, 0)) * .10; l['pts'] = [a, b, foot]; l['r'] = [l['r0'], l['r0'] * .74, l['r0'] * .52]; out = []
        for k in range(3):
            for s in (0, 1): th = m.turn + k * 1.6 + math.pi * s; out.append((b.lerp(foot, .45 + .28 * k), m.at(th, .74 - .14 * k, .5) + Vector((0, 0, m.s * .16)), l['r0'] * .52))
        out.append((foot, m.at(0, 0), l['r0'] * .42)); l['twigs'] = [out[6], out[0], out[1], out[2], out[3], out[4], out[5]]

LOBES = 6
class Mass:
    """A soft mound of leaves on the end of a branch, wider than tall, its rim cut into pointed sprays that spread and hardly droop."""
    def __init__(self, c, az, s, tilt, turn, rank):
        self.c, self.az, self.s, self.turn, self.rank = c, az, s, turn, rank
        self.axis = (Vector((0, 0, 1)) + turned(az) * tilt).normalized(); self.side = self.axis.cross(turned(az)).normalized(); self.out = self.side.cross(self.axis)
    def dome(self, th, phi, bump=0):
        """phi runs from the crest (0) past the widest place (90) to where the leaves tuck under; bump stands off the mound."""
        lump = 1 + .12 * math.sin(2 * th + self.turn) + .07 * math.sin(3 * th - self.turn); phi = math.radians(phi)
        return self.c + ((self.out * math.cos(th) * 1.10 + self.side * math.sin(th)) * math.sin(phi) * lump * (1 + bump) + self.axis * math.cos(phi) * (.98 + bump * .5)) * self.s
    def at(self, th, q, cut=None):
        """th runs round, q from the crest (0) to the rim (1). cut: 1 a spray's tip, 0 the notch between two."""
        f = .5 + .5 * math.cos(LOBES * th) if cut is None else cut; return self.dome(th, q * (84 + 25 * f), q ** 3 * (.29 * f - .12))
    def below(self, th, q): return self.c + (self.out * math.cos(th) + self.side * math.sin(th)) * q * self.s + self.axis * (-.40 + .22 * q * q) * self.s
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

# One spray round a rim, as (where, how far out): a notch, a leaflet, a nick, the long end leaflet, a nick, a leaflet.
FEATHER, PLAIN, POINT = [(0, 0), (.24, .74), (.37, .46), (.53, 1.12), (.68, .46), (.80, .74)], [(0, 0), (.30, .66), (.52, 1.10), (.74, .66)], [(0, 0), (.5, 1.05)]

def leaves(tree, bvh, level):
    me = Leaves(); two = 2 * math.pi
    def tint(p, n, tip=0):
        w = sky(bvh, p, n) * (.55 + .45 * clamp(n.z)); hi = ramp(.76, 1.70, p.z)
        c = mix(SHADE, BODY, ramp(.02, .62, w)); return mix(c, TIP, clamp(ramp(.42, .98, w) * (.45 + .55 * hi) + .24 * tip * w))
    order = sorted(tree.masses, key=lambda m: -m.s)
    for m in order[:14] if level == 2 else tree.masses:
        big = (1.30 if m in order[:6] else 1.18) if level == 2 else 1.05 if level == 1 else 1; heart = m.c + m.axis * m.s * .22
        def top(th, q, cut=None, up=0, tip=0, lit=1):
            p = m.c + (m.at(th, q, cut) - m.c) * big + m.axis * (up - .98 * (big - 1)) * m.s; n = m.normal(th, q); return me.put(p, n, [x * lit for x in tint(p, n, tip)])
        def low(p, dark=.62): return me.put(p, (p - heart).normalized() * .6 - m.axis * .6, [x * dark for x in mix(SHADE, BODY, .45 * sky(bvh, p, -m.axis))])
        def ring(n, shape, q, up, off, lit=1): return [top((k + at) / n * two + off, q, cut, up, min(1, cut) * .9, lit * (.80 if cut < .5 else 1)) for k in range(n) for at, cut in shape]
        crest = top(0, 0)
        if level == 2:                                                     # closed: it casts every tree's shadow
            rim = [top((k + .5) / 7 * two, .97, .62) for k in range(7)]; foot = low(m.below(0, 0) - m.axis * m.s * .08, 1.6)
            for k in range(7): me.face(crest, rim[k], rim[(k + 1) % 7], heart); me.face(foot, rim[k], rim[(k + 1) % 7], heart)
            continue
        if level == 1:                                                     # a mound, then five pointed sprays, closed below from tip to tip
            mid = [top((k + .5) / 4 * two + m.turn, .54, .5) for k in range(4)]; rim = ring(5, POINT, 1.0, 0, m.turn); tips = [low(me.pos[i].lerp(heart, .20), 1.5) for i in rim[1::2]]
            for k in range(4): me.face(crest, mid[k], mid[(k + 1) % 4], heart)
            me.between(mid, rim, heart, m)
            for k in (1, 2, 3): me.face(tips[0], tips[k], tips[k + 1], heart)
            continue
        # a cap of sprays over a wider skirt of feathered ones, so a mass reads as layered, compound leaves
        a = [top((k + .5) / 5 * two + m.turn, .38, .5, .03) for k in range(5)]; cap = ring(5, PLAIN, .70, .07, m.turn, 1.06)
        for k in range(5): me.face(crest, a[k], a[(k + 1) % 5], heart)
        me.between(a, cap, heart, m)
        b = [top(k / 5 * two + m.turn, .60, 0, -.12, 0, .60) for k in range(5)]; rim = ring(5 if m.s < .17 else 6, FEATHER, 1.02, 0, m.turn + .62, .84); me.between(b, rim, heart, m)
        back = [low(me.pos[i].lerp(heart, .32), 1.7) for k, i in enumerate(rim) if k % 3 == 0]; belly = low(m.below(0, 0), 1.3)
        for k in range(len(back)): me.face(belly, back[k], back[(k + 1) % len(back)], heart)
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

def trunk(me, tree, level):
    """One straight stem that carries on as the leader. Ridges cross it in a weave: corners are ridge and furrow by turns, and
    each flat side is folded along the line that joins its two ridges, so the ridges run together round open diamonds."""
    sides = [10, 6, 4][level]; low = [0, .09, .195, .30, .41, FORK] if level == 0 else [0, .17, .35, FORK] if level == 1 else [0, FORK]; zs = low + ([.80, 1.15, STEM] if level < 2 else [STEM]); rows = []
    for j, z in enumerate(zs):
        r = tree.width(z) * (1.22 if z == 0 and level < 2 else 1); p = tree.stem(z)
        if z == STEM: rows.append([me.put(p, Vector((0, 0, 1)), mix(FURROW, RIDGE, .6))] * sides); continue
        fade = 1 - ramp(FORK, 1.1, z); ring = []
        for i in range(sides):
            ridge = (i + j) % 2 == 0; k = 1 + fade * (.045 if ridge else -.055) if level == 0 else 1; c = mix(FURROW, RIDGE, .62 + fade * ([.38, .24, 0][level] if ridge else [-.62, -.34, -.1][level])); n = turned(i / sides * 2 * math.pi)
            ring.append(me.put(p + n * r * k, n, [x * (1 - .10 * ramp(FORK, 1.3, z)) for x in c]))
        rows.append(ring)
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(sides):
            q = (i + 1) % sides
            if b[i] == b[q]: me.face(a[i], a[q], b[i])
            elif (i + j) % 2 == 0: me.face(a[i], a[q], b[q]); me.face(a[i], b[q], b[i])
            else: me.face(a[i], a[q], b[i]); me.face(a[q], b[q], b[i])

def wood(tree, level, bare=False):
    """The trunk, the paired limbs, the branch to each mass, and in winter the twigs."""
    me = Mesh(); trunk(me, tree, level); dim = lambda z: 1 - .10 * ramp(FORK, 1.3, z)
    def heavy(p, n, i): return [x * dim(p.z) * (.68 + .26 * clamp(n.z * .5 + .5)) * (1 if i % 2 == 0 else .86) for x in RIDGE]
    def thin(p, n, i): return [x * dim(p.z) for x in TWIG]
    for l in tree.mains:
        p, r = l['pts'], l['r']
        if level == 1: p, r = [p[0], p[1], p[3]], [r[0], r[1], r[3] if bare else 0]
        if level == 2: p, r = [p[0], p[3]], [r[0] * 1.15, 0]
        if level == 0 and not bare: r = [*r[:3], 0]
        tube(me, p, r, 4 if level == 0 else 3, heavy)
    if level == 2 and not bare: return me
    for l in tree.limbs:
        p, r = l['pts'], l['r']
        if level == 2: p, r = [p[0], p[2] + (p[2] - p[0]) * .25], [r[0] * 1.2, 0]   # (from afar, one spike for branch and twigs)
        elif level == 1 or not bare: p, r = [p[0], l['twigs'][0][1] if bare else p[2]], [r[0], 0]
        tube(me, p, r, 3, heavy)
        if bare and level < 2:
            for a, b, w in l['twigs'][level:[7 if l['mass'].s > .185 else 6, 3][level]]: tube(me, [a, b], [w * (1 + .5 * level), 0], 3, thin)
    return me

bpy.ops.wm.read_factory_settings(use_empty=True)
kinds, report = [], []
for v, seed in enumerate(SEEDS):
    tree = Tree(seed); verts, faces = dense(tree); bvh = BVHTree.FromPolygons(verts, faces)
    crowns = [leaves(tree, bvh, k) for k in range(3)]; woods = [wood(tree, k) for k in range(3)]; bares = [wood(tree, k, True) for k in range(3)]
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]
    seg = lambda a, b, r0, r1: [*g(a), *g(b), round(r0, 4), round(r1, 4)]; up = [FORK, .80, 1.15, STEM - .02]
    limbs = [seg(tree.stem(a), tree.stem(b), tree.width(a), tree.width(b)) for a, b in zip(up, up[1:])]
    limbs += [seg(l['pts'][k], l['pts'][k + 1], l['r'][k], l['r'][k + 1]) for l in [*tree.mains, *tree.limbs] for k in range(len(l['pts']) - 1)]
    twigs = [seg(a, b, w, w * .3) for l in tree.limbs for a, b, w in l['twigs']]
    kinds.append(dict(crown=[m.pack(GAIN) for m in crowns], wood=[m.pack() for m in woods], bare=[m.pack() for m in bares], limbs=limbs, twigs=twigs))
    report.append([[len(m.tri) // 3 for m in ms] for ms in (crowns, woods, bares)])
    me = bpy.data.meshes.new(f'oregonash-{v}'); me.from_pydata([p[:] for p in verts], [], faces); me.shade_smooth(); ob = bpy.data.objects.new(f'oregonash-{v}', me); ob.location.x = v * 1.2; bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/oregonash-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/oregonash-studio/build.py. Two trees: crown, wood and winter wood, each close, play zoom, distant\n// ([xyz/10000, normal/100, colour/250, triangles]); then the limbs and twigs climbers and birds use ([from, to, r0, r1]).\n')
    fh.write('export default ' + json.dumps(dict(height=H, fork=FORK, gain=GAIN, kinds=kinds), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'oregonash.blend'))
print('ASH crown, wood, bare [close, play, distant]:', report, os.path.getsize(path))
