# Nootka rose, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: a low, wide, loose thicket of a
# dozen slim, uneven, thorny red-brown canes from a wide patch, leaning and crossing, with feathered leaves of five oval leaflets
# turn about along them. Flowers and hips sit on the cane tips and side shoots; a few hips stay on the bare winter canes, as part of them.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/rose-studio/build.py -- tools/rose-studio/master
# Writes js/render3d/geometry/nootkarose-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LEAF = [.380, .541, .332]              # the leaf colour the game draws in summer (flora.js leafColor), which colours here multiply
WOOD = [x / l for x, l in zip((.50, .25, .19), LEAF)]   # red-brown bark as a share of it
STEM = [.545, .345, .278]              # flora.js STEM.nootkarose, which the winter colours multiply
HIP = [x / s for x, s in zip((.92, .20, .12), STEM)]    # winter hips as a share of it
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))
def flat(v): v = Vector((v.x, v.y, 0)); return v.normalized() if v.length > 1e-5 else Vector((1, 0, 0))

class Limb:
    """A stem or a side branch: one bend, thinning to its end."""
    def __init__(self, a, mid, b, r0, r1): self.a, self.mid, self.b, self.r0, self.r1 = a, mid, b, r0, r1
    def at(self, t): return self.a * (1 - t) ** 2 + self.mid * 2 * t * (1 - t) + self.b * t * t
    def way(self, t): return ((self.mid - self.a) * (1 - t) + (self.b - self.mid) * t).normalized()
    def on(self, t, cuts):              # the same place on a lighter level's straight pieces
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def r(self, t): return self.r0 + (self.r1 - self.r0) * t

# each cane: azimuth of its foot (turns), how far out it stands, which way it leans (turns), how far out its tip is from its foot,
# the height it climbs toward, the height of its tip, thickness
CANES = [
    [(.03, .15, .06, .24, .44, .33, .0100), (.12, .08, .09, .17, .56, .45, .0110), (.20, .17, .24, .20, .34, .26, .0085), (.29, .10, .20, .19, .50, .40, .0100),
     (.38, .16, .41, .23, .47, .35, .0105), (.47, .05, .60, .13, .58, .47, .0115), (.55, .17, .52, .22, .33, .24, .0085), (.64, .11, .70, .20, .50, .39, .0100),
     (.73, .16, .71, .20, .30, .21, .0080), (.81, .09, .88, .20, .53, .42, .0110), (.91, .17, .93, .21, .38, .29, .0090), (.40, .03, .97, .10, .55, .44, .0105)],
    [(.07, .16, .10, .22, .36, .27, .0088), (.15, .06, .02, .16, .57, .46, .0112), (.24, .15, .21, .23, .47, .36, .0102), (.34, .09, .43, .18, .52, .42, .0105),
     (.43, .17, .46, .20, .30, .22, .0080), (.52, .12, .50, .25, .44, .32, .0100), (.62, .06, .67, .15, .57, .47, .0115), (.70, .17, .66, .21, .36, .27, .0090),
     (.79, .12, .83, .21, .48, .37, .0100), (.88, .16, .85, .18, .32, .24, .0082), (.97, .11, .94, .24, .46, .34, .0105), (.90, .02, .30, .11, .56, .45, .0108)],
]

def leaf(foot, d, up, L, tone, r):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=L * r.uniform(.90, 1.10), pairs=2, tone=tone * r.uniform(.88, 1.10), droop=r.uniform(.25, .50))

def plant(v):
    """Canes, leaves (rank 0 matters most), the points flowers and hips take (neighbours in the list stand apart), and short bare side shoots."""
    r = random.Random(31 + v); limbs, leaves, spots, sides, shoots = [], [], [], [], []
    for i, (turn, out, lean, reach, climb, top, thick) in enumerate(CANES[v]):
        foot = polar(turn * 6.283) * out; w = polar(lean * 6.283); tip = foot + w * reach + UP * top; n = 5 if top > .30 else 4
        c = Limb(foot, foot + w * reach * .26 + w.cross(UP) * (.055, -.045, .03, -.06)[i % 4] + UP * climb * .92, tip, thick, .0042); limbs.append(c); spots.append(tip + flat(tip) * .012 + UP * .012)
        for k in range(n):
            t = .30 + .66 * k / (n - 1); T = c.way(t); p = c.at(t); o = flat(p); side = T.cross(UP); side = side.normalized() if side.length > .05 else o.cross(UP)
            s = 1 if (k + i) % 2 else -1; edge = min(1, Vector((p.x, p.y, 0)).length / .2)
            d = side * s + flat(T) * r.uniform(.15, .6) + UP * r.uniform(-.05, .35); size = .178 * (.84 + .26 * math.sin(math.pi * (k + .3) / n))
            leaves.append(dict(f=leaf(p, d, UP + o * .7 * edge, size, .84 + .22 * ramp(.12, .42, p.z), r), of=i, t=t, rank=1 if k == 1 else 0))
        if i % 3 != 2:                      # a short flowering shoot on the outer side, partway up
            a = c.at(.66); o = (flat(a) + w.cross(UP) * (.6 if i % 2 else -.6)).normalized(); b = a + o * .085 + UP * .055
            sides.append(b + UP * .012); shoots.append(Limb(a, a + o * .05 + UP * .01, b, .0045, .003))
    n = len(spots); return limbs, leaves, [spots[k * 5 % n] for k in range(n)] + sides, shoots

def rib(f, u): return f['foot'] + f['d'] * f['L'] * u + f['n'] * f['L'] * ((.12 * u) - f['droop'] * u * u)
def leaflets(f):                        # (foot, way, across, length) down the rib: opposite pairs, longest in the middle, and one at the end
    out = []
    for j in range(f['pairs']):
        u = (.26 + .24 * j) if f['pairs'] == 3 else (.30 + .32 * j); ahead = .55 + .28 * j
        for s in (-1, 1):
            w = (f['s'] * s + f['d'] * ahead - f['n'] * (.16 + f['droop'] * u * .8)).normalized(); out.append((u, w, (f['d'] - w * f['d'].dot(w)).normalized() * -s, f['L'] * (.40, .42, .40)[j]))
    w = (rib(f, 1) - rib(f, .80)).normalized(); out.append((.76, w, f['s'], f['L'] * .42)); return out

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
    far = Vector((p.x, p.y, 0)).length; up = .46 + .46 * ramp(.18, .50, p.z) * (1 - .30 * ramp(.15, .42, far))
    side = (flat(p) if far > 1e-5 else Vector()) + turn * .55 + f['d'] * .2; side.z = 0
    return (side.normalized() if side.length > 1e-5 else Vector((1, 0, 0))) * math.sqrt(1 - up * up) + UP * up
def shade(f, u, light):                 # deep and cool at the rib and in the shade, fresh toward the points
    k = f['tone'] * (.40 + .76 * light) * (.72 + .40 * u); return [x * k for x in mix([.82, .88, .84], [1.12, 1.06, .84], light * .6 + u * .4)]
def bark(t, light, bare):               # in leaf: WOOD as a share of the leaf colour. Bare: of the game's STEM colour
    k = .60 + .50 * light; return [x * k for x in (mix([.84, .82, .82], [1.14, 1.08, 1.0], t) if bare else [c * (.82 + .30 * t) for c in WOOD])]

def tube(M, limb, cuts, sides, fat, light, bare):
    rows = []
    for n, t in enumerate(cuts):
        T, p = limb.way(t), limb.at(t); S = T.cross(UP); S = S.normalized() if S.length > .05 else Vector((1, 0, 0)); U = S.cross(T); l = light(p, UP)
        if n == len(cuts) - 1: rows.append([M.v(p, T + UP * .2, bark(t, l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * limb.r(t) * fat, S * math.cos(a) + U * math.sin(a) + UP * .15, [x * (1.12 if math.sin(a) > .2 else .86) for x in bark(t, l, bare)]) for a in [2 * math.pi * (i + .25) / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)

FAT, THICK = (1, 1.25, 1.6, 2.0), (1, 1.6, 2.3, 3.2)     # in leaf, and bare: thicker as the camera leaves, or it is thinner than a pixel
CUT = [(0, .35, .7, 1), (0, .6, 1), (0, 1), (0, 1)]
def wood(M, pl, level, light, bare):
    limbs, shoots = pl[0], pl[3]
    for i, c in enumerate(limbs):
        if level == 3 and i % 2 == 0: continue
        tube(M, c, (0, .58, 1) if bare and level < 3 else CUT[level], 3, (THICK if bare else FAT)[level], light, bare)
    if not bare and level == 0:
        for c in shoots: tube(M, c, (0, 1), 3, 1, light, bare)
        for i, c in enumerate(limbs):       # a few thorns, in pairs up the bare foot of each cane
            for k in range(4):
                t = .10 + .085 * k; p, T = c.at(t), c.way(t); d = polar(i * 1.7 + k * 2.6); h = c.r(t); q = bark(t, 1, False)
                M.t(M.v(p + d * h * .5 + T * .008, d + UP * .4, q), M.v(p + d * h * .5 - T * .007, d + UP * .4, q), M.v(p + d * (h + .015) - UP * .003, d + UP * .4, [x * 1.35 for x in q]), T.cross(d))

def hip(M, p, r):                       # a round winter hip, hung from a cane tip
    ring = [M.v(p + polar(a) * r - UP * r * .95, polar(a) + UP * .35, HIP) for a in (.4, 1.971, 3.542, 5.113)]
    a, b = M.v(p, UP, [x * 1.25 for x in HIP]), M.v(p - UP * r * 1.95, UP * -.6 + flat(p), [x * .6 for x in HIP])
    for i in range(4): j = (i + 1) % 4; o = M.nor[ring[i]] + M.nor[ring[j]]; M.t(a, ring[i], ring[j], o + UP * 1.5); M.t(ring[i], ring[j], b, o - UP * 2)

def blade(M, f, level, light):
    """Close: every leaflet a folded oval of four triangles. Play zoom: one feathered shape, each leaflet a point of its edge. Farther: a folded kite."""
    ls = leaflets(f); a, b = light(rib(f, .3), f['n']), light(rib(f, .9), f['n']); lit = lambda u: a + (b - a) * min(1, u)
    if level == 0:
        for u, w, c, L in ls:
            p = rib(f, u if u < .75 else .72); turn = w if u < .75 else Vector(); foot = M.v(p, face(f, p, turn), shade(f, .25, lit(u))); q = p + w * L; tip = M.v(q, face(f, q, turn), shade(f, 1, lit(u + .1)))
            for s in (-1, 1):
                e = [M.v(x, face(f, x, turn + c * s * .5), shade(f, k, lit(u))) for x, k in ((p + w * L * .30 + c * L * .235 * s + f['n'] * L * .05, .65), (p + w * L * .72 + c * L * .215 * s + f['n'] * L * .04, .85))]
                M.t(foot, e[0], e[1], f['n']); M.t(foot, e[1], tip, f['n'])
        side = f['s'] * .0035; M.t(M.v(f['foot'] - side, UP, [.80, .62, .62]), M.v(f['foot'] + side, UP, [.80, .62, .62]), M.v(rib(f, .74), UP, shade(f, .3, a)), UP)
    elif level == 1:
        for u, w, c, L in ls:
            if u < .75: at, end, q = rib(f, max(0, u - .24)), rib(f, u + .15), rib(f, u) + w * L * 1.1; turn = w
            else: at, end, q, turn = rib(f, .60) - f['s'] * f['L'] * .15, rib(f, .60) + f['s'] * f['L'] * .15, rib(f, u) + w * L, Vector()
            k = .2 if u < .75 else .55
            M.t(M.v(at, face(f, at, turn), shade(f, k, lit(u))), M.v(end, face(f, end, turn), shade(f, k + .2, lit(u))), M.v(q, face(f, q, turn), shade(f, 1, lit(u + .1))), f['n'])
    else:
        tip = rib(f, 1.12)
        for s in (-1, 1): e = rib(f, .50) + f['s'] * f['L'] * .40 * s - f['n'] * f['L'] * .10; M.t(M.v(f['foot'], face(f, f['foot']), shade(f, .1, a)), M.v(e, face(f, e, f['s'] * s), shade(f, .7, a)), M.v(tip, face(f, tip), shade(f, 1, b)), f['n'])

def under(M, f, light, whole):          # its dull back, seen from below; the sun's shadow comes from it too
    k = .42 + .25 * light(rib(f, .6), f['n']); L = f['L']; pts = [rib(f, .02), rib(f, .5) + f['s'] * L * .28, rib(f, .5) - f['s'] * L * .28, rib(f, .95)]
    q = [M.v(p - f['n'] * .008, f['d'] * .5 - UP * .4 + flat(p) * .3, [.97 * k, k, .97 * k]) for p in pts]
    if whole: M.t(q[0], q[1], q[2], -f['n'])
    M.t(q[1], q[3], q[2], -f['n'])

def master(name, pl):                   # smooth canes, and every leaflet a toothed oval blade folded along its midrib
    M = Mesh(); full = lambda p, n: 1; limbs, leaves, _, shoots = pl
    for b in limbs + shoots: tube(M, b, [i / 14 for i in range(15)], 10, 1, full, False)
    for f in (l['f'] for l in leaves):
        for u, w, c, L in leaflets(f):
            rows = []
            for i in range(21):
                t = i / 20; half = .26 * math.sin(math.pi * t ** .9) ** .7 * (.9 + .14 * ((t * 8) % 1)) if 0 < i < 20 else 0
                rows.append([M.v(rib(f, u) + w * L * t + c * L * half * q + f['n'] * L * abs(q) * half * .25, f['n'] - c * q * .3, shade(f, t, 1)) for q in (-1, -.5, 0, .5, 1)])
            for a, b in zip(rows, rows[1:]):
                for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

GROW = (1, 1.14, 1.25)                 # how much larger the lighter levels' leaves are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); limbs, leaves, spots, _ = pl
    if level < 3:
        wood(M, pl, level, light, False)
        for n, l in enumerate(leaves):
            if level == 2 and l['rank']: continue
            f = dict(l['f'], L=l['f']['L'] * GROW[level])
            if level: f['foot'] = f['foot'] + limbs[l['of']].on(l['t'], CUT[level]) - limbs[l['of']].at(l['t'])
            blade(M, f, level, light)
            if level == 0 or n % 3 == 0: under(M, f, light, level == 0)
        return M
    for g in range(4):                    # the whole valley in view: four ragged leafy roofs on their canes
        some = [c.b for i, c in enumerate(limbs) if i * 4 // len(limbs) == g]; d = flat(sum(some, Vector())); s = UP.cross(d)
        c = d * (.18, .15, .20, .13)[g] + UP * (sum(q.z for q in some) / len(some) + (.05, .08, .04, .09)[g]); tone = (1.0, .92, .84, .96)[g]
        top = M.v(c, UP, [tone * x for x in (1.0, 1.0, .86)])
        ring = [M.v(c + (d * math.cos(a) + s * math.sin(a)) * .27 - UP * (.15, .19, .12, .17)[g], UP * .5 + d * math.cos(a) + s * math.sin(a) + d * .5, [tone * .64 * x for x in (.92, 1.0, .92)]) for a in (0, 2.09, 4.19)]
        for i in range(3): M.t(top, ring[i], ring[(i + 1) % 3], UP + d * .2)
        e = M.v(d * .12, d, [x * .8 for x in WOOD]); q = [M.v(d * .17 + s * w + UP * .20, d, [x * .8 for x in WOOD]) for w in (-.03, .03)]; M.t(e, *q, d)
    return M
def bare(pl, level):
    M = Mesh(); limbs, _, spots, shoots = pl; light = lambda p, n: .45 + .55 * min(1, p.z / .25); wood(M, pl, level, light, True)
    if level < 3:
        for c in shoots[:4]: tube(M, c, (0, 1), 3, THICK[level], light, True)
    for k, c in enumerate(shoots[:4] + limbs[1:12:4] if level < 3 else limbs[1:12:4]): hip(M, c.b + flat(c.b) * .004, (.019, .025, .034, .045)[level])
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v in range(2):
    pl = plant(v); ob, tree = master(f'nootkarose-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[2] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/nootkarose-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/rose-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then the cane tips and shoots its flowers and hips take [xyz/10000], then the same four levels bare for winter with a few hips (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'nootkarose.blend'))
print('NOOTKA ROSE master, close, play, distant, far:', report, os.path.getsize(path))
