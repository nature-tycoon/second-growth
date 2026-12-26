"""Paint the stylized coat in bind space, sharing the existing UV islands."""
from io import BytesIO
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image
from reduce_mesh import texels, SIZE

GOLD = [226,148,83]
CREAM = [247,201,151]


def fade(x):
    t = np.clip(x,0,1)
    return t*t*(3-2*t)


def mix(a,b,t):
    return a + (np.asarray(b)-a)*t[:,None]


def body(points,n):
    x,y,z = points.T
    width = abs(z)
    base = np.broadcast_to(GOLD,points.shape)
    # Light socks, softly shaded inside legs, broad unbroken saddle.
    base = mix(base,[244,175,105],fade((.21-y)/.19))
    inner = fade((.062-width)/.055)*fade((.38-y)/.18)
    base = mix(base,[178,106,59],inner*.53)
    belly = fade((.445+.048*np.cos((x+.23)*9)-y)/.022)
    belly *= fade((x+.18)/.095)*fade((.223-x)/.085)*fade((.126-width)/.026)
    bib = fade((x+.56*np.maximum(0,.57-y)-.362)/.037)
    bib *= fade((.685-y)/.11)*fade((.098-1.35*(y-.463)**2-width)/.012)*fade((y-.32)/.055)
    base = mix(base,CREAM,np.maximum(belly,bib))
    # Tail tip wraps completely around the curl, well beyond the hocks.
    base = mix(base,[104,58,36],fade((-.576-x)/.100))
    return base*(1+.095*n[:,1:2]-.05*fade((.06-width)/.05)[:,None])


def lip_height(a,d):
    # Curve under the pads, then lift slightly at the corners.
    return 335+9*np.sin(np.clip(a/76,0,1)*np.pi*.86)-3*fade((154-d)/38)


def face(points):
    # Sculpt units in the forward-facing skull frame.
    d = (points[:,0]-.5434)/.000913
    y = 113+(.8206-points[:,1])/.000913
    a = abs(points[:,2])/.000913
    base = np.broadcast_to(GOLD,points.shape)
    front = fade((d+37)/84)
    # Smooth planes above the eyes, with a single light cheek sweep.
    brow = np.exp(-((a-55)/26)**2-((y-201+.04*(a-55))/18)**2)
    base = mix(base,[252,188,116],front*brow)
    crease = np.exp(-((a-36+.21*(y-205))/4.6)**2-((y-204)/17)**2)
    base = mix(base,[143,74,39],crease*front*.15)
    sweep = 249+19*np.exp(-((a-62)/28)**2)+.18*np.maximum(0,94-d)
    cheek = fade((y-sweep)/10)*fade((d+66)/92)*fade((a-26)/31+(y-282)/22)
    base = mix(base,CREAM,cheek)
    plane = np.exp(-((y-238-.24*(78-d))/14)**2)*fade((a-46)/42)
    base = mix(base,[179,102,52],plane*.53)
    # Warm ear backs, pale rolled edges and a darker bowl.
    u = (a-107)*.87+(y-137)*.49
    v = (y-137)*.87-(a-107)*.49
    radial = np.hypot(u/35,(v+4)/54)
    pinna = fade((a-68)/20)*fade((192-y)/22)*fade((-9-d)/21)*fade((1.37-radial)/.23)
    lining = mix(np.array([133,66,45]),[194,107,71],fade((154-y)/81))
    lining = mix(lining,[255,209,151],fade((radial-.73)/.17))
    lining = mix(lining,GOLD,fade((radial-1.02)/.22))
    ear = mix(np.array([153,86,47]),lining,fade((d+51+.25*(a-107))/17))
    base = mix(base,ear,pinna)
    # Round the aperture itself. A short soft lid follows the iris instead
    # of extending both corners into long diagonal markings.
    ex = a-57
    ey = y-225+.055*ex
    shadow = np.exp(-((ex+2)/29)**2-((ey+9)/16)**2)*front
    base = mix(base,[158,91,47],shadow*.48)
    light = np.exp(-(ex/23)**2-((ey-18)/7)**2)*front
    base = mix(base,[255,222,172],light)
    aperture = np.hypot(ex/21,ey/16)
    lid = fade((1.14-aperture)/.19)
    corner = fade((4-abs(ey+9+.045*ex))/3)*fade((ex-9)/6)*fade((30-ex)/12)
    tear = fade((6-abs(ex+17+.29*ey))/3)*fade((ey-2)/5)*fade((18-ey)/9)
    base = mix(base,[55,31,19],np.maximum.reduce([lid,corner,tear])*fade((d-51)/22))
    iris = np.hypot(ex,ey+1)
    amber = mix(np.array([110,61,29]),[255,184,76],fade((ey+9)/22))
    amber = mix(amber,[35,21,15],fade((11-iris)/2))
    glint = np.hypot(ex+np.sign(points[:,2])*4,ey+6)
    amber = mix(amber,[255,243,211],fade((4.2-glint)/2))
    base = mix(base,amber,fade((16-iris)/2)*fade((ey+11)/2)*fade((d-51)/22))
    lip = y-lip_height(a,d)
    outer = fade((d-104)/31)
    pad = np.hypot((a-58)/12,(y-318)/23)
    mark = fade((1.18-pad)/.35)*outer*fade((162-d)/18)
    base = mix(base,[126,74,44],mark)
    cream = fade((1.07-np.hypot((a-25)/34,(y-322)/30))/.16)
    wrap = fade((d-143)/17)*fade((y-295)/11)*fade((4-lip)/10)
    base = mix(base,[255,224,182],np.maximum(cream*fade((d-124)/22),wrap))
    # Separate the lower lip from the chin with a short contact shadow.
    chin = fade((lip+1)/6)*fade((d-72)/44)
    base = mix(base,[246,206,162],chin)
    base = mix(base,[132,84,53],np.exp(-((lip-2)/4.5)**2)*outer*.36)
    seam = fade((1.9-abs(lip))/1.55)*fade((d-115)/27)
    split = fade((2.1-a)/1.7)*fade((y-307)/8)*fade((338-y)/3)*fade((d-141)/13)
    base = mix(base,[60,33,21],np.maximum(split,seam))
    tip = np.maximum(y-320+.85*a,286-y+4*np.exp(-(a/11)**2)+.005*a*a)
    leather = mix(np.array([154,88,68]),[70,34,24],fade((y-284)/32))
    nostril = np.hypot((a-20)/9,(y-301+.32*(a-20))/5)
    leather = mix(leather,[40,18,14],fade((1.15-nostril)/.42))
    base = mix(base,leather,fade((2-tip)/3)*fade((34-a)/5)*fade((d-158)/10))
    return base


def collar(points):
    x,y,z = points.T
    axis = x+.42*(y-.69)
    band = fade((axis-.354)/.074)*fade((.565-axis)/.066)
    # Preserve the pinnae and the jaw itself.
    band *= 1-fade((abs(z)-.069)/.025)*fade((y-.75)/.03)
    band *= fade((.837-y)/.04)
    return axis,band


def stylize(doc,data,shaped):
    views = doc['bufferViews']
    view = views[doc['images'][0]['bufferView']]
    start = view['byteOffset']
    image = np.zeros((SIZE,SIZE,3),dtype=np.uint8)

    def field(index,columns):
        a = doc['accessors'][index]
        offset = views[a['bufferView']]['byteOffset']+a.get('byteOffset',0)
        dtype = {5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(data,dtype=dtype,count=a['count']*columns,offset=offset).copy().reshape(-1,columns)

    for mesh in doc['meshes']:
        primitive = mesh['primitives'][0]
        attrs = primitive['attributes']
        if 'TEXCOORD_0' not in attrs:
            continue
        faces = field(primitive['indices'],1).reshape(-1,3)
        uv = field(attrs['TEXCOORD_0'],2).astype(float)
        vertices = np.column_stack([field(attrs['POSITION'],3),field(attrs['NORMAL'],3),shaped[mesh['name']]])
        for xy,ids,w in texels(uv[faces]*SIZE-.5):
            samples = np.einsum('ij,ijk->ik',w,vertices[faces[ids]])
            px = xy[:,1],xy[:,0]
            if mesh['name']=='Body':
                rgb = body(samples[:,:3],samples[:,3:])
            else:
                rgb = face(samples[:,:3])
            # Continue the pale throat across both texture islands.
            final = samples[:,6:]
            _,band = collar(final)
            under = fade((.653-final[:,1])/.057)*fade((.087-abs(final[:,2]))/.041)
            rgb = mix(rgb,mix(np.array(GOLD),CREAM,under),band)
            image[px] = np.clip(np.rint(rgb),1,255)
    gap = ~image.any(axis=2)
    nearest = distance_transform_edt(gap,return_distances=False,return_indices=True)
    image[gap] = image[tuple(nearest[:,gap])]
    stream = BytesIO()
    Image.fromarray(image).save(stream,format='PNG')
    png = stream.getvalue()
    end = start+((view['byteLength']+3)//4)*4
    packed = png+bytes(-len(png)%4)
    data[start:end] = packed
    view['byteLength'] = len(png)
    for other in views:
        if other['byteOffset']>=end:
            other['byteOffset'] += len(packed)-(end-start)
