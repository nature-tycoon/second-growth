# Scotch broom, after the approved mock (mock-side.jpg, mock-prompt.md) with the fixes noted there: a rough brush of stiff green
# stems from a wide, uneven foot, one side taller. Every stem ends in the same spray of five wands (WANDS), turned outward from the
# middle of the bush, so the one flower head the game draws (botanical.js 'broom', built on the same wands) lies along real stems.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/broom-studio/build.py -- tools/broom-studio/master
# Writes js/render3d/geometry/broom-data.js. Game units; Blender (x, y, z) is the game's (x, z, -y).
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LEAF = [.320, .477, .254]               # the colour the game draws in summer (flora.js leafColor), which colours here multiply
UP = Vector((0, 0, 1))
# A spray, from where its stem forks: each wand's foot and tip as [outward, up, aside]. The first is the stem itself, carried on.
WANDS = [((0, 0, 0), (.080, .300, 0)), ((.010, .035, 0), (.070, .235, .078)), ((.018, .070, 0), (.100, .262, -.066)),
         ((.032, .120, 0), (.040, .285, -.030)), ((.006, .020, 0), (.128, .185, .020))]
# Stems: which way (turns), how far out and how high they fork. One side stands taller.
STEMS = [
    [(.02, .150, .135), (.11, .085, .265), (.19, .165, .075), (.28, .100, .215), (.37, .170, .110), (.46, .080, .240), (.54, .175, .050),
     (.63, .100, .160), (.72, .160, .085), (.81, .070, .200), (.90, .165, .060), (.06, .025, .300), (.33, .035, .180)],
    [(.05, .095, .200), (.13, .170, .070), (.22, .080, .275), (.30, .160, .130), (.39, .070, .295), (.48, .165, .090), (.56, .095, .185),
     (.65, .175, .045), (.74, .085, .150), (.83, .160, .100), (.93, .175, .055), (.34, .020, .240), (.99, .040, .160)],
]

def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def polar(a): return Vector((math.cos(a), math.sin(a), 0))
def flat(v): v = Vector((v.x, v.y, 0)); return v.normalized() if v.length > 1e-5 else Vector((1, 0, 0))

def plant(v):
    r = random.Random(41 + v); sprays = []
    for turn, out, high in STEMS[v]:
        o = polar(turn * 6.283); s = Vector((o.y, -o.x, 0))    # (the game's z is -y here: aside must fall the same way in both)
        fork = o * out + UP * high; foot = polar(turn * 6.283 + r.uniform(-.35, .35)) * (.018 + out * r.uniform(.60, .88))
        put = lambda q: fork + o * q[0] + UP * q[1] + s * q[2]
        sprays.append(dict(foot=foot, fork=fork, wands=[(put(a), put(b)) for a, b in WANDS], o=o, s=s, tone=r.uniform(.90, 1.10)))
    return sprays, r

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def v(self, p, n, c): self.pos.append(p.copy()); self.nor.append(n.normalized()); self.col.append(c); return len(self.pos) - 1
    def t(self, a, b, c, face):
        n = (self.pos[b] - self.pos[a]).cross(self.pos[c] - self.pos[a]); self.tri += [a, b, c] if n.dot(face) >= 0 else [a, c, b]

RAYS = []
for k in range(90): z = 1 - (k + .5) / 90; a = k * 2.39996; q = math.sqrt(1 - z * z); RAYS.append(Vector((q * math.cos(a), q * math.sin(a), z)))
def sky(tree, p):                       # how much of the sky a point sees past the dense master
    seen = all_ = 0
    for d in RAYS:
        w = d.z * .6 + .4; all_ += w
        if tree.ray_cast(p + d * .022, d, .45)[0] is None: seen += w
    return seen / all_
def green(p, light, tone):              # dark and cool at the foot, fresh and yellower toward the tips
    t = ramp(.02, .50, p.z); k = tone * (.42 + .62 * light) * (.78 + .42 * t); return [x * k for x in mix([.66, .80, .60], [1.10, 1.06, .66], t)]

def needle(M, pts, radii, light, tone, sides=3, squash=None):
    """A stem through pts, three-sided; a radius of 0 closes it to a point."""
    way = (pts[-1] - pts[0]).normalized(); S = way.cross(UP); S = S.normalized() if S.length > .05 else Vector((1, 0, 0)); U = S.cross(way); rows = []
    if squash: S, U = squash[0], squash[0].cross(way).normalized() * squash[1]
    for p, rad in zip(pts, radii):
        l = light(p); out = flat(p) * min(1, Vector((p.x, p.y, 0)).length / .12)
        if rad == 0: rows.append([M.v(p, out * .5 + UP * .75, green(p, l, tone))]); continue
        ring = [S * math.cos(a) + U * math.sin(a) for a in [2 * math.pi * (i + .25) / sides for i in range(sides)]]
        rows.append([M.v(p + d * rad, d.normalized() * .55 + out * .45 + UP * .42, green(p, l, tone * (1.10 if d.z > -.05 else .82))) for d in ring])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            if len(a) > 1: mid = (M.pos[a[i]] + M.pos[a[j]]) * .5 - sum((M.pos[q] for q in a), Vector()) / len(a)
            else: mid = (M.pos[b[i]] + M.pos[b[j]]) * .5 - sum((M.pos[q] for q in b), Vector()) / len(b)
            if len(a) > 1: M.t(a[i], a[j], b[i % len(b)], mid)
            if len(b) > 1: M.t(a[j % len(a)], b[j], b[i], mid)

def master(name, pl):
    M = Mesh(); full = lambda p: 1
    for sp in pl:
        needle(M, [sp['foot'], sp['fork']], [.010, .008], full, 1, 8)
        for a, b in sp['wands']:
            needle(M, [a, a.lerp(b, .5), b], [.007, .006, 0], full, 1, 8)
    me = bpy.data.meshes.new(name); tris = [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]; me.from_pydata(M.pos, [], tris)
    col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*[x * l for x, l in zip(c, LEAF)], 1)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, BVHTree.FromPolygons(M.pos, tris)

THICK = (.0088, .0135, .018, 0)         # a stem's radius at each level: thinner than a pixel it is only specks
def cut(pl, tree, r, level):
    M = Mesh(); light = lambda p: sky(tree, p); R = THICK[level]
    for n, sp in enumerate(pl):
        foot, fork, wands, tone = sp['foot'], sp['fork'], sp['wands'], sp['tone']; tip = wands[0][1]
        if level < 3: needle(M, [foot, fork, tip], [R * 1.15, R, 0], light, tone)
        for k, (a, b) in enumerate(wands[1:]):
            if level == 0 or level == 1 or level == 2 and k == 0: needle(M, [a, b], [R * .85, 0], light, tone * (.94 + .06 * (k % 3)))
        if level > 1:                       # the finer twigs between the wands, as one slim, flat, dark blade
            heart = fork.lerp(tip, .40) + sp['s'] * .008; w = (0, 0, .034, .062)[level]
            low = foot.lerp(fork, .55) if level < 3 else foot
            needle(M, [low, heart, tip if level == 3 else fork.lerp(tip, .86)], [0, w, 0], light, tone * (.80, .80, .88, .95)[level], 3, (sp['s'], .5))
        if level == 0:                  # a few small leaves, low on the wands
            for k in range(1):
                a, b = wands[n % 4 + 1]; p = a.lerp(b, .12 + .16 * (n % 3)); d = (sp['s'] * (1 if n % 2 else -1) + sp['o'] * .5 + UP * .5).normalized(); side = d.cross(UP).normalized(); L = r.uniform(.026, .036)
                c = [x * 1.12 for x in green(p + UP * .1, light(p + d * L), tone)]; up = UP + sp['o'] * .5
                M.t(M.v(p, up, c), M.v(p + d * L + side * L * .3, up, c), M.v(p + d * L - side * L * .3, up, c), UP)
    return M

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    for p in M.pos: p.z = max(p.z, 0)
    return [[round(c * 10000) for p in M.pos for c in game(p)], [round(c * 100) for n in M.nor for c in game(n)], [round(x * 100) for c in M.col for x in c], M.tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
data, report = [], []
for v in (0, 1):
    pl, r = plant(v); ob, tree = master(f'broom-{v}', pl); ob.location.x = v * 1.3
    levels = [cut(pl, tree, r, k) for k in range(4)]; n = len(pl)
    data.append([pack(M) for M in levels] + [[round(c * 10000) for k in range(n) for c in game(pl[k * 5 % n]['fork'])]])   # (up to nine flower on at a time: neighbours stand apart)
    report.append([len(M.tri) // 3 for M in levels])
path = os.path.join(ROOT, 'js/render3d/geometry/broom-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/broom-studio/build.py. Two bushes, each close, play zoom, distant, far [xyz/10000, normal/100, colour/100 of the leaf colour, triangles], then where each of its sprays forks [xyz/10000]. wands: the spray every stem ends in, foot and tip of each wand from the fork, [outward, up, aside].\n')
    fh.write('export default ' + json.dumps(data, separators=(',', ':')) + ';\nexport const wands = ' + json.dumps(WANDS, separators=(',', ':')) + ';\n')
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for ob in bpy.context.scene.objects: ob.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'broom.blend'))
print('BROOM close, play, distant, far:', report, os.path.getsize(path))
