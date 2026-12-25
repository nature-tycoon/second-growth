# Red huckleberry, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: a few thin, uneven,
# leaning green stems that step aside at every joint, and 21 flat, open sprays of small oval leaves held apart, so
# the ground shows through the bush. Leaves and bare winter stems are cut from the same stems, so it is one plant all year.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/huckleberry-studio/build.py -- tools/huckleberry-studio/master
# Writes js/render3d/geometry/huckleberry-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STEMS, JOINTS = 7, 4
LEAF = [.42, .62, .26]                                  # about the leaf colour the game draws in summer, for the dense master only
TWIG = [.80, 1.02, .52]                                 # green bark as a share of the leaf colour: green in summer, olive in autumn
UP = Vector((0, 0, 1))

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))

class Line:
    """A stem or twig: straight pieces between its joints."""
    def __init__(self, pts, r, thin=.5): self.pts, self.r0, self.thin, self.up = pts, r, thin, None
    def at(self, t):
        x = min(.99999, max(0, t)) * (len(self.pts) - 1); i = int(x); return self.pts[i].lerp(self.pts[i + 1], x - i)
    def way(self, t):
        if t == 0 and self.up: return self.up              # (its foot faces the same way at every level, and bare)
        i = min(len(self.pts) - 2, int(t * (len(self.pts) - 1))); a, b = self.pts[max(0, i - (t * (len(self.pts) - 1) == i))], self.pts[i + 1]; return (b - a).normalized()
    def on(self, t, cuts):              # the same place on a lighter level's fewer pieces, so a twig never floats beside its stem
        for a, b in zip(cuts, cuts[1:]):
            if t <= b: return self.at(a).lerp(self.at(b), (t - a) / (b - a))
        return self.at(1)
    def r(self, t): return self.r0 * (1 - self.thin * t)

def leaf(foot, d, n, size, tone, r):
    d = d.normalized(); n = (n - d * n.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=size * r.uniform(.9, 1.1), tone=tone * r.uniform(.90, 1.10), droop=r.uniform(.10, .24))

def spray(r, stem, k, u, d, size, tone):
    """A flat spray: a twig with one bend, leaves turn about on either side of it and one at its end, all in one tilted plane."""
    foot = stem.at(u); d = d.normalized(); side = UP.cross(d).normalized(); n = (d.cross(side) + side * r.uniform(-.45, .45)).normalized(); side = n.cross(d)
    bend = r.choice((-1, 1)) * size * .10; pts = [foot, foot + d * size * .5 + side * bend, foot + d * size - UP * size * .06]
    twig = Line(pts, .0040, .4); leaves = []
    for j, t in enumerate((.36, .52, .66, .80, .92)):   # rank 0 matters most
        s = (1 if j % 2 else -1) * (1 if bend > 0 else -1)
        leaves.append(dict(f=leaf(twig.at(t), side * s * .95 + d * (.45 + .3 * t) + n * r.uniform(-.05, .22), n, .070 * (1.05 - .15 * t), tone, r), rank=(2, 0, 1, 0, 2)[j]))
    leaves.append(dict(f=leaf(twig.at(1), d + n * r.uniform(.0, .2), n, .066, tone * 1.05, r), rank=0))
    beads = [twig.at(.16) - UP * .010, twig.at(1) + d * .032 - UP * .010]   # clear of the leaves, or none show from above
    return dict(of=k, u=u, twig=twig, leaves=leaves, n=n, d=d, side=side, size=size, tone=tone, beads=beads)

def plant(seed):
    r = random.Random(seed); stems, sprays = [], []; high = r.random() * 6.28
    for k in range(STEMS):
        t = (k + .5) / STEMS; az = k * 2.39996 + r.uniform(-.4, .4); out = polar(az); foot = out * .055 * math.sqrt(t) * r.uniform(.7, 1.3)
        tall = (.425 - .19 * t + .05 * math.cos(az - high)) * r.uniform(.90, 1.06); reach = (.03 + .17 * t) * r.uniform(.8, 1.25); swing = polar(az + 1.57) * r.uniform(-.09, .09)
        pts = []
        for j in range(JOINTS + 1):                     # out at the top more than at the foot, and a step to one side, then the other
            u = j / JOINTS; step = polar(az + 1.57 + r.uniform(-.5, .5)) * (.017 if j % 2 else -.013) * (0 < j)
            pts.append(foot + out * reach * u ** 1.4 + swing * u + step + UP * tall * u)
        s = Line(pts, .0092 * r.uniform(.8, 1.12) * (1 - .22 * t)); stems.append(s)
        a = az + r.uniform(-.5, .5); lit = .92 + .12 * tall / .5
        sprays.append(spray(r, s, k, 1, polar(a) + UP * r.uniform(.35, .75), .135, 1.08 * lit))
        for j, u in enumerate((.75, .5)):               # side sprays from the joints, the lower ones reaching out farther and flatter
            if j == 1 and k in (0, 2): continue
            turn = az + (1 if (j + k) % 2 else -1) * (1.15 + r.uniform(-.25, .35)) + (2.2 if k == 0 else 0)
            sprays.append(spray(r, s, k, u, polar(turn) + UP * (r.uniform(.15, .50), r.uniform(.0, .32))[j], (.165, .185)[j] * r.uniform(.9, 1.1), (.94, .82)[j] * lit))
    for k in (4, 6):                                    # and two low ones, so the bush isn't bare to the waist
        s = stems[k]; o = s.at(1) - s.at(0); az = math.atan2(o.y, o.x); sprays.append(spray(r, s, k, .27, polar(az + (.5 if k == 4 else -.6)) + UP * .22, .16, .76))
    return stems, sprays

def on(f, u, q):
    """A point of a leaf: u from foot to tip, q -1..1 across. A plain oval, folded up a little from its midrib."""
    w = .335 * math.sin(math.pi * u ** .92) ** .7 if 0 < u < 1 else 0
    return f['foot'] + f['d'] * f['L'] * u + f['s'] * f['L'] * w * q + f['n'] * f['L'] * (.06 * u - f['droop'] * u * u + abs(q) * w * .22)

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p.copy()); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; s = math.sqrt(1 - z * z); RAYS.append(Vector((s * math.cos(a), s * math.sin(a), z)))
def sky(tree, p, n):                                    # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        if d.dot(n) <= 0: continue
        w = d.z * .6 + .4; all_ += w
        if tree.ray_cast(p + n * .010 + d * .006, d, .4)[0] is None: seen += w
    return seen / all_ if all_ else 0

def face(f, p, q=0):                                    # mostly up: flat sprays take the light on top, a little outward down the sides
    side = Vector((p.x, p.y, 0)); far = side.length; up = .55 + .37 * ramp(.15, .45, p.z)
    side = (side.normalized() if far > 1e-5 else Vector()) * .7 + f['s'] * q * .45 + Vector((f['d'].x, f['d'].y, 0)) * .3
    return (side.normalized() if side.length > 1e-5 else Vector((1, 0, 0))) * math.sqrt(1 - up * up) + UP * up
def shade(f, u, q, light):                              # a thin crown shades little: fresh green, yellower toward the tip, a paler midrib
    k = f['tone'] * (.55 + .62 * light) * (1.10 - .16 * abs(q)) * (.90 + .16 * u)
    return [x * k for x in mix([.86, .92, .80], [1.10, 1.06, .74], light * .7 + u * .3)]
def bark(t, light, bare):                               # bare: a share of the game's STEM green, dull at the foot, fresh in the young twigs
    k = .60 + .50 * light if bare else .62 + .40 * light
    return [x * k for x in (mix([.86, .72, .80], [1.30, 1.32, 1.05], ramp(0, .8, t)) if bare else [c * (.72 + .36 * t) for c in TWIG])]

def tube(M, line, rad, cuts, sides, light, bare, point, tone=lambda t: t):
    rows = []; S = None
    for n, t in enumerate(cuts):
        T, p = line.way(t), line.at(t); S = (S - T * S.dot(T) if S else T.orthogonal()).normalized(); U = T.cross(S); l = light(p, UP)
        if point and n == len(cuts) - 1: rows.append([M.v(p, T + UP * .2, bark(tone(t), l, bare))]); break
        rows.append([M.v(p + (S * math.cos(a) + U * math.sin(a)) * rad(t), S * math.cos(a) + U * math.sin(a) + UP * .15, bark(tone(t), l, bare)) for a in [2 * math.pi * i / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides; out = M.nor[a[i]] + M.nor[a[j]]
            M.t(a[i], a[j], b[i % len(b)], out)
            if len(b) > 1: M.t(a[j], b[j], b[i], out)

FAT, THICK = (1, 1.35, 1.7, 2.4), (1, 2.0, 2.7, 3.4)    # in leaf, and bare: a stem thinner than a pixel is no stem, so thicker as the camera leaves
CUTS = [(0, .25, .5, .75, 1), (0, .5, 1), (0, 1), (0, 1)]
def wood(M, pl, level, light, bare):
    stems, sprays = pl; fat = (THICK if bare else FAT)[level]; cuts = CUTS[level or bare]
    if level == 3:
        for sp in sprays:
            if sp['u'] == 1: s = stems[sp['of']]; tube(M, Line([s.at(0), sp['twig'].at(1)], 1), lambda t: s.r(t) * fat, cuts, 3, light, bare, True)
        return
    full = level == 0 and not bare; rest = []
    for sp in sprays:
        s, tw = stems[sp['of']], sp['twig']; wide = lambda t: tw.r(t) * fat * (1.15 if bare else 1)
        if sp['u'] == 1:                                # the stem runs on into its own top spray: one tube, so the two never part
            run = [s.at(t) for t in cuts] + (tw.pts[1:] if full else tw.pts[2:]); n = len(run) - 1; m = len(cuts) - 1
            line = Line(run, 1); line.up = s.way(0)
            tube(M, line, lambda t: s.r(cuts[round(t * n)]) * fat if round(t * n) <= m else wide(.5), [i / n for i in range(n + 1)], 3, light, bare, True)
        else: rest.append((sp, Line([s.on(sp['u'], cuts)] + tw.pts[1:], tw.r0, .4), wide))
    for sp, line, wide in rest: tube(M, line, wide, (0, .5, 1) if full else (0, 1), 3, light, bare, True, lambda t: .75 + .25 * t)
    if bare and level < 2:                              # winter's finest twigs: one forking off each spray's twig, as many as the coded twigs' cost allows
        for n, sp in enumerate(sprays):
            if len(M.tri) // 3 > 173: break
            tw = sp['twig']; m = (tw.at(0) + tw.at(1)) * .5; e = m + (sp['side'] * (1 if n % 2 else -1) * .8 + sp['d'] * .7 + UP * .25).normalized() * sp['size'] * .5
            tube(M, Line([m, e], .0032), lambda t: .0030 * fat, (0, 1), 3, light, bare, True, lambda t: 1)

def blade(M, f, level, light, under):
    """One leaf. Close: four triangles, an oval folded along its midrib. Play zoom: two, a folded kite. Farther: one."""
    a, b = light(on(f, .25, 0), f['n']), light(on(f, .8, 0), f['n'])
    v = lambda u, q, w=1: M.v(on(f, u, q * w), face(f, on(f, u, q), q), shade(f, u, q, a + (b - a) * u))
    if level == 0:
        for q in (-1, 1): foot, l1, l2, tip = v(0, 0), v(.26, q), v(.70, q), v(1, 0); M.t(foot, l1, l2, f['n']); M.t(foot, l2, tip, f['n'])
    elif level == 1:
        for q in (-1, 1): M.t(v(0, 0), v(.50, q, 1.25), v(1, 0), f['n'])
    else: M.t(v(0, 0), v(.66, -1, 1.6), v(.66, 1, 1.6), f['n'])
    if under:                                           # its paler back, seen from eye level; the sun's shadow comes from it too
        k = .50 + .30 * b; w = lambda u, q: M.v(on(f, u, q) - f['n'] * .002, face(f, on(f, u, q)) * .6 - UP * .1, [.96 * k, .98 * k, .86 * k])
        for q in (-1, 1): M.t(w(0, 0), w(.5, q), w(1, 0), -f['n'])

def master(name, pl):                                   # everything smooth, every leaf a curved oval with its veins pressed in
    M = Mesh(); full = lambda p, n: 1; stems, sprays = pl
    for s in stems: tube(M, s, s.r, [i / 16 for i in range(17)], 10, full, False, False)
    for sp in sprays:
        tube(M, sp['twig'], sp['twig'].r, [i / 6 for i in range(7)], 8, full, False, False)
        for f in (l['f'] for l in sp['leaves']):
            rows = []
            for i in range(17):
                u = i / 16; rows.append([M.v(on(f, u, q) - f['n'] * f['L'] * .006 * (math.sin((u - abs(q) * .22) * 34) > .75), f['n'] - f['s'] * q * .3, shade(f, u, q, 1)) for q in (-1, -.5, 0, .5, 1)])
            for a, b in zip(rows, rows[1:]):
                for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

KEEP, GROW = (2, 1, 0), (1, 1.32, 1.62)                 # the last rank of leaf each level keeps, and how much larger the ones left are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); stems, sprays = pl
    wood(M, pl, level, light, False)
    if level < 3:
        for sp in sprays:
            for n, l in enumerate(x for x in sp['leaves'] if x['rank'] <= KEEP[level]):
                blade(M, dict(l['f'], L=l['f']['L'] * GROW[level]), level, light, level == 0 and n % 2 == 0)
            if level:                                   # one dark back under each spray: it casts the shadow, and fills the view from below
                c = sp['twig'].at(.7) - sp['n'] * .004; h = sp['size'] * .5
                M.t(*(M.v(c + x, sp['n'] * -.2 + UP * .2 + x.normalized(), [.52, .56, .46]) for x in (sp['d'] * h, (sp['side'] - sp['d'] * .7) * h * .6, (-sp['side'] - sp['d'] * .7) * h * .6)), -sp['n'])
        return M
    for sp in sprays:                                   # the whole valley in view: each spray one leafy triangle, still with gaps between them
        c = sp['twig'].at(.62); h = sp['size'] * .74; k = sp['tone'] * .92
        pts = [c + sp['d'] * h, c + (sp['side'] - sp['d'] * .8) * h * .75, c + (-sp['side'] - sp['d'] * .8) * h * .75]
        M.t(*(M.v(p, UP + Vector((p.x, p.y, 0)), [k * 1.02, k, k * .8]) for p in pts), sp['n'])
    return M
def bare(pl, level): M = Mesh(); wood(M, pl, level, lambda p, n: .45 + .55 * min(1, p.z / .22), True); return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v, seed in enumerate((3, 8)):
    pl = plant(seed); ob, tree = master(f'huckleberry-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for sp in pl[1] for p in sp['beads'] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/huckleberry-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/huckleberry-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where its berries hang [xyz/10000], then the same four levels bare for winter (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'huckleberry.blend'))
print('HUCKLEBERRY master, close, play, distant, far:', report, os.path.getsize(path))
