"""Skin the 20k study and bake portable, in-place glTF clips."""
import base64
from coat import stylize, lip_height, collar
import jaw
import json
import struct
from pathlib import Path
import numpy as np
import trimesh
from scipy.sparse import csr_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation
from scipy.interpolate import CubicSpline

HERE = Path(__file__).resolve().parent
OUT = HERE.parent/'release-output/cougar-studio'
raw = (OUT/'Cougar.glb').read_bytes()
length = struct.unpack_from('<I',raw,12)[0]
doc = json.loads(raw[20:20+length])
data = bytearray(raw[28+length:])
nodes = doc['nodes']
guide = json.loads((OUT/'joints.json').read_text())
legs = {k:np.asarray(v) for k,v in guide.items() if k.startswith(('front','hind'))}
tail = np.asarray(guide['tail'])
head = np.array([.5434,.667,0])
TAU = 2*np.pi
clips = {'Walk':1.16,'Run':.46,'Stalk':2.12,'Drink':3.6,'Eat':3.2,'Leap':1.84}


def read(index):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    return np.frombuffer(data,dtype='<f4',count=3*a['count'],offset=v.get('byteOffset',0)).reshape(-1,3)


def append(values,kind,joints=False):
    a = np.asarray(values,dtype='<u2' if joints else '<f4')
    assert np.isfinite(a).all()
    data.extend(bytes(-len(data)%4))
    info = dict(bufferView=len(doc['bufferViews']),componentType=5123 if joints else 5126,
                count=len(a),type=kind)
    if kind=='SCALAR':
        info.update(min=[float(a.min())],max=[float(a.max())])
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes))
    data.extend(a.tobytes())
    doc['accessors'].append(info)
    return len(doc['accessors'])-1


def ease(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)


def rot(a):
    c,s = np.cos(a),np.sin(a)
    return np.array([[c,-s,0],[s,c,0],[0,0,1]])


def angle(v):
    return np.arctan2(v[0],-v[1])


# Joint origins in bind space, with identity bind rotations.
bind = {}
parents = {}


def joint(name,parent,p):
    bind[name] = np.asarray(p)
    parents[name] = parent


joint('Pelvis',None,[-.24,.53,0])
joint('Spine','Pelvis',[0,.515,0])
joint('Chest','Spine',[.26,.51,0])
joint('Neck','Chest',[.302,.528,0])
joint('Skull','Neck',head)
for name,path in legs.items():
    parent = 'Chest' if name.startswith('front') else 'Pelvis'
    for i,p in enumerate(path):
        child = name+str(i)
        joint(child,parent,p)
        parent = child
for i,p in enumerate(tail):
    joint('Tail'+str(i),'Pelvis' if not i else 'Tail'+str(i-1),p)
names = list(bind)
ids = {name:len(nodes)+i for i,name in enumerate(names)}
inverse = np.tile(np.eye(4),(len(names),1,1))
for i,name in enumerate(names):
    parent = parents[name]
    origin = bind[name]-(bind[parent] if parent else 0)
    nodes.append(dict(name=name,translation=origin.tolist()))
    nodes[ids.get(parent,0)].setdefault('children',[]).append(ids[name])
    inverse[i,3,:3] = -bind[name]  # column-major in the file
doc['skins'] = [dict(name='Cougar',joints=list(ids.values()),skeleton=ids['Pelvis'],
                     inverseBindMatrices=append(inverse,'MAT4'))]


def weights(vertices, primitive):
    x,y,z = vertices.T
    w = np.zeros((len(x),len(names)))
    def put(name,value):
        w[:,names.index(name)] += value

    # A nearest point on the curved centreline avoids capturing the adjacent hock.
    dist = np.full(len(x),np.inf)
    along = np.zeros(len(x))
    for i,(a,b) in enumerate(zip(tail,tail[1:])):
        t = np.clip(np.sum((vertices-a)*(b-a),axis=1)/np.dot(b-a,b-a),0,1)
        d = np.linalg.norm(vertices-a-t[:,None]*(b-a),axis=1)
        along = np.where(d<dist,i+t,along)
        dist = np.minimum(dist,d)
    access = doc['accessors'][primitive['indices']]
    start = doc['bufferViews'][access['bufferView']]['byteOffset']
    triangles = np.frombuffer(data,dtype='<u4',offset=start,count=access['count']).reshape(-1,3)
    points,first,remap = np.unique(vertices,axis=0,return_index=True,return_inverse=True)
    faces = remap.ravel()[triangles]
    i,j = faces.ravel(),np.roll(faces,1,axis=1).ravel()
    graph = csr_matrix((1/np.linalg.norm(points[i]-points[j],axis=1),(i,j)),shape=(len(points),)*2)
    # Below the tail/thigh junction each is a separate connected component.
    # Keep the fused patch on the pelvis and start bending below it.
    lower = np.flatnonzero(points[:,1]<.38)
    _,labels = connected_components(graph[lower][:,lower],directed=False)
    tail_ids = lower[labels==labels[np.argmin(points[lower,0])]]
    is_tail = np.zeros(len(points))
    is_tail[tail_ids] = 1
    tw = is_tail[remap.ravel()]*ease((.4-y)/.09)
    rump = ease((.464-y)/.11)*ease((x+.405)/.105)
    for i in range(len(tail)):
        put('Tail'+str(i),tw*np.maximum(0,1-abs(along-i)))
    trunk = 1-tw
    for name,path in legs.items():
        front = name.startswith('front')
        side = 1 if name.endswith('R') else -1
        # At the rib cage blend the upper limb into the flank only.
        lateral = ease((side*z+.005)/.09)
        zone = ease((x-.07)/.09) if front else ease((-x-.066)/.11)
        zone += (1-zone)*ease((.32-y)/.16)*((x>0)==front)
        limb = zone*ease((.60-y)/.265)*(lateral+(1-lateral)*ease((.343-y)/.105)*(side*z>0))
        limb *= (side*z>0)*(1-tw)
        if not front:
            limb *= 1-ease((y-.29)/.105)*(1-rump)*ease((-.30-x)/.055)
            limb *= 1-is_tail[remap.ravel()]
        trunk -= limb
        # Blend between successive pivots, preserving the entire sole.
        knee = ease((path[1,1]+.083-y)/.166)
        wrist = ease((path[2,1]+.045-y)/.09)
        paw = ease((.098-y)/.043)
        for i,frac in enumerate([1-knee,knee*(1-wrist),wrist*(1-paw),paw]):
            put(name+str(i),limb*frac)
    neck = ease((x+.36*(y-.52)-.211)/.214)
    skull = ease((x-.399)/.125)
    back = ease((-x+.016)/.247)
    chest = ease((x+.016)/.247)
    put('Pelvis',trunk*back)
    put('Spine',trunk*(1-back-chest))
    put('Chest',trunk*(chest-neck))
    put('Neck',trunk*neck*(1-skull))
    put('Skull',trunk*neck*skull)
    # Diffuse weights along connected skin, welding UV seams for this step.
    # Distance alone mixes the hock with nearby, unrelated tail vertices.
    graph = diags(1/graph.sum(axis=1).A1)@graph
    field = np.maximum(w[first],0)
    amount = .65*ease((points[:,1:2]-.07)/.22)
    for _ in range(9):
        field += amount*(graph@field-field)
    return field[remap.ravel()]


def fuller_body(p,w):
    # Expand each leg around its own staggered centreline, fading into
    # the shoulders and haunches. All distances are bind-space metres.
    x,y,z = p.T
    result = p.copy()
    foot = ease((.123-y)/.066)
    for name,path in legs.items():
        limb = w[:,[names.index(name+str(i)) for i in range(4)]].sum(axis=1)
        fore = name.startswith('front')
        if fore:
            axis = np.interp(y,[.0,.057,.125,.295,.36,.49],[.283,.269,.236,.224,.221,.268])
        else:
            axis = np.interp(y,[.0,.054,.092,.176,.21,.286,.366,.51],
                              [-.345,-.364,-.384,-.394,-.385,-.31,-.265,-.244])
        if name.endswith('L'):
            axis += (.0825 if fore else .1331)*ease((.55-y)/.44)
        thick = .13+.10*ease((.37-y)/.19)
        result[:,0] += limb*(x-axis)*(thick-.045*foot)
        result[:,2] += limb*(z-path[0,2])*(thick+.025*foot)
        result[:,1] += limb*foot*.155*np.maximum(y,0)

    # Keep the tail free of the thigh. Bring out the ribs and chest and
    # soften the tuck without moving the shoulder or pelvis pivots.
    trunk = ease((y-.22)/.18)*ease((x+.4)/.105)*ease((.5-x)/.16)
    result[:,2] += z*.105*trunk
    result[:,1] += (y-.52)*.092*trunk
    result[:,0] += .012*trunk*np.tanh(7*x)
    return result


def head_profile(p):
    # Lift and lengthen the muzzle together with the whisker roots.
    x,y,z = p.T
    result = p.copy()
    snout = ease((x-.624)/.069)*ease((.73-y)/.056)
    result[:,0] += .011*snout
    result[:,1] += .012*snout
    return result


def softer_head(p):
    x,y,z = p.T
    result = head_profile(p)
    face = ease((.689-x)/.085)
    cheeks = np.exp(-((y-.676)/.067)**2)
    # Taper the temples, keeping the pads and ear rims full.
    result[:,2] -= z*(.081-.023*cheeks)*face
    result[:,1] -= face*(.006*ease((y-.731)/.079)+.005*cheeks*ease((abs(z)-.03)/.05))
    result[:,0] += face*(x-.56)*.042
    level = 113+(.8206-y)/.000913
    side = abs(z)/.000913
    frontal = ease((x-.58)/.052)
    ridge = np.exp(-((level-203)/28)**2)
    result[:,0] += frontal*.005*ridge*(1-.8*ease((side-24)/30))
    result[:,1] -= frontal*.006*np.exp(-((level-158)/37)**2)

    # Fit the bridge in diagonal coordinates. Advancing down the slope
    # stays monotonic even at the near-vertical brow and rounded nose.
    forward,up,lateral = result.T.copy()
    along = forward-up
    crest = forward+up
    # Profile landmarks in millimetres, from forehead to nose leather.
    outline = np.array([[640,759],[651,748],[661,733],[669,720],
                        [681,708],[699,695],[717,682],[726,675],[731,668]])*.001
    curve = CubicSpline(outline[:,0]-outline[:,1],outline.sum(axis=1))
    mask = ease((along+.119)/.026)*ease((.063-along)/.018)
    mask *= ease((crest-1.35)/.034)*ease((.044-abs(lateral))/.029)
    # Preserve curvature across the snout instead of flattening its top.
    correction = .5*(curve(along)-crest-12*lateral**2)*mask
    result[:,0] += correction
    result[:,1] += correction

    # Tuck the lip under both whisker pads, keeping the crease registered
    # with the coat through the same local surface coordinates.
    d = (x-.5434)/.000913
    lip = level-lip_height(side,d)
    groove = np.exp(-(lip/7)**2)*ease((d-110)/32)
    result[:,0] -= .002*groove
    result[:,2] *= 1-.03*groove

    # Roll each ear opening outward, anchoring the root behind the temple.
    ear = ease((up-.738)/.063)*ease((abs(lateral)-.051)/.037)*ease((.554-forward)/.042)
    turn = np.deg2rad(23)*ear
    dx,dz = forward-.493,abs(lateral)-.098
    result[:,0] += (np.cos(turn)-1)*dx-np.sin(turn)*dz
    result[:,2] += np.sign(lateral)*(np.sin(turn)*dx+(np.cos(turn)-1)*dz)
    return result


def reshape(attrs,primitive,original,shaped):
    # Rotate the baked smooth normals by the change in surface direction.
    # Weld duplicate UV seam vertices for this calculation only.
    a = doc['accessors'][primitive['indices']]
    start = doc['bufferViews'][a['bufferView']]['byteOffset']
    indices = np.frombuffer(data,dtype='<u4',offset=start,count=a['count']).reshape(-1,3)
    _,first,remap = np.unique(original,axis=0,return_index=True,return_inverse=True)
    faces = remap.ravel()[indices]
    before,after = [trimesh.Trimesh(v[first],faces,process=False) for v in (original,shaped)]
    assert after.is_volume and np.all((before.face_normals*after.face_normals).sum(axis=1)>0)
    a,b = before.vertex_normals,after.vertex_normals
    axis = np.cross(a,b)[remap.ravel()]
    denom = (1+(a*b).sum(axis=1))[remap.ravel(),None]
    normal = read(attrs['NORMAL'])
    spin = np.cross(axis,normal)
    normal[:] = trimesh.unitize(normal+spin+np.cross(axis,spin)/denom)
    read(attrs['POSITION'])[:] = shaped
    for key,v in [('POSITION',shaped),('NORMAL',normal)]:
        doc['accessors'][attrs[key]].update(min=v.min(0).tolist(),max=v.max(0).tolist())


def smooth_join(attrs):
    # Both shells meet on an oblique ring. Give the overlap a common
    # tangent field in the final bind pose, before skinning.
    p = read(attrs['POSITION'])
    x,y,z = p.T
    axis,blend = collar(p)
    radial = y-.691-.38*(x-.46)
    shared = trimesh.unitize(np.column_stack([-.38*radial,radial,z]))
    normals = read(attrs['NORMAL'])
    normals[:] = trimesh.unitize(normals+(shared-normals)*blend[:,None])
    doc['accessors'][attrs['NORMAL']].update(min=normals.min(0).tolist(),max=normals.max(0).tolist())


def neck_weights(p,w):
    # Sample the same joint blend from either shell so a nod does not
    # expose the hidden rear cap of the skull or slide the markings.
    axis,blend = collar(p)
    neck = ease((.548-axis)/.166)
    w *= 1-blend[:,None]
    w[:,names.index('Neck')] += blend*neck
    w[:,names.index('Skull')] += blend*(1-neck)


# Unturn the sculpt and whiskers together, including normals and position bounds.
straight = Rotation.from_euler('y',44,degrees=True).as_matrix()
body_data = None
shapes = []
for node in nodes:
    if 'mesh' not in node:
        continue
    node['skin'] = 0
    attrs = doc['meshes'][node['mesh']]['primitives'][0]['attributes']
    p = read(attrs['POSITION']).copy()
    if node['name']=='Body':
        w = weights(p,doc["meshes"][node["mesh"]]["primitives"][0])
    else:
        p = np.einsum("ij,kj->ik",p-head,straight)+head
        read(attrs['POSITION'])[:] = p
        normal = read(attrs['NORMAL'])
        normal[:] = np.einsum("ij,kj->ik",normal,straight)
        doc["accessors"][attrs["NORMAL"]].update(min=normal.min(0).tolist(),max=normal.max(0).tolist())
        del normal
        doc['accessors'][attrs['POSITION']].update(min=p.min(0).tolist(),max=p.max(0).tolist())
        w = np.zeros((len(p),len(names)))
        w[:,names.index('Skull')] = 1
    if node['name']=='Body':
        shaped = fuller_body(p,w)
    if node['name']=='Head':
        primitive = doc['meshes'][node['mesh']]['primitives'][0]
        a = doc['accessors'][primitive['indices']]
        start = doc['bufferViews'][a['bufferView']]['byteOffset']
        triangles = np.frombuffer(data,dtype='<u4',offset=start,count=a['count']).reshape(-1,3).copy()
        shaped = jaw.fit(softer_head(p),triangles)
        skull_vertices = shaped
    if node['name'].startswith('Whisker'):
        shaped = head_profile(p)
    if node['name'] in ('Body','Head'):
        neck_weights(shaped,w)
    indices = np.argsort(-w,axis=1)[:,:4]
    influence = np.take_along_axis(w,indices,axis=1)
    influence /= influence.sum(axis=1,keepdims=True)
    indices[influence==0] = 0
    if node['name']=='Body':
        body_data = shaped,indices,influence
    shapes.append((attrs,doc['meshes'][node['mesh']]['primitives'][0],p,shaped))
    attrs['JOINTS_0'] = append(indices,'VEC4',True)
    attrs['WEIGHTS_0'] = append(influence,'VEC4')


def stride(t,duty,travel,lift):
    # Constant backwards stance speed. Match it at both ends of the swing.
    if t<duty:
        return travel*(.5-t/duty),0,0
    u = (t-duty)/(1-duty)
    recovery = np.sin(np.pi*u)**2
    return travel*((ease(u)-.5)-(u-ease(u))*(1-duty)/duty),lift*recovery,recovery


# Rotary gallop, ordered by touchdown. Opposite leads in the two pairs
# (Biancardi & Minetti, J Exp Biol 2012, doi:10.1242/jeb.073031).
# Times and distances below are animation choices for this particular rig.
CONTACT = {'hindR':0., 'hindL':.10, 'frontL':.50, 'frontR':.60}
STANCE = .225
STRIDE = 2.16


def recovery(keys):
    # Hermite end conditions match the backwards speed of a planted paw.
    return CubicSpline([k[0] for k in keys],[k[1:] for k in keys],
                       bc_type=((1,[-STRIDE,0,0,0]),(1,[-STRIDE,0,0,0])))


# Phase, horizontal position, clearance, wrist/hock rotation and paw pitch.
# Hind feet drive backwards before folding under the belly. Front wrists
# fold earlier, then open to reach ahead before touchdown.
fore_swing = recovery([
    (STANCE,.020,0,0,0),(.32,-.086,.087,-.67,-.72),
    (.47,.062,.202,-.97,-1.04),(.62,.271,.19,-.57,-.83),
    (.78,.513,.132,.16,-.25),(.90,.612,.076,.22,.02),
    (1,.506,0,0,0)])
hind_swing = recovery([
    (STANCE,-.475,0,0,0),(.32,-.617,.114,-1.04,-.90),
    (.445,-.571,.185,-1.13,-1.15),(.61,-.362,.146,-.31,-.77),
    (.765,-.121,.13,.22,-.45),(.90,.073,.073,.33,-.12),
    (1,.011,0,0,0)])


def gallop_body(t):
    # Hind thrust lifts the shoulders. Forelimb loading transfers the
    # weight back to the haunches as the lumbar spine rounds.
    beat = TAU*(t-.41)
    extended = np.cos(beat)
    flight = .023*np.cos(2*beat)
    rock = .036*np.sin(TAU*(t-.025))
    hip = np.array([-.226-.022*extended,.475+flight-rock,.009*np.sin(beat)])
    chest = np.array([.254+.016*extended,.456+flight+rock,-.012*np.sin(beat)])
    pitch = np.arctan2(chest[1]-hip[1]+.02,chest[0]-hip[0])
    flex = (1-extended)*.5
    spine = (hip+chest)/2 + [-.025,.008+.073*flex,0]
    result = {'Pelvis':(hip,pitch+.18*flex),'Spine':(spine,pitch),
              'Chest':(chest,pitch-.13*flex)}
    pivot = chest+rot(pitch-.13*flex)@(bind['Neck']-bind['Chest'])
    # Counter-rotate the neck while keeping its length fixed.
    reach = head-bind['Neck']
    target = .564+.018*np.cos(2*beat-.45)+.012*np.sin(beat+.5)
    bend = np.arcsin((target-pivot[1])/np.linalg.norm(reach))-np.arctan2(reach[1],reach[0])
    skull = pivot+rot(bend)@reach
    skull[2] *= .2
    result.update(Neck=(pivot,bend),Skull=(skull,-.045+.035*np.sin(beat)))
    return result


def gallop_limb(t,name,path,root):
    front = name.startswith('front')
    phase = (t-CONTACT[name])%1
    if phase <= STANCE:
        x = (.506 if front else .011)-STRIDE*phase
        lift = fold = turn = 0.
    else:
        x,lift,fold,turn = (fore_swing if front else hind_swing)(phase)
    # Roll the hock forward before toe-off while the paw is planted.
    # Blend into the swing on both sides of the contact interval.
    if not front:
        fold -= .48*np.exp(-((phase-.232)/.072)**2)*ease(phase/.16)
    paw = path[3]+[x-path[3,0],lift,0]
    # Protract the scapula before contact. The feet pass on separate
    # tracks during gathered flight.
    root[0] += (.054 if front else .021)*np.cos(TAU*(phase+.11))
    root[1] -= .015*np.cos(TAU*(phase-.11))
    paw[2] += (1 if name.endswith('R') else -1)*(-.022 if front else .025)*np.sin(np.pi*phase)**2
    ankle = paw+rot(fold)@(path[2]-path[3])
    return paw,ankle,turn


def gallop_tail(t,result):
    # The first two guides are buried in the pelvis. Pivot near the
    # first free ring, not at guide zero, to avoid folding the skin.
    hip,pitch = result['Pelvis']
    pos = hip+rot(pitch)@(tail[0]-bind['Pelvis'])
    turns = [pitch,pitch]
    for i,rest in enumerate([-.50,-.78,-.38,.075,.63,1.06],start=2):
        wave = TAU*(t-.052*(i-2))
        bend = rest+.14*np.sin(wave)-.04*np.cos(2*wave)-.21*np.sin(TAU*(t-.045))
        turns.append(.24*pitch+.76*bend if i==2 else bend)
    for i,turn in enumerate(turns):
        result['Tail'+str(i)] = pos,turn
        if i+1<len(tail):
            # Integrate the tangent at mid-segment so the interpolated
            # skin rotations agree with the centreline along the bend.
            tangent = .5*(turn+turns[i+1])
            if i==1:
                tangent = .66*pitch+.34*turns[2]
            pos = pos+rot(tangent)@(tail[i+1]-tail[i])


def ground_body(action,phase,step,stalk,lower,bite,crouch,arc,airborne):
    bounce = (.011*np.cos(2*phase) if step else 0)
    rise = .355*arc-.132*crouch+bounce
    hip = np.array([-.24,.53+rise-.024*step-.073*stalk-.046*lower,0.])
    chest = np.array([.26,.51+rise-.027*step-.101*stalk-.15*lower,0.])
    if action=='Walk':
        # Transfer weight onto each supporting pair in turn. The shoulder
        # settles before the hip, with the neck absorbing some of the pitch.
        hip[1] -= .009*np.sin(2*phase)
        chest[1] += .009*np.sin(2*phase)
        hip[2] = -.023*np.cos(phase-.15)
        chest[2] = .029*np.sin(phase-.15)
    elif stalk:
        hip[2] = -.013*np.cos(phase-.15)
        chest[2] = .018*np.sin(phase-.15)
    tilt = arc*(1-2*airborne)
    chest[1] += .15*tilt
    hip[1] -= .15*tilt
    spine = (hip+chest)/2 + [-.01,-.005,0]
    pitch = np.arctan2(chest[1]-hip[1]+.02,chest[0]-hip[0])
    result = {'Pelvis':(hip,pitch),'Spine':(spine,pitch),'Chest':(chest,pitch)}
    pivot = chest + rot(pitch)@(bind['Neck']-bind['Chest'])
    bend = -.25*step-.36*stalk-1.22*lower-.25*crouch-.39*arc+.7*pitch
    look = -.04*step-.07*stalk-.83*lower+(.19 if action=="Eat" else .044)*bite-.10*crouch+.34*tilt
    skull = pivot+rot(bend)@(head-bind['Neck'])
    skull[1] -= .015*lower
    skull[1] += (.026 if action=='Eat' else .009)*bite
    skull[2] *= .25
    result.update(Neck=(pivot,bend),Skull=(skull,look))

    return result


def pose(action,t):
    phase = TAU*t
    run,stalk,jump = action=='Run',action=='Stalk',action=='Leap'
    feed = action in ('Drink','Eat')
    step = action in ('Walk','Stalk')
    lower = ease(t/.26)*ease((1-t)/.24) if feed else 0
    bite = lower*(.5+.5*np.cos(phase*(6 if action=='Eat' else 9)))
    airborne = np.clip((t-.29)/.42,0,1)
    arc = 4*airborne*(1-airborne) if jump else 0
    crouch = (np.sin(np.pi*min(t/.29,1))**2+np.sin(np.pi*max(0,(t-.71)/.29))**2) if jump else 0
    result = gallop_body(t) if run else ground_body(action,phase,step,stalk,lower,bite,crouch,arc,airborne)
    for name,path in legs.items():
        front = name.startswith('front')
        right = name.endswith('R')
        parent = 'Chest' if front else 'Pelvis'
        root = path[0]+result[parent][0]-bind[parent]
        paw = path[3].copy()
        swing = 0
        if step:
            cycle = (t+(.72 if not front else 0)+(.5 if right else 0))%1
            center = .28 if front else -.304
            if stalk:
                if not front:
                    center = -.254
                dx,dy,swing = stride(cycle,.68,.408,.036)
            else:
                # Lift the hind paw earlier, keeping the same ground speed.
                duty = .62 if front else .56
                if not front:
                    center = -.248
                dx,dy,swing = stride(cycle,duty,.362*duty/.62,.076)
            paw[:2] = [center+dx,path[3,1]+dy]
            root[0] += (.034 if front else .018)*np.cos(TAU*cycle)
            root[1] += (.013 if stalk else .023)*np.sin(TAU*cycle)
        if jump:
            extension = 1 if front else -1
            paw[0] += arc*(extension*.321+.10*(2*airborne-1))
            paw[1] += (.577 if front else .508)*arc
            swing = arc
        # The wrist folds rearward on recovery. Solve the elbow or stifle
        # on the anatomical side of the shoulder-to-wrist line.
        fold = (-.46*swing if front else .23*swing)
        if jump:
            fold = (.58 if front else -.58)*arc
        ankle = paw+rot(fold)@(path[2]-path[3])
        if not front:
            ankle[0] -= .041*(lower+crouch+stalk*.65+swing)
            ankle[1] -= .051*(lower+crouch+stalk*.65+swing)
        toe_pitch = -.31*swing
        if run:
            paw,ankle,toe_pitch = gallop_limb(t,name,path,root)
        axis = ankle-root
        distance = np.linalg.norm(axis[:2])
        unit = axis[:2]/distance
        lengths = np.linalg.norm(np.diff(path[:3,:2],axis=0),axis=1)
        a,b = lengths
        along = (a*a-b*b+distance*distance)/(2*distance)
        if run:
            # Round the transition through a nearly straight joint.
            h2 = a*a-along*along
            height = .018+.108*np.tanh(np.sqrt(.5*(h2+np.hypot(h2,.0015)))/.115)
        else:
            height = min(.112 if front else .101,np.sqrt(max(.0004,a*a-along*along)))
        middle = root+axis*(along/distance)
        middle[:2] += (1 if front else -1)*height*np.array([unit[1],-unit[0]])
        points = [root,middle,ankle,paw]
        for i,pos in enumerate(points):
            turn = angle(points[i+1]-pos)-angle(path[i+1]-path[i]) if i<3 else toe_pitch
            if i==0:
                turn *= .68
            result[name+str(i)] = pos,turn
    if run:
        gallop_tail(t,result)
        return result
    pos = tail[0]+result['Pelvis'][0]-bind['Pelvis']
    for i,start in enumerate(tail):
        curl = .11*np.sin(phase-.52*i)+.32*stalk+1.04*arc+.35*crouch+.12*lower
        result['Tail'+str(i)] = pos,-curl*ease((i-.65)/1.35)
        if i+1<len(tail):
            pos = pos+rot(-curl*ease((i-.65)/1.35))@(tail[i+1]-start)
            pos[2] += .013*np.sin(phase-.46*i)
    return result


doc['animations'] = []
for action,seconds in clips.items():
    times = np.linspace(0,seconds,(40 if action=="Run" else round(30*seconds))+1)
    frames = [pose(action,t/seconds) for t in times]
    clock = append(times,'SCALAR')
    clip = dict(name=action,samplers=[],channels=[])
    for name in names:
        local = []
        for frame in frames:
            pos,turn = frame[name]
            origin,base = frame.get(parents[name],(np.zeros(3),0))
            local.append([*(rot(-base)@(pos-origin)),turn-base])
        local = np.array(local)
        q = Rotation.from_euler('z',local[:,3]).as_quat()
        for path,values,kind in [('rotation',q,'VEC4'),('translation',local[:,:3],'VEC3')]:
            assert np.allclose(values[0],values[-1])
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=ids[name],path=path)))
            clip['samplers'].append(dict(input=clock,output=append(values,kind),interpolation='LINEAR'))
    doc['animations'].append(clip)
    # Check every baked key, including contact and airborne phases.
    p,indices,influence = body_data
    soles = p[:,1]<.003
    ids4 = indices[soles]
    offsets = p[soles,None,:]-np.array(list(bind.values()))[ids4]
    contacts = []
    muzzles = []
    for f in frames:
        y_axis = np.array([rot(f[n][1])[1] for n in names])
        height = np.array([f[n][0][1] for n in names])
        y = np.sum(offsets*y_axis[ids4],axis=2)+height[ids4]
        contacts.append((y*influence[soles]).sum(axis=1).min())
        muzzles.append(np.sum((skull_vertices-head)*rot(f['Skull'][1])[1],axis=1).min()+f['Skull'][0][1])
    print(action, 'sole range',round(min(contacts),4),round(max(contacts),4),'muzzle',round(min(muzzles),4))
    assert min(muzzles)>=0 and min(contacts)>-.001
    if action in ('Walk','Stalk','Drink','Eat'):
        assert max(contacts)<.001
    if action=='Run':
        assert max(contacts)>.008
    if action in ('Drink','Eat'):
        assert min(muzzles)<.006
    if action=='Leap':
        assert max(contacts)>.4


# Skinned meshes must be scene roots to avoid applying a parent twice.
doc['scenes'][0]['nodes'] += [i for i,n in enumerate(nodes) if 'skin' in n]
nodes[0]['children'] = [ids['Pelvis']]
for mesh in doc['meshes']:
    p = mesh['primitives'][0]
    for index in [*p['attributes'].values(),p['indices']]:
        doc['bufferViews'][doc['accessors'][index]['bufferView']]['target'] = 34963 if index==p['indices'] else 34962
# Paint on the original surface so the coat stretches with the sculpt.
stylize(doc,data,{doc["meshes"][i]["name"]:shape[3] for i,shape in enumerate(shapes)})
for shape in shapes:
    reshape(*shape)
for attrs,*_ in shapes[:2]:
    smooth_join(attrs)
assert sum(doc['accessors'][prim['indices']]['count']//3
           for mesh in doc['meshes'] for prim in mesh['primitives']) < 20000
doc['buffers'][0]['byteLength'] = len(data)
meta = json.dumps(doc,separators=(',',':')).encode()
meta += b' '*(-len(meta)%4)
blob = struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(data),len(meta),0x4e4f534a)+meta+struct.pack('<II',len(data),0x004e4942)+data
(OUT/'Cougar-Motion.glb').write_bytes(blob)
three = HERE.parents[1]/'vendor/three'
html = (HERE/'view.html').read_text().replace('RIG_SOURCE',(HERE/'rig.js').read_text())
for key,content in [('CORE_DATA',(three/'three.core.js').read_bytes()),('THREE_DATA',(three/'three.module.js').read_bytes()),('MODEL_DATA',blob)]:
    html = html.replace(key,base64.b64encode(content).decode())
html += '\n<!--'+(three/'LICENSE').read_text()+'-->'
(OUT/'Cougar-Motion.html').write_text(html)
(OUT/'Cougar-Gallop.html').write_text(html.replace("change('Walk')","change('Run')"))
