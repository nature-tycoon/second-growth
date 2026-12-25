# Salmonberry, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: golden canes from feet
# spread into a loose thicket, uneven in height, lean and thickness, kinked at every leaf and arching over at the tip,
# with few, large leaves of three toothed leaflets. Winter is the same canes, bare, so the zigzag shows.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/salmonberry-studio/build.py -- tools/salmonberry-studio/master
# Writes js/render3d/geometry/salmonberry-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HIGH = .53
LEAF = [.16, .36, .09]                 # the leaf colour the game draws in midsummer, for the .blend's own picture only
UP = Vector((0, 0, 1))
def mix(a, b, t): t = min(1, max(0, t)); return [x + (y - x) * t for x, y in zip(a, b)]
def flat(v): v = Vector((v.x, v.y, 0)); return v.normalized() if v.length > 1e-6 else Vector((1, 0, 0))
def polar(a): return Vector((math.cos(a), math.sin(a), 0))

# azimuth of the foot (turns), how far out it stands, which way the cane leans from there (turns), its reach, height and thickness
CANES = [
    [(.05, .035, .02, .12, .53, .0125), (.32, .080, .36, .15, .44, .0100), (.60, .060, .52, .14, .49, .0115), (.84, .090, .90, .15, .38, .0095),
     (.18, .115, .10, .13, .30, .0080), (.46, .120, .52, .12, .25, .0075), (.72, .115, .66, .13, .32, .0085)],
    [(.12, .070, .20, .14, .47, .0110), (.40, .040, .34, .11, .53, .0125), (.66, .085, .74, .15, .41, .0100), (.92, .075, .84, .15, .44, .0105),
     (.02, .125, .06, .12, .26, .0075), (.28, .115, .22, .13, .33, .0085), (.54, .120, .60, .13, .28, .0080)],
]
TALL = 4                                # the first four of each: five straight pieces, the rest three
NODES = [(0, .27, .47, .66, .84, 1), (0, .40, .72, 1)]
ZIG = .013

class Cane:
    """A cane as its joints: up and over from the foot, stepping aside at each leaf."""
    def __init__(self, k, foot, lean, reach, high, r):
        d, s = polar(lean), polar(lean + math.pi / 2); self.r0, self.d, self.s, self.tall = r, d, s, k < TALL; self.ts = NODES[0 if self.tall else 1]; self.p = []
        for n, t in enumerate(self.ts):
            zig = 0 if n in (0,) else ZIG * (-1) ** (n + k) * (.75 if n == len(self.ts) - 1 else 1) * (1 if self.tall else 1.15)
            self.p.append(foot + d * reach * (.30 * t + .70 * t ** 2.6) + UP * high * (1.46 * t - .46 * t ** 3.4) + s * zig)
    def at(self, t, keep=None):          # on its straight pieces; `keep`: the joints a lighter level has left
        keep = keep or range(len(self.ts))
        for a, b in zip(keep, list(keep)[1:]):
            if t <= self.ts[b] + 1e-9: return self.p[a].lerp(self.p[b], (t - self.ts[a]) / (self.ts[b] - self.ts[a]))
        return self.p[-1].copy()
    def way(self, t): return (self.at(min(1, t + .06)) - self.at(max(0, t - .06))).normalized()
    def r(self, t): return self.r0 * (1 - .62 * t)
    def joints(self, level):             # which joints each level keeps: play zoom one bend in a tall cane, farther none
        return [list(range(len(self.ts))), [0, 2, 5] if self.tall else [0, 3], [0, len(self.ts) - 1], [0, len(self.ts) - 1]][level]

def plant(v, seed):
    """Canes; leaves (which cane, where on it); the short side twigs that only winter shows; where flowers and fruit hang."""
    r = random.Random(seed); canes, leaves, twigs, spots = [], [], [], []
    for k, (turn, out, lean, reach, high, thick) in enumerate(CANES[v]):
        c = Cane(k, polar(turn * 6.283) * out, lean * 6.283, reach, high, thick); canes.append(c); last = len(c.ts) - 1
        for n in range(1, last + 1):
            q = (-1) ** (n + k); t = c.ts[n]; end = n == last
            ways = [(c.d + c.s * q * .35, .92, .5)] + ([(-c.d * .15 - c.s * q, .84, .8)] if c.tall else []) if end else [(c.d * .45 + c.s * q * 1.05, (1.10, 1.06, 1.0, .96)[n - 1], .2)]
            if n == 1 and c.tall and k % 2: ways = [] # (low on every other tall cane: bare wood shows)
            for j, (w, big, lift) in enumerate(ways):
                d = polar(math.atan2(w.y, w.x) + r.uniform(-.25, .25)); L = .146 * big * r.uniform(.95, 1.06)
                leaves.append(leaf(k, t, c.at(t), d, L, r, .10 * lift + r.uniform(-.05, .05), n))
            if t > .45:                 # (beside the joint, on the side its leaf leaves free, a little out so it hangs clear)
                spots += [c.at(t) - c.s * q * .034 + c.d * .012 + UP * .042, c.at(t) + (c.d * .3 - c.s * q) * .060 + UP * .012]
        if len(twigs) < 99:
            n = 3 if c.tall else 1; q = (-1) ** (n + k); p = c.p[n]; twigs.append((k, c.ts[n], p + (c.s * q * .8 + c.d * .5).normalized() * r.uniform(.055, .075) + UP * r.uniform(.035, .055)))
    return canes, leaves, twigs, spots

def leaf(k, t, at, d, L, r, lift, n):
    d = (d + UP * lift).normalized(); up = (UP + flat(at) * .22); nrm = (up - d * up.dot(d)).normalized()
    return dict(cane=k, t=t, at=at, hub=at + d * .036 + UP * .010, d=d, n=nrm, s=nrm.cross(d), L=L, tone=r.uniform(.84, 1.14), droop=r.uniform(.26, .42), node=n)
def leaflets(f):                         # (foot, way, across, length): the end one on its own short stalk, the pair at its foot
    out = []
    for a, off, big in ((0, .16, 1), (1.22, .03, .86), (-1.22, .03, .86)):
        w = f['d'] * math.cos(a) + f['s'] * math.sin(a); out.append((f['hub'] + w * f['L'] * off, w, f['n'].cross(w), f['L'] * big))
    return out
def blade(f, lf, u, q):                  # a point of a leaflet: u along it, q across, both in its lengths; folded a little up either side of the midrib, falling to the tip
    p, w, c, L = lf; return p + w * L * u + c * L * q + f['n'] * L * (abs(q) * .34 - f['droop'] * u * u)
def facing(f, p, lf=None, q=0, tilt=.42): # up, falling away from the plant's middle and toward the leaflet's tip, so light and snow settle by the whole plant
    n = UP * .9 + flat(p) * .42 * min(1, Vector((p.x, p.y, 0)).length / .25)
    return n + (lf[1] * tilt - lf[2] * q * 1.3 if lf else Vector())

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(Vector(p)); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                    # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        w = d.z * .6 + .4
        if d.dot(n) <= 0: continue
        all_ += w
        if tree.ray_cast(p + n * .012 + d * .006, d, .5)[0] is None: seen += w
    return seen / all_ if all_ else 0

def green(f, u, light):                  # deep at the foot and in shade, fresh and yellower toward the points
    k = f['tone'] * (.34 + .74 * light) * (.52 + .62 * u); return [c * k for c in mix([.86, .92, .74], [1.20, 1.08, .72], u * .55 + light * .45)]
GOLD = [1.95, .98, .95]                 # in leaf the canes are a share of the leaf colour: golden brown in summer, rust in autumn
def bark(t, light, bare):
    k = .62 + .5 * light; return [c * k for c in (mix([.80, .74, .72], [1.10, 1.08, 1.0], t * 1.2) if bare else mix([x * .85 for x in GOLD], GOLD, t * 1.3))]

def tube(M, pts, radii, sides, tones, light, bare):
    """Straight pieces through `pts`, drawn to a point at the last."""
    rows = []
    for n, p in enumerate(pts):
        T = (pts[min(n + 1, len(pts) - 1)] - pts[max(n - 1, 0)]).normalized(); S = T.cross(UP); S = S.normalized() if S.length > .05 else Vector((1, 0, 0)); U = S.cross(T); l = light(p + UP * .01, UP)
        if n == len(pts) - 1: rows.append([M.v(p, T + UP * .3, bark(tones[n], l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * radii[n], S * math.cos(a) + U * math.sin(a), [x * (1.12 if math.sin(a) > .2 else .84) for x in bark(tones[n], l, bare)]) for a in [2 * math.pi * (i + .25) / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]; M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)
FAT = (1, 1.2, 1.4, 1.7)
def wood(M, pl, level, light, bare):
    canes, leaves, twigs, spots = pl
    for c in canes: keep = c.joints(0 if bare and level < 2 else 1 if bare and level == 2 else level); tube(M, [c.p[n] for n in keep], [c.r(c.ts[n]) * FAT[level] for n in keep], 3, [c.ts[n] for n in keep], light, bare)
    if bare and level < 2:
        for k, t, q in twigs: tube(M, [canes[k].at(t), q], [canes[k].r(t) * .7 * FAT[level]] * 2, 3, [t, 1], light, bare)

def draw(M, pl, f, level, light):
    c = pl[0][f['cane']]; lfs = leaflets(f)
    if level:                            # (its cane is straighter here: the leaf goes with it)
        move = c.at(f['t'], c.joints(level)) - f['at']; f = dict(f, hub=f['hub'] + move, L=f['L'] * (1, 1.10, 1.18, 1.3)[level]); lfs = leaflets(f)
    l = light(f['hub'], f['n'])
    def v(lf, u, q, tone, tilt=.42): p = blade(f, lf, u, q); return M.v(p, facing(f, p, lf, q, tilt), green(f, tone, l))
    def tri(lf, a, b, c_): M.t(v(lf, *a), v(lf, *b), v(lf, *c_), f['n'])
    if level == 0:
        for j, lf in enumerate(lfs):     # toothed: points stacked along the midrib, their corners reaching forward, each leaflet folded down it
            w = 1 if j == 0 else .94
            for s in (-1, 1): tri(lf, (0, 0, .1), (.40, .41 * w * s, .75), (.46, 0, .35)); tri(lf, (.20, 0, .25), (.70, .32 * w * s, .9), (.74, 0, .55)); tri(lf, (.44, 0, .4), (.60, .25 * w * s, .8), (1.04, 0, 1))
        a = c.at(f['t']); side = f['s'] * .0045; hub = f['hub'] + f['d'] * f['L'] * .16; M.t(M.v(a - side, UP, bark(.9, l, False)), M.v(a + side, UP, bark(.9, l, False)), M.v(hub, UP, green(f, .2, l)), UP)
    elif level < 3:
        lf = lfs[0]                      # four triangles that all meet at the stalk, or the leaf falls to shards
        for s in (-1, 1): tri(lf, (-.16, 0, .1), (.46, .50 * s, .7), (1.08, 0, 1))
        for s, lf in ((1, lfs[1]), (-1, lfs[2])): tri(lf, (-.03, 0, .1), (.44, .62 * s, .7), (1.08, -.04 * s, 1))
    else:
        lf = lfs[0]; tri(lf, (-.05, 0, .2), (.45, -.95, .7), (1.0, .55, .9))
    if level < 2 or (level == 2 and f['node'] >= 2): # its darker back, seen from below: the only side that casts a shadow
        pts = [blade(f, lf, .78 if j == 0 else .80, 0) - UP * .006 for j, lf in enumerate(lfs)]
        k = .8 + .5 * l; M.t(*(M.v(p, -UP * .6 + (p - f['hub']) * 3, [x * k for x in (.80, .92, .62)]) for p in pts), -UP)

def master(name, pl):                    # smooth canes, and every leaflet a folded, toothed blade
    M = Mesh(); full = lambda p, n: 1; canes, leaves, twigs, spots = pl
    for c in canes: tube(M, [c.at(k / 30) for k in range(31)], [c.r(k / 30) for k in range(31)], 10, [k / 30 for k in range(31)], full, False)
    for f in leaves:
        for lf in leaflets(f):
            rows = []
            for i in range(33):
                t = i / 32; half = .37 * math.sin(math.pi * t ** .8) ** .8 * (.82 + .26 * ((t * 7) % 1)) if 0 < i < 32 else 0
                rows.append([M.v(blade(f, lf, t, half * q), facing(f, blade(f, lf, t, half * q), lf, half * q), green(f, t, 1)) for q in (-1, -.5, 0, .5, 1)])
            for a, b in zip(rows, rows[1:]):
                for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); canes, leaves, twigs, spots = pl
    if level < 3: wood(M, pl, level, light, False)
    for n, f in enumerate(leaves):
        if level == 2 and f['node'] == 1: continue # (the lowest, under the others)
        draw(M, pl, f, level, light)
    if level == 3:                       # (it still stands on the ground)
        for c in canes[:3]: s = c.s * .02; M.t(M.v(c.p[0] - s, UP, bark(.5, .6, False)), M.v(c.p[0] + s, UP, bark(.5, .6, False)), M.v(c.at(.8), UP, bark(.5, .6, False)), -c.d)
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .55 + .45 * min(1, p.z / .2), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(v, seed); ob, tree = master(f'salmonberry-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[3] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/salmonberry-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/salmonberry-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its flowers and berries hang [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'salmonberry.blend'))
print('SALMONBERRY master, close, play, distant, far:', report, os.path.getsize(path))
