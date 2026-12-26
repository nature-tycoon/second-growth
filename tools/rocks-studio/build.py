# The rock pile (F.ROCKS), after the approved mock (mock-rocks.jpg, mock-prompt.md) with the fixes noted there: no chips
# or cracks, stones grouped round the middle and sunk in, the top one settled in the gap, greyer. No moss: every map
# shares it, the Serengeti's kopjes and the reef too.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --python-exit-code 1 \
#     --python tools/rocks-studio/build.py -- tools/rocks-studio/work
# Writes js/render3d/geometry/rockpile-data.js: two piles, and the single stone strewn along creek banks (riverbanks.js). Game units (tiles); Blender (x, y, z) is the game's (x, z, -y).
# Each stone is made smooth and dense, then cut down; the cut keeps the dense stone's normals, so few triangles look round.
import bpy, bmesh, json, math, os, random, sys
from mathutils import Euler, Vector, noise
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(args[0]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = Vector((0, 0, 1))
BANK_SEED = 7
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 for c in bytes.fromhex(h)]
WARM, BLUE, PALE, DARK = map(lin, ('9c968c', '878b8d', 'a9a79e', '8f8b84'))
FOOT = -.055                            # flat undersides this far down, as deep as the old pile's, so none floats on a slope
# centre, half sizes, (tilt x, tilt y, turn), colour, triangles
PILES = [
    [((-.085, .015, .028), (.158, .125, .088), (.05, -.06, .3), WARM, 44),
     ((.125, .070, .022), (.122, .100, .078), (-.08, .10, -.5), BLUE, 38),
     ((.090, -.115, .012), (.100, .080, .060), (.10, .05, .7), PALE, 32),
     ((-.060, -.165, .004), (.080, .062, .046), (0, .08, -.3), DARK, 28),
     ((.030, -.010, .108), (.092, .070, .044), (-.10, .26, .5), WARM, 38)],
    [((.060, -.050, .028), (.150, .128, .086), (-.05, .05, -.4), BLUE, 44),
     ((-.130, -.040, .020), (.112, .098, .074), (.08, -.10, .9), WARM, 38),
     ((-.030, .135, .012), (.118, .078, .062), (-.10, 0, .15), DARK, 34),
     ((.150, .115, .002), (.072, .060, .044), (0, .1, .8), PALE, 26),
     ((-.045, .035, .106), (.088, .072, .046), (.22, -.14, -.3), PALE, 38)],
]

def stone(c, half, turn, seed, foot=FOOT):
    """A worn stone: a squashed ball, a little squared off, with a few broad soft flats and one slow swell."""
    r = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    flats = []
    for _ in range(5):
        d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .8))).normalized(); flats.append((d, r.uniform(.80, .90)))
    off = Vector((r.random() * 50, r.random() * 50, 0)); rot = Euler(turn).to_matrix()
    for v in bm.verts:
        p = v.co.normalized(); k = (abs(p.x) ** 2.4 + abs(p.y) ** 2.4 + abs(p.z) ** 2.4) ** (-1 / 2.4); p = p * k
        for d, h in flats:
            over = p.dot(d) - h
            if over > 0: p -= d * over * .75
        p *= 1 + .07 * noise.noise(p * .9 + off)
        q = rot @ Vector((p.x * half[0], p.y * half[1], p.z * half[2])) + Vector(c); q.z = max(q.z, foot); v.co = q
    bm.normal_update(); me = bpy.data.meshes.new('stone'); bm.to_mesh(me); bm.free(); return me

def cut(me, count):
    ob = bpy.data.objects.new('cut', me); bpy.context.scene.collection.objects.link(ob); total = len(me.polygons)
    mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = count / total
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); out.calc_loop_triangles()
    bpy.data.objects.remove(ob)
    assert len(out.loop_triangles) <= count, (len(out.loop_triangles), count)
    return [v.co.copy() for v in out.vertices], [list(t.vertices) for t in out.loop_triangles]

RAYS = []
for k in range(96): z = math.sqrt((k + .5) / 96); a = k * 2.39996; RAYS.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
def light(tree, p, n, reach=.30):
    t = n.cross(UP if abs(n.z) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); open_ = 0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z; hit = tree.ray_cast(p + n * .006, d, reach)[3]
        if hit is None and d.z < 0 and max(0, p.z) / -d.z < reach: hit = max(0, p.z) / -d.z * 1.6   # the ground: near, but paler than a gap
        open_ += 1 if hit is None else min(1, hit / reach) ** .7
    return open_ / len(RAYS)

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('Tone'); mat.use_nodes = True; nt = mat.node_tree; att = nt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'Tone'
nt.links.new(att.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
def game(v): return (v.x, v.z, -v.y)
def pack(P, N, C, T):
    seen, order, flat = {}, [], []
    for i in (i for t in T for i in t):
        key = tuple([round(c * 10000) for c in game(P[i])] + [round(c * 100) for c in game(N[i])] + [round(c * 1000) for c in C[i]])
        if key not in seen: seen[key] = len(order); order.append(key)
        flat.append(seen[key])
    return [[c for k in order for c in k[0:3]], [c for k in order for c in k[3:6]], [c for k in order for c in k[6:9]], flat]
packed = []
for n, pile in enumerate(PILES):
    dense = [stone(c, h, t, 100 * n + k) for k, (c, h, t, _, _) in enumerate(pile)]
    trees = [BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]) for me in dense]
    pos, tri = [], []
    for me in dense: k = len(pos); pos += [v.co.copy() for v in me.vertices]; tri += [[i + k for i in p.vertices] for p in me.polygons]
    whole = BVHTree.FromPolygons(pos, tri); P, N, C, T = [], [], [], []
    for k, (_, _, _, tone, count) in enumerate(pile):
        verts, tris = cut(dense[k], count); base = len(P); r = random.Random(900 + 10 * n + k); off = Vector((r.random() * 50,) * 3)
        for p in verts:
            i = trees[k].find_nearest(p)[2]; m = Vector()                # the dense stone's own rounding, over a small patch
            for j in trees[k].find_nearest_range(p, .022): m += j[1]
            m = (m if m.length > .1 else trees[k].find_nearest(p)[1].copy()).normalized()
            if p.z > FOOT + .004 and m.z < -.5: m = Vector((m.x, m.y, -.5)).normalized()
            l = .42 + .58 * light(whole, p, m); g = l * (1 + .07 * noise.noise(p * 9 + off)) * (1 + .06 * m.z)
            P.append(p); N.append(m); C.append([c * g for c in tone])
        T += [[i + base for i in t] for t in tris]
    packed.append(pack(P, N, C, T))
    for k, me in enumerate(dense):
        ob = bpy.data.objects.new(f'pile{n}-stone{k}', me); ob.location.x = n; bpy.context.scene.collection.objects.link(ob); me.materials.append(mat)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); col = me.color_attributes.new('Tone', 'FLOAT_COLOR', 'POINT')
        for c in col.data: c.color = (*pile[k][3], 1)
    print('ROCKS', n, 'master', len(tri), 'game', len(T), 'x', min(p.x for p in P), max(p.x for p in P), 'y', min(p.y for p in P), max(p.y for p in P), 'z', min(p.z for p in P), max(p.z for p in P))
# The bank stone, about 1 each way (the game stretches it 1.3 x .55 x 1, sinks it to about -.36, deeper downhill, and tints it). Its colours
# are only the shade toward its foot.
me = stone((0, 0, 0), (1, 1, 1), (0, 0, 0), BANK_SEED, -.85); tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
P, N = [], []
# (cutting it down by itself left points at this size, so its 20 triangles are laid by hand on the dense stone: a buried
# foot of four corners with no underside, eight round the waist, one on top. In the creek only the top shows, and it is
# still eight-sided there.)
for count, start, up in ((4, math.pi / 8, -1.05), (8, 0, .18), (1, 0, 40)):
    for k in range(count):
        a = start + k * math.tau / count; d = Vector((math.cos(a), math.sin(a), up)).normalized()
        p = tree.ray_cast(d * 4, -d)[0]; m = Vector()
        for j in tree.find_nearest_range(p, .3): m += j[1]
        if count == 4: p.z = -1.4                    # deep enough for the downhill side of nearly every bank
        m.normalize(); P.append(p); N.append((m + UP * .35).normalized() if count == 8 else m)
T = []
for k in range(4): a, b, c = 4 + 2 * k, 5 + 2 * k, 4 + (2 * k + 2) % 8; T += [[k, b, a], [k, c, b], [k, (k + 1) % 4, c], [a, b, 12], [b, c, 12]]
bank = pack(P, N, [[.72 + .28 * min(1, max(0, (p.z + .4) / .9))] * 3 for p in P], T)
print('BANK', len(T), [(min(p[k] for p in P), max(p[k] for p in P)) for k in range(3)])
path = os.path.join(ROOT, 'js/render3d/geometry/rockpile-data.js')
with open(path, 'w') as fh:
    fh.write('// Generated by tools/rocks-studio/build.py. Two rock piles, each [xyz/10000, normal/100, colour/1000 (linear, light baked in), triangles].\n')
    fh.write('// bank: the single stone along creek banks, the same way, its colours multiplied by the tint riverbanks.js gives it.\n')
    fh.write('export const bank = ' + json.dumps(bank, separators=(',', ':')) + ';\n')
    fh.write('export default ' + json.dumps(packed, separators=(',', ':')) + ';\n')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'rocks.blend'))
