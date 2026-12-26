# The beaver dam, after the approved mock (mock-dam.jpg, mock-prompt.md) with the fixes noted there: about half the sticks
# and bigger, no forks or grain, paler and greyer, mostly sloping down with the flow, some of them crossing the joints.
#   nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/dam-studio/build.py -- tools/dam-studio/master
# Writes js/render3d/geometry/beaverdam-data.js. One piece, 1 long, drawn on every edge a dam holds (flora.js), 1.15 long and
# stretched in height, so sticks keep to low angles. Blender (x, y, z) is the game's (x, z, -y): downstream, the game's +z,
# is -y here. The dense master (round sticks, lumpy mud) is what the light is traced against.
import bpy, json, math, os, random, sys
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1))
SEED = int(args[1]) if len(args) > 1 else 21
CREST, STEP = .16, 1 / 1.15             # the water line's height on the model; a neighbour's distance, in the model's own length
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
PEELED, PALE, GREY, BARK, MUD, WET = map(lin, ('b5aa97', 'c2b9a8', '9c978f', '877c71', '6f6559', '54493f'))
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def mul(c, k): return [x * k for x in c]

# the bank across the flow, s downstream (+) to upstream (-): a long front slope, a rounded muddy back
PROFILE = [(.34, -.10), (.30, .0), (.15, .10), (.0, .152), (-.13, .115), (-.27, -.06)]
def bank(s):
    for (a, za), (b, zb) in zip(PROFILE, PROFILE[1:]):
        if a >= s >= b: return za + (zb - za) * (a - s) / (a - b)
    return -.10
def swell(x): return 1 - .07 * min(1, abs(x) / .5) ** 2     # a little lower toward each joint, so two pieces never share a face

class Mesh:
    def __init__(self): self.pos, self.nor, self.col, self.tri = [], [], [], []
    def face(self, pts, nors, cols, out):
        k = len(self.pos); self.pos += pts; self.nor += [n.normalized() for n in nors]; self.col += cols
        for i in range(1, len(pts) - 1):
            flip = (pts[i] - pts[0]).cross(pts[i + 1] - pts[0]).dot(out) < 0
            self.tri += [k, k + i + 1, k + i] if flip else [k, k + i, k + i + 1]

def mud(M, dense):
    rows = [(a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8) for a, b in zip(PROFILE, PROFILE[1:]) for i in range(8)] + [PROFILE[-1]] if dense else PROFILE
    xs = [-.5 + i / 48 for i in range(49)] if dense else [-.5, -.17, .17, .5]
    def P(x, s, z):
        k = swell(x); p = Vector((x, -s * k, z * k))
        w = noise.noise(Vector((x * 5, s * 6, 3))) * (.012 if abs(x) < .45 else 0); return p + Vector((0, 0, w if z > 0 else 0))
    def N(i):
        a, b = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 1)]; return Vector((0, -(b[1] - a[1]), a[0] - b[0]))   # (s falls along the profile: up, and out from the slope)
    def C(s, z): return mix(MUD, WET, min(1, max(0, .35 - s * 2.2))) if z > .02 else mul(WET, .9)
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for x, y in zip(xs, xs[1:]):
            q = [P(x, *a), P(y, *a), P(y, *b), P(x, *b)]; M.face(q, [N(i), N(i), N(i + 1), N(i + 1)], [C(*a), C(*a), C(*b), C(*b)], N(i) + N(i + 1))
    if not dense:                       # its two ends, seen only where a line stops short of the bank
        for e in (-1, 1): M.face([P(e * .5, *r) for r in rows], [Vector((e, 0, .2))] * len(rows), [mul(C(*r), .8) for r in rows], Vector((e, 0, 0)))

# x and s of the high end, x and s of the low end, thickness, colour, layer, how far the high end pokes up
def heap(seed):
    """The sticks: x and s of the high end, of the low end, thickness, colour, layer, how far the high end pokes up. Shared out evenly
    along the piece, then jostled; most lean the same way as their neighbours, or they cross in neat Xs like a fence."""
    r = random.Random(seed); out = []; hues = [PEELED, GREY, PALE, BARK, GREY, PEELED, GREY]; u = r.uniform
    def add(n, high, length, lean, thick, layer, poke=(0, 0)):
        for k in range(n):
            x = ((k + .5 + u(-.35, .35)) / n - .5) * STEP; s = u(*high); a = math.radians(lean(x)); L = u(*length)
            x0, x1 = x - math.sin(a) * L / 2, x + math.sin(a) * L / 2
            out.append((x0, s, x1, min(.41, s + math.cos(a) * L), u(*thick), hues[(len(out) * 3 + r.randrange(2)) % 7], layer, u(*poke)))
    add(11, (-.06, .08), (.32, .46), lambda x: 24 * math.sin(x * 9 + 1) + u(-14, 14), (.024, .034), 0)            # down the front with the flow
    add(8, (.02, .16), (.24, .44), lambda x: r.choice((-1, 1, 1)) * u(32, 68), (.020, .030), 1)                    # jammed across those
    add(3, (.24, .32), (.24, .36), lambda x: r.choice((-1, 1)) * u(70, 88), (.022, .028), .3)                      # along the foot, half in the stream
    add(7, (-.15, -.07), (.22, .40), lambda x: r.choice((-1, 1)) * u(25, 74), (.019, .029), 1, (.0, .05))          # over the crest, ends sticking up unevenly
    return out
def lay(x0, s0, x1, s1, r, layer, poke):
    """The stick's two ends, resting on the bank: raised until none of it is buried by more than half its thickness."""
    a, b = Vector((x0, -s0, bank(s0) + poke)), Vector((x1, -s1, max(-.02, bank(s1))))
    lift = max(bank(-p.y) * swell(p.x) - p.z for p in (a.lerp(b, i / 12) for i in range(13)))
    return [p + UP * (max(0, lift) + r * (.25 + layer * .95)) for p in (a, b)]
def sticks(M, dense):
    r = random.Random(7)
    for x0, s0, x1, s1, t, colour, layer, poke in heap(SEED):
        a, b = lay(x0, s0, x1, s1, t, layer, poke); d = (b - a).normalized(); side = d.cross(UP).normalized(); up = side.cross(d); tone = mul(colour, .92 + r.random() * .16)
        n = 14 if dense else 3; k = 12 if dense else 1; ring = []
        turn = [math.tau * i / n + math.pi / 2 for i in range(n)]            # (a corner up: seen from above, two faces that shade as one round one)
        bow = (r.random() - .5) * .03 if dense else 0
        def at(f, q): R = t * (.92 if f < .5 else .80) * (1 if dense else 1.12); return a.lerp(b, f) + side * bow * math.sin(f * math.pi) + (side * math.cos(q) + up * math.sin(q)) * R
        def nor(q): return side * math.cos(q) + up * math.sin(q)
        def soft(q): return nor(q) if dense else nor(q) + up * .7 * max(0, 1 + math.sin(q) * .5)   # (rounder than its three sides)
        for i in range(n):
            q, w = turn[i], turn[(i + 1) % n]
            if not dense and i == 1 and not poke: continue                  # its underside lies on the bank
            for j in range(k):
                f, g = j / k, (j + 1) / k; M.face([at(f, q), at(f, w), at(g, w), at(g, q)], [soft(q), soft(w), soft(w), soft(q)], [mul(tone, 1.0)] * 4, nor(q) + nor(w))
        for f, o in ((0, -d), (1, d)) if layer else ((1, d),): M.face([at(f, q) for q in turn], [o + UP * .3] * n, [mix(tone, PALE, .55)] * n, o)   # cut ends, paler

def dam(dense): M = Mesh(); mud(M, dense); sticks(M, dense); return M

RAYS = []
for k in range(96): z = math.sqrt((k + .5) / 96); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n):
    t = n.cross(UP if abs(n.z) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); far = .22; total = 0
    for x, y, z in RAYS:
        hit = tree.ray_cast(p + n * .012, t * x + b * y + n * z, far)[3]; total += 1 if hit is None else (hit / far) ** .7
    return total / len(RAYS)
def shade(M, tree):
    parts = {}
    for i in range(0, len(M.tri), 3):
        for a in M.tri[i:i + 3]: parts.setdefault(a, []).append(sum((M.pos[j] for j in M.tri[i:i + 3]), Vector()) / 3)
    for v, c in parts.items():
        m = sum(c, Vector()) / len(c); k = .42 + .58 * light(tree, M.pos[v].lerp(m, .2), M.nor[v]); M.col[v] = [x * k for x in M.col[v]]

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    seen, order, tri = {}, [], []
    for i in M.tri:
        key = tuple([round(c * 10000) for c in game(M.pos[i])] + [round(c * 100) for c in game(M.nor[i])] + [round(c * 1000) for c in M.col[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
dense, cut = dam(True), dam(False)
pos, tri = [], []                       # traced with a neighbour at each end, as it stands in the game
for x in (-STEP, 0, STEP): k = len(pos); pos += [p + Vector((x, 0, 0)) for p in dense.pos]; tri += [[a + k for a in dense.tri[i:i + 3]] for i in range(0, len(dense.tri), 3)]
shade(cut, BVHTree.FromPolygons(pos, tri))
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
for name, M, y in (('dam-master', dense, 0), ('dam-game', cut, 1)):
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob.location.y = y; me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/beaverdam-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/dam-studio/build.py. One piece of beaver dam [xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles].\n')
    fh.write('export default ' + json.dumps(pack(cut), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dam.blend'))
print('DAM master', len(dense.tri) // 3, 'game', len(cut.tri) // 3, 'bytes', os.path.getsize(path))
