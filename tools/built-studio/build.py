# What people build on the farm, after the approved mock (mock-built.jpg, mock-prompt.md) with the fixes noted there:
# the visitor center, and the light pieces placed by the dozen (fence, nest box, viewing blind, boardwalk, culvert).
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/built-studio/build.py -- tools/built-studio/master
# Writes js/render3d/geometry/pnwcenter-data.js and built-data.js. Game units (tiles); Blender (x, y, z) is the game's
# (x, z, -y), so the front, the game's south, is -y here. Mesh, light and pack are the barn's (tools/barn-studio/build.py).
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X, Y, UP = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
# (much paler than they look on screen: the game's sun and contrast deepen them)
WARM, BEAM, WOOD, PALE, SHINGLE, MOSS, STONE, MORTAR, GLASS, DARK, STEEL, RUST, ROAD, EARTH = map(lin, (
    'b89a7c', 'a58a70', 'ab9c89', 'b9ae9d', 'a89c8b', '7f9150', 'aaa59b', '6d675f', '86a3ab', '2a2522', 'a3a8a8', '9c6c50', 'a5947f', '857664'))

def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def mul(c, k): return [x * k for x in c]

class Mesh:
    def __init__(self, dense=False): self.pos, self.nor, self.col, self.tri, self.dense, self.high = [], [], [], [], dense, set()
    def face(self, pts, n, cols, nors=None, high=False):
        """A flat piece facing n. cols: one colour or one a corner; nors: softer normals a corner; high: traced from further out."""
        if not isinstance(cols[0], list): cols = [cols] * len(pts)
        k = len(self.pos); self.pos += [Vector(p) for p in pts]; self.col += cols
        if high: self.high.update(range(k, len(self.pos)))
        self.nor += [Vector(m).normalized() for m in (nors or [n] * len(pts))]
        for i in range(1, len(pts) - 1):
            a, b, c = self.pos[k], self.pos[k + i], self.pos[k + i + 1]; flip = (b - a).cross(c - a).dot(n) < 0
            self.tri += [k, k + i + 1, k + i] if flip else [k, k + i, k + i + 1]
    def box(self, c, u, v, w, hu, hv, hw, col, ends=True, soft=.35, back=False):
        """A length of timber centred on c, its outward side along w. Its normals lean to the corners, so it looks rounded."""
        if self.dense: return self.timber(c, u, v, w, hu, hv, hw, col)
        for n, a, b, hn, ha, hb in [(w, u, v, hw, hu, hv), (v, u, w, hv, hu, hw), (-v, u, w, hv, hu, hw)] + ([(-w, u, v, hw, hu, hv)] if back else []) + ([(u, v, w, hu, hv, hw), (-u, v, w, hu, hv, hw)] if ends else []):
            q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            self.face([c + n * hn + a * ha * i + b * hb * j for i, j in q], n, col, [n + (a * i * (.2 if a is u else 1) + b * j) * soft for i, j in q])
    def timber(self, c, u, v, w, hu, hv, hw, col):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
        for x in bm.verts: x.co = c + u * x.co.x * hu + v * x.co.y * hv + w * x.co.z * hw
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(hu, hv, hw) * .55, segments=3, profile=.5, affect='EDGES'); bm.normal_update()
        for f in bm.faces: self.face([x.co.copy() for x in f.verts], f.normal.copy(), col)
        bm.free()
    def beam(self, a, b, w, hv, hw, col, ends=True):
        d = b - a; u = d.normalized(); self.box((a + b) / 2, u, w.cross(u).normalized(), w, d.length / 2, hv, hw, col, ends)

# ------------------------------------------------------------------ the visitor center (3 x 2 tiles)
HL, FRONT, BACK = 1.36, -.50, .80        # the walls
RY, RZ, RUN, EAVE, END = .15, 1.76, .88, .93, 1.49   # the ridge, how far each slope runs out, the eave's height, the roof's ends
SLOPE = (RZ - EAVE) / RUN
PX, PW, PZ, PF, PS = .66, .47, 1.50, -1.0, .84  # the porch over the door: middle, half width, ridge, front, slope
def under(y): return RZ - abs(y - RY) * SLOPE - .05

def wall(M, r, base, u, n, lo, hi, z0, z1, rows):
    """Long level boards, each leaning out a little at its foot over a dark joint."""
    h = (z1 - z0) / rows
    for k in range(rows):
        a, b = z0 + h * k, z0 + h * (k + 1); c = mul(mix(WARM, WOOD, r.random() * .5), .88 + r.random() * .2)
        P = lambda q, z, o: base + u * q + UP * z + n * o
        M.face([P(lo, a + .018, .03), P(hi, a + .018, .03), P(hi, b, .012), P(lo, b, .012)], n, [mul(c, .95)] * 2 + [mul(c, 1.05)] * 2, [n - UP * .25] * 2 + [n + UP * .25] * 2)
        M.face([P(lo, a, 0), P(hi, a, 0), P(hi, a + .018, .03), P(lo, a + .018, .03)], n - UP, mul(c, .4))

def gable(M, r, base, u, n, lo, hi, z0, top, count):
    cuts = [lo + (hi - lo) * k / count for k in range(count + 1)]
    for a, b in zip(cuts, cuts[1:]):
        c = mul(mix(WARM, WOOD, .3 + r.random() * .5), .86 + r.random() * .22); g = .012
        rows = [(a + g, b - g)] if not a < RY < b else [(a + g, RY), (RY, b - g)]
        for i, j in rows: M.face([base + u * i + UP * z0 + n * .02, base + u * j + UP * z0 + n * .02, base + u * j + UP * top(j) + n * .02, base + u * i + UP * top(i) + n * .02], n, c, [n - u * .15, n + u * .15, n + u * .15, n - u * .15])
        M.face([base + u * (b - g) + UP * z0 + n * .019, base + u * (b + g) + UP * z0 + n * .019, base + u * (b + g) + UP * top(min(hi, b + g)) + n * .019, base + u * (b - g) + UP * top(b - g) + n * .019], n, mul(c, .4))

def window(M, c, u, n, w, h, t, bars):
    M.face([c + u * i * w + UP * j * h + n * .034 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, [mul(GLASS, .62)] * 2 + [mul(GLASS, 1.1)] * 2, high=True)
    for s in (-1, 1): M.box(c + UP * s * h + n * .045, u, UP, n, w + t * 1.6, t, .034, PALE); M.box(c + u * s * w + n * .04, UP, u, n, h, t, .03, PALE, False)
    for k in range(1, bars): M.box(c + u * (-w + 2 * w * k / bars) + n * .036, UP, u, n, h, t * .55, .018, PALE, False)

def stones(M, r, base, u, n, lo, hi, h):
    """One course of rounded boulders, each a domed six-sided pad, on a dark bed that runs on below the ground."""
    M.face([base + u * i + UP * z + n * .01 for i, z in ((lo - .012, -.1), (hi + .012, -.1), (hi + .012, h + .017), (lo - .012, h + .017))], n, MORTAR)   # (up behind the lowest board and past the corner, or daylight shows)
    x = lo
    while x < hi - .05:
        w = min(.20 + r.random() * .15, hi - x)
        if hi - x - w < .15: w = hi - x
        hh = h * (.46 + r.random() * .1); c = base + u * (x + w / 2) + UP * (hh - .055); tone = mul(mix(STONE, WARM, r.random() * .25), .82 + r.random() * .3); turn = r.random() * .3 - .15
        ring = lambda k, o: [c + (u * math.cos(a) * w * .66 + UP * math.sin(a) * hh * 1.38) * k + n * o for a in [turn + i * math.pi / 3 for i in range(6)]]
        inn, outer = ring(.66, .06), ring(1, .004)
        M.face(inn, n, mul(tone, 1.06), [n * 1.3 + (p - c - n * .06).normalized() * .5 for p in inn])
        for i in range(6):
            j = (i + 1) % 6; d = [(p - c).normalized() for p in (outer[i], outer[j])]
            M.face([outer[i], outer[j], inn[j], inn[i]], n + d[0] + d[1], [mul(tone, .72)] * 2 + [mul(tone, 1.06)] * 2, [n * .5 + d[0], n * .5 + d[1], n * 1.3 + d[1] * .5, n * 1.3 + d[0] * .5])
        x += w

def shingles(M, r, point, n, s0, s1, courses, count, mossy, ends=None):
    """Rows of wide shakes from the eave up, each row lapped over the one below, no two quite level. point(s, t, lift): s along, t 0 ridge to 1 eave."""
    for k in range(courses):
        t0, t1 = k / courses, (k + 1) / courses
        lo, hi = (s0, s1) if ends is None else ends(t0, t1)
        off = (k % 2) * .5; cuts = [lo] + [lo + (hi - lo) * (i + off + (r.random() - .5) * .3) / count for i in range(1 if not off else 0, count) if 0 < i + off] + [hi]
        cuts = sorted(q for q in set(cuts) if q == lo or q == hi or lo + .05 < q < hi - .05)
        for a, b in zip(cuts, cuts[1:]):
            drop = (r.random() - .4) * .022; k_ = .86 + r.random() * .22; T = lambda q, t, f: mul(mix(SHINGLE, MOSS, mossy(q, t)), k_ * f); foot = min(1.0, t1 + drop) if k < courses - 1 else t1
            M.face([point(a, t0, .004), point(b, t0, .004), point(b, foot, .036), point(a, foot, .036)], n, [T(a, t0, .86), T(b, t0, .86), T(b, t1, 1.06), T(a, t1, 1.06)], [n] * 2 + [n + UP * .12] * 2, high=True)
            lip = point(a, foot, 0) - point(a, max(0, foot - .1), 0); M.face([point(a, foot, .036), point(b, foot, .036), point(b, foot, -.004), point(a, foot, -.004)], lip, T((a + b) / 2, t1, .62), high=True)

SPOTS = [(-1.1, .8, .8), (.1, 1, .75), (-.4, .1, .6), (1.3, .3, .7)]
def moss(x, t): return .85 * max(1 - min(1, math.hypot((x - a) / w, (t - b) * 1.5 / w)) ** 1.2 for a, b, w in SPOTS) + .08

def center(dense):
    M = Mesh(dense); r = random.Random(7); B = .24
    for base, u, n, lo, hi in ((Y * FRONT, X, -Y, -HL, HL), (Y * BACK, X, Y, -HL, HL)):
        stones(M, r, base, u, n, lo, hi, B); wall(M, r, base, u, n, lo, hi, B, under(BACK) + .03, 5)
    for s in (-1, 1):
        base, n = X * HL * s, X * s
        stones(M, r, base, Y, n, FRONT, BACK, B); wall(M, r, base, Y, n, FRONT, BACK, B, 1.06, 5)
        gable(M, r, base, Y, n, FRONT, BACK, 1.06, under, 7)
        M.box(base + Y * .15 + UP * 1.07 + n * .04, Y, UP, n, .66, .038, .04, BEAM)                              # the tie beam, king post and struts
        M.box(base + Y * RY + UP * 1.40 + n * .035, UP, Y, n, .30, .036, .035, BEAM, False)
        for q in (-1, 1): M.beam(base + Y * (RY + q * .03) + UP * 1.13 + n * .03, base + Y * (RY + q * .27) + UP * 1.40 + n * .03, n, .028, .026, BEAM, False)
        window(M, base + Y * .15 + UP * .66, Y, n, .26, .17, .032, 2)
        for y in (FRONT, BACK): M.box(X * s * HL + Y * y + UP * .64, UP, X * s, Y * (1 if y > 0 else -1), .42, .062, .062, BEAM, False); M.box(X * s * (HL - .062) + Y * (y + (.05 if y < 0 else -.05)) + UP * .64, UP, Y, X * s, .42, .062, .125, BEAM, False)
    window(M, Vector((-.52, FRONT, .68)), X, -Y, .56, .22, .036, 4)                                             # the wide front window
    for x in (-.7, .7): window(M, Vector((x, BACK, .68)), X, Y, .27, .16, .032, 2)
    # the door, of three planks with a small light
    d = Vector((PX, FRONT, .14)); W, H = .19, .74
    for k in range(3): a, b = -W + 2 * W * k / 3 + .006, -W + 2 * W * (k + 1) / 3 - .006; M.face([d + X * i + UP * j - Y * .038 for i, j in ((a, 0), (b, 0), (b, H), (a, H))], -Y, mul(WARM, (.62, .7, .58)[k]))
    M.face([d + X * i * W + UP * j * H - Y * .036 for i, j in ((-1, 0), (1, 0), (1, 1), (-1, 1))], -Y, mul(WARM, .25))
    M.face([d + X * i * .1 + UP * j - Y * .042 for i, j in ((-1, .47), (1, .47), (1, .64), (-1, .64))], -Y, mul(GLASS, .8))
    for s in (-1, 1): M.box(d + X * s * (W + .02) + UP * H / 2 - Y * .045, UP, X, -Y, H / 2, .036, .036, PALE, False)
    M.box(d + UP * (H + .02) - Y * .05, X, UP, -Y, W + .09, .04, .042, PALE)
    # the deck, its planks running out from the wall, and a step at the door
    n = 13; x0, x1, f = -1.22, 1.22, -.87
    for k in range(n):
        a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n; o = (r.random() - .5) * .02
        M.box(Vector(((a + b) / 2, (FRONT + f + o) / 2, .118)), Y, X, UP, (FRONT - f - o) / 2, (b - a) / 2 - .008, .022, mul(mix(WOOD, PALE, r.random() * .6), .9 + r.random() * .18))
    M.face([Vector((x, y, .094)) for x, y in ((x0, FRONT), (x1, FRONT), (x1, f), (x0, f))], -UP, mul(WOOD, .4)); M.box(Vector((0, f + .03, .065)), X, UP, -Y, 1.2, .03, .02, mul(BEAM, .9))
    for x in (-1.16, -.55, .06, 1.16): M.box(Vector((x, f + .05, .03)), UP, X, -Y, .07, .045, .045, BEAM, False)
    M.box(Vector((PX, -.925, .045)), X, Y, UP, .30, .06, .022, PALE)
    # a sloping display board on the deck: what makes it a visitor center, not a cabin
    for x in (-1.0, -.72): M.box(Vector((x, -.76, .27)), UP, X, -Y, .14, .018, .018, BEAM, False)
    t = Vector((0, .8, .6)); q = X.cross(t).normalized(); q = q if q.z > 0 else -q
    M.box(Vector((-.86, -.76, .43)), X, t, q, .20, .10, .014, BEAM, back=True); M.face([Vector((-.86, -.76, .43)) + X * i * .17 + t * j * .075 + q * .018 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], q, [lin('9fb58c'), lin('9fb58c'), lin('d9d6c2'), lin('d9d6c2')])
    # the main roof
    for s in (-1, 1):
        nn = Vector((0, s * SLOPE, 1)).normalized()
        point = lambda x, t, lift, s=s, nn=nn: Vector((x, RY + s * RUN * t, RZ - (RZ - EAVE) * t - .03 * (1 - (x / END) ** 2) * (1 - t))) + nn * lift
        shingles(M, r, point, nn, -END, END, 6, 9, lambda x, t, s=s: moss(x * -s, t))
        M.face([point(x, t, -.035) for x, t in ((-END, 0), (END, 0), (END, 1), (-END, 1))], -nn, mul(BEAM, .55))
        M.box(point(0, 1, -.02) - Y * s * .012, X, UP, Y * s, END, .028, .014, mul(BEAM, .9))                    # the eave board
        for e in (-1, 1): M.beam(point(END * e, -.0, -.02), point(END * e, 1.015, -.02), X * e, .05, .024, PALE)  # the pale boards along each gable
    for k in range(9):                                                                                          # the ridge cap
        a, b = -END - .01 + (2 * END + .02) * k / 9, -END - .01 + (2 * END + .02) * (k + 1) / 9; c = mul(mix(SHINGLE, MOSS, .15 + r.random() * .3), .9 + r.random() * .2); z = lambda x: RZ - .03 * (1 - (x / END) ** 2) + .052
        for s in (-1, 1): M.face([Vector((a, RY, z(a))), Vector((b, RY, z(b))), Vector((b, RY + s * .1, z(b) - .085)), Vector((a, RY + s * .1, z(a) - .085))], Vector((0, s, 1)), c, [UP] * 2 + [Vector((0, s, 1))] * 2, high=True)
    # the porch: a small gable of its own over the door, on two posts, its frame showing at the front
    meet = lambda z: RY - (RZ - z) / SLOPE
    for s in (-1, 1):
        nn = Vector((s * PS, 0, 1)).normalized()
        point = lambda y, t, lift, s=s, nn=nn: Vector((PX + s * PW * t, y, PZ - PW * PS * t)) + nn * lift
        shingles(M, r, point, nn, 0, 0, 3, 4, lambda y, t: .25 * t, lambda t0, t1: (PF, meet(PZ - PW * PS * t1) + .12))
        M.face([point(PF, 0, -.03), point(meet(PZ), 0, -.03), point(meet(PZ - PW * PS), 1, -.03), point(PF, 1, -.03)], -nn, mul(BEAM, .55))
        M.beam(point(PF, 0, -.02), point(PF, 1.03, -.02), -Y, .045, .022, PALE)
        M.box(Vector((PX + s * (PW - .10), -.81, .62)), UP, X, -Y, .48, .036, .036, BEAM, False, back=True)
        M.beam(Vector((PX + s * .03, PF + .06, 1.17)), Vector((PX + s * .17, PF + .06, 1.30)), -Y, .022, .02, BEAM, False)
        c = mul(mix(SHINGLE, MOSS, .3), 1.0); M.face([Vector((PX, PF - .01, PZ + .05)), Vector((PX, meet(PZ) + .06, PZ + .05)), Vector((PX + s * .08, meet(PZ) + .02, PZ - .025)), Vector((PX + s * .08, PF - .01, PZ - .025))], Vector((s, 0, 1)), c, [UP] * 2 + [Vector((s, 0, 1))] * 2, high=True)
    M.face([Vector((PX + s * w, PF + .10, z)) for s, w, z in ((-1, PW - .06, 1.14), (1, PW - .06, 1.14), (1, 0, 1.455))], -Y, mul(WARM, .62))
    M.box(Vector((PX, PF + .07, 1.125)), X, UP, -Y, PW - .03, .034, .036, BEAM); M.box(Vector((PX, PF + .06, 1.29)), UP, X, -Y, .15, .026, .026, BEAM, False)
    # the stone chimney
    cx, cy, w, top = -.86, .47, .13, 1.90
    for n, u in ((-Y, X), (Y, X), (X, Y), (-X, Y)):
        for k in range(4):
            a, b = 1.30 + .15 * k, 1.45 + .15 * k; cut = (.2, -.25)[k % 2] * w
            for i, j in ((-w, cut), (cut, w)):
                t = mul(mix(STONE, WARM, r.random() * .25), .8 + r.random() * .32); g = .008; c = Vector((cx, cy, 0)) + n * w
                M.face([c + u * (i + g) + UP * (a + g) + n * .012, c + u * (j - g) + UP * (a + g) + n * .012, c + u * (j - g) + UP * (b - g) + n * .012, c + u * (i + g) + UP * (b - g) + n * .012], n, t, [n - (u * .4 + UP * .3), n + u * .4 - UP * .3, n + u * .4 + UP * .3, n - u * .4 + UP * .3])
        M.face([Vector((cx, cy, 0)) + n * w + u * i * w + UP * z for i, z in ((-1, 1.25), (1, 1.25), (1, top), (-1, top))], n, MORTAR)
    M.box(Vector((cx, cy, top + .015)), X, Y, UP, w + .035, w + .035, .025, mul(STONE, .95), back=True)
    M.face([Vector((cx + i * .07, cy + j * .07, top + .042)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], UP, DARK)
    return M

# ------------------------------------------------------------------ the light pieces: as few triangles as the coded ones they
# replace, and drawn on every map, so no moss (it looked wrong on the savanna)
def ring(c, u, v, hu, hv): return [c + u * i * hu + v * j * hv for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
def tube(M, lo, hi, cl, ch, soft=.6):
    """Four sides between two four-cornered rings, their normals leaning to the corners."""
    mid = (sum(lo, Vector()) + sum(hi, Vector())) / 8
    for i in range(4):
        j = (i + 1) % 4; n = (lo[j] - lo[i]).cross(hi[i] - lo[i]).normalized(); n = n if n.dot((lo[i] + hi[j]) / 2 - mid) > 0 else -n; e = (lo[j] - lo[i]).normalized() * soft
        M.face([lo[i], lo[j], hi[j], hi[i]], n, [cl, cl, ch, ch], [n - e, n + e, n + e, n - e])

def fence_post():                       # a split post: thicker at the foot, its top cut on a slope to shed the rain
    M = Mesh(); a, b = ring(Vector((0, 0, -.02)), X, Y, .037, .035), ring(Vector((.004, 0, .36)), X, Y, .030, .029)
    b[2].z -= .018; b[3].z -= .018; tube(M, a, b, mul(WOOD, .8), mul(PALE, 1.0)); M.face(b, UP + Y * .3, mul(PALE, 1.12)); return M

def fence_rail():                       # two split rails a tile long, three-sided as riven wood is, each with its own bend
    M = Mesh()
    for z, bend, tone in ((.262, -.012, PALE), (.135, .010, mix(PALE, WOOD, .6))):
        sec = lambda x, dz, k: [Vector((x, y * k, z + dz + h * k)) for y, h in ((-.021, -.024), (.021, -.024), (0, .030))]
        cuts = [sec(0, 0, 1), sec(.46, bend, .88), sec(1, 0, 1)]
        for a, b, ka, kb in ((cuts[0], cuts[1], .92, 1.06), (cuts[1], cuts[2], 1.06, .92)):
            for i, n in ((0, -UP), (1, Vector((0, .93, .37))), (2, Vector((0, -.93, .37)))):
                j = (i + 1) % 3; top = lambda q: n + UP * (.6 if q == 2 and i else 0)
                M.face([a[i], a[j], b[j], b[i]], n, [mul(tone, ka)] * 2 + [mul(tone, kb)] * 2, [top(i), top(j), top(j), top(i)])
    return M

def nest_box():                         # cedar, a round hole near the top, a lid sloping forward, and no perch (it only helps predators)
    M = Mesh(); tube(M, ring(Vector((0, 0, -.02)), X, Y, .034, .034), ring(Vector((0, 0, .88)), X, Y, .026, .026), mul(WOOD, .8), WOOD)
    w, d, z0 = .088, .085, .85; lo = ring(Vector((0, 0, z0)), X, Y, w, d); hi = ring(Vector((0, 0, 1.10)), X, Y, w, d); hi[2].z = hi[3].z = 1.155
    tube(M, lo, hi, mul(WARM, .92), mul(WARM, 1.08), .3); M.face(lo, -UP, mul(WARM, .5))
    s = Vector((0, .055, .17)).cross(X); s = Vector((0, .17, .055)).normalized(); up = X.cross(s).normalized(); up = up if up.z > 0 else -up; c = Vector((0, -.018, 1.135))
    top, bot = [p + up * .014 for p in ring(c, X, s, .118, .125)], [p - up * .012 for p in ring(c, X, s, .118, .125)]
    tube(M, bot, top, mul(WOOD, .8), PALE, .2); M.face(top, up, [mul(mix(PALE, WOOD, .15), 1.0)] * 2 + [mul(mix(PALE, WOOD, .5), 1.0)] * 2); M.face(bot, -up, mul(WOOD, .5))
    M.face([Vector((math.cos(a) * .033, -d - .003, 1.03 + math.sin(a) * .033)) for a in [i * math.pi / 5 for i in range(10)]], -Y, mul(DARK, .6)); return M

def viewing_blind():                    # corner posts, wide boards, a slot to look through at the front and one side, a lean-to roof
    M = Mesh(); r = random.Random(3); W, D = .33, .255; tilt = .2
    roofz = lambda y: .555 - y * math.tan(tilt) - .02
    for n, u, d, h, slot in ((-Y, X, D, W, True), (X, Y, W, D, True), (Y, X, D, W, False), (-X, Y, W, D, False)):
        top = lambda q: roofz((n * d + u * q).y); P = lambda q, z, o=0: n * (d - o) + u * q * h + UP * z
        rows = [(-.02, .16), (.16, .315)] if slot else [(-.02, None)]
        for a, b in rows:
            c = mul(mix(WARM, PALE, .3 + r.random() * .5), 1.02 + r.random() * .16); M.face([P(-1, a), P(1, a), P(1, b or top(h)), P(-1, b or top(-h))], n, [mul(c, .82)] * 2 + [mul(c, 1.08)] * 2)
        if slot:
            M.face([P(-1, .315, .012), P(1, .315, .012), P(1, .42, .012), P(-1, .42, .012)], n, mul(DARK, .7)); c = mul(WARM, .95); M.face([P(-1, .42), P(1, .42), P(1, top(h)), P(-1, top(-h))], n, c)
            e = n * .028; M.face([P(-1, .318), P(1, .318), P(1, .312) + e, P(-1, .312) + e], UP + n * .3, PALE); M.face([P(-1, .312) + e, P(1, .312) + e, P(1, .278), P(-1, .278)], n - UP * .4, PALE)
    for i in (-1, 1):
        for j in (-1, 1):
            p = Vector((i * .35, j * .275, 0)); z = roofz(j * .275)
            for n, e in ((X * i, -Y * j), (Y * j, -X * i)): M.face([p + UP * -.02, p + e * .062 - UP * .02, p + e * .062 + UP * z, p + UP * z], n, [mul(BEAM, .85)] * 2 + [mul(BEAM, 1.1)] * 2, [n - e * .7, n + e * .3, n + e * .3, n - e * .7])
    s = Vector((0, math.cos(tilt), -math.sin(tilt))); up = Vector((0, math.sin(tilt), math.cos(tilt))); c = Vector((0, 0, .575)); R = ring(c, X, s, .425, .355); top, bot = [p + up * .02 for p in R], [p - up * .018 for p in R]
    tube(M, bot, top, mul(WOOD, .85), PALE, .15); M.face(bot, -up, mul(WOOD, .45))
    for k, t in enumerate((.92, 1.06)):
        a, b = [-.425 + .85 * (k + q) / 2 for q in (0, 1)]; g = lambda x, y: c + X * x + s * y * .355 + up * .02
        M.face([g(a, -1), g(b, -1), g(b, 1), g(a, 1)], up, [mul(mix(PALE, WOOD, .1), t)] * 2 + [mul(mix(PALE, WOOD, .6), t)] * 2, [up - X * .1, up + X * .1, up + X * .1, up - X * .1])
    return M

def board_walk():                       # planks across the way you walk (along y), evenly spaced over the joint to the next tile
    M = Mesh(); r = random.Random(5); n = 6
    for k in range(n):
        c = mul(mix(WOOD, PALE, r.random()), .9 + r.random() * .2); y = -.5 + (k + .5) / n; h = .5 / n - .009; a, b = [.5 - r.random() * .014 for _ in 'ab']
        R = [Vector((-a, y - h, 0)), Vector((b, y - h, 0)), Vector((b, y + h, 0)), Vector((-a, y + h, 0))]; tube(M, [p + UP * .085 for p in R], [p + UP * .123 for p in R], mul(c, .7), c, .1)
        M.face([p + UP * .123 for p in R], UP, c, [UP + Y * .16 * j for j in (-1, -1, 1, 1)])
    M.face([Vector((x, y, .083)) for x, y in ((-.49, -.5), (.49, -.5), (.49, .5), (-.49, .5))], -UP, mul(WOOD, .4))
    for s in (-1, 1):
        M.face([Vector((s * .47, y, z)) for y, z in ((-.5, .03), (.5, .03), (.5, .084), (-.5, .084))], X * s, mul(BEAM, .85))
        for y in (-.27, .27): tube(M, ring(Vector((s * .43, y, -.27)), X, Y, .036, .036), ring(Vector((s * .43, y, .084)), X, Y, .036, .036), mul(BEAM, .65), mul(BEAM, .95))
    return M

def pipe_culvert():                     # a steel pipe under the road's bank, open at both ends; the creek runs along y
    M = Mesh(); top, hd = .17, .33
    hi = [Vector((i * .5, j * hd, top)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; lo = [Vector((i * .5, j * (hd + .12), -.14)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    M.face(hi, UP, ROAD); tube(M, lo, hi, mul(EARTH, .8), mix(EARTH, ROAD, .6), .1); R, z = .235, -.05; arc = [math.radians(-18 + 216 * k / 5) for k in range(6)]
    p = lambda a, y, k=1: Vector((math.cos(a) * R * k, y, z + math.sin(a) * R * k)); steel = lambda a, k=1: mul(mix(RUST, STEEL, min(1, max(0, .35 + math.sin(a) * .9))), k)
    for s in (-1, 1):
        for a, b in zip(arc, arc[1:]): m = lambda q: Vector((math.cos(q), 0, math.sin(q))); M.face([p(a, s * .34), p(b, s * .34), p(b, s * .5), p(a, s * .5)], m((a + b) / 2), [steel(a, .8), steel(b, .8), steel(b, 1.1), steel(a, 1.1)], [m(a), m(b), m(b), m(a)])
        M.face([p(a, s * .5) for a in arc], Y * s, [mul(steel(a), .45) if i in (2, 3) else mul(DARK, .8) for i, a in enumerate(arc)])
    return M

# ------------------------------------------------------------------ light, traced as the barn's is
RAYS = []
for k in range(64): z = math.sqrt((k + .5) / 64); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n, lift, reach, ground):
    t = n.cross(UP if abs(n.z) < .9 else X).normalized(); b = n.cross(t); open_ = 0; h = max(0, p.z - ground)
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(p + n * lift, d, reach)[3]; open_ += min(1, hit / reach) ** .7 if hit is not None else 1
        if hit is None and d.z < 0 and h / -d.z < reach: open_ -= .45 * (1 - h / -d.z / reach)   # the ground is near
    return max(0, open_ / len(RAYS))
def shade(M, tree, reach=.9, ground=0, depth=.60):
    parts = {}
    for i in range(0, len(M.tri), 3):
        for a in M.tri[i:i + 3]: parts.setdefault(a, []).append(sum((M.pos[j] for j in M.tri[i:i + 3]), Vector()) / 3)
    for v, c in parts.items():
        m = sum(c, Vector()) / len(c); p = M.pos[v].lerp(m, .14); k = 1 - depth + depth * light(tree, p, M.nor[v], .05 if v in M.high else .012 * reach / .9, reach, ground); M.col[v] = [min(1, x * k) for x in M.col[v]]
def bvh(M, steps=(Vector(),)):
    pos, tri = [], []
    for s in steps: k = len(pos); pos += [p + s for p in M.pos]; tri += [[k + j for j in M.tri[i:i + 3]] for i in range(0, len(M.tri), 3)]
    return BVHTree.FromPolygons(pos, tri)

def game(v): return (v.x, v.z, -v.y)
def pack(M):
    seen, order, tri = {}, [], []
    for i in M.tri:
        key = tuple([round(c * 10000) for c in game(M.pos[i])] + [round(c * 100) for c in game(M.nor[i])] + [round(c * 1000) for c in M.col[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
dense, cut = center(True), center(False); shade(cut, bvh(dense))
# (a tile that runs on into the next is lit with its neighbours in place, or its joints show)
small = {'fencePost': (fence_post(), (), .3, 0), 'fenceRail': (fence_rail(), (X, -X), .12, -1), 'nestbox': (nest_box(), (), .3, 0), 'blind': (viewing_blind(), (), .5, 0), 'boardwalk': (board_walk(), (Y, -Y), .3, -.3), 'culvert': (pipe_culvert(), (), .4, -.3)}
for M, beside, reach, ground in small.values(): shade(M, bvh(M, (Vector(), *beside)), reach, ground, .5)

mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
for k, (name, M) in enumerate([('center-master', dense), ('center-game', cut), *[(n, v[0]) for n, v in small.items()]]):
    me = bpy.data.meshes.new(name); me.from_pydata(M.pos, [], [M.tri[i:i + 3] for i in range(0, len(M.tri), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(M.col): col.data[i].color = (*c, 1)
    ob = bpy.data.objects.new(name, me); ob.location.x = 4 * k if k < 2 else 5 + 1.5 * k; me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
form = '[xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles]'
def write(file, text): open(os.path.join(ROOT, 'js/render3d/geometry', file), 'w').write(text)
write('pnwcenter-data.js', f'// Generated by tools/built-studio/build.py. The Northwest visitor center {form}.\nexport default ' + json.dumps(pack(cut), separators=(',', ':')) + ';\n')
write('built-data.js', f'// Generated by tools/built-studio/build.py. Fence, nest box, viewing blind, boardwalk and culvert, by features.js name {form}.\nexport default {{\n' + ''.join(f'{n}: {json.dumps(pack(v[0]), separators=(",", ":"))},\n' for n, v in small.items()) + '};\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'built.blend'))
print('CENTER master', len(dense.tri) // 3, 'game', len(cut.tri) // 3, *[f'{n} {len(v[0].tri) // 3}' for n, v in small.items()])
