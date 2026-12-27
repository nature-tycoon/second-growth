# Red elderberry, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: a few thick, grey-brown
# stems from spread feet, uneven and lopsided, each forking once and arching over, under big, coarse, feather-shaped leaves in
# opposite pairs. A cone of flowers or berries stands on every branch tip (botanical.js 'cone'). Winter is the same wood, bare.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/elderberry-studio/build.py -- tools/elderberry-studio/master
# Writes js/render3d/geometry/redelder-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LEAF = [.364, .570, .329]              # the leaf colour the game draws in summer (flora.js leafColor), which colours here multiply
WOOD = [x / l for x, l in zip((.40, .35, .28), LEAF)]   # grey-brown bark as a share of it
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))
def flat(v): v = Vector((v.x, v.y, 0)); return v.normalized() if v.length > 1e-5 else Vector((1, 0, 0))

class Limb:
    """A stem or a branch: one bend, thinning to its end."""
    def __init__(self, a, mid, b, r0, r1): self.a, self.mid, self.b, self.r0, self.r1 = a, mid, b, r0, r1
    def at(self, t): return self.a * (1 - t) ** 2 + self.mid * 2 * t * (1 - t) + self.b * t * t
    def way(self, t): return ((self.mid - self.a) * (1 - t) + (self.b - self.mid) * t).normalized()
    def on(self, t, cuts):              # the same place on a lighter level's straight pieces
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def r(self, t): return self.r0 + (self.r1 - self.r0) * t

# each stem: azimuth of its foot (turns), how far out it stands, which way it leans (turns), how far and how high its fork is, thickness;
# then its branches: which way (turns), how far out from the fork, how high the tip stands
STEMS = [
    [(.08, .060, .06, .085, .27, .0190, [(.98, .150, .47), (.16, .110, .56)] ), (.30, .085, .33, .070, .24, .0165, [(.24, .110, .44), (.42, .165, .39), (.36, .050, .53)]),
     (.52, .070, .56, .120, .22, .0180, [(.50, .175, .36), (.64, .120, .45), (.58, .070, .54)]), (.74, .095, .77, .075, .20, .0150, [(.72, .150, .33), (.86, .130, .41)]),
     (.62, .015, .85, .035, .33, .0200, [(.80, .070, .59), (.10, .080, .51), (.45, .060, .60)])],
    [(.18, .075, .20, .110, .25, .0185, [(.12, .165, .40), (.28, .130, .50), (.20, .060, .57)]), (.45, .060, .47, .080, .29, .0190, [(.40, .120, .57), (.55, .150, .47)]),
     (.66, .095, .70, .080, .21, .0160, [(.62, .160, .36), (.78, .120, .43), (.70, .055, .50)]), (.93, .085, .95, .105, .23, .0165, [(.88, .150, .38), (.02, .140, .44)]),
     (.30, .015, .05, .030, .34, .0200, [(.92, .075, .60), (.25, .060, .55), (.58, .075, .52)])],
]

def leaf(foot, d, up, L, pairs, tone, r):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=L * r.uniform(.94, 1.06), pairs=pairs, tone=tone * r.uniform(.90, 1.10), droop=r.uniform(.42, .60))

def plant(v):
    """Stems, branches (their stem, the limb), leaves (rank 0 matters most), and the branch tips, where flowers and berries stand."""
    r = random.Random(11 + v); stems, branches, leaves, spots = [], [], [], []
    for k, (turn, out, lean, reach, high, thick, tops) in enumerate(STEMS[v]):
        foot = polar(turn * 6.283) * out; fork = foot + polar(lean * 6.283) * reach + UP * high
        stems.append(Limb(foot, foot.lerp(fork, .5) + polar(lean * 6.283) * -.018 + UP * .035, fork, thick, thick * .66))
        for b, (way, far, top) in enumerate(tops):
            w = polar(way * 6.283); tip = Vector((fork.x, fork.y, top)) + w * far
            limb = Limb(fork, fork + w * far * .42 + UP * (top - high) * .72, tip, thick * .60, .0062); branches.append((k, limb)); n = len(branches)
            side = w.cross(UP); out_ = flat(tip); edge = min(1, Vector((tip.x, tip.y, 0)).length / .22)
            for s in (1, -1):           # the pair just under the cone, spread wide and arching over
                leaves.append(dict(f=leaf(limb.at(.94), side * s + w * .45 + out_ * .25 + UP * (.42 if s > 0 else .20), UP + out_ * .45 * edge, .235, 3, 1.04, r), of=n - 1, t=.94, rank=0))
            for s in (1, -1):           # a quarter turn lower down: the outer one long and hanging, the inner one short
                inner = s < 0; d = w * s + side * r.uniform(-.45, .45) + UP * (.30 if inner else -.05)
                if inner and edge < .5 and n % 2: continue
                leaves.append(dict(f=leaf(limb.at(.60), d, UP + out_ * (.3 if inner else .8), .20 if inner else .262, 2 if inner else 3, .86 if inner else .92, r), of=n - 1, t=.60, rank=2 if inner else 1))
            spots.append(tip)
        w = polar(lean * 6.283 + (1.2 if k % 2 else -1.2)); leaves.append(dict(f=leaf(fork - UP * .02, w + UP * .05, UP + w * .6, .22, 2, .78, r), of=-1, t=0, rank=3))
    return stems, branches, leaves, spots

def rib(f, u): return f['foot'] + f['d'] * f['L'] * u + f['n'] * f['L'] * (.16 * u - f['droop'] * u * u)
def leaflets(f):                        # (foot, way, across, length) down the rib: opposite pairs, longest in the middle, and one at the end
    out = []
    for j in range(f['pairs']):
        u = (.26 + .24 * j) if f['pairs'] == 3 else (.32 + .30 * j); ahead = .55 + .28 * j
        for s in (-1, 1):
            w = (f['s'] * s + f['d'] * ahead - f['n'] * (.16 + f['droop'] * u * .8)).normalized(); out.append((u, w, (f['d'] - w * f['d'].dot(w)).normalized() * -s, f['L'] * (.44, .50, .44)[j]))
    w = (rib(f, 1) - rib(f, .80)).normalized(); out.append((.76, w, f['s'], f['L'] * .50)); return out

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p.copy()); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                    # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        if d.dot(n) <= 0: continue
        w = d.z * .6 + .4; all_ += w
        if tree.ray_cast(p + n * .012 + d * .006, d, .45)[0] is None: seen += w
    return seen / all_ if all_ else 0

def face(f, p, turn=Vector()):          # which way the crown faces there: up on top, outward down its sides (light and snow follow it)
    far = Vector((p.x, p.y, 0)).length; up = .46 + .46 * ramp(.20, .50, p.z) * (1 - .30 * ramp(.15, .45, far))
    side = (flat(p) if far > 1e-5 else Vector()) + turn * .55 + f['d'] * .2; side.z = 0
    return (side.normalized() if side.length > 1e-5 else Vector((1, 0, 0))) * math.sqrt(1 - up * up) + UP * up
def shade(f, u, light):                 # deep and cool at the rib and in the shade, fresh toward the points
    k = f['tone'] * (.36 + .78 * light) * (.70 + .42 * u); return [x * k for x in mix([.80, .88, .80], [1.14, 1.06, .78], light * .6 + u * .4)]
def bark(t, light, bare):               # leafy: WOOD as a share of the leaf colour. Bare: of the game's STEM colour
    k = .55 + .55 * light; return [x * k for x in (mix([.86, .84, .84], [1.12, 1.08, 1.02], t) if bare else [c * (.82 + .30 * t) for c in WOOD])]

def tube(M, limb, cuts, sides, fat, light, bare, point, base):
    rows = []
    for n, t in enumerate(cuts):
        T, p = limb.way(t), limb.at(t); S = T.cross(UP); S = S.normalized() if S.length > .05 else Vector((1, 0, 0)); U = S.cross(T); l = light(p, UP); g = base + (1 - base) * t if base else t * .5
        if point and n == len(cuts) - 1: rows.append([M.v(p, T + UP * .2, bark(g, l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * limb.r(t) * fat, S * math.cos(a) + U * math.sin(a) + UP * .15, [x * (1.12 if math.sin(a) > .2 else .86) for x in bark(g, l, bare)]) for a in [2 * math.pi * (i + .25) / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)

FAT, THICK = (1, 1.15, 1.35, 1.8), (1, 1.4, 1.8, 2.3)   # in leaf, and bare: thicker as the camera leaves, or it is thinner than a pixel
STEMCUT, TOPCUT = [(0, .5, 1), (0, 1), (0, 1), (0, 1)], [(0, .5, 1), (0, 1), (0, 1), (0, 1)]
def wood(M, pl, level, light, bare):
    stems, branches = pl[:2]; fat = (THICK if bare else FAT)[level]; far = level == 3 or level == 2 and not bare
    for k, s in enumerate(stems): tube(M, s, STEMCUT[level] if not bare or k < 4 else (0, 1), 3, fat, light, bare, far and not bare, 0)
    if level == 0 or bare and level < 3 or level == 1:
        for k, b in branches: tube(M, b, TOPCUT[0 if bare and level < 2 else level], 3, fat, light, bare, True, .5)
    elif bare:
        for k, b in branches[::3]: tube(M, b, (0, 1), 3, fat, light, bare, True, .5)

def blade(M, f, level, light):
    """Close: every leaflet a folded blade of two triangles. Play zoom: one feathered shape, each leaflet a point of its edge. Farther: a folded kite."""
    ls = leaflets(f); a, b = light(rib(f, .3), f['n']), light(rib(f, .9), f['n']); lit = lambda u: a + (b - a) * min(1, u)
    if level == 0:
        for u, w, c, L in ls:
            p = rib(f, u); turn = w if u < .75 else Vector(); foot = M.v(p, face(f, p, turn), shade(f, .15, lit(u))); q = p + w * L; tip = M.v(q, face(f, q, turn), shade(f, 1, lit(u + .1)))
            for s in (-1, 1): e = p + w * L * .42 + c * L * .215 * s + f['n'] * L * .055; M.t(foot, M.v(e, face(f, e, turn + c * s * .5), shade(f, .72, lit(u))), tip, f['n'])
        side = f['s'] * .0042; M.t(M.v(f['foot'] - side, UP, [.62, .70, .62]), M.v(f['foot'] + side, UP, [.62, .70, .62]), M.v(rib(f, .78), UP, shade(f, .3, a)), UP)
    elif level == 1:
        for u, w, c, L in ls:
            if u < .75: at, end, q = rib(f, max(0, u - .17)), rib(f, u + .13), rib(f, u) + w * L; turn = w
            else: at, end, q, turn = rib(f, .62) - f['s'] * f['L'] * .13, rib(f, .62) + f['s'] * f['L'] * .13, rib(f, u) + w * L, Vector()
            k = .1 if u < .75 else .5
            M.t(M.v(at, face(f, at, turn), shade(f, k, lit(u))), M.v(end, face(f, end, turn), shade(f, k + .2, lit(u))), M.v(q, face(f, q, turn), shade(f, 1, lit(u + .1))), f['n'])
    else:
        tip = rib(f, 1.12)
        for s in (-1, 1): e = rib(f, .50) + f['s'] * f['L'] * .40 * s - f['n'] * f['L'] * .10; M.t(M.v(f['foot'], face(f, f['foot']), shade(f, .1, a)), M.v(e, face(f, e, f['s'] * s), shade(f, .7, a)), M.v(tip, face(f, tip), shade(f, 1, b)), f['n'])

def under(M, f, light, wide=1):         # its dull back, seen from below; the sun's shadow comes from it too
    k = .40 + .25 * light(rib(f, .6), f['n']); pts = [rib(f, .10), rib(f, .55) + f['s'] * f['L'] * .20 * wide, rib(f, .55) - f['s'] * f['L'] * .20 * wide, rib(f, .95)]
    q = [M.v(p - f['n'] * .012, f['d'] * .5 - UP * .4 + flat(p) * .3, [.95 * k, k, .95 * k]) for p in pts]; M.t(q[0], q[1], q[2], -f['n']); return M.t(q[1], q[3], q[2], -f['n']) if wide == 1 else None

def master(name, pl):                   # smooth wood, and every leaflet a long, pointed, toothed blade folded along its midrib
    M = Mesh(); full = lambda p, n: 1; stems, branches, leaves, _ = pl
    for s in stems: tube(M, s, [i / 12 for i in range(13)], 12, 1, full, False, False, 0)
    for k, b in branches: tube(M, b, [i / 12 for i in range(13)], 10, 1, full, False, False, .5)
    for f in (l['f'] for l in leaves):
        for u, w, c, L in leaflets(f):
            rows = []
            for i in range(25):
                t = i / 24; half = .19 * math.sin(math.pi * t ** .8) ** .85 * (.88 + .2 * ((t * 9) % 1)) if 0 < i < 24 else 0
                rows.append([M.v(rib(f, u) + w * L * t + c * L * half * q + f['n'] * L * (abs(q) * half * .4 - .10 * t * t), f['n'] - c * q * .3, shade(f, t, 1)) for q in (-1, -.5, 0, .5, 1)])
            for a, b in zip(rows, rows[1:]):
                for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

KEEP, GROW = (3, 1, 1), (1, 1.08, 1.16)   # the last rank of leaf each level keeps, and how much larger the ones left are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, branches, leaves, _ = pl
    if level < 3:
        wood(M, pl, level, light, False); n = 0
        for l in leaves:
            if l['rank'] > KEEP[level]: continue
            f = dict(l['f'], L=l['f']['L'] * GROW[level]); n += 1
            if level and l['of'] >= 0: b = branches[l['of']][1]; f['foot'] = f['foot'] + b.on(l['t'], TOPCUT[level]) - b.at(l['t'])
            blade(M, f, level, light)
            if level == 0 and l['rank'] < 3 or level == 1 and l['rank'] == 1 or level == 2 and l['rank'] == 1 and n % 3 == 0: under(M, f, light, 1 if level == 0 else 2.1)
        return M
    for g in range(3):                    # the whole valley in view: three pointed leafy roofs on their stems
        some = [b.b for i, (k, b) in enumerate(branches) if i % 3 == g]; az = g * 2.0944 + .4; d = polar(az); s = UP.cross(d)
        c = d * .12 + UP * sum(q.z for q in some) / len(some) * (.98, 1.16, .86)[g]; tone = (1.0, .92, .84)[g]
        top = M.v(c + UP * .03, UP, [tone * x for x in (1.0, 1.0, .82)])
        ring = [M.v(c + (d * math.cos(a) + s * math.sin(a)) * .36 - UP * (.17, .22, .13)[g], UP * .5 + d * math.cos(a) + s * math.sin(a) + d * .5, [tone * .62 * x for x in (.9, 1.0, .9)]) for a in (0, 2.09, 4.19)]
        for i in range(3): M.t(top, ring[i], ring[(i + 1) % 3], UP + d * .2)
        e = M.v(d * .08, d, [x * .8 for x in WOOD]); q = [M.v(d * .17 + s * w + UP * .27, d, [x * .8 for x in WOOD]) for w in (-.05, .05)]; M.t(e, *q, d)
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .45 + .55 * min(1, p.z / .25), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v in range(2):
    pl = plant(v); ob, tree = master(f'elderberry-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[3] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/redelder-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/elderberry-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then the branch tips where its flowers and berries stand [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'elderberry.blend'))
print('ELDERBERRY master, close, play, distant, far:', report, os.path.getsize(path))
