# Black cottonwood, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes Cole agreed: a tall, open,
# lopsided column of upright leafy plumes on steeply rising limbs, two or three crests at the top, a heavy grey trunk
# with deep dark furrows, and pale undersides. Leaves, limbs and winter twigs come from one skeleton, so the tree keeps
# its limbs when the leaves fall. Light and colour are baked from a dense master. (Pattern: tools/redalder-studio.)
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/cottonwood-studio/build.py -- tools/cottonwood-studio/master
# Writes js/render3d/geometry/cottonwood-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H, TRUNK_R, FORK = 2.35, .065, .56    # height, trunkR, lowest limb (trunkH): all as in tree-shapes.js. The game
CROTCH = 1.70                         # stretches all below FORK about 2 times (liftTree). CROTCH: where the leader forks
# Leaf colour multiples; stored as shares of GAIN (see crownTint), which has to reach the pale undersides.
GAIN = [1.75, 1.62, 1.70]
SHADE, BODY, TIP, SILVER = [.16, .25, .21], [.34, .48, .34], [.62, .71, .46], [1.75, 1.62, 1.70]
RIDGE, GROOVE, LIMB = [1.10, 1.11, 1.13], [.10, .10, .11], [1.02, 1.03, 1.05]   # (multiples of the bark colour)

def clamp(x): return min(1, max(0, x))
def ramp(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def turned(a, z=0): return Vector((math.cos(a), math.sin(a), z))

class Tree:
    """Eight limbs wound up the stem, each with a large plume at its end and most with a smaller one beside it, then the leader's crests."""
    def __init__(self, seed):
        r = self.r = random.Random(seed); self.bend = r.random() * 6.28; self.masses = []; self.limbs = []; a = r.random() * 6.28
        for k in range(8):
            z = .87 + .137 * k + r.uniform(-.03, .03); az = a + k * 2.3999 + r.uniform(-.25, .25)
            d = [.25, .305, .285, .31, .27, .255, .205, .17][k] * r.uniform(.92, 1.10); h = [.20, .235, .25, .24, .25, .225, .22, .20][k] * r.uniform(.93, 1.07)
            big = self.mass(z, az, d, h, .42, k * .1); self.limb(big)
            if k in (1, 2, 4, 5): self.limb(self.mass(z + (.17 if k % 2 else -.05) + r.uniform(-.02, .02), az + (1 if k % 2 else -1) * r.uniform(1.0, 1.25), d * .82, h * r.uniform(.62, .74), .34, 1 + k * .1), self.limbs[-1])
        for k, (top, d, h) in enumerate(((H - .004, .055, .235), (H - .17, .115, .185), (H - .33, .135, .165))):   # (uneven crests)
            m = self.mass(top - h, self.bend + 2.2 * k, d, h, .16, .05 + k * .3); m.c.z += top - m.at(0, 0).z; self.limb(m, None, True)
    def mass(self, z, az, d, h, tilt, rank):
        m = Mass(self.stem(z) + turned(az) * d, az, h, tilt, self.r.random() * 6.28, rank); self.masses.append(m); return m
    def stem(self, z):                                                     # straight to the first limb, then a slight wander
        t = clamp((z - FORK) / (H - FORK)); return turned(self.bend + 1.4 * t) * (.030 * t) + Vector((0, 0, z))
    def width(self, z): return TRUNK_R * (1 - .30 * z / FORK) if z < FORK else TRUNK_R * .70 * (1 - .66 * min(1, (z - FORK) / (CROTCH - FORK)))
    def limb(self, m, parent=None, crest=False):
        foot = m.c - m.axis * m.h * .22
        if parent: a = parent['pts'][1]; r0 = parent['r'][1] * .72
        else:
            z = CROTCH if crest else min(CROTCH - .04, max(FORK + .01 + .02 * len(self.limbs), foot.z - .02 - 1.05 * math.hypot(foot.x, foot.y)))
            a = self.stem(z); r0 = self.width(z) * (.85 if crest else .62)
        b = a.lerp(foot, .5) + (m.axis.cross(Vector((0, 0, 1))).cross(Vector((0, 0, 1))) * -.02 - Vector((0, 0, .06 * (foot - a).length)))
        twigs = []
        for k in range(5):
            th = k * 2.4 + m.turn; tip = foot.lerp(m.at(th, .10 + .15 * k), .97); twigs.append((b.lerp(foot, .35 + .16 * k), tip, r0 * .50))
        for k in range(4): p, q, r = twigs[k]; mid = p.lerp(q, .45); d = q - p; twigs.append((mid, mid + d * .42 + d.cross(m.axis) * (.34 if k % 2 else -.34) + Vector((0, 0, .02)), r * .7))
        self.limbs.append(dict(pts=[a, b, foot], r=[r0, r0 * .74, r0 * .46], twigs=twigs, mass=m, small=bool(parent)))

BULGE = ((.27, 4), (.62, 5), (.97, 6))                                      # (the distant plume, and where twigs end: where each ring of soft lobes swells, crest to rim, and how many)
class Mass:
    """An upright plume, like a slow cloud, taller than wide: overlapping lumps close and at play zoom, one lobed body from afar."""
    def __init__(self, c, az, h, tilt, turn, rank):
        self.c, self.h, self.w, self.turn, self.rank = c, h, h * .74, turn, rank
        self.axis = (Vector((0, 0, 1)) + turned(az) * tilt).normalized(); self.side = self.axis.cross(turned(az)).normalized(); self.out = self.side.cross(self.axis)
    def lobe(self, k): return self.turn + k * 1.9
    def at(self, th, v):
        """th runs round, v from the crest (0) to the scalloped rim (1)."""
        phi = v * 2.2; swell = sum(max(0, 1 - abs(v - b) / .24) * (.30 + .70 * (.5 + .5 * math.cos(n * (th - self.lobe(k))))) for k, (b, n) in enumerate(BULGE)) * ramp(0, .2, v)
        wide = math.sin(phi) ** .92 * (.74 + .44 * swell) * (1 + .06 * math.sin(th - self.turn)); up = math.cos(phi); up = up * (1 if up > 0 else .86) - .20 * swell * ramp(.72, 1, v)
        return self.c + (self.out * math.cos(th) + self.side * math.sin(th)) * wide * self.w + self.axis * up * self.h
    def lumps(self, few=False):
        """The plume as overlapping soft lumps, a little taller than wide, three low, two over them and one on top (few: one low, one on top): [centre, radius, low?]."""
        out = [(self.c + self.axis * (.36 if few else .52) * self.h, (.60 if few else .45) * self.h, False)]
        for n, up, far, r, turn in ((1, -.28, .14, .72, 2.6),) if few else ((2, .10, .27, .47, 0), (3, -.36, .34, .44, .6)):
            for k in range(n): a = self.turn + turn + k * 2 * math.pi / n; out.append((self.c + (self.out * math.cos(a) + self.side * math.sin(a)) * far * self.h + self.axis * (up + .07 * math.sin(a * 2 + self.turn)) * self.h, r * self.h * (1 + .10 * math.sin(3 * a + self.turn)), up < 0))
        return out
    def skin(self, lump, d):
        """The lump's surface in direction d."""
        return lump[0] + (d + self.axis * d.dot(self.axis) * .16) * lump[1]
    def below(self): return self.c - self.axis * self.h * .30
    def normal(self, th, v):
        p = self.at(th, v); e = .03; n = (self.at(th + e, v) - self.at(th - e, v)).cross(self.at(th, min(1, v + e)) - self.at(th, max(.001, v - e)))
        away = p - self.c; away = away.normalized() if v > .02 else self.axis; n = n.normalized() if n.length > 1e-9 else away
        if n.dot(away) < 0: n = -n
        return (n * .8 + away * .5 + Vector((p.x, p.y, .12)) * .8).normalized()

def lumpy(tree, few):
    """The dense master the light on the lumps is measured on."""
    verts, faces = [], []; NU, NV = 20, 12
    for m in tree.masses:
        for lump in m.lumps(few):
            base = len(verts)
            for j in range(NV + 1):
                for i in range(NU): t = max(.01, min(math.pi - .01, j / NV * math.pi)); verts.append(m.skin(lump, turned(i / NU * 2 * math.pi) * math.sin(t) + Vector((0, 0, math.cos(t)))))
            for j in range(NV):
                for i in range(NU): a, b = base + j * NU + i, base + j * NU + (i + 1) % NU; faces.append((a, a + NU, b + NU, b))
    return verts, faces

def dense(tree):
    verts, faces = [], []; NU, NV = 60, 16
    for m in tree.masses:
        base = len(verts)
        for j in range(NV + 1):
            for i in range(NU): verts.append(m.at(i / NU * 2 * math.pi, max(.001, j / NV)))
        for j in range(NV):
            for i in range(NU): a, b = base + j * NU + i, base + j * NU + (i + 1) % NU; faces.append((a, a + NU, b + NU, b))
        verts.append(m.below()); faces += [(len(verts) - 1, base + NV * NU + (i + 1) % NU, base + NV * NU + i) for i in range(NU)]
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
    def pack(self, gain=(1, 1, 1)):
        g = lambda v: (v[0], v[2], -v[1])
        return [[round(c * 10000) for p in self.pos for c in g(p)], [round(c * 100) for n in self.nor for c in g(n)], [round(min(1, x / k) * 250) if gain != (1, 1, 1) else round(x * 250) for c in self.col for x, k in zip(c, gain)], self.tri]

class Leaves(Mesh):
    def put(self, p, n, c): p.z = max(p.z, FORK + .002); return super().put(p, n, c)   # (no leaf below the first limb, where liftTree starts the stretch)

def leaves(tree, bvh, level):
    me = Leaves(); two = 2 * math.pi
    def tint(p, n, tip=0):
        w = sky(bvh, p, n) * (.55 + .45 * clamp(n.z)); hi = ramp(.80, 2.2, p.z)
        c = mix(SHADE, BODY, ramp(.02, .60, w)); return mix(c, TIP, clamp(ramp(.40, .95, w) * (.40 + .60 * hi) + .18 * tip * w))
    for m in sorted(tree.masses, key=lambda m: m.rank)[:14 if level == 2 else None]:
        big = 1.08 if level == 2 else 1.03 if level == 1 else 1; heart = m.c - m.axis * m.h * .05
        def top(th, v, tip=0, pale=0):
            p = m.c + (m.at(th, v) - m.c) * big; n = m.normal(th, v); return me.put(p, n, mix(tint(p, n, tip), SILVER, pale))
        def low(p, n, much): return me.put(p, n, [x * much * (.72 + .28 * sky(bvh, p, n)) for x in SILVER])
        if level == 2:                                                     # closed: it casts every tree's shadow
            crest = top(0, .001, 1); rim = [top((k + .5) / 7 * two + m.turn, .66, .4) for k in range(7)]; foot = low(m.c - m.axis * m.h * .72, -m.axis, .55)
            for k in range(7): me.face(crest, rim[k], rim[(k + 1) % 7], heart); me.face(foot, rim[k], rim[(k + 1) % 7], heart)
            continue
        # each lump is a dome of N sides, its hem drawn in to M points and closed only on the lowest ones, less whatever lies inside its neighbours
        lumps = m.lumps(level == 1); N, M = (5, 4) if level else (7, 4)
        for own, lump in enumerate(lumps):
            c, r, low3 = lump; tilt = (c - m.c + m.axis * m.h * 1.1).normalized(); u = tilt.cross(Vector((.31, .95, 0))).normalized(); w = tilt.cross(u)
            def spot(t, a, pale=0):
                n = tilt * math.cos(t) + (u * math.cos(a) + w * math.sin(a)) * math.sin(t); p = c + (m.skin(lump, n) - c) * (1.06 + .10 * math.sin(a * 3.1 + m.turn * 5 + own * 2) if t else 1.08)   # (uneven, or they read as balls)
                soft = (n * .62 + (p - m.c).normalized() * .60 + Vector((p.x, p.y, .1)) * .7).normalized(); near = min([1] + [((p - q).length - s) / (r * .5) for k, (q, s, _) in enumerate(lumps) if k != own])
                return me.put(p, soft, mix([x * (.58 + .42 * ramp(-.35, .8, near)) for x in tint(p + n * .004, soft, 1 if t < .5 else .3)], SILVER, pale))
            top, wide, hem = spot(0, 0), [spot(1.02, k / N * two) for k in range(N)], [spot(2.05, (k + .5) / M * two, .12 if low3 else 0) for k in range(M)]
            tris = [(top, wide[k], wide[(k + 1) % N]) for k in range(N)]; i = j = 0
            while i < N or j < M:                                           # (the two rings joined in order of angle)
                if i < N and (j >= M or (i + 1) / N <= (j + .5) / M): tris.append((wide[i], wide[(i + 1) % N], hem[j - 1])); i += 1
                else: tris.append((hem[j - 1], hem[j % M], wide[i % N])); j += 1
            if low3 and not level:                                          # (pale only on the faces that look down: its own corners, so none bleeds up the lump)
                pale = [me.put(me.pos[i].copy(), me.nor[i] * .4 - m.axis, SILVER) for i in hem]; tris += [(pale[0], pale[k], pale[k + 1]) for k in range(1, M - 1)]
            for t in tris:
                if not any(k != own and all((me.pos[i] - q).length < s * .92 for i in t) for k, (q, s, _) in enumerate(lumps)): me.face(*t, c)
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

def furrowed(me, tree, zs, ribs, each):
    """The trunk up to the first limb: broad flat ridges (each points wide) between deep dark furrows that wander a little. Returns the top ring."""
    n = ribs * (each + 1); r = random.Random(7); drift = [r.uniform(-.10, .10) for _ in range(ribs * 9)]; rows = []
    for j, z in enumerate(zs):
        ring = []
        for i in range(n):
            rib, k = divmod(i, each + 1); sunk = k == 0; fade = 1 - ramp(.34, FORK, z)     # (gone by the first limb, where the smooth stem carries on: no step)
            a = (rib + (k / (each + 1) if k else 0)) / ribs * 6.2832 + (drift[(rib + j * ribs) % len(drift)] * (1 if sunk else .5))
            flare = 1.34 if j == 0 else 1.12 if z < .08 else 1
            R = tree.width(z) * flare * ((1.02 - .29 * fade) if sunk else 1.02 + .03 * fade + (.10 if j == 0 and k == 1 else 0)); p = tree.stem(z) + turned(a) * R
            ring.append(me.put(p, turned(a, .05), mix(mix(RIDGE, GROOVE, fade if sunk else 0), LIMB, 1 - fade) if j else [x * (.55 if sunk else .8) for x in RIDGE]))
        rows.append(ring)
    axis = tree.stem(0)
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; mid = (me.pos[a[i]] + me.pos[b[j]]) / 2; c = Vector((0, 0, mid.z)); me.face(a[i], a[j], b[i], c); me.face(a[j], b[j], b[i], c)
    return rows[-1]

def wood(tree, level, bare=False):
    """The furrowed trunk and the smoother stem above it as one taper, the limbs, and in winter the twigs."""
    me = Mesh(); dim = lambda z: [x * (1 - .12 * ramp(FORK, 1.8, z)) for x in LIMB]
    if level == 0: furrowed(me, tree, [0, .045, .20, .38, FORK + .01], 5, 2); zs = [FORK, 1.0, 1.38, CROTCH]
    elif level == 1: furrowed(me, tree, [0, .05, FORK + .01], 5 if not bare else 4, 1); zs = [FORK, 1.15, CROTCH]
    else: zs = [0, FORK, CROTCH]
    tube(me, [tree.stem(z) for z in zs], [tree.width(z) * (1.2 if z == 0 else 1.02) for z in zs], [8, 5, 4 if not bare else 3][level], [dim(z) for z in zs])
    limbs = tree.limbs if level < 2 or bare else [l for l in tree.limbs if not l['small']]
    for l in limbs:
        whole = (level == 0 or level == 1 and not bare) and not (l['small'] and level); p, r = (l['pts'], l['r']) if whole else (l['pts'][::2], l['r'][::2])
        if bare and level == 2: p = [p[0], p[1] + (p[1] - p[0]) * .30]; r = [r[0] * 1.25, 0]   # (from afar, one spike for limb and twigs)
        tube(me, p, r, 4 if level == 0 and not l['small'] else 3, [dim(q.z) for q in p])
        if bare and level < 2:
            for a, b, w in l['twigs'][:[9 - l['small'], 3][level]]: tube(me, [a, b], [w * (1.1 + .7 * level), 0], 3, [[x * .80 for x in dim(a.z)]] * 2)
    if bare and level == 2:
        for l in tree.limbs[::3]: a, b, w = l['twigs'][1]; tube(me, [a, b], [w * 2.6, 0], 3, [[x * .80 for x in dim(a.z)]] * 2)
    return me

bpy.ops.wm.read_factory_settings(use_empty=True)
kinds, report = [], []
for v, seed in enumerate((11, 29)):
    tree = Tree(seed); verts, faces = dense(tree); bvh = BVHTree.FromPolygons(verts, faces); fine = [BVHTree.FromPolygons(*lumpy(tree, few)) for few in (False, True)]
    crowns = [leaves(tree, bvh if k == 2 else fine[k], k) for k in range(3)]; woods = [wood(tree, k) for k in range(3)]; bares = [wood(tree, k, True) for k in range(3)]
    g = lambda p: [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]
    stem = [(FORK, 1.0), (1.0, 1.38), (1.38, CROTCH)]; seg = lambda a, b, r0, r1: [*g(a), *g(b), round(r0, 4), round(r1, 4)]
    limbs = [seg(tree.stem(a), tree.stem(b), tree.width(a), tree.width(b)) for a, b in stem]
    for l in tree.limbs: limbs += [seg(l['pts'][k], l['pts'][k + 1], l['r'][k], l['r'][k + 1]) for k in (0, 1)]
    twigs = [seg(a, b, w, w * .3) for l in tree.limbs for a, b, w in l['twigs']]
    kinds.append(dict(crown=[m.pack(GAIN) for m in crowns], wood=[m.pack() for m in woods], bare=[m.pack() for m in bares], limbs=limbs, twigs=twigs))
    report.append([[len(m.tri) // 3 for m in ms] for ms in (crowns, woods, bares)])
    me = bpy.data.meshes.new(f'cottonwood-{v}'); me.from_pydata([p[:] for p in verts], [], faces); me.shade_smooth(); ob = bpy.data.objects.new(f'cottonwood-{v}', me); ob.location.x = v * 1.2; bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/cottonwood-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/cottonwood-studio/build.py. Two trees: crown, wood and winter wood, each close, play zoom, distant\n// ([xyz/10000, normal/100, colour/250, triangles]); then the limbs and twigs climbers and birds use ([from, to, r0, r1]).\n')
    fh.write('export default ' + json.dumps(dict(height=H, fork=FORK, gain=GAIN, kinds=kinds), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cottonwood.blend'))
print('COTTONWOOD crown, wood, bare [close, play, distant]:', report, os.path.getsize(path))
