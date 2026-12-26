"""Roosevelt elk cow. Coordinates in the 1672 x 941 profile, depth toward viewer."""
import sys, base64, json, struct, io
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt
from skimage.measure import marching_cubes
import trimesh
from PIL import Image

here = Path(__file__).resolve().parent
studio = here.parent/'cougar-studio'
out = here.parent/'release-output/elk-studio'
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


def smooth(t):
    t = np.clip(t,0,1)
    return t*t*(3-2*t)


# Coordinates in the profile plate. Z widths from the frontal plate / 1.5.
def field(x,y,z):
    z=abs(z)
    skin=loft(x,y,z,[
        (365,350,360,0,5),(386,294,437,0,65),(455,234,498,0,126),
        (558,206,492,0,151),(654,219,524,0,145),(748,230,539,0,151),
        (819,232,534,0,146),(941,210,536,0,129),(1015,223,524,0,115),
        (1080,207,480,0,94),(1140,160,450,0,80),(1194,107,397,0,71),
        (1226,102,345,0,65),(1250,128,263,0,47),(1275,164,202,0,18)])
    head=loft(x,y,z,[
        (1174,143,158,0,12),(1205,96,201,0,48),(1241,83,222,0,61),
        (1279,97,230,0,62),(1310,111,229,0,51),(1347,137,224,0,35),
        (1376,153,232,0,32),(1394,163,227,0,28),(1407,173,213,0,22),
        (1418,183,201,0,12),(1420,188,195,0,4)])
    skin=join(skin,head,48)
    u=x-1292
    v=y-134-.085*u
    skin=skin+2*np.exp(-(u/19)**2-(v/14)**2)-4*np.exp(-(u/20)**2-((v+13)/7)**2)
    skin=skin-6*np.exp(-((u+6)/14)**2-(v/7)**2)
    skin=skin+3*np.exp(-((y-213+.0026*(x-1392)**2)/3)**2)*smooth((x-1342)/11)
    skin=skin+5*np.exp(-((z-16)/6)**2-((y-193)/6)**2)*smooth((x-1397)/8)
    # Hollow auricle with rolled rim, inclined back from the poll.
    c=1211+.16*(y-105)-.58*(z-62)
    ear=loft(y,x-c,z,[(21,-3,3,112,3),(32,-16,16,108,16),
        (60,-23,23,94,32),(87,-22,22,77,32),(106,-18,18,60,22),(133,-9,9,40,11)])
    cup=np.sqrt(((x-c-21)/22)**2+((y-64)/39)**2+((z-94+.53*(y-64))/23)**2)
    skin=join(skin,np.maximum(ear,(1-cup)*19),13)
    # Carpus and hock bend in opposite directions.
    for front,rows in enumerate([
        [(252,457,556,78,38),(354,381,628,84,75),(414,392,618,88,70),
         (498,431,575,90,60),(541,423,541,88,51),(611,381,473,84,37),
         (690,403,452,80,24),(764,416,464,78,22),(824,421,480,78,28)],
        [(264,925,1019,56,30),(356,902,1057,69,67),(411,885,1045,72,63),
         (490,866,997,72,54),(532,874,971,71,43),(608,886,951,69,30),
         (652,886,950,69,33),(705,896,937,69,21),(775,898,942,69,21),
         (824,890,953,69,28)]]):
        a,b,m=rows[-1][1:4]
        leg=loft(y,x,z,rows+[(846,a+14,b+17,m,26),(870,a+22,b+32,m,29),
                              (884,a+29,b+39,m,29),(888,a+40,b+27,m,22)])
        leg=np.maximum(leg,np.minimum((y-847)*.23,3-abs(z-m))-np.maximum(0,850-y))
        skin=join(skin,leg,28)
    tail=loft(y,x,z,[(269,410,440,0,16),(321,354,416,0,38),
        (360,346,397,0,39),(399,354,390,0,29),(429,376,383,0,5)])
    return join(skin,tail,8)


def sculpt():
    grid=np.empty((395,300,60),'f')
    for i in range(0,len(grid),10):
        grid[i:i+10]=field(*np.ogrid[300+3*i:300+3*min(i+10,395):3,0:900:3,0:180:3])
    v,f,_,_=marching_cubes(np.concatenate((grid[:,:,1:][:,:,::-1],grid),2),0,allow_degenerate=False)
    mesh=trimesh.Trimesh(v*3+[300,0,-177],f)
    mesh.fix_normals()
    assert mesh.is_volume and mesh.body_count==1
    return mesh

def slim(p,n,amount):
    """Narrow the finished mesh by amount(x,y), the share of depth z removed.
    Runs after baking and weighting, so the coat, face and motion stay as approved."""
    x,y,z=p.T
    s=1-amount(x,y)
    sx=(amount(x-.5,y)-amount(x+.5,y))
    sy=(amount(x,y-.5)-amount(x,y+.5))
    # Normals arrive with y already flipped to point up.
    n=np.column_stack((n[:,0]-n[:,2]*z*sx/s,n[:,1]+n[:,2]*z*sy/s,n[:,2]/s))
    return np.column_stack((x,y,z*s)),n/np.linalg.norm(n,axis=1,keepdims=True)

# Rump through ribs, easing out up the neck and down to the hocks and knees.
def narrower(x,y):
    return .12*smooth((1080-x)/200)*smooth((620-y)/190)

def world(p):
    return (np.array(p)-[862,884,0])*[.002,-.002,.002]

def rig(p):
    x,y,z=p.T
    joints=[('Root',None,[730,390,0]),('Neck',0,[1055,351,0]),('Skull',1,[1235,156,0])]
    skull=smooth((x-1130+.24*(190-y))/108)
    neck=smooth((x-826+.33*(352-y))/359)
    weights=[(1-neck)*(1-skull),neck*(1-skull),skull]
    legs=[]
    for front in (0,1):
        for side in (-1,1):
            k=len(joints)
            legs.append((k,front,side))
            pts=[(948,411),(919,650),(920,825)] if front else [(520,398),(421,615),(451,825)]
            for i,(a,b) in enumerate(pts):
                joints.append((('Fore' if front else 'Hind')+str(side)+'_'+str(i),k+i-1 if i else 0,[a,b,side*(69 if front else 78)]))
            w=smooth((y-305)/230)*smooth((side*z-7)/38)*smooth((x-765)/115 if front else (677-x)/123)
            # Anchor the barrel between the moving limbs. Blend into full leg
            # weights below the belly so the skin stays continuous in suspension.
            full=((side*z>0)&((x>730)==front))
            w+=smooth((y-532)/43)*(full-w)
            for j in range(3): weights[j]*=1-w
            knee=smooth((y-pts[1][1]+53)/106)
            hoof=smooth((y-794)/58)
            weights.extend([w*(1-knee),w*knee*(1-hoof),w*hoof])
    W=np.array(weights).T
    idx=np.argsort(-W,axis=1)[:,:4]
    a=np.take_along_axis(W,idx,axis=1)
    return joints,legs,idx,a/a.sum(1,keepdims=True)

def coat(points):
    x,y,z=points.T
    z=abs(z)
    rgb=np.tile([193.,124.,67.],(len(x),1))
    def paint(c,a):
        rgb[:]+= (c-rgb)*np.clip(a,0,1)[:,None]
    def oval(u,v,a,b):
        return np.hypot(u/a,v/b)
    paint([205,149,94],smooth((y-422)/55))
    paint([92,59,42],smooth((y-482+25*np.sin(x/80))/106))
    paint([90,71,57],smooth((y-866+.45*np.where(x<710,x-477,x-945))/6)*(y>841))
    paint([44,32,25],smooth((y-847)/18)*smooth((5-abs(z-np.where(x<710,78,69)))/4))
    paint([239,193,136],smooth((664-x-.62*y-18*np.sin(y/49))/18)*smooth((533-y)/66))
    paint([75,47,32],smooth((y-375)/40)*smooth((401-x)/13)*smooth((65-z)/18))
    paint([101,59,37],smooth((x-947+.20*(y-335)+.36*(100-z))/123))
    paint([172,106,60],smooth((x-1160+.1*(160-y))/100))
    paint([115,72,45],smooth((155-y)/53)*smooth((x-1150)/60))
    paint([203,145,92],smooth((x-1320)/47)*smooth((y-183)/31))
    # Ears, inner cup and fine dark outer hem.
    ear=smooth((z-41)/20)*smooth((137-y)/24)*smooth((1258-x)/20)
    c=1211+.16*(y-105)-.58*(z-62)
    paint([96,58,36],ear)
    paint([231,174,111],ear*smooth((x-c+8)/13)*smooth((1-oval(y-67,z-91+.54*(y-67),44,28))/.18))
    # Eyelids wrap from the temple towards the narrower nasal bridge.
    u=(x-1292)*.94-(z-53)*.47
    v=y-134-.085*u
    mask=(z>33)
    paint([228,169,108],mask*np.exp(-oval(u,v+4,24,22)**2))
    paint([117,70,40],mask*smooth((1.32-oval(u,v,15,12))/.5))
    paint([45,28,19],mask*smooth((1.12-oval(u,v,14,8))/.19))
    paint([126,75,36],mask*smooth((1-oval(u,v,9,7))/.20))
    paint([31,21,16],mask*smooth((1-oval(u-1,v+1,7,4))/.18))
    paint([43,26,17],mask*smooth((4-abs(v+6-.024*u*u))/2)*smooth((19-abs(u))/6))
    paint([61,36,22],mask*smooth((3.2-abs(v-.88*(u-11)))/2)*smooth((21-u)/4)*smooth((u-9)/4))
    paint([255,239,211],mask*smooth((2.4-oval(u-3,v+3,1,1))/.95))
    # Lip follows the jaw onto the front plane.
    lip=213-.0026*(x-1392)**2
    paint([238,185,129],smooth((y-lip)/9)*smooth((x-1344)/22))
    paint([62,37,24],smooth((3-abs(y-lip))/2.5)*smooth((x-1342)/11))
    paint([54,38,31],smooth((x-1383-.018*(y-189)**2-.29*z)/5)*smooth((y-172)/6))
    paint([24,17,14],smooth((1-oval(z-16,y-193+.44*(z-16),6,5))/.3)*smooth((x-1398)/6))
    return rgb

def bake(p,f,size,paint=coat):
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
        img[xy[:,1],xy[:,0]] = (paint(xyz)+rng.normal(0,2,(len(xy),1))).clip(1,255)
    nearest = distance_transform_edt(img[:,:,0]==0,return_distances=False,return_indices=True)
    return ids,faces,uv,Image.fromarray(img[tuple(nearest)])


def export(master,limit,size,name):
    # Allocate more of the fixed triangle budget to the portrait.
    source = np.array(master.vertices)
    source[:,0] += 2*np.maximum(0,source[:,0]-1190)
    # Preserve the rounded ear rims above the crown during reduction.
    source[:,1] -= 3*np.maximum(0,88-source[:,1])
    vertices,faces = fast_simplification.simplify(source,
        np.asarray(master.faces),target_count=limit-30,agg=7 if limit==2800 else 8)
    vertices[:,0] -= (2/3)*np.maximum(0,vertices[:,0]-1190)
    vertices[:,1] += .75*np.maximum(0,88-vertices[:,1])
    reduced = trimesh.Trimesh(vertices,faces)
    assert reduced.is_volume and reduced.body_count==1
    p = np.asarray(reduced.vertices).copy()
    # Reduction can push the nose beyond the sculpt and through the waterline.
    nose = p[:,0] > 1390
    p[nose,0] -= np.maximum(0,field(*p[nose].T))
    p[:,1] = np.minimum(p[:,1],884)
    ids,f,uv,texture = bake(p,reduced.faces,size)
    p = p[ids]
    n = master.vertex_normals[cKDTree(master.vertices).query(p)[1]]*[1,-1,1]
    joints,legs,indices,w = rig(p)
    p,n = slim(p,n,narrower)
    write_asset(p,n,f,uv,texture,joints,legs,indices,w,limit,name,out,world)


def write_asset(p,n,f,uv,texture,joints,legs,indices,w,limit,name,out,world,
                dip_travel=.330,view_height=2.08,poses=()):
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
    for action,period in [('Walk',1.12),('Run',.56),('Drink',4.2),('Forage',3.3),*((label,length) for label,length,_ in poses)]:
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
        pose=next((fn for label,_,fn in poses if label==action),None)
        if pose:
            pose(t,track)
            continue
        phase = t*2*np.pi
        run = action=='Run'
        feed = action in ('Drink','Forage')
        dip = smooth(np.minimum(t,1-t)*4) if feed else t*0
        # Haunches drive first, then the forequarters take the weight.
        # Pitch about the rib cage, with the poll counterbalancing the back.
        bounce = -dip*8 if feed else (-15+25*np.cos(phase+.36)) if run else -7+5*np.cos(2*phase-.9)
        pitch = t*0 if feed else .075*np.sin(phase+.55) if run else .011*np.sin(phase*2)
        track(0,pos[0]+np.column_stack((t*0,bounce*.002,t*0)),'translation')
        track(0,pitch)
        nod = -.135-.048*np.sin(phase-.3) if run else -.036+.022*np.sin(phase*2-1)
        track(1,-dip*(1.52+.001*np.sin(phase*4)) if feed else nod)
        if feed:
            track(1,pos[1]-pos[0]+np.column_stack((dip*.038,-dip*dip_travel,t*0)),'translation')
        track(2,dip*(.31 if action=='Drink' else .325+.01*np.sin(phase*5)) if feed else -.62*(nod+pitch))
        for k,front,side in legs:
            offset = (.375*front+.1375*(side>0)) if run else (.25*front+.5*(side>0))
            u = (t-offset)%1
            stance = .30 if run else .625
            s = ((u-stance)/(1-stance)).clip(0,1)
            # Match the backwards velocity of the planted foot at BOTH ends
            # of swing. The toe trails briefly before swinging underneath.
            d = .5+(smooth(s)-u)/stance
            lift = np.sin(np.pi*s)**2
            stride = 0 if feed else 390 if run else 300
            reach = stride*d
            if run:
                reach += (26 if side>0 else -26)+(16 if front else -16)
            height = 0 if feed else (85 if front else 69) if run else (29 if front else 25)
            toe = -lift*(1.45-s)*(.72 if run else .39) if not feed else t*0
            # Solve in the rotating rib-cage frame, pinning each planted hoof
            # in world space. Allow scapular travel before full extension.
            a,b = np.diff(pos[k:k+3,:2],axis=0)/.002
            la,lb = np.linalg.norm(a),np.linalg.norm(b)
            hx,hy = (pos[k]-pos[0])[:2]/.002
            px = hx+a[0]+b[0]+reach
            py = hy+a[1]+b[1]-bounce+height*lift*(1.35-.7*s)
            dx = np.cos(pitch)*px+np.sin(pitch)*py-hx
            dy = -np.sin(pitch)*px+np.cos(pitch)*py-hy
            slide = (0 if feed else .31 if front else .21)*reach
            dx -= slide
            length = np.hypot(dx,dy)
            # Smooth reach limit prevents a snapped straight knee at contact.
            margin = la+lb-length
            ease = 1.5 if feed else 7
            stretch = ease*np.logaddexp(0,(-margin+1.5)/ease)
            shift = np.column_stack((dx,dy))*(stretch/length)[:,None]
            shift[:,0] += slide
            track(k,pos[k]-pos[0]+np.column_stack((shift*.002,t*0)),'translation')
            bend = np.arccos((((length-stretch)**2-la**2-lb**2)/(2*la*lb)).clip(-1,1))*(-1 if front else 1)
            top = np.arctan2(dy,dx)-np.arctan2(lb*np.sin(bend),la+lb*np.cos(bend))
            r = top-np.arctan2(a[1],a[0])
            lower = top+bend-np.arctan2(b[1],b[0])
            track(k,r)
            track(k+1,lower-r)
            track(k+2,toe-lower-pitch)
    g['buffers'] = [dict(byteLength=len(data))]
    header = json.dumps(g,separators=(',',':')).encode()
    header += b' ' * (-len(header)%4)
    blob = struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(data),len(header),b'JSON')+header+struct.pack('<I4s',len(data),b'BIN\0')+data
    path = out/(name+'.glb')
    path.write_bytes(blob)
    check = trimesh.load(path,force='mesh',process=False)
    assert len(check.faces)<=limit and np.isfinite(check.vertex_normals).all()
    print(name,len(check.faces),len(blob),flush=True)
    if name=="Elk":
        html = (studio/'view.html').read_text().replace('RIG_SOURCE',(studio/'rig.js').read_text())
        html = html.replace('Face:[skin?', 'Portrait:[36,.025],Face:[skin?').replace("close=name==='Face'","close=name==='Portrait'||name==='Face'")
        html = html.replace('Cougar','Elk').replace('1.45:1.10',f'{view_height}:1.10').replace('?.49','?.895' if view_height==2.08 else '?.980').replace('0.41:skin','0.59:skin')
        html = html.replace("change('Walk')","change('Stand')").replace('paused=true;cancel','if(!active)return;paused=true;cancel')
        html=html.replace("52:23","36:23").replace("camera.position.add(target)", "target.x+=.10;target.y+=.046;camera.position.add(target)")
        three = here.parents[1]/'vendor/three'
        for key,raw in [('CORE_DATA',(three/'three.core.js').read_bytes()),('THREE_DATA',(three/'three.module.js').read_bytes()),('MODEL_DATA',blob)]:
            html = html.replace(key,base64.b64encode(raw).decode())
        (out/'Elk.html').write_text(html)


def game_preview(out,bull=False):
    # Keep the local game's save isolation and fallback behaviour from the studio.
    for filename in ['game.html','game.js','game-review.mjs']:
        source = (studio/filename).read_text()
        source = source.replace('tools/release-output/cougar-studio','tools/release-output/elk-studio')
        source = source.replace('/tools/cougar-studio','/tools/release-output/elk-studio')
        source = source.replace('cougar','elk').replace('Cougar','Elk').replace('loadElk','loadCougar')
        source = source.replace("from '../","from '../../").replace("from '../../js/","from '../../../js/")
        source = source.replace("from './rig.js'","from '../../cougar-studio/rig.js'")
        source = source.replace('scale/.85','scale/1.60').replace('.362/.62,Run:2.16,Stalk:.408/.68','.600/.625,Run:.780/.30')
        source = source.replace("pose.leapU>=0?'Leap':","").replace("'Eat'","'Forage'").replace("a.hunt?.phase==='creep'?'Stalk':","")
        if filename=='game.js':
            source="import {isMale} from '../../../js/data/animals.js'\n"+source
            source=source.replace('age:600','age:1600').replace('  const a=wl.spawn','  while(isMale(def,{id:wl.nextId}))wl.nextId++\n  const a=wl.spawn')
            source=source.replace('species===def','species.key===def.key')
            source = source[:source.index("    if(name==='Leap'")]+source[source.index('    mixer.update(g.speed'):]
        if bull:
            source=source.replace('/elk-studio','/elk-bull-studio').replace('while(isMale','while(!isMale')
            source=source.replace('habitat.day=24','habitat.day=68').replace('scale/1.60','scale/1.38')
            source=source.replace('species.key===def.key', "species.key.split(':')[0]===def.key")
            source=source.replace('35/Math.min','34/Math.min')
            source=source.replace("const name=a.drinkT", "const name=a.bugleT>0&&distance<.0001?'Bugle':a.drinkT")
            source=source.replace('const deadline=', 'actions.Bugle.setLoop(T.LoopOnce,1);actions.Bugle.clampWhenFinished=true\n  const deadline=')
        (out/filename).write_text(source.replace('19704','13970' if bull else '10570'))



if __name__=='__main__':
    if '--cached' in sys.argv:
        master = trimesh.load(out/'master.ply')
    else:
        master = sculpt()
        master.export(out/'master.ply')
    export(master,10600,2048,'Elk')
    if '--close' not in sys.argv:
        export(master,4000,1024,'Usual')
        export(master,2800,512,'Far')
    game_preview(out)
