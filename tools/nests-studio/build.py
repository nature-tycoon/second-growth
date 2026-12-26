# The birds' nests, after the approved mock (mock-nests.jpg, mock-prompt.md) with the fixes noted there: a solid bowl whose
# weave is mostly colour, a few real stick ends at the rim, heads and gapes only for the chicks, a duckling in soft patches.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/nests-studio/build.py -- tools/nests-studio/master
# Writes js/render3d/geometry/nests-data.js. Coordinates here are the game's (y up, a duckling faces +z), one unit across;
# js/render3d/bird-nests.js scales them. The same builder makes the dense master, which the light is traced against.
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 1, 0)); TAU = math.tau
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(h)]
def mix(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def mul(c, k): return [x * k for x in c]

class Mesh:
    def __init__(self): self.pos, self.nor, self.col = [], [], []          # three entries a triangle
    def part(self, tris, cols, inside, soft=1):
        """Triangles (three points each) facing away from inside(centroid), smooth across shared points; cols: three colours a triangle."""
        sums, flat, made = {}, [], []
        for t, c in zip(tris, cols):
            a, b, d = t = [Vector(p) for p in t]; n = (b - a).cross(d - a)
            if n.length < 1e-9: continue
            if n.dot((a + b + d) / 3 - inside((a + b + d) / 3)) < 0: t, c, n = [a, d, b], [c[0], c[2], c[1]], -n
            for p in t: k = tuple(round(x, 4) for x in p); sums[k] = sums.get(k, Vector()) + n
            made.append((t, c)); flat.append(n.normalized())
        for (t, c), n in zip(made, flat):
            for p, k in zip(t, c):
                s = sums[tuple(round(x, 4) for x in p)].normalized()
                self.pos.append(p); self.nor.append(n.lerp(s, soft).normalized()); self.col.append(list(k))

def band(a, b): n = len(a); return [t for i in range(n) for t in ((a[i], a[(i + 1) % n], b[(i + 1) % n]), (a[i], b[(i + 1) % n], b[i]))]
def fan(p, r): return [(p, r[i], r[(i + 1) % len(r)]) for i in range(len(r))]

# ------------------------------------------------------------------ nests: colours are multipliers of the type's tint (bird-nests.js TINT)
LIGHT, MID, GREY, DEEP = (1.60, 1.56, 1.48), (1.0, .96, .92), (.70, .74, .84), (.34, .32, .31)
def stick(M, a, b, r, col, sides, squash=1):
    """A twig from a to b, three-sided in the game, with pale cut ends; squash: how much the game flattens it, undone here."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(UP).normalized(); v = u.cross(d)
    ring = lambda p, k: [p + (u * math.cos(TAU * i / sides + math.pi / 2) + v * math.sin(TAU * i / sides + math.pi / 2) * squash) * r * k for i in range(sides)]
    p, q = ring(a, 1), ring(b, .78)
    mid = lambda c: a + d * (c - a).dot(d)
    side = band(p, q); M.part(side, [[mul(col, .9 if x.y < mid(x).y else 1.08) for x in t] for t in side], mid, .5)
    for pt, rr in ((p, a), (q, b)):
        cap = [(pt[0], pt[i], pt[i + 1]) for i in range(1, sides - 1)]; M.part(cap, [[mul(LIGHT, .98)] * 3] * len(cap), lambda c: (a + b) / 2, 0)
def nest(kind, dense):
    M, r, R = Mesh(), random.Random(7), random.Random(11); flat = kind == 'platform'
    seg = 40 if dense else 8 if flat else 10; wob = [r.uniform(-1, 1) for _ in range(40)]
    amp = .05 if flat else .025
    def ring(rad, y, turn=0, k=1):
        out = []
        for i in range(seg):
            a = TAU * (i + turn) / seg; j = a / TAU * 40 % 40; w = wob[int(j)] * (1 - j % 1) + wob[(int(j) + 1) % 40] * (j % 1)
            out.append(Vector((math.cos(a) * rad * (1 + amp * w), y + (.022 * w * k if y > .2 else 0), math.sin(a) * rad * (1 + amp * w))))
        return out
    foot, side, lip, hollow = (ring(.32, 0), ring(.43, .17, .5), ring(.405, .30, 1), ring(.27, .165, 1.5)) if flat else (ring(.29, 0), ring(.485, .17, .5), ring(.46, .315, 1), ring(.27, .155, 1.5))
    def weave(tris, lo, hi, under=(DEEP, DEEP, GREY)):                               # each slanting triangle is a strand: pale, warm or grey, darker at its lower edge
        out = []; ys0 = [p.y for t in tris for p in t]
        for t in tris:
            up_ = sum(p.y for p in t) / 3 > (min(ys0) + max(ys0)) / 2; c = mul(R.choice((LIGHT, LIGHT, MID)) if up_ else R.choice(under), R.uniform(.9, 1.06)); ys = [p.y for p in t]
            out.append([mul(c, lo + (hi - lo) * (p.y - min(ys)) / max(1e-6, max(ys) - min(ys))) for p in t])
        return out
    core = lambda c: Vector((c.x * .55, .1, c.z * .55))
    bottom = [(foot[0], foot[i], foot[i + 1]) for i in range(1, seg - 1)]; M.part(bottom, [[mul(MID, .7)] * 3] * len(bottom), lambda c: c + UP, 0)
    for lo, hi in ((foot, side), (side, lip)): t = band(lo, hi); M.part(t, weave(t, .74, 1), core, .4)
    t = band(lip, hollow); M.part(t, weave(t, .5, .8, (DEEP, GREY)), lambda c: Vector((c.x * 2, -.3, c.z * 2)), .5)
    t = fan(Vector((0, .13, 0)), hollow); M.part(t, [[mul(MID, R.uniform(.34, .6))] * 3 for _ in t], lambda c: c - UP, .8)
    # the loose ends: chords laid round the rim and the wall, crossing, their tips clear of the bowl
    n = 13 if flat else 11
    for i in range(n):
        a = TAU * (i * (5 if flat else 4) / n) + r.uniform(-.12, .12); high = i % 3 != 2; low = not flat and i in (5, 8)
        rad, y = ((.41, .31) if high else (.445, .19)) if flat else ((.45, .315) if high else (.42, .10) if low else (.488, .20)); half = r.uniform(.20, .31) if flat else r.uniform(.16, .22)
        turn = r.uniform(.35, .95) * (1 if i % 2 else -1) if flat else r.uniform(.04, .26) * (1 if i % 2 else -1)
        out, along = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        d = (along * math.cos(turn) + out * math.sin(turn)).normalized() + UP * r.uniform(-.14, .14) * (1 if high else 1.4); c = out * rad + UP * y
        p, q = c - d * half, c + d * half
        for e in (p, q):                                   # (inside today's size: sitting birds, bark and branches)
            k = math.hypot(e.x, e.z)
            if k > (.57 if flat else .53): e.x *= (.57 if flat else .53) / k; e.z *= (.57 if flat else .53) / k
            e.y = min(.352 if not flat else .33, max(.05, e.y))
        stick(M, p, q, .042 if flat else .029, r.choice((LIGHT, LIGHT, MID, GREY)), 8 if dense else 3, 1.5 if flat else 1)
    return M

# ------------------------------------------------------------------ a chick: head, neck and gape (one unit across, mouth up and a little forward)
DOWN, SKIN, FLANGE, GAPE, THROAT, EYE = map(lin, ('d3c8b2', 'c69a80', 'f8cf4a', 'f4702a', 'a82a18', '241d1a'))
def chick(dense):
    M = Mesh(); seg = 24 if dense else 6
    def ring(rx, rz, y, z, dip=0): return [Vector((math.sin(TAU * i / seg) * rx, y - dip * abs(math.sin(TAU * i / seg)) + .10 * math.cos(TAU * i / seg) * (dip > 0) * -1, z + math.cos(TAU * i / seg) * rz)) for i in range(seg)]
    neck, cheek, brow = ring(.30, .28, -.5, -.05), ring(.47, .45, -.08, -.02), ring(.33, .32, .30, .03)
    def gape(i):                                           # two pointed halves of a bill, open upward and forward, their corners low
        a = TAU * i / seg; f = math.cos(a); k = abs(f) ** 1.5; side = math.sin(a) * .27
        return Vector((side, .47 + k * (.33 if f < 0 else .20), .10 + (k * .30 if f > 0 else -k * .12)))
    lip = [gape(i) for i in range(seg)]
    core = lambda c: Vector((0, min(.3, max(-.3, c.y)), 0))
    M.part([(neck[0], neck[i], neck[i + 1]) for i in range(1, seg - 1)], [[SKIN] * 3] * (seg - 2), lambda c: c + UP, 0)
    t = band(neck, cheek); M.part(t, [[SKIN if p.y < -.4 else DOWN for p in x] for x in t], core)
    t = band(cheek, brow); M.part(t, [[DOWN if p.y < .1 else mul(DOWN, .86) for p in x] for x in t], core)
    t = band(brow, lip); M.part(t, [[mul(FLANGE, .78) if p.y < .35 else FLANGE for p in x] for x in t], lambda c: Vector((0, .3, .03)), .8)
    t = fan(Vector((0, .20, .08)), lip); M.part(t, [[THROAT, GAPE, GAPE] for _ in t], lambda c: Vector((c.x * 3, c.y - .4, c.z * 3)), .4)
    for s in (-1, 1):                                      # eyes, and wisps of down over them
        c, n = Vector((s * .425, .11, .13)), Vector((s * .93, .25, .27)).normalized(); u = n.cross(UP).normalized() * .085; v = u.cross(n).normalized() * .095
        q = [c + n * .012 + e for e in (u, v, -u, -v)]; M.part([(q[0], q[1], q[2]), (q[0], q[2], q[3])], [[EYE] * 3] * 2, lambda _: Vector(), 0)
        for x, y, z, h in ((.13, .22, -.27, .13), (.34, .06, -.22, .12), (.42, -.12, -.06, .11)):
            b = Vector((s * x, y, z)); o = Vector((s * x, y * .5, z)).normalized(); w = o.cross(UP).normalized() * .13; tip = b + o * h - UP * .03; k = len(M.pos)
            for tri in ((b + w, b - w, tip), (b - w, b + w, tip)): M.pos += tri; M.nor += [(o + UP).normalized()] * 3; M.col += [list(DOWN), list(DOWN), mul(DOWN, 1.15)]
    return M

# ------------------------------------------------------------------ a mallard duckling (one unit long, facing +z, standing at 0)
BROWN, CAP, YELLOW, BUFF, STRIPE, BILL, FOOT = map(lin, ('6b563f', '5e4a35', 'f4dc82', 'd9c48e', '4a3929', '55504c', '7a5a40'))
def duckling(dense):
    M = Mesh(); seg = 32 if dense else 8
    def hoop(z, y, w, up, down): return [Vector((math.sin(TAU * i / seg) * w, y + math.cos(TAU * i / seg) * (up if math.cos(TAU * i / seg) > 0 else down), z)) for i in range(seg)]
    rings = [hoop(-.40, .37, .24, .16, .19), hoop(-.17, .34, .385, .255, .26), hoop(.10, .34, .39, .27, .265), hoop(.32, .38, .28, .24, .23)]
    core = lambda c: Vector((0, .34, max(-.3, min(.25, c.z))))
    def coat(p):
        if p.z > .3: return YELLOW if p.y < .5 else mix(BROWN, YELLOW, .35)
        if p.z < -.45: return BROWN
        if p.y > .42: return BROWN
        if p.y > .30: return BUFF if -.2 < p.z < 0 else mix(BROWN, YELLOW, .25 if p.z < 0 else .7)
        return YELLOW if p.z > -.3 else mix(YELLOW, BROWN, .3)
    tail, breast = Vector((0, .46, -.53)), Vector((0, .36, .43))
    t = fan(tail, rings[0]) + [x for a, b in zip(rings, rings[1:]) for x in band(a, b)] + fan(breast, rings[3])
    M.part(t, [[coat(p) for p in x] for x in t], core)
    C = Vector((0, .665, .30))                             # the head: bands of cheek, eye stripe, brow and cap
    def halo(r, y): return [C + Vector((math.sin(TAU * (i + .5) / seg) * r, y, math.cos(TAU * (i + .5) / seg) * r * 1.03)) for i in range(seg)]
    low, under, over, crown = halo(.185, -.15), halo(.247, -.005), halo(.245, .055), halo(.19, .155)
    back = lambda x: sum(p.z for p in x) / 3 < C.z - .12
    for tris, c in ((fan(C - UP * .23, low), YELLOW), (band(low, under), YELLOW), (band(under, over), STRIPE), (band(over, crown), YELLOW), (fan(C + UP * .235, crown), CAP)):
        cols = []
        for x in tris:
            k = mix(CAP, YELLOW, .15) if back(x) and c is YELLOW else c; m = sum(x, Vector()) / 3 - C
            if c is STRIPE:                                # (black where the eye is, no stripe over the bill)
                if abs(m.x) < .1 and m.z > 0: k = mix(CAP, YELLOW, .4)
                elif m.z > .02: k = EYE
                elif m.z < -.12: k = CAP
            cols.append([k] * 3)
        M.part(tris, cols, lambda _: C)
    a = [Vector(p) for p in ((-.085, .60, .51), (.085, .60, .51), (.06, .70, .52), (-.06, .70, .52))]; b = [Vector(p) for p in ((-.065, .585, .70), (.065, .585, .70), (.05, .615, .69), (-.05, .615, .69))]
    t = band(a, b) + [(b[0], b[1], b[2]), (b[0], b[2], b[3])]; M.part(t, [[BILL] * 3] * len(t), lambda c: Vector((0, .63, .55)), .4)
    for s in (-1, 1):                                      # webbed feet, just showing
        top = Vector((s * .15, .14, .03)); g = [Vector((s * .15, 0, -.04)), Vector((s * .07, 0, .17)), Vector((s * .25, 0, .17))]
        t = fan(top, g); M.part(t, [[FOOT] * 3] * 3, lambda c: Vector((s * .15, .02, .08)), .2)
    return M

# ------------------------------------------------------------------ light, traced against the dense master
RAYS = []
for k in range(96): z = math.sqrt((k + .5) / 96); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def shade(M, D, depth, reach=.6, lift=.03):
    tree = BVHTree.FromPolygons(D.pos, [(i, i + 1, i + 2) for i in range(0, len(D.pos), 3)])
    for i in range(0, len(M.pos), 3):
        mid = sum(M.pos[i:i + 3], Vector()) / 3
        for j in range(i, i + 3):
            n = M.nor[j]; p = M.pos[j].lerp(mid, .2) + n * lift; t = n.cross(UP if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); o = 0
            for x, y, z in RAYS: hit = tree.ray_cast(p, t * x + b * y + n * z, reach)[3]; o += 1 if hit is None else (hit / reach) ** .7
            M.col[j] = mul(M.col[j], 1 - depth + depth * o / len(RAYS))
def pack(M):
    seen, order, tri = {}, [], []
    for p, n, c in zip(M.pos, M.nor, M.col):
        key = tuple([round(x * 10000) for x in p] + [round(x * 100) for x in n] + [round(x * 1000) for x in c])
        if key not in seen: seen[key] = len(order); order.append(key)
        tri.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], tri]

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
path = os.path.join(ROOT, 'js/render3d/geometry/nests-data.js')
with open(path, 'w') as fh:
    fh.write("// Generated by tools/nests-studio/build.py. Birds' nests and young [xyz/10000, normal/100, colour/1000 (linear, light baked in; a nest's times its tint), triangles].\n")
    for i, (name, make, depth) in enumerate((('cup', lambda d: nest('cup', d), .75), ('platform', lambda d: nest('platform', d), .75), ('chick', chick, .5), ('duckling', duckling, .45))):
        D, M = make(True), make(False); shade(M, D, depth); fh.write(f'export const {name} = ' + json.dumps(pack(M), separators=(',', ':')) + ';\n')
        for label, K, z in ((name + '-master', D, 0), (name + '-game', M, 1.4)):
            me = bpy.data.meshes.new(label); me.from_pydata([(p.x, -p.z, p.y) for p in K.pos], [], [(j, j + 1, j + 2) for j in range(0, len(K.pos), 3)]); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
            for j, c in enumerate(K.col): col.data[j].color = (*c, 1)
            ob = bpy.data.objects.new(label, me); ob.location = (i * 1.4, z, 0); me.materials.append(mat); bpy.context.scene.collection.objects.link(ob)
        lo, hi = [min(p[k] for p in M.pos) for k in range(3)], [max(p[k] for p in M.pos) for k in range(3)]
        mean = [sum(c[k] for c in M.col) / len(M.col) for k in range(3)]
        print('NEST', name, 'master', len(D.pos) // 3, 'game', len(M.pos) // 3, [round(x, 3) for x in lo + hi], 'mean', [round(x, 2) for x in mean])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'nests.blend'))
print('bytes', os.path.getsize(path))
