# The Northwest farm's house, silo, shed and tractor, one set with the dairy barn (tools/barn-studio/build.py), after the
# approved mock (mock-farm.jpg) with the fixes noted in mock-prompt.md: large clear parts, nothing too small to show.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/farm-studio/build.py -- tools/farm-studio/master
# Writes js/render3d/geometry/pnwfarm-data.js. Game units (tiles); Blender (x, y, z) is the game's (x, z, -y), so a front,
# the game's south, is -y here. Each builder makes the dense master the light is traced against, and the game's cut.
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X, Y, UP = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
# (the barn's own colours, and a few more)
RED, GREY, TRIM, ROOF, RUST, MOSS, STONE, DARK, SOFFIT = map(lin, ('bf7265', '8d857b', 'e6dcc6', '858c91', '9a6a50', '76803f', '7d7870', '2c2725', '5b4a40'))
SIDING, WOOD, BRICK, CONCRETE, HOOP, TYRE, PAINT, IRON = map(lin, ('ddd3bd', '9c8468', 'b06a58', 'b3aea2', '98948d', '3b3835', 'bd605a', '5a5450'))

def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def ramp(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mul(c, k): return [x * k for x in c]
def V(*a): return Vector(a)

class Mesh:
    def __init__(self, dense): self.pos, self.nor, self.col, self.tri, self.mid, self.dense, self.high = [], [], [], [], [], dense, set()
    def face(self, pts, n, cols, nors=None):
        """A flat piece facing n. cols: one colour or one a corner; nors: softer normals a corner."""
        if not isinstance(cols[0], list): cols = [cols] * len(pts)
        k = len(self.pos); self.pos += [Vector(p) for p in pts]; self.col += cols; self.mid += [sum(map(Vector, pts), Vector()) / len(pts)] * len(pts)
        self.nor += [Vector(m).normalized() for m in (nors or [n] * len(pts))]
        for i in range(1, len(pts) - 1):
            a, b, c = pts[0], pts[i], pts[i + 1]; cr = (b - a).cross(c - a)
            if cr.length < 1e-9: continue
            self.tri += [k, k + i + 1, k + i] if cr.dot(n) < 0 else [k, k + i, k + i + 1]
    def roof(self, *a): self.high.update(range(len(self.pos), len(self.pos) + len(a[0]))); self.face(*a)
    def box(self, c, u, v, w, hu, hv, hw, col, ends=True, soft=.35):
        """A length of timber centred on c, its outward side along w; no back. Its normals lean to the corners, so it looks rounded."""
        if self.dense: return self.timber(c, u, v, w, hu, hv, hw, col)
        for n, a, b, hn, ha, hb in [(w, u, v, hw, hu, hv), (v, u, w, hv, hu, hw), (-v, u, w, hv, hu, hw)] + ([(u, v, w, hu, hv, hw), (-u, v, w, hu, hv, hw)] if ends else []):
            q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            self.face([c + n * hn + a * ha * i + b * hb * j for i, j in q], n, col, [n + (a * i * (.2 if a is u else 1) + b * j) * soft for i, j in q])
    def post(self, c, u, v, w, hu, hv, hw, col):
        """A timber seen from every side: its two ends are left off."""
        if self.dense: return self.timber(c, u, v, w, hu, hv, hw, col)
        self.box(c, u, v, w, hu, hv, hw, col, False); self.face([c - w * hw + u * hu * i + v * hv * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], -w, col)
    def timber(self, c, u, v, w, hu, hv, hw, col):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
        for x in bm.verts: x.co = c + u * x.co.x * hu + v * x.co.y * hv + w * x.co.z * hw
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(hu, hv, hw) * .55, segments=3, profile=.5, affect='EDGES'); bm.normal_update()
        for f in bm.faces: self.face([x.co.copy() for x in f.verts], f.normal.copy(), col)
        bm.free()
    def lathe(self, c, axis, rows, segs, colour, soft=()):
        """Turned round axis from c. rows: (radius, along the axis); soft: the rows whose bend is eased over; colour(k, row)."""
        if self.dense: segs *= 2
        a = axis.cross(Y if abs(axis.y) < .9 else X).normalized(); b = axis.cross(a); at = lambda k: a * math.cos(k * math.tau / segs) + b * math.sin(k * math.tau / segs)
        lean = []
        for (r, h), (q, g) in zip(rows, rows[1:]): L = math.hypot(q - r, g - h) or 1; lean.append(((g - h) / L, -(q - r) / L))
        for i, ((r, h), (q, g)) in enumerate(zip(rows, rows[1:])):
            ends = []
            for j, other in ((i, i - 1), (i + 1, i + 1)): ends.append((lean[i][0] + lean[other][0], lean[i][1] + lean[other][1]) if j in soft and 0 <= other < len(lean) else lean[i])
            for k in range(segs):
                p, s, m = at(k), at(k + 1), at(k + .5); kk = k // 2 if self.dense else k; cs = [colour(kk, i), colour(kk, i + 1)]
                n = m * lean[i][0] + axis * lean[i][1]; N = lambda d, e: d * e[0] + axis * e[1]
                pts = [c + p * r + axis * h, c + s * r + axis * h, c + s * q + axis * g, c + p * q + axis * g]; cols = [cs[0], cs[0], cs[1], cs[1]]; nors = [N(p, ends[0]), N(s, ends[0]), N(s, ends[1]), N(p, ends[1])]
                keep = [0, 1, 2, 3] if r and q else [0, 1, 2] if r else [0, 2, 3]
                self.face([pts[x] for x in keep], n, [cols[x] for x in keep], [nors[x] if nors[x].length > .01 else n for x in keep])

# ------------------------------------------------------------------ shared parts
def boards(M, r, base, u, n, lo, hi, zlo, top, wide=.235):
    """The barn's upright boards from lo to hi along u, each a raised face with a shaded groove either side."""
    count = max(1, round((hi - lo) / wide)); cuts = [lo] + sorted(lo + (hi - lo) * (k + (r.random() - .5) * .3) / count for k in range(1, count)) + [hi]
    for a, b in zip(cuts, cuts[1:]):
        old = r.random() < .13; tone = mul(mix(RED, GREY, .85 if old else r.random() * .16), .88 + r.random() * .24)
        g, out = .02, .026; zt = (top(a), top(b)); rows = [0, .3, 1] if zlo == 0 else [0, 1]
        P = lambda q, t, o: base + u * q + n * o + UP * (zlo + ((zt[0] + (zt[1] - zt[0]) * (q - a) / (b - a)) - zlo) * t)
        def C(t, k=1): return mul(mix(tone, GREY, .38 * (1 - ramp(0, .34, zlo + (max(zt) - zlo) * t))), k)
        for s, t in zip(rows, rows[1:]):
            M.face([P(a + g, s, out), P(b - g, s, out), P(b - g, t, out), P(a + g, t, out)], n, [C(s), C(s), C(t), C(t)], [n - u * .22, n + u * .22, n + u * .22, n - u * .22])
            for e, i, d in ((a, a + g, -1), (b, b - g, 1)): M.face([P(e, s, 0), P(i, s, out), P(i, t, out), P(e, t, 0)], n + u * d, [C(s, .42), C(s, .8), C(t, .8), C(t, .42)])

def laps(M, r, base, u, n, lo, hi, zs):
    """Lapped boards lying level, each leaning out over the one below. lo, hi: the wall's ends at a height."""
    for a, b in zip(zs, zs[1:]):
        cuts = [0, r.uniform(.3, .7), 1] if hi(a) - lo(a) > 1.2 else [0, 1]; P = lambda t, z, o: base + u * (lo(z) + (hi(z) - lo(z)) * t) + n * o + UP * z
        for s, t in zip(cuts, cuts[1:]):
            tone = mul(mix(SIDING, GREY, .3 if r.random() < .06 else r.random() * .10), .95 + r.random() * .09); foot = mix(tone, MOSS, .22 * (1 - ramp(.05, .4, a)))
            M.face([P(s, a, .026), P(t, a, .026), P(t, b, .005), P(s, b, .005)], n, [foot, foot, mul(tone, .84), mul(tone, .84)], [n + UP * .05] * 2 + [n + UP * .25] * 2)
            M.face([P(s, a, .026), P(t, a, .026), P(t, a, 0), P(s, a, 0)], -UP, mul(tone, .45))

def window(M, c, u, n, w, h, t):
    M.face([c + u * i * w + UP * j * h + n * .034 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, [mul(DARK, 1.0)] * 2 + [mul(DARK, 2.2)] * 2)
    for s in (-1, 1): M.box(c + UP * s * h + n * .04, u, UP, n, w + t * 1.3, t, .03, TRIM); M.box(c + u * s * w + n * .036, UP, u, n, h, t, .026, TRIM, False)
    M.box(c + n * .034, u, UP, n, w, t * .5, .012, TRIM, False)

def sheets(M, seed, end, P, n, N, rust, moss, rows=(0, .5, 1), top=None, wide=.02, barge=True):
    """A slope of metal roof: P(x, t), t from 0 (top) to 1 (eave), in N sheets with a raised seam between, boarded underneath.
    rust, moss: soft patches (x, t, size). top: the normal the top edge is eased to; without one the top edge is a finished one."""
    r = random.Random(seed); edge = [-end + 2 * end * k / N for k in range(N + 1)]; down = (P(0, 1) - P(0, 0)).normalized(); long = (P(0, 1) - P(0, 0)).length; drop = UP * -.05
    near = lambda x, t, spots: max([1 - ramp(.25, 1, math.hypot((x - a) / w, (t - b) * long / (w * 1.4))) for a, b, w in spots] or [0])
    def C(x, t, k): return mix(mix(mul(ROOF, k), RUST, .55 * near(x, t, rust)), MOSS, .62 * near(x, t, moss))
    ts = [i / 12 for i in range(13)] if M.dense else rows; nor = lambda t: n + top * .6 if top and t < .01 else n
    for a, b in zip(edge, edge[1:]):
        tone = .88 + r.random() * .24; m = 6 if M.dense else 2; xs = [a + (b - a) * i / m for i in range(m + 1)]
        for s, t in zip(ts, ts[1:]):
            for i, j in zip(xs, xs[1:]): q = [(i, s), (j, s), (j, t), (i, t)]; M.roof([P(*p) for p in q], n, [C(*p, tone) for p in q], [nor(p[1]) for p in q])
    for x in edge[0 if not barge else 1:len(edge) if not barge else -1]:
        for d in (-1, 1): M.roof([P(x, 0) + n * .03, P(x, 1) + n * .03, P(x + d * wide, 1), P(x + d * wide, 0)], n + X * d, [C(x, 0, 1.12), C(x, 1, 1.12), C(x, 1, .88), C(x, 0, .88)], [n + X * d * .3] * 2 + [n + X * d] * 2)
        M.face([P(x - wide, 1), P(x + wide, 1), P(x, 1) + n * .03], down, mul(ROOF, .9))
    for a, b in ((-end, 0), (0, end)):                     # (it casts the shadow, and shows from the ground)
        M.face([P(a, 0) + drop, P(b, 0) + drop, P(b, 1) + drop, P(a, 1) + drop], -n, SOFFIT); M.face([P(a, 1), P(b, 1), P(b, 1) + drop, P(a, 1) + drop], V(0, down.y, 0).normalized(), mul(ROOF, .8))
        if not top: M.face([P(a, 0), P(b, 0), P(b, 0) + drop, P(a, 0) + drop], V(0, -down.y, 0).normalized(), mul(ROOF, .8))
    for e in (-1, 1): M.box((P(end * e, 0) + P(end * e, 1)) / 2 - n * .036, down, n, X * e, long / 2, .045, .022, TRIM)

def footing(M, x, y0, y1, h=.06):
    c = V(0, (y0 + y1) / 2, 0); d = (y1 - y0) / 2
    for n, u, a, b in ((-Y, X, d, x), (Y, X, d, x), (X, Y, x, d), (-X, Y, x, d)):
        M.face([c + n * (a + .04) + u * i * (b + .04) + UP * z for i, z in ((-1, -.08), (1, -.08), (1, h), (-1, h))], n, STONE); M.face([c + n * (a + o) + u * i * (b + .04) + UP * h for i, o in ((-1, .04), (1, .04), (1, 0), (-1, 0))], UP, mul(STONE, 1.1))

# ------------------------------------------------------------------ the house: a storey and a half, ridge along its length, porch to the south
def house(dense):
    M = Mesh(dense); r = random.Random(7); L, F, B, H, RIDGE = 1.34, -.47, .85, 1.16, 1.92; mid = (F + B) / 2; run = B - mid; k = (RIDGE - H) / run; END = 1.45
    front, back = Y * F, Y * B; E = H - .07; zs = [.06 + (E - .06) * i / 8 for i in range(9)]; up = [E + (RIDGE - .06 - E) * i / 5 for i in range(6)]   # (E: the walls stop under the roof)
    for base, n in ((front, -Y), (back, Y)): laps(M, r, base, X, n, lambda z: -L, lambda z: L, zs)
    for s in (-1, 1):
        laps(M, r, X * L * s, Y, X * s, lambda z: F, lambda z: B, zs); half = lambda z: min(run, max(0, (RIDGE - .05 - z) / k))
        laps(M, r, X * L * s, Y, X * s, lambda z: mid - half(z), lambda z: mid + half(z), up)
        for q in (-.36, .36): window(M, X * L * s + Y * (mid + q) + UP * .56, Y, X * s, .125, .18, .032)
        window(M, X * L * s + Y * mid + UP * 1.36, Y, X * s, .11, .15, .030)
        for y, n in ((F, -Y), (B, Y)): M.box(X * s * L + Y * y + UP * E / 2, UP, X * s, n, E / 2, .045, .045, TRIM, False); M.face([X * s * (L + .046) + Y * y - n * j * .09 + UP * z for z, j in ((0, -.5), (0, 1), (E, 1), (E, -.5))], X * s, TRIM)
    for q in (-.78, .78): window(M, front + X * q + UP * .56, X, -Y, .15, .18, .034)
    for q in (-.80, .10): window(M, back + X * q + UP * .60, X, Y, .14, .17, .032)
    for c, n, a, z0 in ((front, -Y, 0, .12), (back + X * .80, Y, 0, .06)):  # the doors
        for i in (-1, 0, 1): M.face([c + X * (i * .1 + j * .05) + n * .036 + UP * z for j, z in ((-1, z0), (1, z0), (1, .74), (-1, .74))], n, mul(WOOD, .72 + .09 * (i % 2)))
        for s in (-1, 1): M.box(c + X * s * .175 + n * .036 + UP * (z0 + .76) / 2, UP, X, n, (.76 - z0) / 2, .03, .028, TRIM, False)
        M.box(c + n * .04 + UP * .765, X, UP, n, .215, .032, .032, TRIM)
    footing(M, L, F, B)
    for side in (-1, 1):                                   # the roof, its ridge a little sagged
        n = V(0, side * k, 1).normalized(); w = run + .10
        P = lambda x, t, side=side, w=w: V(x, mid + side * w * t, RIDGE - k * w * t - .035 * (1 - (x / END) ** 2) * (1 - t * .7))
        sheets(M, 30 + side, END, P, n, 9, [(-.7, .3, .34), (.75, .75, .3), (.2, .2, .2)] if side < 0 else [(.5, .5, .36), (-.9, .7, .26)], [(1.05, .95, .42), (-.2, 1, .3)] if side < 0 else [(-.5, .9, .5), (.9, .95, .4)], top=UP)
        for a, b in ((-END, -END / 2), (-END / 2, 0), (0, END / 2), (END / 2, END)): M.roof([P(a, 0) + UP * .04, P(b, 0) + UP * .04, P(b, .11) + n * .034, P(a, .11) + n * .034], n, mul(ROOF, 1.1), [UP] * 2 + [n] * 2)
    # the chimney, in courses of brick
    c = V(.62, mid, 0); q = [1.62, 1.80, 1.90, 2.00, 2.10, 2.20]
    for n, u in ((-Y, X), (Y, X), (X, Y), (-X, Y)):
        for i, (a, b) in enumerate(zip(q, q[1:])):
            for s in (-1, 1): o = (.03 if i % 2 else -.03); M.face([c + n * .125 + u * j + UP * z for j, z in ((s * .125, a), (o, a), (o, b), (s * .125, b))], n, mul(BRICK, .84 + r.random() * .3), [n + u * s * .3, n, n, n + u * s * .3])
        M.box(c + n * .11 + UP * 2.225, u, UP, n, .155, .032, .045, mul(BRICK, .92)); M.face([c + n * o + u * j * o + UP * 2.256 for o, j in ((.11, -1), (.11, 1), (.05, 1), (.05, -1))], UP, mul(BRICK, .8))
    M.face([c + V(i * .06, j * .06, 2.25) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], UP, mul(DARK, .7))
    # the porch: across most of the front
    W, PF, TOP = 1.16, -.90, .12
    for i in range(10): a, b = -W + W * i / 5, -W + W * (i + 1) / 5; M.face([V(x, y, TOP) for x, y in ((a, F), (b, F), (b, PF), (a, PF))], UP, mul(WOOD, .84 + r.random() * .3))
    M.box(V(0, PF + .02, TOP - .035), X, UP, -Y, W, .035, .025, mul(WOOD, .8)); M.face([V(x, PF + .02, z) for x, z in ((-W, -.05), (W, -.05), (W, .06), (-W, .06))], -Y, mul(DARK, .8))
    for s in (-1, 1): M.face([V(s * W, y, z) for y, z in ((F, -.05), (PF, -.05), (PF, TOP), (F, TOP))], X * s, mul(WOOD, .6))
    M.box(V(0, -.93, .03), X, UP, -Y, .30, .035, .055, mul(WOOD, .92))
    for q in (-1.09, -.40, .40, 1.09):
        M.post(V(q, -.86, .45), UP, X, -Y, .335, .034, .034, TRIM)
        for d in ([1] if q < -1 else [-1] if q > 1 else [-1, 1]): e = V(d * .13, 0, .13); u = e.normalized(); M.post(V(q, -.86, .60) + e * .62, u, u.cross(Y), -Y, .10, .02, .02, TRIM)
    M.post(V(0, -.86, .785), X, UP, -Y, W, .035, .034, TRIM)
    PE = lambda x, t: V(x, -.455 - .525 * t, 1.0 - .155 * t)
    sheets(M, 44, 1.24, PE, V(0, -.155, .525).normalized(), 8, [(-.6, .6, .26), (.95, .4, .2)], [(.35, .9, .34), (-1.1, .95, .22)], rows=(0, 1), top=UP * .01)
    return M

# ------------------------------------------------------------------ the silo: concrete staves in iron hoops under a metal dome
def silo(dense):
    M = Mesh(dense); S, R, H = 18, .56, 2.66; r = random.Random(3); hoops = [.24, .54, .87, 1.23, 1.62, 2.02, 2.42]; zs = [.07] + hoops + [H]
    tone = {}; foot = lambda z: .30 * (1 - ramp(.05, .7, z))
    for i, (a, b) in enumerate(zip(zs, zs[1:])):           # each stave its own shade of grey, stained under the hoop above
        for k in range(S): tone[i, k] = .93 + r.random() * .13; tone[i, k, 'rust'] = .24 if r.random() < .16 else .05
        M.lathe(V(0, 0, 0), UP, [(R, a), (R, b)], S, lambda k, j, i=i, a=a, b=b: mul(mix(mix(CONCRETE, RUST, tone[i, k, 'rust'] * (1 if j else .15)), MOSS, foot(b if j else a)), tone[i, k]))
    for z in hoops: M.lathe(V(0, 0, z), UP, [(R, -.026), (R + .028, 0), (R, .026)], S, lambda k, j: mix(HOOP, RUST, .35 if (k + int(z * 9)) % 7 < 2 else .1), (1,))
    M.lathe(V(0, 0, 0), UP, [(R + .06, -.08), (R + .06, .07), (R, .10)], S, lambda k, j: mul(STONE, 1.05 if j else .9), (1,))
    dome = [(R + .045, H - .05), (R + .045, H + .03)] + [(R * 1.02 * math.cos(a), H + .03 + .43 * math.sin(a)) for a in (0, .36, .72, 1.08, 1.40)]
    shine = [.86 + r.random() * .24 for _ in range(S)]
    M.lathe(V(0, 0, 0), UP, dome, S, lambda k, j: mix(mul(ROOF, shine[k] * (.9 if j < 2 else 1.06)), RUST, .38 if (k % 8 == 2 and 2 < j < 5) else 0), (3, 4, 5, 6))
    for k in range(0, S, 2):                               # its seams
        d = V(math.cos(k * math.tau / S), math.sin(k * math.tau / S), 0); q = d.cross(UP); pts = [d * a + UP * b for a, b in dome[2:]]
        for a, b in zip(pts, pts[1:]):
            n = (b - a).cross(q); n = (n if n.z > 0 else -n).normalized()
            for s in (-1, 1): M.face([a + n * .028, b + n * .028, b + q * s * .02, a + q * s * .024], n + q * s, mul(ROOF, 1.06 if s > 0 else .92))
    M.lathe(V(0, 0, H + .42), UP, [(.10, 0), (.10, .11)], 8, lambda k, j: mul(DARK, 1.4)); M.lathe(V(0, 0, H + .51), UP, [(.17, 0), (0, .11)], 8, lambda k, j: mul(ROOF, 1.05)); M.lathe(V(0, 0, H + .51), UP, [(.17, 0), (0, .001)][::-1], 8, lambda k, j: SOFFIT)
    a = math.radians(-62); d = V(math.cos(a), math.sin(a), 0); u = d.cross(UP)  # the ladder, toward the farmyard
    for s in (-1, 1): M.box(d * (R + .07) + u * s * .11 + UP * 1.40, UP, u, d, 1.28, .016, .02, mul(HOOP, 1.35))
    for i in range(9): M.box(d * (R + .07) + UP * (.30 + i * .27), u, UP, d, .10, .014, .014, mul(HOOP, 1.35), False)
    return M

# ------------------------------------------------------------------ the shed: open to the south, one slope of roof
def shed(dense):
    M = Mesh(dense); r = random.Random(15); L, F, B, HF, HB = .86, -.80, .82, 1.10, .74; top = lambda y: HF + (HB - HF) * (y - F) / (B - F) - .02; HEAD = .82
    boards(M, r, Y * B, X, Y, -L, L, 0, lambda q: top(B)); boards(M, r, Y * F, X, -Y, -L, L, HEAD, lambda q: top(F))
    for s in (-1, 1): boards(M, r, X * L * s, Y, X * s, F, B, 0, top)
    inner = mul(mix(RED, GREY, .3), .62)                    # inside: plain boards, seen through the open front
    for i in range(6): a, b = -L + L * i / 3, -L + L * (i + 1) / 3; M.face([V(x, B - .02, z) for x, z in ((a, 0), (b, 0), (b, top(B)), (a, top(B)))], -Y, mul(inner, .82 + r.random() * .36))
    for s in (-1, 1):
        for i in range(5): a, b = F + (B - F) * i / 5, F + (B - F) * (i + 1) / 5; M.face([V(s * (L - .02), y, z) for y, z in ((a, 0), (b, 0), (b, top(b)), (a, top(a)))], -X * s, mul(inner, .82 + r.random() * .36))
        M.post(V(s * (L - .045), B - .06, .36), UP, X, -Y, .36, .03, .03, WOOD)
    M.face([V(x, F + .02, z) for x, z in ((-L, HEAD), (L, HEAD), (L, top(F)), (-L, top(F)))], Y, mul(inner, .8))
    M.post(V(0, B - .05, .40), X, UP, -Y, L, .03, .03, WOOD)
    for q in (-L, 0, L):                                   # the front posts, their braces and the beam they carry
        M.post(V(q, F, HEAD / 2 if not q else .55), UP, X, -Y, HEAD / 2 if not q else .55, .05, .05, TRIM)
        for d in ([1] if q < 0 else [-1] if q > 0 else [-1, 1]): e = V(d * .15, 0, .15); u = e.normalized(); M.post(V(q + d * .03, F - .01, HEAD - .22) + e * .62, u, u.cross(Y), -Y, .13, .024, .024, TRIM)
    M.post(V(0, F - .01, HEAD), X, UP, -Y, L, .042, .052, TRIM)
    for s in (-1, 1): M.box(V(s * L, B, HB / 2), UP, X * s, Y, HB / 2, .045, .045, TRIM, False); M.face([V(s * (L + .046), B - j * .09, z) for z, j in ((0, -.5), (0, 1), (HB - .02, 1), (HB, -.5))], X * s, TRIM)
    k = (HB - HF) / (B - F); n = V(0, -k, 1).normalized(); P = lambda x, t: V(x, F - .14 + (B - F + .26) * t, HF + .055 + k * (-.14 + (B - F + .26) * t) - .025 * (1 - (x / .97) ** 2))
    sheets(M, 61, .96, P, n, 6, [(-.45, .35, .34), (.6, .7, .3)], [(.15, .95, .38), (-.8, .9, .28)])
    return M

# ------------------------------------------------------------------ the tractor: long idle, its nose to +x
def tractor(dense):
    M = Mesh(dense); red = lambda x, z: mix(mul(PAINT, 1.0 + .10 * math.sin(x * 23)), RUST, .55 * max(0, 1 - math.hypot((x - .10) / .10, (z - .37) / .05)) + .30 * (1 - ramp(.17, .26, z)))
    def wheel(x, y, R, w, S):                              # y: which side it's on, and how far out its middle is
        s = 1 if y > 0 else -1; h = w / 2; c = V(x, y, R); worn = lambda k, j: mul(TYRE, (1.28 if k % 2 else .86) if j in (2, 3) else 1.05)
        M.lathe(c, Y * s, [(R * .52, -h * .8), (R * .86, -h), (R, -h * .6), (R, h * .6), (R * .86, h), (R * .60, h * .9)], S, worn)
        M.lathe(c, Y * s, [(R * .60, h * .9), (R * .50, h * .35), (R * .22, h * .5), (R * .20, h * 1.15), (0, h * 1.2)], S, lambda k, j: mul(mix(PAINT, RUST, .4 if k % 5 == 1 else .1), .82 if j in (1, 2) else 1))
        M.lathe(c, -Y * s, [(R * .52, h * .8), (0, h * .7)], S, lambda k, j: mul(IRON, .7))
    for s in (-1, 1): wheel(-.19, s * .205, .185, .105, 14); wheel(.265, s * .165, .10, .065, 10)
    # the bonnet: rounded over the top, tapering to the nose
    st = [(-.045, .070, .20, .375), (.10, .075, .19, .385), (.30, .068, .17, .375), (.335, .058, .175, .355)]
    sec = lambda x, w, a, b: [(V(x, -w, a), V(0, -1, 0)), (V(x, -w, b - .045), V(0, -1, .3)), (V(x, -w * .55, b), V(0, -.35, 1)), (V(x, w * .55, b), V(0, .35, 1)), (V(x, w, b - .045), V(0, 1, .3)), (V(x, w, a), V(0, 1, 0))]
    for A, B in zip(st, st[1:]):
        for (p, m), (q, o), (p2, m2), (q2, o2) in zip(sec(*A), sec(*A)[1:], sec(*B), sec(*B)[1:]): M.face([p, q, q2, p2], m + o, [red(v.x, v.z) for v in (p, q, q2, p2)], [m, o, o2 + X * .2 * (B is st[-1]), m2 + X * .2 * (B is st[-1])])
    nose = [p for p, _ in sec(*st[-1])]; M.face(nose, X, red(.33, .3)); M.face([p for p, _ in sec(*st[0])], -X, mul(PAINT, .7))
    M.face([V(.337, y, z) for y, z in ((-.040, .195), (.040, .195), (.040, .325), (-.040, .325))], X, mul(IRON, .55)); M.box(V(.336, 0, .26), UP, Y, X, .065, .009, .008, PAINT, False)
    for s in (-1, 1): M.lathe(V(.285, s * .090, .318), X, [(.020, -.03), (.030, .012), (0, .016)], 6, lambda k, j: TRIM if j == 2 else mul(IRON, 1.1))
    # engine, gearbox and axles, in iron
    M.post(V(.12, 0, .175), X, Y, UP, .19, .050, .055, IRON); M.post(V(-.15, 0, .205), X, Y, UP, .13, .070, .070, mul(PAINT, .72)); M.post(V(-.19, 0, .185), Y, X, UP, .17, .035, .035, IRON); M.post(V(.265, 0, .115), Y, X, UP, .15, .022, .022, IRON)
    M.face([V(.312, y, z) for y, z in ((-.05, .12), (.05, .12), (.05, .20), (-.05, .20))], X, IRON); M.face([V(-.281, y, z) for y, z in ((-.07, .135), (.07, .135), (.07, .275), (-.07, .275))], -X, mul(PAINT, .6))
    M.lathe(V(.19, .035, .37), UP, [(.012, 0), (.012, .05), (.020, .055), (.020, .11), (.012, .115), (.012, .17), (0, .171)], 6, lambda k, j: mix(IRON, RUST, .45))
    # mudguards over the back wheels
    for s in (-1, 1):
        ang = [math.radians(a) for a in (38, 68, 98, 128, 155)]; P = lambda a, y, R=.212: V(-.19 + R * math.cos(a), s * y, .185 + R * math.sin(a))
        for a, b in zip(ang, ang[1:]):
            e, f = (P(a, 0) - P(a, 0, 0)), (P(b, 0) - P(b, 0, 0)); q = [P(a, .125), P(a, .265), P(b, .265), P(b, .125)]
            M.face(q, e + f, [red(v.x, v.z) for v in q], [e, e + Y * s * .06, f + Y * s * .06, f]); M.face([p - (e + f).normalized() * .012 for p in q], -(e + f), mul(PAINT, .4)); M.face([P(a, .265), P(b, .265), P(b, .265, .190), P(a, .265, .190)], Y * s, mul(PAINT, .92))
    # seat, steering column and wheel
    M.post(V(-.20, 0, .315), UP, X, Y, .045, .014, .014, IRON); seat = mix(IRON, RUST, .35)
    M.lathe(V(-.205, 0, .355), UP, [(0, -.004), (.060, .010), (.066, .030), (.052, .018), (0, .008)], 8, lambda k, j: mul(seat, 1.15), (1,))
    d = V(-.62, 0, .78); M.post(V(-.075, 0, .395), d, Y, d.cross(Y), .055, .009, .009, IRON)
    M.lathe(V(-.105, 0, .437), d, [(.048, 0), (.060, .010), (.072, 0), (.060, -.010), (.048, 0)], 10, lambda k, j: mul(DARK, 1.5)); M.post(V(-.105, 0, .437), Y, d, d.cross(Y), .05, .007, .007, IRON)
    return M

# ------------------------------------------------------------------ light, traced against the dense master
RAYS = []
for k in range(64): z = math.sqrt((k + .5) / 64); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n, lift, far):
    t = n.cross(UP if abs(n.z) < .9 else X).normalized(); b = n.cross(t); open_ = 0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(p + n * lift, d, far)[3]; open_ += min(1, (hit or far) / far) ** .7 if hit is not None else 1
        if d.z < 0 and p.z / -d.z < far: open_ -= .45 * (1 - p.z / -d.z / far) if hit is None else 0   # the ground is near
    return max(0, open_ / len(RAYS))
def shade(M, tree, far, lift):
    for v in set(M.tri):                 # (sampled a little in from the corner, or trim lying over a board's end blacks it out)
        p = M.pos[v].lerp(M.mid[v], .14); k = .40 + .60 * light(tree, p, M.nor[v], .05 if v in M.high else lift, far); M.col[v] = [x * k * (1 + .03 * (1 - k)) if i == 0 else x * k for i, x in enumerate(M.col[v])]

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    seen, order, tri = {}, [], []
    for i in M.tri:
        key = tuple([round(c * 10000) for c in game(M.pos[i])] + [round(c * 100) for c in game(M.nor[i])] + [round(c * 1000) for c in M.col[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
data = {}
for i, (build, far, lift) in enumerate(((house, .9, .012), (silo, .9, .03), (shed, .9, .012), (tractor, .30, .004))):
    dense, cut = build(True), build(False); tree = BVHTree.FromPolygons(dense.pos, [dense.tri[j:j + 3] for j in range(0, len(dense.tri), 3)]); shade(cut, tree, far, lift)
    name = build.__name__; data['pnw' + name] = pack(cut)
    for kind, M, y in (('master', dense, 0), ('game', cut, -4)):
        me = bpy.data.meshes.new(f'{name}-{kind}'); me.from_pydata(M.pos, [], [M.tri[j:j + 3] for j in range(0, len(M.tri), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
        for j, c in enumerate(M.col): col.data[j].color = (*c, 1)
        ob = bpy.data.objects.new(me.name, me); ob.location = (i * 3.4, y, 0); me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
    print('FARM', name, 'master', len(dense.tri) // 3, 'game', len(cut.tri) // 3)
path = os.path.join(ROOT, 'js/render3d/geometry/pnwfarm-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/farm-studio/build.py. The Northwest farm beside its barn: each [xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles].\n')
    fh.write('export default {\n' + ',\n'.join(f'{k}: ' + json.dumps(v, separators=(',', ':')) for k, v in data.items()) + ',\n};\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'farm.blend'))
print('FARM bytes', os.path.getsize(path))
