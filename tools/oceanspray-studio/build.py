# Oceanspray, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: slender grey-brown stems from
# spread feet, uneven and lopsided, that rise and bow over, with small lobed leaves turn about along them. A plume hangs from every
# tip: cream in flower (botanical.js 'foam'), and dried and tan on the bare winter stems, as part of them.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/oceanspray-studio/build.py -- tools/oceanspray-studio/master
# Writes js/render3d/geometry/oceanspray-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LEAF = [.406, .540, .343]              # the leaf colour the game draws in summer (flora.js leafColor), which colours here multiply
WOOD = [x / l for x, l in zip((.40, .34, .27), LEAF)]   # grey-brown bark as a share of it
STEM = [.545, .486, .412]              # flora.js STEM.oceanspray, which the winter colours multiply
TAN = [x / s for x, s in zip((.98, .80, .55), STEM)]    # dried plumes as a share of it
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

# each stem: azimuth of its foot (turns), how far out it stands, which way it bows (turns), how far out its tip is from its foot,
# the height it climbs toward, the height of its tip, thickness, and a side branch if any: which way, how far, how high its tip
STEMS = [
    [(.05, .10, .04, .26, .74, .42, .0120, (.96, .17, .36)), (.17, .07, .15, .17, .88, .57, .0130, None), (.29, .11, .27, .29, .64, .35, .0110, (.36, .15, .43)),
     (.40, .06, .43, .20, .80, .50, .0125, None), (.52, .11, .50, .24, .60, .33, .0105, None), (.63, .08, .60, .15, .92, .61, .0135, (.68, .18, .47)),
     (.74, .11, .76, .21, .56, .30, .0100, None), (.86, .09, .88, .20, .76, .47, .0120, None), (.95, .03, .20, .17, .95, .60, .0135, None), (.45, .03, .80, .19, .84, .52, .0125, (.90, .12, .50))],
    [(.10, .09, .12, .19, .82, .52, .0125, (.05, .18, .44)), (.22, .11, .24, .25, .62, .34, .0105, None), (.34, .07, .32, .16, .92, .62, .0135, None),
     (.44, .11, .46, .28, .70, .39, .0115, (.52, .16, .46)), (.57, .08, .55, .17, .78, .50, .0120, None), (.68, .11, .70, .23, .58, .31, .0105, None),
     (.80, .08, .78, .19, .84, .54, .0130, (.84, .17, .43)), (.92, .11, .95, .27, .66, .37, .0110, None), (.30, .02, .02, .18, .94, .60, .0135, None), (.75, .03, .58, .20, .86, .52, .0125, (.50, .11, .52))],
]

def leaf(foot, d, up, L, tone, r):
    d = d.normalized(); n = (up - d * up.dot(d)).normalized()
    return dict(foot=foot, d=d, s=n.cross(d), n=n, L=L * r.uniform(.90, 1.10), tone=tone * r.uniform(.88, 1.12), droop=r.uniform(.22, .42))

def plant(v):
    """Stems and side branches, leaves (rank 0 matters most), and the tips, where the plumes hang: neighbours in the list stand apart."""
    r = random.Random(23 + v); limbs, leaves, spots, more = [], [], [], []
    def leafy(limb, i, t0, n, L):
        for k in range(n):
            t = t0 + (.97 - t0) * k / (n - 1); T = limb.way(t); p = limb.at(t); out = flat(p); side = T.cross(UP); side = side.normalized() if side.length > .05 else out.cross(UP)
            s = 1 if k % 2 else -1; edge = min(1, Vector((p.x, p.y, 0)).length / .2)
            d = side * s + flat(T) * r.uniform(.1, .5) + UP * r.uniform(-.1, .25); size = L * (.86 + .28 * math.sin(math.pi * k / (n - 1)))
            leaves.append(dict(f=leaf(p, d, UP + out * .7 * edge, size, .84 + .22 * ramp(.15, .5, p.z), r), of=i, t=t, rank=2 if k % 4 == 1 else k % 4 == 3))
    for turn, out, lean, reach, climb, top, thick, fork in STEMS[v]:
        foot = polar(turn * 6.283) * out * 1.35; w = polar(lean * 6.283); tip = foot + w * reach * 1.08 + UP * top * .90; climb *= .84; thick *= .82
        s = Limb(foot, foot + w * reach * .40 + UP * climb, tip, thick, .0045); limbs.append(s); leafy(s, len(limbs) - 1, .27, 9, .136); spots.append(tip)
        if fork:
            way, far, high = fork; high *= .92; a = s.at(.40); w = polar(way * 6.283); tip = Vector((a.x, a.y, high)) + w * far
            b = Limb(a, a + w * far * .35 + UP * (high - a.z + .16), tip, thick * .6, .0042); more.append((b, tip))
    for b, tip in more: limbs.append(b); leafy(b, len(limbs) - 1, .30, 5, .124); spots.append(tip)
    n = len(spots); return limbs, leaves, [spots[k * 5 % n] for k in range(n)]    # (14 tips, five on at a time: neighbours stand apart)

def rib(f, u): return f['foot'] + f['d'] * f['L'] * u + f['n'] * f['L'] * (.10 * u - f['droop'] * u * u)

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

FAT, THICK = (1, 1.2, 1.5, 1.8), (1, 1.5, 2.2, 3.0)     # in leaf, and bare: thicker as the camera leaves, or it is thinner than a pixel
CUT = [(0, .45, .75, 1), (0, .6, 1), (0, .6, 1), (0, 1)]
def wood(M, limbs, level, light, bare):
    for i, b in enumerate(limbs):
        side = i >= 10
        if level == 3 and (side or i % 2) or level == 2 and side: continue
        bowed = bare and level < 2 and i in (0, 2, 4, 5)    # (the winter triangles stretch to a round bow on four stems)
        tube(M, b, (0, 1) if side and (bare or level) else (0, .5, .8, 1) if bowed else (0, .62, 1) if bare and level < 3 or side else CUT[level], 3, (THICK if bare else FAT)[level], light, bare)

LOBES = [((.34, .31, 0, .46), (.62, .33, .26, .72), (.85, .19, .52, 1)), ((.46, .37, 0, .62), (.80, .28, .34, 1))]   # (along, across, and the rib it springs from: from, to)
def blade(M, f, level, light):
    """A small leaf with shallow lobes: three to a side close up, two at play zoom, a plain kite farther off."""
    a, b = light(rib(f, .3), f['n']), light(rib(f, .9), f['n']); lit = lambda u: a + (b - a) * min(1, u)
    lobes = LOBES[level] if level < 2 else ((.52, .40, 0, 1),)
    for u, w, r0, r1 in lobes:
        p0, p1 = rib(f, r0), rib(f, r1); i, j = M.v(p0, face(f, p0), shade(f, r0 * .7, lit(r0))), M.v(p1, face(f, p1), shade(f, r1 * .85, lit(r1)))
        for s in (-1, 1): e = rib(f, u) + f['s'] * f['L'] * w * s + f['n'] * f['L'] * .07; M.t(i, M.v(e, face(f, e, f['s'] * s), shade(f, .95, lit(u))), j, f['n'])

def under(M, f, light, whole):          # its dull back, seen from below; the sun's shadow comes from it too
    k = .42 + .25 * light(rib(f, .6), f['n']); L = f['L']; pts = [rib(f, .02), rib(f, .5) + f['s'] * L * .28, rib(f, .5) - f['s'] * L * .28, rib(f, .95)]
    q = [M.v(p - f['n'] * .008, f['d'] * .5 - UP * .4 + flat(p) * .3, [.97 * k, k, .97 * k]) for p in pts]
    if whole: M.t(q[0], q[1], q[2], -f['n'])
    M.t(q[1], q[3], q[2], -f['n'])

def dried(M, tip, level, k):            # a dried plume left on a bare tip: hanging, widest near the top
    o = flat(tip); s = o.cross(UP); L = (.150, .155, .165, .20)[level] * (1 + .15 * math.sin(k * 2.4)); w = (.030, .034, .040, .055)[level]
    top, end = tip + UP * .008, tip + o * L * .30 - UP * L; heart = tip + o * L * .12 - UP * L * .32; pale, dark = [x * 1.08 for x in TAN], [x * .74 for x in TAN]
    ring = [M.v(heart + (o * math.cos(a) + s * math.sin(a)) * w, o * math.cos(a) + s * math.sin(a) + UP * .5, pale if n else TAN) for n, a in enumerate((.2, 2.3, 4.4))]
    a, b = M.v(top, UP, TAN), M.v(end, o - UP * .1, dark)
    for i in range(3):
        j = (i + 1) % 3; out = M.nor[ring[i]] + M.nor[ring[j]] - UP * .8; M.t(ring[i], ring[j], b, out)
        if level < 3: M.t(a, ring[i], ring[j], out + UP * 1.2)

def master(name, pl):                   # smooth wood, and every leaf a lobed, toothed blade folded along its midrib
    M = Mesh(); full = lambda p, n: 1; limbs, leaves, _ = pl
    for b in limbs: tube(M, b, [i / 14 for i in range(15)], 10, 1, full, False)
    for f in (l['f'] for l in leaves):
        rows = []
        for i in range(31):
            t = i / 30; half = .34 * math.sin(math.pi * t ** .8) ** .8 * (.80 + .20 * abs(math.sin(t * 11))) if 0 < i < 30 else 0
            rows.append([M.v(rib(f, t) + f['s'] * f['L'] * half * q + f['n'] * f['L'] * abs(q) * half * .22, f['n'] + f['s'] * q * -.3, shade(f, t, 1)) for q in (-1, -.5, 0, .5, 1)])
        for a, b in zip(rows, rows[1:]):
            for i in range(4): M.t(a[i], a[i + 1], b[i], f['n']); M.t(a[i + 1], b[i + 1], b[i], f['n'])
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

KEEP, GROW = (2, 1, 0), (1, 1.32, 1.75)   # the last rank of leaf each level keeps, and how much larger the ones left are
def cut(pl, tree, level):
    M = Mesh(); light = lambda p, n: sky(tree, p, n); limbs, leaves, spots = pl
    if level < 3:
        wood(M, limbs, level, light, False)
        for n, l in enumerate(leaves):
            if l['rank'] > KEEP[level]: continue
            f = dict(l['f'], L=l['f']['L'] * GROW[level]); b = limbs[l['of']]; side = l['of'] >= 10
            if level: f['foot'] = f['foot'] + b.on(l['t'], (0, 1) if side else CUT[level]) - b.at(l['t'])
            blade(M, f, level, light)
            if level == 0 or n % 3 == 0: under(M, f, light, level == 0)
        return M
    for g in range(4):                    # the whole valley in view: four ragged leafy roofs on their stems
        some = [b.b for i, b in enumerate(limbs[:10]) if i % 4 == g]; d = flat(sum(some, Vector())); s = UP.cross(d)
        c = d * (.15, .13, .17, .10)[g] + UP * (sum(q.z for q in some) / len(some) + (.06, .10, .04, .12)[g]); tone = (1.0, .92, .84, .96)[g]
        top = M.v(c, UP, [tone * x for x in (1.0, 1.0, .86)])
        ring = [M.v(c + (d * math.cos(a) + s * math.sin(a)) * .27 - UP * (.17, .22, .14, .20)[g], UP * .5 + d * math.cos(a) + s * math.sin(a) + d * .5, [tone * .64 * x for x in (.92, 1.0, .92)]) for a in (0, 2.09, 4.19)]
        for i in range(3): M.t(top, ring[i], ring[(i + 1) % 3], UP + d * .2)
        e = M.v(d * .08, d, [x * .8 for x in WOOD]); q = [M.v(d * .13 + s * w + UP * .27, d, [x * .8 for x in WOOD]) for w in (-.035, .035)]; M.t(e, *q, d)
    return M
def bare(pl, level):
    M = Mesh(); limbs, _, spots = pl; wood(M, limbs, level, lambda p, n: .45 + .55 * min(1, p.z / .25), True)
    for k, tip in enumerate([b.b for b in limbs]):
        if level < 2 and k < 8 or level == 2 and k < 10 or level == 3 and k < 10 and k % 2 == 0: dried(M, tip, level, k)
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v in range(2):
    pl = plant(v); ob, tree = master(f'oceanspray-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, k) for k in range(4)]; winter = [bare(pl, k) for k in range(4)]
    data.append([pack(M) for M in levels] + [[round(c * 10000) for p in pl[2] for c in game(p)], [pack(M) for M in winter]])
    report.append([len(ob.data.polygons)] + [len(M.tri) // 3 for M in levels] + ['bare'] + [len(M.tri) // 3 for M in winter])
path = os.path.join(ROOT, 'js/render3d/geometry/oceanspray-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/oceanspray-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then the branch tips its plumes hang from [xyz/10000], then the same four levels bare for winter with their dried plumes (colour/100 of the stem colour).\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'oceanspray.blend'))
print('OCEANSPRAY master, close, play, distant, far:', report, os.path.getsize(path))
