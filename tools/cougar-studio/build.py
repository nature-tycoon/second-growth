"""Rebuild the static cougar from the supplied profile and portrait."""
import base64
from reduce_mesh import reduce_coat
import json
import sys
from io import BytesIO
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import binary_dilation, distance_transform_edt, map_coordinates
from skimage.measure import marching_cubes

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'release-output/cougar-studio'
OUT.mkdir(parents=True, exist_ok=True)
scene = trimesh.Scene()
metres = .0011
yaw = np.deg2rad(44)
C, S = np.cos(yaw), np.sin(yaw)


def world(p):
    return (np.asarray(p) - [800, 840, 0]) * [metres, -metres, metres]


def skull(p):
    d, y, z = np.moveaxis(np.asarray(p), -1, 0)
    return np.stack([1294 + .83*(C*d-S*z), 94 + .83*(y-113), .83*(S*d+C*z)], -1)


def ease(t):
    t = np.clip(t, 0, 1)
    return t*t*(3-2*t)


def mix(a, b, t):
    return a + (b-a)*t[..., None]


def sampler(file, size):
    im = Image.open(file).convert('RGB')
    if im.size != size:
        raise ValueError(f'{file} needs the original {size} framing')
    rgb = np.asarray(im, dtype='f')
    # Extend the coat beyond the matte so the grey studio never coats a contour.
    outside = rgb[:, :, 0]-rgb[:, :, 2] < 54
    if size[0] == 1672:
        outside = binary_dilation(outside, iterations=5)
    if size[0] == 1254:
        outside[125:290, 588:716] = False
        outside[202:265, 551:748] = False
        outside[278:343, 622:701] = False
    rgb = rgb[tuple(distance_transform_edt(outside, return_distances=False, return_indices=True))]

    def sample(x, y):
        return np.stack([map_coordinates(channel, [y, x], order=1, mode='nearest')
                         for channel in rgb.transpose(2, 0, 1)], -1)
    return sample


def union(a, b, k):
    return np.minimum(a, b) - np.maximum(k-abs(a-b), 0)**2/(4*k)


def oval(x, y, z, cx, cy, cz, rx, ry, rz):
    return (np.sqrt(((x-cx)/rx)**2 + ((y-cy)/ry)**2 + ((z-cz)/rz)**2)-1)*min(rx, ry, rz)


def loft(t, a, b, rings):
    # Each station gives the two silhouette edges, lateral centre and half-width.
    r = np.array(rings, dtype='f')
    low, high, center, radius = PchipInterpolator(r[:, 0], r[:, 1:])(
        np.clip(t, r[0, 0], r[-1, 0])).astype('f').T.reshape(4, *t.shape)
    h = (high-low)/2
    return np.maximum(np.maximum(r[0, 0]-t, t-r[-1, 0]),
                      (np.sqrt(((a-low-h)/h)**2 + ((b-center)/radius)**2)-1)*np.minimum(h, radius))


tail = CubicSpline(np.arange(8), [
    [566, 320, 0, 54], [470, 395, 8, 49], [407, 535, 21, 43],
    [347, 621, 41, 40], [280, 660, 69, 39], [226, 664, 94, 39],
    [189, 646, 121, 39], [176, 611, 146, 41]])


def torso(x, y, z):
    skin = loft(x, y, z, [
        [470, 364, 371, 0, 5], [490, 311, 429, 0, 52], [540, 266, 472, 0, 88],
        [607, 238, 481, 0, 105], [679, 230, 465, 0, 99], [744, 235, 477, 0, 92],
        [892, 252, 534, 0, 113], [948, 244, 537, 0, 118], [1020, 200, 533, 0, 117],
        [1070, 193, 521, 0, 110], [1128, 164, 490, 0, 99], [1179, 133, 380, 0, 89],
        [1225, 123, 310, 0, 81], [1270, 160, 275, 0, 57], [1290, 200, 209, 0, 5]])
    for sign in (1, -1):
        # Stagger the far limbs, retaining four contacts on a common plane.
        for fore in (True, False):
            shift = (75 if fore else 121) if sign < 0 else 0
            u = x - shift*ease((y-340)/400)
            w = z*sign
            if fore:
                rings = [[209,1038,1044,68,4],[252,980,1105,68,48],
                         [362,946,1142,76,68],[432,953,1118,79,67],
                         [519,933,1069,81,56],[583,947,1061,83,51],
                         [716,974,1055,76,37],[747,973,1058,75,38],
                         [800,990,1081,74,43],[831,1000,1082,74,42],[845,1030,1054,74,18]]
                foot = 1046
            else:
                rings = [[250,585,594,58,6],[283,515,663,66,47],
                         [380,471,681,75,69],[466,475,657,77,64],
                         [516,472,623,76,56],[580,444,566,75,46],
                         [650,410,489,74,36],[688,410,477,74,33],
                         [768,417,486,74,35],[818,426,517,74,41],[846,453,489,74,19]]
                foot = 475
            leg = loft(y, u, w, rings)
            leg = union(leg, oval(u,y,w,foot,818,74,54,34,48), 14)
            for i in (-1.5,-.5,.5,1.5):
                toe = oval(u,y,w,foot+39-7*i*i,821+4*i*i,74+i*23,34,37,15)
                leg = union(leg, toe, 4)
            skin = union(skin, leg, 33 if fore else 28)
    return np.maximum(skin, y-840)


def head(d, y, z):
    a = abs(z)
    skin = loft(y, d, z, [
        [113,-20,-13,0,5],[122,-72,40,0,52],[149,-113,79,0,93],
        [185,-137,102,0,117],[223,-144,109,0,129],[258,-139,110,0,128],
        [287,-126,116,0,121],[314,-96,119,0,99],[334,-43,118,0,66],
        [346,46,91,0,24],[348,65,69,0,4]])
    # Carve orbits, lift brow arches and bridge the nasal plane into the forehead.
    # Contour the eye and cheek on the skull itself to avoid separate lobes.
    def plane(width, height, lateral, level):
        return np.exp(-((a-lateral)/width)**2-((y-level)/height)**2)
    relief = (7*plane(26,14,55,227) - 10*plane(39,23,49,198)
              - 11*plane(37,34,70,260) - 7*plane(24,50,0,220))
    # Upper eyelid lip and gently convex exposed eye beneath the arch.
    relief -= 5*plane(21,9,55,226) + 3*plane(24,4,55,215)
    skin += relief*ease(d/52)
    skin = union(skin, oval(d-.65*(y-248),y,z,112,248,0,30,81,35), 25)
    skin = union(skin, oval(d,y,z,124,345,0,46,32,44), 14)
    skin = union(skin, oval(d,y,a,138,314,29,43,35,39), 8)
    skin = union(skin, oval(d,y,z,171,298,0,17,17,32), 5)
    skin += (4*plane(6,4,21,300)+3*plane(4,15,0,324))*ease((d-149)/22)
    # Tilted, dished pinnae with a continuous rolled rim.
    u = (a-107)*.87+(y-137)*.49
    v = (y-137)*.87-(a-107)*.49
    depth = d+43+.25*(a-107)
    ear = oval(depth,v,u,0,1,0,29,67,44)
    ear = -union(-ear,oval(depth,v,u,36,-4,0,44,55,35),5)
    return union(skin, ear, 10)


def extract(field, origin, limit, step, is_body=False):
    axes = [np.arange(lo, hi, step, dtype='f') for lo,hi in zip(origin,limit)]
    volume = np.empty(tuple(map(len, axes)), dtype='f')
    x,y,z = axes
    for i in range(0,len(x),24):
        volume[i:i+24] = field(x[i:i+24,None,None],y[None,:,None],z[None,None,:])
    if is_body:
        strand = np.full_like(volume, 200)
        for cx, cy, cz, radius in tail(np.linspace(0,7,155)):
            box = tuple(slice(*np.searchsorted(axis,[c-106,c+106]))
                        for axis,c in zip(axes,(cx,cy,cz)))
            distance = np.sqrt((x[box[0],None,None]-cx)**2+(y[None,box[1],None]-cy)**2+
                               (z[None,None,box[2]]-cz)**2)-radius
            np.minimum(strand[box], distance, out=strand[box])
        volume = union(volume, strand, 26)
    vertices, faces, *_ = marching_cubes(volume, 0, allow_degenerate=False)
    mesh = trimesh.Trimesh(vertices*step+origin,faces)
    trimesh.smoothing.filter_taubin(mesh, iterations=4)
    if mesh.volume < 0:
        mesh.invert()
    assert mesh.is_volume, (mesh.bounds, mesh.euler_number, mesh.is_winding_consistent)
    return mesh


def hair_material():
    # A seamless tile of short, tapered strokes in coat coordinates.
    rng = np.random.default_rng(1218)
    noise = rng.normal(size=(512,512))
    strands = gaussian_filter(noise, (.68, 2.5), mode='wrap')
    value = 238 + 7*strands/strands.std() + 3*noise
    texture = Image.fromarray(np.clip(value,185,255).astype('uint8')).convert('RGB')
    return trimesh.visual.material.PBRMaterial(name="Tawny", baseColorTexture=texture,
                                              metallicFactor=0, roughnessFactor=.91)


fur = hair_material()


def blend_neck(body, mask):
    # Average colour and normals across the two overlapping closed surfaces.
    # Only the back of the head and the top of the neck participate.
    idx = np.flatnonzero(body.vertices[:,0] > .33)
    jdx = np.flatnonzero(mask.vertices[:,0] < .55)
    pairs = ((body,idx,mask,jdx),(mask,jdx,body,idx))
    edits = []
    for part,i,other,j in pairs:
        dist, near = cKDTree(other.vertices[j]).query(part.vertices[i], k=5)
        radius = dist[:,0]
        ids = j[near]
        normals = part.vertex_normals.copy()
        target = other.vertex_normals[ids].mean(axis=1)
        weight = .5*ease(1-radius/.036)*ease((part.vertices[i,1]-.56)/.05)
        weight *= ease((np.sum(normals[i]*target,axis=1)+.55)/.64)
        normals[i] = mix(normals[i],target,weight)
        colors = part.visual.vertex_colors.copy()
        colors[i] = mix(colors[i],other.visual.vertex_colors[ids].mean(axis=1),weight)
        edits.append((part,normals,colors))
    for part,normals,colors in edits:
        part.vertex_normals = trimesh.unitize(normals)
        x,y,z = part.vertices.T
        # Slope the grain down the flanks. Use a finer grain on the face.
        if part is body:
            uv = np.column_stack([x-.61*z, y-.64*x-.35*z])/.195
        else:
            u = z*C-x*S
            # Mirror grain across the midline. Sweep back around both cheeks
            # instead of compressing one side into horizontal stripes.
            depth = x*C + z*S
            uv = np.column_stack([abs(u)-.84*depth, y+.32*abs(u)+.1*depth])/.124
        part.visual = trimesh.visual.TextureVisuals(uv=uv, material=fur)
        part.visual.vertex_attributes['color'] = colors


def add(mesh, name, rgb):
    # glTF COLOR_0 uses linear light.
    if name in ("Body","Head"):
        rgb = rgb*1.075
    mesh.visual.vertex_colors = np.round(255*(np.clip(rgb,0,255)/255)**2.2).astype('uint8')
    scene.add_geometry(mesh, geom_name=name, node_name=name)


def coat(body):
    x,y,z = body.vertices.T
    fore = x > 780
    u = x - np.where(z<0,np.where(fore,75,121)*ease((y-490)/250),0)
    v = y - np.where(fore,0,16)*ease((y-590)/250)
    # Keep the source projection inside each paw, clear of floor shadows.
    toe = ease((y-755)/65)
    u += toe*(np.where(fore,1053,478)-u)*.21
    color = profile(u,v-5*toe)
    neck = ease((x-1110)/100)*ease((335-y)/90)
    nape = mix(np.array([224,157,93]),np.array([185,119,68]),ease((y-131)/90))
    color = mix(color, nape,neck)
    # The pale throat tapers up under the jaw and broadens into the bib.
    bib = ease((x-1130)/84+(y-315)/140)*ease((86-abs(z))/56)
    color = mix(color, np.array([246,210,166]),bib*ease((418-y)/78))
    # Avoid duplicating the far legs on the inside of the ankles.
    inner = ease((80-abs(z))/45)*ease((y-510)/100)
    color = mix(color, np.array([232,185,132]),inner*.64)
    chest = ease((x-1040)/128)*ease((510-y)/106)*ease((y-235)/80)
    color = mix(color,portrait(646-z*1.16, np.maximum(391,y*1.17+61)),chest)
    # Suppress desaturated fringe samples along silhouette and inner legs.
    fringe = ease((94-(color[:,0]-color[:,2]))/42)
    replacement = mix(np.array([196,132,77]),np.array([239,189,131]),ease((y-690)/124))
    color = mix(color, replacement, fringe*ease((y-394)/115))
    # Reconstruct the hidden underside from a continuous tawny gradient.
    underside = ease((-body.vertex_normals[:,0]-.25)/.55)*ease((y-402)/112)
    color = mix(color, replacement, underside*.78)
    # The projected side reference contains a crease between the front legs.
    # Replace that strip on the breastbone with the frontal chest pattern.
    breast = ease((x-1060)/65)*ease((94-abs(z))/43)*ease((y-343)/85)*ease((554-y)/50)
    return mix(color,portrait(646-z*1.16, np.minimum(632,y*1.17+61)),breast)


def face(mesh):
    d,y,z = mesh.vertices.T
    axis = 650+16*ease((y-130)/145)
    front = portrait(axis-z,y)
    # Suppress the projected outlines of the far cheek and chin on the return.
    jaw = ease((y-321)/32)*ease((abs(z)-43)/28)
    front = mix(front,np.array([231,185,136]),jaw)
    # A frontal projection repeats the dark muzzle marks all the way back
    # onto the jowls. Limit them to the whisker pads and shade the return.
    return_cheek = ease((143-d)/31)*ease((y-268)/30)*ease((abs(z)-27)/28)
    front = mix(front,np.array([229,181,132]),return_cheek)
    # Keep the painted whiskers off the cheeks. Real filaments replace them.
    cheek = ease((abs(z)-64)/18)*ease((y-292)/14)
    front = mix(front, np.array([219,171,122]),cheek)
    temple = ease((abs(z)-73)/32)*ease((208-y)/36)*ease((d+8)/40)
    front = mix(front, np.array([219,151,86]),temple)
    glint = np.exp(-((abs(z)-52)/2.1)**2-((y-222)/2.1)**2)
    front = mix(front,np.array([255,249,235]),glint)
    back = mix(np.array([228,160,90]), np.array([188,123,71]),ease((y-119)/170))
    back = mix(back,np.array([223,174,123]),ease((y-257)/75)*ease((d+95)/85))
    ear = ease((abs(z)-69)/25)*ease((193-y)/35)
    lining = portrait(650-abs(z)*.97, np.maximum(83,y+4))
    bowl = np.exp(-((abs(z)-107)/23)**2-((y-144)/40)**2)
    lining = mix(lining,np.array([68,32,23]),bowl*.79)
    front = mix(front,lining,ear*ease((15-d)/21))
    # Only the inward-facing bowl takes the ear lining.
    facing = ease((mesh.vertex_normals[:,0]+.22)/.55)
    mask = ease((d+23)/100)
    mask = mask+(1-mask)*ear*facing*ease((10-d)/23)
    # Feather the cream chin towards the throat.
    back = mix(back,np.array([233,193,151]),ease((y-274)/45)*ease((d+82)/80))
    # Carry the cheek stripe around the skull, away from the portrait plane.
    stripe = np.exp(-((y-226+.28*d)/23)**2)*ease((abs(z)-76)/42)
    back = mix(back,np.array([161,99,53]),stripe*.62)
    pigment = mix(back,front,mask)
    band = np.exp(-((y-221-.37*(68-d))/17)**2)
    band *= ease((abs(z)-71)/35)*ease((d+37)/61)
    return mix(pigment,np.array([158,95,47]),band*.55)


def finish(mesh, rgb, name):
    # Y reflection reverses winding. Drop cached normals in the old frame.
    positions = world(skull(mesh.vertices) if name == 'Head' else mesh.vertices)
    mesh = trimesh.Trimesh(positions,mesh.faces[:,::-1],process=False)
    assert mesh.is_volume
    add(mesh, name, rgb)
    return mesh


def whiskers(rings=24, sides=6):
    for side in (-1,1):
        for i, (height, end) in enumerate([(307,323),(318,355),(327,377)]):
            t = np.linspace(0,1,rings)
            line = skull(np.stack([169+24*t, height-33*t*(1-t)+(end-height)*t,
                                   side*(39+(113-i*14)*t)],-1))
            angle = np.arange(sides)*2*np.pi/sides
            radius = (.7-.52*t)[:,None]
            coords = np.stack([radius*np.cos(angle),radius*np.sin(angle),np.zeros((rings,sides))],-1)
            points = line[:,None,:]+coords
            faces = []
            for j in range(len(line)-1):
                for k in range(sides):
                    a,b = j*sides+k,j*sides+(k+1)%sides
                    faces.extend([(a,b,b+sides),(a,b+sides,a+sides)])
            last = (rings-1)*sides
            for k in range(1,sides-1):
                faces.extend([(0,k+1,k),(last,last+k,last+k+1)])
            strand = trimesh.Trimesh(world(points.reshape(-1,3)),faces)
            if strand.volume < 0:
                strand.invert()
            add(strand,f'Whisker {side} {i}',np.tile([255,238,202],(len(strand.vertices),1)))


profile = sampler(sys.argv[1],(1672,941))
portrait = sampler(sys.argv[2],(1254,1254))
body = extract(torso,[115,88,-180],[1310,860,220],4,True)
body = finish(body,coat(body),'Body')
mask = extract(head,[-161.15,56.2,-176.1],[207,391,176],1.45)
mask = finish(mask,face(mask),'Head')
blend_neck(body,mask)
whiskers()
# Guides in the same Y-up metre space as the exported rest pose.
guides = {'spine': world([[583,320,0],[798,317,0],[1032,297,0],[1157,234,0],[1241,198,0]]),
          'tail': world(tail(np.arange(8))[:,:3])}
for side, sign in [('R',1),('L',-1)]:
    for name, shift, path in [
            ('front',75,[(1046,341),(988,518),(1014,741),(1048,813)]),
            ('hind',121,[(577,335),(554,491),(446,657),(474,814)])]:
        guides[name+side] = world([[x+(shift*ease((y-340)/400) if sign<0 else 0),y,74*sign]
                                   for x,y in path])
(OUT/'joints.json').write_text(json.dumps({k:v.round(6).tolist() for k,v in guides.items()},indent=2))
master = OUT/'master'
master.mkdir(exist_ok=True)
(master/'Cougar.glb').write_bytes(scene.export(file_type='glb',include_normals=True))
scene = trimesh.Scene()
for name,part in zip(['Body','Head'],reduce_coat(body,mask)):
    scene.add_geometry(part,geom_name=name,node_name=name)
whiskers(11,4)
blob = scene.export(file_type='glb',include_normals=True)
saved = trimesh.load(BytesIO(blob),file_type='glb',process=False)
assert len(saved.geometry) == 8
total = sum(len(part.faces) for part in saved.geometry.values())
assert total < 20000, total
print('Exported triangles',total)
for part in saved.geometry.values():
    # UV seams split vertices. Weld positions only for topology checks.
    welded = trimesh.Trimesh(part.vertices,part.faces)
    assert welded.is_volume and np.isfinite(part.vertices).all()
    assert np.isfinite(part.vertex_normals).all()
    if len(part.faces) > 1000:
        assert part.visual.uv.shape == (len(part.vertices),2)
        assert part.visual.material.baseColorTexture.size == (2048,2048)
feet = saved.geometry['Body'].vertices
for front in (True, False):
    for right in (True, False):
        paw = feet[((feet[:,0]>0)==front)&((feet[:,2]>0)==right)]
        assert abs(paw[:,1].min()) < .001
(OUT/'Cougar.glb').write_bytes(blob)
print(len(blob), {k:len(g.faces) for k,g in scene.geometry.items()})
three = HERE.parents[1]/'vendor/three'
html = (HERE/'view.html').read_text().replace('RIG_SOURCE',(HERE/'rig.js').read_text())
for key, data in [('CORE_DATA',(three/'three.core.js').read_bytes()),
                  ('THREE_DATA',(three/'three.module.js').read_bytes()), ('MODEL_DATA',blob)]:
    html = html.replace(key,base64.b64encode(data).decode())
(OUT/'Cougar.html').write_text(html+'\n<!--'+(three/'LICENSE').read_text()+'-->')
