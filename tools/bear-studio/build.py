"""Black bear studio. Coordinates in the 480 x 320 profile, depth toward viewer."""
import sys, base64, json, struct, io
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt, map_coordinates
from skimage.measure import marching_cubes
import trimesh
from PIL import Image

here = Path(__file__).resolve().parent
studio = here.parent/'cougar-studio'
out = here.parent/'release-output/bear-studio'
out.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(studio))
from reduce_mesh import fast_simplification, texels, xatlas, cKDTree


def join(a,b,k):
    return np.minimum(a,b) - np.maximum(k-abs(a-b),0)**2/(4*k)


def loft(t,a,b,rows):
    rows = np.array(rows)
    u = t.ravel()
    lo,hi,mid,w = PchipInterpolator(rows[:,0],rows[:,1:])(
        u.clip(rows[0,0],rows[-1,0])).astype('f').T.reshape(4,*t.shape)
    r = (hi-lo)/2
    return np.maximum(np.maximum(rows[0,0]-t,t-rows[-1,0]),
                      (np.hypot((a-lo-r)/r,(b-mid)/w)-1)*np.minimum(r,w))


def mouth(x,z):
    # Shared crease for the paired pads and the lip pigment.
    return 110.1+1.2*smooth(z/9)-1.0*smooth((z-10)/10)-3.2*smooth((449-x)/15)


def field(x,y,z):
    z = abs(z)
    def bulb(cx,cy,cz,a,b,c):
        return (np.sqrt(((x-cx)/a)**2+((y-cy)/b)**2+((z-cz)/c)**2)-1)*min(a,b,c)
    trunk = loft(x,y,z,[
        (57,125,129,0,2),(62,100,154,0,27),(90,70,172,0,58),
        (148,50,188,0,75),(204,57,198,0,67),(243,63,193,0,63),
        (286,52,176,0,65),(321,50,151,0,53),(359,41,121,0,40),
        (386,46,109,0,34),(403,70,83,0,6)])
    trunk = join(trunk,bulb(65,122,0,13,27,12),8)
    rear = loft(y,x,z,[
        (65,121,126,42,2),(90,76,165,43,29),(140,56,158,47,36),
        (180,58,139,49,34),(212,55,116,51,29),(247,51,97,53,23),
        (280,54,97,54,21),(287,60,88,54,15),(289,72,77,54,2)])
    fore = loft(y,x,z,[
        (67,288,293,39,2),(97,259,324,40,30),(145,256,323,42,34),
        (200,241,298,42,29),(244,249,292,41,24),(277,254,295,40,21),
        (287,259,288,40,14),(289,269,273,40,2)])
    body = join(join(trunk,rear,24),fore,23)
    for px,pz in [(85,54),(284,40)]:
        foot = bulb(px,280,pz,30,12,23)
        for n in range(-2,3):
            foot = join(foot,bulb(px+24-1.4*n*n,282,pz+n*8,10,8,5),2)
        body = join(body,foot,8)
    # The cheek continues beneath the tapering bridge and lower lip.
    # Carry cheek volume below the sockets, fading into the whisker pads.
    fullness = smooth((y-63)/45)*smooth((x-358)/40)*smooth((453-x)/29)
    head = loft(x,y,z/(1+.135*fullness),[
        (350,73,77,0,4),(366,47,109,0,35),(392,38,119,0,46),
        (407,42,120,0,44),(418,51,119,0,36),(425,62,118,0,25),
        (431,74,117,0,20),(438,81,117,0,18),(448,88,112,0,15),
        (453,92,106,0,10),(456,96,101,0,3)])
    ear = bulb(370+.10*(y-40),40,33.4-.16*(y-40),16,20.5,17.2)
    ear = -join(-ear,bulb(383,42,38,11.5,15.8,13.8),5.5)
    head = join(head,ear,7.5)
    # Blend the lids into the cheeks, leaving the bridge between the eyes.
    head = -join(-head,bulb(431,74,16.5,4.6,5.5,7),3.8)
    head = join(head,bulb(426,74,16.5,3.1,3.4,5.1),2.8)
    head = join(head,bulb(443,102,8.7,11.3,10,11.4),5)
    head = join(head,bulb(444,112,0,7.6,5.6,13),3.8)
    head += .5*smooth((20-z)/4)*smooth(1-abs(y-mouth(x,z))/2.6)*smooth((x-427)/11)
    head = join(head,bulb(451.8,98,0,6.8,8,8.8),1.3)
    head = -join(-head,bulb(457.5,99.5,3.5,2.6,2.2,2),1.1)
    return np.maximum(join(body,head,12),y-289)


def sculpt():
    # Bound volume memory with slabs. Sample only one side, then mirror.
    volume = np.empty((430,292,99),dtype='f')
    for i in range(0,len(volume),12):
        volume[i:i+12] = field(*np.ogrid[40+i:40+min(i+12,430),6:298,0:99]).astype('f')
    v,f,_,_ = marching_cubes(np.concatenate((volume[:,:,1:][:,:,::-1],volume),2),0,
                             allow_degenerate=False)
    mesh = trimesh.Trimesh(v+[40,6,-98],f)
    mesh.fix_normals()
    assert mesh.is_volume and mesh.body_count==1
    return mesh


def smooth(t):
    t = np.clip(t,0,1)
    return t*t*(3-2*t)


# Frontal design from the same cached four-view packet used for the sculpt.
# Sample at bake time only. The exported rig carries the finished atlas.
portrait = np.asarray(Image.open(out.parent/'wildlife/pnw/bear/front.png').convert('RGB'))
assert portrait.shape[:2] == (1024,1536)


def portrait_colour(x,y,z):
    # Front image eye line at row 223, nose centre at 301. Use the near
    # half of the portrait on each side, following its slight centreline shift.
    centre = 770+2*smooth((y-74)/22)
    row = 223+(y-74)*3.2
    col = centre-z*3.2
    return np.column_stack([map_coordinates(channel,[row,col],order=1,mode='nearest')
                            for channel in portrait.transpose(2,0,1)])


def coat(points):
    x,y,z = points.T
    z = abs(z)
    def blend(c,t):
        nonlocal rgb
        rgb += (c-rgb)*smooth(t[:,None])
    rgb = np.tile([44.,38.,38.],(len(x),1))
    blend([66,56,54],(120-y)/110)
    blend([27,24,26],(y-153)/164)
    blend([25,21,22],(19-np.hypot(x-379,y-42))/12*smooth((z-26)/9))
    # Keep the portrait on the forward surface. Continue the tan coat
    # along the sides where projecting the front would stretch the nostrils.
    muzzle = smooth((x-422)/17)*smooth((y-77)/16)*smooth((118-y)/10)
    # Keep the coat marking inside the broader pads as they turn into cheek.
    tan = smooth((x-427-5*smooth((97-y)/12))/9)
    blend([171,129,95],muzzle*tan)
    # Carry the lip crease around the turning cheek instead of stretching
    # the frontal mouth into disconnected patches along the side.
    side = smooth((z-9)/5)*smooth((y-92)/10)
    blend([181,139,104],side*tan*smooth((115-y)/8))
    front = smooth((x-396)/22)*smooth((42-z)/10)*smooth((y-40)/15)
    front *= smooth((118-y)/4)
    # Suppress duplicate nose and eye marks on the back of the cheek.
    front *= smooth((x-408-26*smooth((y-78)/14))/12)
    front *= 1-smooth((z-9)/5)*smooth((y-83)/11)
    keep = front>0
    pigment = portrait_colour(x[keep],y[keep],z[keep]).astype(float)
    rgb[keep] += (pigment-rgb[keep])*front[keep,None]
    crease = smooth(.87-abs(y-mouth(x,z)))*smooth((x-434)/11)
    blend([71,48,38],crease*smooth((z-8)/5))
    for px,pz in [(85,54),(284,40)]:
        toe = np.round((z-pz)/8).clip(-2,2)
        tip = np.hypot((z-pz-toe*8)*1.6,y-284)
        blend([139,116,92],(5-tip)*smooth((x-px-29+1.4*toe**2)/4)*(x<px+38))
    return rgb


def bake(p,f,size):
    atlas = xatlas.Atlas()
    atlas.add_mesh(p.astype('f'),f.astype('u4'))
    pack = xatlas.PackOptions()
    pack.resolution,pack.padding = size,5
    atlas.generate(pack_options=pack)
    ids,faces,uv = atlas[0]
    img = np.zeros((size,size,3),'u1')
    rng = np.random.default_rng(1)
    for xy,i,w in texels(uv[faces]*size-.5):
        xyz = np.einsum('nij,ni->nj',p[ids[faces[i]]],w)
        img[xy[:,1],xy[:,0]] = (coat(xyz)+rng.normal(0,2,(len(xy),1))).clip(1,255)
    nearest = distance_transform_edt(img[:,:,0]==0,return_distances=False,return_indices=True)
    return ids,faces,uv,Image.fromarray(img[tuple(nearest)])


def world(p):
    return (np.array(p)-[255,289,0])*[.004,-.004,.004]


def rig(p):
    x,y,z = p.T
    joints = [('Body',None,[225,145,0]),('Neck',0,[292,119,0]),('Skull',1,[388,83,0])]
    neck = smooth((x-272)/95)*smooth((191-y)/72)
    skull = smooth((x-329)/40)
    weights = [1-neck,neck*(1-skull),neck*skull]
    legs = []
    for side in [-1,1]:
        for front in [False,True]:
            leg = smooth((z*side-4)/12)*smooth((y-100)/88)
            leg *= smooth((x-180)/45 if front else (201-x)/45)
            leg *= smooth((abs(z)-15)/24+(y-180)/40)
            leg *= 1-neck
            weights[0] -= leg
            knee,ankle = smooth((y-167)/61),smooth((y-236)/28)
            weights.extend([leg*(1-knee),leg*knee*(1-ankle),leg*knee*ankle])
            k = len(joints)
            legs.append((k,front,side))
            label = ('Front' if front else 'Hind')+('R' if side>0 else 'L')
            for i,(a,b) in enumerate([(292,116),(264,202),(274,275)] if front else
                                     [(102,116),(119,191),(76,275)]):
                joints.append((label+str(i),0 if i==0 else k+i-1,[a,b,side*(40 if front else 54)]))
    w = np.stack(weights,1)
    indices = np.argsort(-w,axis=1)[:,:4]
    w = np.take_along_axis(w,indices,axis=1).clip(0,1)
    return joints,legs,indices,w/w.sum(1,keepdims=True)


def export(master,limit,size,name):
    # Allocate more of the fixed triangle budget to the portrait.
    source = np.array(master.vertices)
    source[:,0] += 2*np.maximum(0,source[:,0]-390)
    # Preserve the rounded ear rims above the crown during reduction.
    source[:,1] -= 3*np.maximum(0,46-source[:,1])
    vertices,faces = fast_simplification.simplify(source,
        np.asarray(master.faces),target_count=limit-30,agg=7 if limit==2452 else 8)
    vertices[:,0] -= (2/3)*np.maximum(0,vertices[:,0]-390)
    vertices[:,1] += .75*np.maximum(0,46-vertices[:,1])
    reduced = trimesh.Trimesh(vertices,faces)
    assert reduced.is_volume and reduced.body_count==1
    p = np.asarray(reduced.vertices).copy()
    # Reduction can push the nose beyond the sculpt and through the waterline.
    nose = p[:,0] > 455
    p[nose,0] -= np.maximum(0,field(*p[nose].T))
    p[:,1] = np.minimum(p[:,1],289)
    ids,f,uv,texture = bake(p,reduced.faces,size)
    p = p[ids]
    n = master.vertex_normals[cKDTree(master.vertices).query(p)[1]]*[1,-1,1]
    joints,legs,indices,w = rig(p)
    data = bytearray()
    g = dict(asset={'version':'2.0'},scene=0,scenes=[dict(nodes=[0,len(joints)])],
             nodes=[],accessors=[],bufferViews=[],animations=[])
    def store(raw):
        i = len(g['bufferViews'])
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(raw)))
        data.extend(raw)
        data.extend(bytes(-len(data)%4))
        return i
    def attr(a,kind='VEC3',integer=False):
        a = np.asarray(a,dtype='<u2' if integer else '<f4')
        assert np.isfinite(a).all()
        i = len(g['accessors'])
        item = dict(bufferView=store(a.tobytes()),componentType=5123 if integer else 5126,
                    count=len(a),type=kind)
        if kind in ('VEC3','SCALAR'):
            item.update(min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist())
        g['accessors'].append(item)
        return i
    buf = io.BytesIO()
    texture.save(buf,'PNG')
    g.update(images=[dict(bufferView=store(buf.getvalue()),mimeType='image/png')],
             textures=[dict(source=0)],materials=[dict(pbrMetallicRoughness=dict(
                 baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.86))])
    attrs = dict(POSITION=attr(world(p)),NORMAL=attr(n),TEXCOORD_0=attr(uv,'VEC2'),
                 JOINTS_0=attr(indices,'VEC4',True),WEIGHTS_0=attr(w,'VEC4'))
    g['meshes'] = [dict(primitives=[dict(attributes=attrs,material=0,
                        indices=attr(f[:,::-1].flatten(),'SCALAR',True))])]
    pos = world([j[2] for j in joints])
    inv = np.tile(np.eye(4),(len(pos),1,1))
    inv[:,3,:3] = -pos
    g['skins'] = [dict(joints=list(range(len(pos))),skeleton=0,inverseBindMatrices=attr(inv,'MAT4'))]
    for i,(label,parent,_) in enumerate(joints):
        local = pos[i].copy()
        if parent is not None:
            local -= pos[parent]
            g['nodes'][parent].setdefault('children',[]).append(i)
        g['nodes'].append(dict(name=label,translation=local.tolist()))
    g['nodes'].append(dict(mesh=0,skin=0))
    for action,period in [('Walk',1.43),('Run',.76),('Drink',4.2),('Forage',3.3)]:
        clip = dict(name=action,channels=[],samplers=[])
        g['animations'].append(clip)
        t = np.linspace(0,1,81)
        times = attr(t*period,'SCALAR')
        def track(j,a,path='rotation'):
            if path=='rotation':
                a = np.column_stack((t*0,t*0,np.sin(a/2),np.cos(a/2)))
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=j,path=path)))
            clip['samplers'].append(dict(input=times,output=attr(a,'VEC4' if path=='rotation' else 'VEC3'),
                                         interpolation='LINEAR'))
        phase = t*2*np.pi
        run = action=='Run'
        feed = action in ('Drink','Forage')
        dip = smooth(np.minimum(t,1-t)*4) if feed else t*0
        bounce = -dip*13 if feed else (-5+9*np.cos(phase)) if run else -3+2*np.cos(phase*2)
        track(0,pos[0]+np.column_stack((t*0,bounce*.004,t*0)),'translation')
        track(1,-dip*(1.32+.012*np.sin(phase*4)) if feed else .04*np.sin(phase*2))
        track(2,dip*(.13 if action=='Drink' else .25+.1*np.sin(phase*5)) if feed else -.025*np.sin(phase*2))
        for k,front,side in legs:
            offset = (.55*front+.13*(side>0)) if run else (.2*front+.5*(side>0))
            u = (t-offset)%1
            stance = .43 if run else .65
            s = ((u-stance)/(1-stance)).clip(0,1)
            d = np.where(u<stance,.5-u/stance,smooth(s)-.5)
            lift = np.sin(np.pi*s)**2
            stride = 0 if feed else 91 if run else 54
            # Solve a two-link chain and let the shoulder slide for extension.
            a,b = np.diff(pos[k:k+3,:2],axis=0)/.004
            la,lb = np.linalg.norm(a),np.linalg.norm(b)
            dx = a[0]+stride*d+b[0]
            dy = a[1]+b[1]-bounce+lift*(39 if run else 17)*(not feed)
            stretch = np.maximum(0,np.hypot(dx,dy)-(la+lb-.4))
            shift = np.column_stack((dx,dy))* (stretch/np.hypot(dx,dy))[:,None]
            track(k,pos[k]-pos[0]+np.column_stack((shift*.004,t*0)),'translation')
            bend = np.arccos(((np.minimum(la+lb-.4,np.hypot(dx,dy))**2-la**2-lb**2)/(2*la*lb)).clip(-1,1))*(1 if front else -1)
            top = np.arctan2(dy,dx)-np.arctan2(lb*np.sin(bend),la+lb*np.cos(bend))
            r = top-np.arctan2(a[1],a[0])
            lower = top+bend-np.arctan2(b[1],b[0])
            track(k,r)
            track(k+1,lower-r)
            track(k+2,-lower-.23*lift*(not feed))
    g['buffers'] = [dict(byteLength=len(data))]
    header = json.dumps(g,separators=(',',':')).encode()
    header += b' ' * (-len(header)%4)
    blob = struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(data),len(header),b'JSON')+header+struct.pack('<I4s',len(data),b'BIN\0')+data
    path = out/(name+'.glb')
    path.write_bytes(blob)
    check = trimesh.load(path,force='mesh',process=False)
    assert len(check.faces)<=limit and np.isfinite(check.vertex_normals).all()
    print(name,len(check.faces),len(blob),flush=True)
    if name=='Bear':
        html = (studio/'view.html').read_text().replace('RIG_SOURCE',(studio/'rig.js').read_text())
        html = html.replace('Face:[skin?', 'Portrait:[51,.025],Face:[skin?').replace("close=name==='Face'","close=name==='Portrait'||name==='Face'")
        html = html.replace('Cougar','Bear').replace('1.45:1.10','1.40:1.10').replace('?.49','?.53').replace('0.41:skin','0.53:skin')
        html = html.replace("change('Walk')","change('Stand')").replace('paused=true;cancel','if(!active)return;paused=true;cancel')
        three = here.parents[1]/'vendor/three'
        for key,raw in [('CORE_DATA',(three/'three.core.js').read_bytes()),('THREE_DATA',(three/'three.module.js').read_bytes()),('MODEL_DATA',blob)]:
            html = html.replace(key,base64.b64encode(raw).decode())
        (out/'Bear.html').write_text(html)


if __name__=='__main__':
    if '--cached' in sys.argv:
        master = trimesh.load(out/'master.ply')
    else:
        master = sculpt()
        master.export(out/'master.ply')
    export(master,7818,2048,'Bear')
    if '--close' not in sys.argv:
        export(master,2926,1024,'Usual')
        export(master,2452,512,'Far')
    # Keep the local game's save isolation and fallback behaviour from the studio.
    for filename in ['game.html','game.js','game-review.mjs']:
        source = (studio/filename).read_text()
        source = source.replace('tools/release-output/cougar-studio','tools/release-output/bear-studio')
        source = source.replace('/tools/cougar-studio','/tools/release-output/bear-studio')
        source = source.replace('cougar','bear').replace('Cougar','Bear').replace('loadBear','loadCougar')
        source = source.replace("from '../","from '../../").replace("from '../../js/","from '../../../js/")
        source = source.replace("from './rig.js'","from '../../cougar-studio/rig.js'")
        source = source.replace('scale/.85','scale/1.068').replace('.362/.62,Run:2.16,Stalk:.255/.73','.216/.65,Run:.364/.43')
        source = source.replace("pose.leapU>=0?'Leap':","").replace("'Eat'","'Forage'").replace("a.hunt?.phase==='creep'?'Stalk':","")
        if filename=='game.js':
            source = source[:source.index("    if(name==='Leap'")]+source[source.index('    mixer.update(g.speed'):]
        (out/filename).write_text(source.replace('19704','7788'))
