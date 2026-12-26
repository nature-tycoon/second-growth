# The Northwest farm's dairy barn, after the approved mock (mock-barn.jpg, mock-prompt.md) with the fixes noted there: wide
# boards and roof sheets in soft patches of colour, bigger doors, no panes or handles too small to show.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/barn-studio/build.py -- tools/barn-studio/master
# Writes js/render3d/geometry/pnwbarn-data.js. Game units (tiles, a 4 x 3 footprint); Blender (x, y, z) is the game's
# (x, z, -y), so the front, the game's south, is -y here. The same builder makes the dense master (rounded edges, grain),
# which the light is traced against, and the game's cut.
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X, Y, UP = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
RED, GREY, TRIM, ROOF, RUST, MOSS, STONE, DARK, SOFFIT = map(lin, ('bf7265', '8d857b', 'e6dcc6', '858c91', '9a6a50', '76803f', '7d7870', '2c2725', '5b4a40'))
HL, HD = 1.84, 1.275                    # the walls, half length and half depth: the old barn's, so walkers and saves see no change
END, SPLIT = 1.95, 1.2                  # the roof's ends; the seam between a gable's lower and upper boards
PROFILE = [(0, 2.55), (.80, 2.10), (1.29, 1.40), (1.43, 1.22)]  # ridge, knee, foot of the steep slope, flared eave
SAG = (.075, .04, .012, .008)

def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mul(c, k): return [x * k for x in c]

class Mesh:
    def __init__(self, dense): self.pos, self.nor, self.col, self.tri, self.dense, self.high = [], [], [], [], dense, set()
    def face(self, pts, n, cols, nors=None):
        """A flat piece facing n. cols: one colour or one a corner; nors: softer normals a corner."""
        if not isinstance(cols[0], list): cols = [cols] * len(pts)
        k = len(self.pos); self.pos += [Vector(p) for p in pts]; self.col += cols
        self.nor += [Vector(m).normalized() for m in (nors or [n] * len(pts))]
        for i in range(1, len(pts) - 1):
            a, b, c = pts[0], pts[i], pts[i + 1]; flip = (b - a).cross(c - a).dot(n) < 0
            self.tri += [k, k + i + 1, k + i] if flip else [k, k + i, k + i + 1]
    def box(self, c, u, v, w, hu, hv, hw, col, ends=True, soft=.35):
        """A length of timber centred on c, its outward side along w; no back. Its normals lean to the corners, so it looks rounded."""
        if self.dense: return self.timber(c, u, v, w, hu, hv, hw, col)
        for n, a, b, hn, ha, hb in [(w, u, v, hw, hu, hv), (v, u, w, hv, hu, hw), (-v, u, w, hv, hu, hw)] + ([(u, v, w, hu, hv, hw), (-u, v, w, hu, hv, hw)] if ends else []):
            q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            self.face([c + n * hn + a * ha * i + b * hb * j for i, j in q], n, col, [n + (a * i * (.2 if a is u else 1) + b * j) * soft for i, j in q])
    def timber(self, c, u, v, w, hu, hv, hw, col):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
        for x in bm.verts: x.co = c + u * x.co.x * hu + v * x.co.y * hv + w * x.co.z * hw
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(hu, hv, hw) * .55, segments=3, profile=.5, affect='EDGES'); bm.normal_update()
        for f in bm.faces: self.face([x.co.copy() for x in f.verts], f.normal.copy(), col)
        bm.free()

# ------------------------------------------------------------------ walls
def boards(M, r, base, u, n, lo, hi, zlo, top, wide=.235):
    """Upright boards from lo to hi along u, each a raised face with a shaded groove either side."""
    count = max(1, round((hi - lo) / wide)); cuts = [lo] + sorted(lo + (hi - lo) * (k + (r.random() - .5) * .3) / count for k in range(1, count)) + [hi]
    for a, b in zip(cuts, cuts[1:]):
        old = r.random() < .13; tone = mul(mix(RED, GREY, .85 if old else r.random() * .16), .88 + r.random() * .24)
        g, out = .02, .026; zt = (top(a), top(b))
        if min(zt) - zlo < .02: continue
        rows = [0, .3, 1] if zlo == 0 else [0, 1]
        if M.dense: rows = [i / 24 for i in range(25)]
        P = lambda q, t, o: base + u * q + n * o + UP * (zlo + ((zt[0] + (zt[1] - zt[0]) * (q - a) / (b - a)) - zlo) * t)
        def C(t, k=1): z = zlo + (max(zt) - zlo) * t; return mul(mix(tone, GREY, .38 * (1 - ramp(0, .34, z))), k)   # splashed and bleached at the foot
        for s, t in zip(rows, rows[1:]):
            grain = (lambda t: .002 * math.sin(t * 61 + a * 40)) if M.dense else (lambda t: 0)
            M.face([P(a + g, s, out + grain(s)), P(b - g, s, out + grain(s)), P(b - g, t, out + grain(t)), P(a + g, t, out + grain(t))], n, [C(s), C(s), C(t), C(t)], [n - u * .22, n + u * .22, n + u * .22, n - u * .22])
            for e, i, d in ((a, a + g, -1), (b, b - g, 1)): M.face([P(e, s, 0), P(i, s, out), P(i, t, out), P(e, t, 0)], n + u * d, [C(s, .42), C(s, .8), C(t, .8), C(t, .42)])

def height(y):                          # the underside of the roof over a gable
    y = abs(y)
    for (a, za), (b, zb) in zip(PROFILE, PROFILE[1:]):
        if y <= b: return za + (zb - za) * (y - a) / (b - a) - .05
    return PROFILE[-1][1]

def window(M, c, u, n, w, h, t):
    M.face([c + u * i * w + UP * j * h + n * .034 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, [mul(DARK, 1.0)] * 2 + [mul(DARK, 2.2)] * 2)
    for s in (-1, 1): M.box(c + UP * s * h + n * .04, u, UP, n, w + t * 1.3, t, .03, TRIM); M.box(c + u * s * w + n * .036, UP, u, n, h, t, .026, TRIM, False)
    if h > .15: M.box(c + n * .034, UP, u, n, h, t * .45, .012, TRIM, False)

def door(M, c, u, n, w, h, red, leaf=1):
    """A leaf in its frame, a middle rail and a brace either side of it, leaning toward the opening edge."""
    r = random.Random(9); t = .042
    for k in range(3): a, b = -w + 2 * w * k / 3, -w + 2 * w * (k + 1) / 3; M.face([c + u * i + UP * j * h + n * .036 for i, j in ((a, -1), (b, -1), (b, 1), (a, 1))], n, mul(red, .74 + r.random() * .16))
    for s in (-1, 1): M.box(c + u * s * (w - t) + n * .05, UP, u, n, h, t, .03, TRIM, False); M.box(c + UP * s * (h - t) + n * .05, u, UP, n, w, t, .032, TRIM, False)
    M.box(c + n * .05, u, UP, n, w, t, .032, TRIM, False)
    for s in (-1, 1):
        d = (u * (w - t) * 2 * leaf * s + UP * (h - t)); q = d.normalized(); M.box(c + UP * s * h * .5 + n * .044, q, q.cross(n), n, d.length / 2 - t * .4, t * .8, .026, TRIM, False)

def walls(M):
    r = random.Random(4); eave = lambda q: 1.33; DW, DH = .70, 1.04
    front, back = -Y * HD, Y * HD
    for base, n, w, h in ((front, -Y, DW, DH), (back, Y, .40, .92)):
        boards(M, r, base, X, n, -HL, -w, 0, eave); boards(M, r, base, X, n, w, HL, 0, eave); boards(M, r, base, X, n, -w, w, h, eave)
        for s in ((-1, 1) if w > .5 else (0,)): door(M, base + X * s * w / 2 + UP * h / 2, X, n, w / 2 if s else w, h / 2, RED, -(s or 1))
        M.box(base + UP * (h + .035) + n * .06, X, UP, n, w * 1.62, .032, .05, TRIM)                             # the track the doors slide on
    for s in (-1, 1):
        base, n = X * HL * s, X * s
        boards(M, r, base, Y, n, -HD, HD, 0, lambda q: SPLIT)
        for a, b in ((-HD, -.80), (-.80, 0), (0, .80), (.80, HD)): boards(M, r, base + n * .016, Y, n, a, b, SPLIT, height)
        for q in (-1, 1): window(M, base + Y * q * .62 + UP * .66, Y, n, .15, .19, .034)
        if s > 0:
            door(M, base + UP * 1.80 + n * .016, Y, n, .25, .33, RED)
            for q in (-1, 1): window(M, base + Y * q * .56 + UP * 1.72 + n * .016, Y, n, .075, .09, .026)
        else: window(M, base + UP * 1.86 + n * .016, Y, n, .13, .16, .034)
        for q in (-1, 1): M.box(X * s * (HL + .005) + Y * q * (HD + .005) + UP * .635, UP, X * s, Y * q, .675, .055, .055, TRIM, False); M.face([X * s * (HL + .06) + Y * (q * (HD + .06) - q * j * .11) + UP * i for i, j in ((-.04, 0), (-.04, 1), (1.31, 1), (1.31, 0))], n, TRIM, [n + Y * q * .3, n - Y * q * .2, n - Y * q * .2, n + Y * q * .3])
    for n, u, d, L in ((-Y, X, HD, HL), (Y, X, HD, HL), (X, Y, HL, HD), (-X, Y, HL, HD)):    # a low stone footing, run on below the ground
        M.face([n * (d + .045) + u * i * (L + .045) + UP * z for i, z in ((-1, -.08), (1, -.08), (1, .05), (-1, .05))], n, STONE); M.face([n * (d + o) + u * i * (L + .045) + UP * .05 for i, o in ((-1, .045), (1, .045), (1, 0), (-1, 0))], UP, mul(STONE, 1.1))

# ------------------------------------------------------------------ roof
def roofpoint(x, t, side):
    """On the roof at x, t from 0 (ridge) to 3 (eave)."""
    k = min(2, int(t)); f = t - k; (ya, za), (yb, zb) = PROFILE[k], PROFILE[k + 1]; sag = SAG[k] + (SAG[k + 1] - SAG[k]) * f
    return Vector((x, side * (ya + (yb - ya) * f), za + (zb - za) * f - sag * (1 - (x / END) ** 2) + .012 * math.sin(x * 2.7 + side) * (t / 3)))
def slope(k, side): (ya, za), (yb, zb) = PROFILE[k], PROFILE[k + 1]; return Vector((0, side * (za - zb), yb - ya)).normalized()
def roofnormal(t, side):                # each bend is eased over, so the roof reads as one soft form
    k = min(2, int(t)); f = t - k; n = slope(k, side)
    if f < .01 and k: return (slope(k - 1, side) + n).normalized()
    if f < .01: return (n + UP * .5).normalized()
    if f > .99 and k < 2: return (slope(k + 1, side) + n).normalized()
    return n
PATCHES = [(random.Random(21 + k).uniform(-1.8, 1.8), t, s, w) for k, (t, s, w) in enumerate([(1, -1, .46), (1, -1, .34), (3, -1, .52), (3, -1, .40), (3, -1, .34), (1, 1, .5), (3, 1, .6), (3, 1, .45), (1, 1, .36), (3, 1, .45)])]
RUSTS = [(random.Random(50 + k).uniform(-1.9, 1.9), t, s, w) for k, (t, s, w) in enumerate([(.4, -1, .26), (1.7, -1, .30), (2.2, -1, .22), (1.4, -1, .2), (2.9, -1, .24), (.8, 1, .3), (1.8, 1, .3), (2.5, 1, .24), (.3, 1, .2)])]
def roofcolour(x, t, side, sheet):
    c = mul(ROOF, sheet)
    near = lambda spots, stretch: max([1 - ramp(.25, 1, math.hypot((x - a) / w, (t - b) / (w * stretch))) for a, b, s, w in spots if s == side] or [0])
    c = mix(c, RUST, .55 * near(RUSTS, 2.4)); return mix(c, MOSS, .62 * near(PATCHES, .7))

def roof(M):
    r = random.Random(12); N = 11; edge = [-END + 2 * END * k / N for k in range(N + 1)]
    ts = [i * 3 / 48 for i in range(49)] if M.dense else [0, .5, 1, 1.5, 2, 3]
    for side in (-1, 1):
        for a, b in zip(edge, edge[1:]):
            tone = .88 + r.random() * .24; m = 8 if M.dense else 2; xs = [a + (b - a) * i / m for i in range(m + 1)]
            for s, t in zip(ts, ts[1:]):
                for i, j in zip(xs, xs[1:]):
                    q = [(i, s), (j, s), (j, t), (i, t)]; e = 1e-4
                    M.high.update(range(len(M.pos), len(M.pos) + 4))   # (traced from above the seams, or every sheet looks puffed up)
                    M.face([roofpoint(x, y, side) for x, y in q], slope(min(2, int(s + e)), side), [roofcolour(x, y, side, tone) for x, y in q], [roofnormal(y, side) for x, y in q])
        for k, x in enumerate(edge):                       # the raised seams between sheets: a low ridge, two faces
            x = min(END - .02, max(-END + .02, x))
            for s, t in ((0, 1), (1, 2), (2, 3)):
                n = slope(s, side); tone = lambda y: mul(roofcolour(x, y, side, 1), 1.12)
                for d in (-1, 1):
                    M.high.update(range(len(M.pos), len(M.pos) + 4)); M.face([roofpoint(x, s, side) + n * .032, roofpoint(x, t, side) + n * .032, roofpoint(x + d * .026, t, side), roofpoint(x + d * .026, s, side)], n + X * d, [tone(s), tone(t), mul(tone(t), .80), mul(tone(s), .80)], [n + X * d * .3] * 2 + [n + X * d] * 2)
        drop = UP * -.055
        for k in range(3):                                 # boarded underneath: it casts the shadow, and shows from the ground
            M.face([roofpoint(x, y, side) + drop for x, y in ((-END, k), (0, k), (END, k), (END, k + 1), (0, k + 1), (-END, k + 1))], -slope(k, side), SOFFIT)
        for a, b in ((-END, 0), (0, END)): M.face([roofpoint(a, 3, side), roofpoint(b, 3, side), roofpoint(b, 3, side) + drop, roofpoint(a, 3, side) + drop], Y * side, mul(ROOF, .8))
        for e in (-1, 1):                                  # the pale boards along each gable
            for k in range(3):
                p, q = roofpoint(END * e, k, side), roofpoint(END * e, k + 1, side); i = slope(k, side) * -.12; o = X * e * .02
                M.face([p + o, q + o, q + o + i, p + o + i], X * e, TRIM, [X * e + slope(k, side) * .35] * 2 + [X * e - slope(k, side) * .35] * 2)
                M.face([p + o + i, q + o + i, q + i - X * e * .05, p + i - X * e * .05], -slope(k, side), mul(TRIM, .8)); M.face([p + o, q + o, q - X * e * .05, p - X * e * .05], slope(k, side), TRIM)
    for a, b in zip(edge, edge[1:]):                       # the ridge cap
        for s in (-1, 1): M.face([roofpoint(a, 0, 1) + UP * .04, roofpoint(b, 0, 1) + UP * .04, roofpoint(b, .11, s) + UP * .022, roofpoint(a, .11, s) + UP * .022], slope(0, s), mul(ROOF, 1.12), [UP] * 2 + [slope(0, s)] * 2)

def hood(M):                                               # the hay hood: the ridge runs on past the gable to a point
    tip = Vector((2.30, 0, 2.565)); top = roofpoint(END - .02, 0, 1) + UP * .03
    for s in (-1, 1):
        foot = roofpoint(END + .02, .70, s) + UP * .012; n = (tip - top).cross(foot - top); n = n if n.z > 0 else -n; n.normalize()
        M.face([top, tip, foot], n, [ROOF, mul(ROOF, 1.1), ROOF], [n + UP * .3, n + UP * .3, n]); M.face([p - UP * .05 for p in (top, tip, foot)], -n, SOFFIT)
        d = foot - tip; q = d.normalized(); out = (q.cross(n)); out = out if out.x > 0 else -out
        M.box((tip + foot) / 2 - n * .035, q, n, out, d.length / 2 + .01, .05, .022, TRIM, True)
        a, b = Vector((HL + .05, s * .27, 1.98)), Vector((2.12, s * .17, 2.37)); d = b - a; q = d.normalized(); v = q.cross(Y * s).normalized(); M.box((a + b) / 2, q, v, Y * s, d.length / 2, .024, .022, TRIM, False)  # its braces

def cupola(M):
    z = 2.40; h = .17
    for n, u in ((-Y, X), (Y, X), (X, Y), (-X, Y)):
        p = lambda i, y, o=0: n * (h + o) + u * i + UP * y
        M.face([p(-h, z), p(h, z), p(h, 2.86), p(-h, 2.86)], n, RED, [n - u * .3, n + u * .3, n + u * .3, n - u * .3])
        M.face([p(-.10, 2.66, .004), p(.10, 2.66, .004), p(.10, 2.82, .004), p(-.10, 2.82, .004)], n, DARK)
        for y in (2.695, 2.755): M.face([p(-.10, y, .02), p(.10, y, .02), p(.10, y + .035, .006), p(-.10, y + .035, .006)], n + UP * .7, mul(RED, .95))
        M.box(p(0, 2.615, .01), u, UP, n, h + .035, .025, .025, TRIM, False)
        a, b, t = n * .27 - u * .27 + UP * 2.85, n * .27 + u * .27 + UP * 2.85, UP * 3.06; s = (b - a).cross(t - a); s = s if s.z > 0 else -s; s.normalize()
        M.face([a, b, t], s, [mul(ROOF, .92), mul(ROOF, .92), mul(ROOF, 1.1)], [s - u * .25, s + u * .25, s]); M.face([a, b, b - UP * .03, a - UP * .03], n, TRIM); M.face([a - UP * .03, b - UP * .03, UP * 2.82], -UP, SOFFIT)
        M.face([UP * 3.12, n * .022 + u * .022 + UP * 3.03, n * .022 - u * .022 + UP * 3.03], n, mul(ROOF, .8))

def barn(dense):
    M = Mesh(dense); walls(M); roof(M); hood(M); cupola(M); return M

# ------------------------------------------------------------------ light, traced against the dense master
RAYS = []
for k in range(64): z = math.sqrt((k + .5) / 64); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n, lift=.012):
    t = n.cross(UP if abs(n.z) < .9 else X).normalized(); b = n.cross(t); open_ = 0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(p + n * lift, d, .9)[3]; open_ += min(1, (hit or .9) / .9) ** .7 if hit is not None else 1
        if d.z < 0 and p.z / -d.z < .9: open_ -= .45 * (1 - p.z / -d.z / .9) if hit is None else 0   # the ground is near
    return max(0, open_ / len(RAYS))
def shade(M, tree):
    parts = {}
    for i in range(0, len(M.tri), 3):
        for a in M.tri[i:i + 3]: parts.setdefault(a, []).append(sum((M.pos[j] for j in M.tri[i:i + 3]), Vector()) / 3)
    for v, c in parts.items():           # (sampled a little in from the corner, or trim lying over a board's end blacks it out)
        m = sum(c, Vector()) / len(c); p = M.pos[v].lerp(m, .14); k = .40 + .60 * light(tree, p, M.nor[v], .05 if v in M.high else .012); M.col[v] = [x * k * (1 + .03 * (1 - k)) if i == 0 else x * k for i, x in enumerate(M.col[v])]

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    seen, order, tri = {}, [], []
    for i in M.tri:
        key = tuple([round(c * 10000) for c in game(M.pos[i])] + [round(c * 100) for c in game(M.nor[i])] + [round(c * 1000) for c in M.col[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
dense, cut = barn(True), barn(False)
tree = BVHTree.FromPolygons(dense.pos, [dense.tri[i:i + 3] for i in range(0, len(dense.tri), 3)]); shade(cut, tree)
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
for name, M, x in (('barn-master', dense, 0), ('barn-game', cut, 6)):
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob.location.x = x; me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
path = os.path.join(ROOT, 'js/render3d/geometry/pnwbarn-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/barn-studio/build.py. The Northwest dairy barn [xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles].\n')
    fh.write('export default ' + json.dumps(pack(cut), separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'barn.blend'))
bpy.ops.object.select_all(action='DESELECT'); bpy.data.objects['barn-master'].select_set(True); bpy.ops.wm.ply_export(filepath=os.path.join(OUT, 'barn.ply'), export_selected_objects=True, export_colors='LINEAR')
print('BARN master', len(dense.tri) // 3, 'game', len(cut.tri) // 3, 'bytes', os.path.getsize(path))
