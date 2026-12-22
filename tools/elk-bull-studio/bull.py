"""Mature Roosevelt bull. Profile pixels with positive depth toward camera."""
from pathlib import Path
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
import trimesh

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'elk-studio'))
from build import loft,join,smooth,slim,bake,write_asset,game_preview,fast_simplification,cKDTree

out=here.parent/'release-output/elk-bull-studio'
# js/data/antler-year.js, ANTLER_LOOKS. Keep stage files separate so the
# viewer loads just one mesh at a time.
stages={'bare':'Cast','v1':'Early velvet','v2':'Growing velvet','v3':'Full velvet','hard':'Hard antlers'}
stage=next((arg for arg in sys.argv[1:] if arg in stages),'hard')
root=out
if stage!='hard':
    out=out/stage
out.mkdir(parents=True,exist_ok=True)

# Main beam with brow, bez, trez, sword and upper fork. Each row is
# profile x/y, half-spread from the frontal plate and local radius.
branches=[
 [(1175,233,23,13),(1174,207,32,16),(1155,188,53,17),(1100,160,102,16),
  (1020,137,145,14),(948,120,174,12),(900,129,190,9),(860,158,204,3)],
 [(1175,205,33,10),(1229,190,65,9),(1264,169,72,6),(1277,140,67,2.7)],
 [(1156,187,54,12),(1173,132,109,10),(1178,86,119,7),(1165,47,104,2.8)],
 [(1099,160,103,13),(1101,107,142,10),(1099,68,148,7),(1089,36,136,2.8)],
 [(1020,136,146,14),(995,102,174,11),(986,60,182,8),(991,18,164,2.8)],
 [(946,121,175,11),(925,97,187,9),(911,66,190,6),(910,37,178,2.8)]]

if stage=='bare':
    branches=[[(1175,233,23,12),(1174,214,29,11)]]
elif stage!='hard':
    fraction={'v1':.35,'v2':.65,'v3':1}[stage]
    anchor=np.array([1174,207,32])
    growth=[]
    for i,chain in enumerate(branches):
        if stage=='v1' and i>2: continue
        nodes=[]
        for j,(x,y,z,r) in enumerate(chain):
            if i==j==0:
                nodes.append(chain[0])
                continue
            a,b,c=anchor+fraction*(np.array([x,y,z])-anchor)
            nodes.append((a,b,c,max(4.5,r*(.68+.44*fraction)+1.8)))
        growth.append(nodes)
    branches=growth

# Lift the main beam above the auricle. The velvet envelope needs extra
# space as the shortened beam passes closest to the ear during regrowth.
for i,chain in enumerate(branches):
    for j,(x,y,z,r) in enumerate(chain):
        if y<207:
            clearance={'hard':15,'v3':21,'v2':35,'v1':45}[stage]
            lift=clearance*smooth((207-y)/20)*smooth((y-45)/75)
            chain[j]=(x,y-lift,z,r)

def rack(x,y,z):
    # Limit evaluation to the space occupied by each curved tine.
    X,Y,Z=np.broadcast_arrays(x,y,abs(z))
    result=np.full(X.shape,500,dtype='f')
    for chain in branches:
        points=PchipInterpolator(np.arange(len(chain)),chain)(np.linspace(0,len(chain)-1,4*len(chain)))
        layer=np.full_like(result,500)
        for start,end in zip(points,points[1:]):
            low=np.minimum(start,end)-24
            high=np.maximum(start,end)+24
            if high[0]<X.min() or low[0]>X.max(): continue
            if X.ndim==3:
                key=tuple(slice(np.searchsorted(axis,l),np.searchsorted(axis,h)) for axis,l,h in
                          zip([x.ravel(),y.ravel(),z.ravel()],low,high))
            else:
                key=np.where((X>low[0])&(X<high[0])&(Y>low[1])&(Y<high[1])&(Z>low[2])&(Z<high[2]))
            a,b,c=X[key]-start[0],Y[key]-start[1],Z[key]-start[2]
            i,j,k,dr=end-start
            t=np.clip((a*i+b*j+c*k)/(i*i+j*j+k*k),0,1)
            d=np.sqrt((a-t*i)**2+(b-t*j)**2+(c-t*k)**2)-start[3]-t*dr
            layer[key]=np.minimum(layer[key],d)
        result=join(result,layer,9)
    return result

def body(x,y,z):
    z=abs(z)
    skin=loft(x,y,z,[
        (375,416,442,0,13),(415,346,511,0,94),(532,306,559,0,135),
        (625,316,593,0,137),(710,322,602,0,146),(790,308,596,0,142),
        (875,280,608,0,140),(946,289,600,0,133),(993,282,572,0,115),
        (1050,263,548,0,108),(1101,238,510,0,96),(1144,226,468,0,82),
        (1179,251,408,0,64),(1206,278,352,0,37),(1221,305,327,0,10)])
    face=loft(x,y,z,[
        (1109,264,279,0,8),(1143,234,313,0,44),(1176,216,335,0,54),
        (1200,222,344,0,55),(1223,236,343,0,48),(1254,253,340,0,35),
        (1279,269,340,0,29),(1296,278,346,0,28),(1314,287,340,0,24),
        (1326,296,324,0,18),(1330,303,315,0,7)])
    skin=join(skin,face,39)
    # Broad overlapping planes of the winter ruff taper into the brisket.
    for cx,cy,cz,w,h,r in [(1047,461,0,89,101,79),(1100,437,35,61,82,56),(1143,387,19,40,72,59)]:
        section=np.sqrt(((x-cx-.31*(cy-y))/w)**2+((y-cy)/h)**2+((z-cz)/r)**2)
        skin=join(skin,(section-1)*50,13)
    u=x-1211
    v=y-257-.12*u
    skin=skin-5*np.exp(-(u/18)**2-((v+12)/7)**2)+3*np.exp(-(u/16)**2-(v/11)**2)
    skin=skin-5*np.exp(-((u+5)/11)**2-(v/7)**2)
    skin=skin+3*np.exp(-((y-327+.003*(x-1300)**2)/3)**2)*smooth((x-1261)/10)
    skin=skin+5*np.exp(-((z-14)/5)**2-((y-309)/5)**2)*smooth((x-1307)/9)
    c=1130+.21*(y-230)-.45*(z-60)
    ear=loft(y,x-c,z,[(173,-3,3,109,4),(185,-15,15,103,15),(207,-20,20,89,27),
                       (226,-18,18,74,25),(241,-15,15,54,18),(260,-9,9,39,9)])
    cup=np.sqrt(((x-c-21)/23)**2+((y-209)/32)**2+((z-86+.65*(y-209))/20)**2)
    skin=join(skin,np.maximum(ear,(1-cup)*14),12)
    for rows in [
        [(333,454,556,70,21),(406,386,602,79,63),(467,390,587,82,68),
         (540,425,541,84,53),(582,426,509,83,39),(655,381,459,80,32),
         (716,397,441,77,23),(781,405,449,76,21),(842,411,466,76,27)],
        [(331,817,934,54,17),(397,819,986,66,69),(464,830,974,66,77),
         (535,817,940,65,63),(585,828,909,65,43),(652,839,892,63,31),
         (700,838,889,63,27),(768,847,884,62,19),(842,837,895,62,27)]]:
        a,b,m=rows[-1][1:4]
        leg=loft(y,x,z,rows+[(865,a+15,b+14,m,24),(884,a+24,b+29,m,27),
                              (898,a+29,b+37,m,27),(902,a+43,b+26,m,18)])
        skin=join(skin,np.maximum(leg,np.minimum((y-865)*.24,3-abs(z-m))-np.maximum(0,865-y)),29)
    tail=loft(y,x,z,[(350,400,433,0,10),(395,364,425,0,35),(447,357,402,0,34),
                     (477,366,395,0,24),(497,383,390,0,6)])
    return join(skin,tail,9)

def sculpt():
    grid=np.empty((350,310,77),'f')
    for i in range(0,350,10):
        x,y,z=np.ogrid[320+3*i:350+3*i:3,0:930:3,0:231:3]
        slab=body(x,y,z)
        if x.max()>830:
            slab[:,:90]=join(slab[:,:90],rack(x,y[:,:90],z),5)
        grid[i:i+10]=slab
    v,f,_,_=marching_cubes(np.concatenate((grid[:,:,:0:-1],grid),2),0,allow_degenerate=False)
    mesh=trimesh.Trimesh(v*3+[320,0,-228],f)
    mesh.fix_normals()
    assert mesh.is_volume and mesh.body_count==1 and mesh.euler_number==2,mesh.euler_number
    return mesh

# As the cow's, but clear of the antlers swept back over the shoulders.
def narrower(x,y):
    return .12*smooth((1050-x)/180)*smooth((640-y)/140)*smooth((y-225)/45)

def world(p):
    return (np.array(p)-[850,898,0])*[.002,-.002,.002]

def rig(p):
    x,y,z=p.T
    joints=[('Root',None,[709,459,0]),('Neck',0,[988,414,0]),('Skull',1,[1169,273,0])]
    skull=np.maximum(smooth((x-1062+.28*(293-y))/110),smooth((261-y)/39))
    neck=smooth((x-775+.33*(423-y))/333)
    weights=[(1-skull)*(1-neck),neck*(1-skull),skull]
    legs=[]
    for front in (0,1):
        for side in (-1,1):
            k=len(joints)
            legs.append((k,front,side))
            pts=[(889,476),(862,681),(865,842)] if front else [(495,476),(419,662),(437,842)]
            for i,(a,b) in enumerate(pts):
                joints.append((('Fore' if front else 'Hind')+str(side)+'_'+str(i),k+i-1 if i else 0,[a,b,side*(62 if front else 76)]))
            w=smooth((y-371)/229)*smooth((z*side-5)/41)*smooth((x-718)/109 if front else (649-x)/115)
            w+=smooth((y-602)/41)*(((side*z>0)&((x>704)==front))-w)
            for j in range(3): weights[j]*=1-w
            knee=smooth((y-pts[1][1]+45)/90)
            hoof=smooth((y-816)/46)
            weights.extend([w*(1-knee),w*knee*(1-hoof),w*hoof])
    # Mandible hinges below the cheek. Blend only across the lip crease.
    joints.append(('Jaw',2,[1202,302,0]))
    lip=327-.003*(x-1300)**2
    jaw=weights[2]*smooth((x-1216)/51)*smooth((y-lip+3)/7)
    weights[2]=weights[2]-jaw
    weights.append(jaw)
    W=np.array(weights).T
    idx=np.argsort(-W,axis=1)[:,:4]
    w=np.take_along_axis(W,idx,axis=1)
    return joints,legs,idx,w/w.sum(1,keepdims=True)

def coat(points):
    x,y,z=points.T
    z=abs(z)
    rgb=np.tile([182.,116.,64.],(len(x),1))
    def paint(color,w):
        rgb[:]+=(color-rgb)*np.clip(w,0,1)[:,None]
    def oval(a,b,w,h):
        return np.hypot(a/w,b/h)
    paint([211,153,93],smooth((y-490)/52))
    paint([77,47,31],smooth((y-531+.035*(x-730))/86))
    paint([86,66,52],smooth((y-878+.47*np.where(x<700,x-463,x-897))/5)*(y>860))
    paint([40,26,19],smooth((y-867)/19)*smooth((5-abs(z-np.where(x<700,76,62)))/4))
    paint([237,188,129],smooth((691-x-.58*y-12*np.sin(y/41))/13)*smooth((570-y)/66))
    paint([118,77,42],smooth((y-461)/36)*smooth((412-x)/23)*smooth((57-z)/18))
    # Dark cape framing the shoulder. Deepest pigment under the chin.
    paint([84,45,27],smooth((x-925+.0038*(y-435)**2+.61*(115-z))/74))
    paint([60,35,22],smooth((x-973)/100)*smooth((y-280)/139))
    paint([169,103,58],smooth((x-1111+.18*(252-y))/79)*smooth((361-y)/27))
    paint([102,63,40],smooth((269-y)/51)*smooth((x-1102)/64))
    paint([199,135,87],smooth((x-1244)/39)*smooth((y-301)/25))
    ear=smooth((z-43)/15)*smooth((257-y)/15)*smooth((1178-x)/15)
    c=1130+.21*(y-230)-.45*(z-60)
    paint([91,51,32],ear)
    paint([225,167,106],ear*smooth((x-c+7)/11)*smooth((1-oval(y-208,z-86+.61*(y-208),34,23))/.18))
    u=(x-1211)*.91-(z-45)*.52
    v=y-257-.12*u
    mask=(z>28)*(y>230)
    paint([232,174,111],mask*np.exp(-oval(u,v+5,21,16)**2))
    paint([103,57,29],mask*smooth((1.32-oval(u,v,14,10))/.45))
    paint([40,25,17],mask*smooth((1.15-oval(u,v,12,8))/.21))
    paint([129,76,36],mask*smooth((1-oval(u,v,9,7))/.2))
    paint([28,19,15],mask*smooth((1-oval(u,v+1,6,4))/.18))
    paint([45,25,17],mask*smooth((3.5-abs(v+6-.025*u*u))/2)*smooth((17-abs(u))/5))
    paint([54,31,20],mask*smooth((3-abs(v-.81*(u-10)))/2)*smooth((20-u)/5)*smooth((u-9)/4))
    paint([255,242,221],mask*smooth((2-oval(u-3,v+3,1,1))/.85))
    lip=327-.003*(x-1300)**2
    paint([228,173,118],smooth((y-lip)/8)*smooth((x-1262)/18))
    paint([48,28,20],smooth((2.7-abs(y-lip))/2)*smooth((x-1260)/9))
    paint([49,35,28],smooth((x-1297-.019*(y-307)**2-.32*z)/5)*smooth((y-289)/6))
    paint([22,14,12],smooth((1-oval(z-14,y-309+.38*(z-14),5,5))/.3)*smooth((x-1307)/6))
    crown=y<239
    if crown.any():
        a,b,d=x[crown],y[crown],z[crown]
        antler=smooth((body(a,b,d)-rack(a,b,d)+2)/4)
        sunbleach=smooth((222-b)/112)*.5
        tips=np.zeros_like(a)
        for branch in branches:
            q,r,s,_=branch[-1]
            tips=np.maximum(tips,smooth(1-np.sqrt((a-q)**2+(b-r)**2+(d-s)**2)/68))
        color=np.array([109,66,39])+sunbleach[:,None]*[110,92,67]
        color+=tips[:,None]*([252,226,183]-color)
        if stage!='hard':
            color=np.array([84,55,40])+sunbleach[:,None]*[76,53,42]+tips[:,None]*[29,21,18]
        rgb[crown]+=antler[:,None]*(color-rgb[crown])
    return rgb

def bugle(t,track):
    rise=smooth(t/.29)*smooth((1-t)/.32)
    call=smooth((t-.12)/.19)*smooth((.88-t)/.2)
    track(1,.215*rise)
    track(2,.27*rise)
    track(15,-call*(.137+.008*np.sin(12*np.pi*t)))

def export(master,limit,size,name):
    # Protect the eye socket and slender crown when decimating.
    p=np.array(master.vertices)
    p[:,0]+=1.7*np.maximum(0,p[:,0]-1180)
    p[:,1]-=.75*np.maximum(0,222-p[:,1])
    v,f=fast_simplification.simplify(p,np.asarray(master.faces),target_count=limit-30,agg=7)
    v[:,0]-=(1.7/2.7)*np.maximum(0,v[:,0]-1180)
    v[:,1]+=(.75/1.75)*np.maximum(0,222-v[:,1])
    m=trimesh.Trimesh(v,f)
    assert m.is_volume and m.body_count==1 and m.euler_number==2
    p=np.array(m.vertices)
    p[:,1]=np.minimum(p[:,1],898)
    ids,f,uv,texture=bake(p,m.faces,size,coat)
    p=p[ids]
    n=master.vertex_normals[cKDTree(master.vertices).query(p)[1]]*[1,-1,1]
    skin=rig(p)
    p,n=slim(p,n,narrower)
    write_asset(p,n,f,uv,texture,*skin,limit,name,out,world,dip_travel=.270,view_height=2.29,
                poses=[("Bugle",1.24,bugle)] if stage=="hard" else [])

if __name__=='__main__':
    if '--cached' in sys.argv:
        master=trimesh.load(out/'master.ply')
    else:
        master=sculpt()
        master.export(out/'master.ply')
    bare=stage=='bare'
    export(master,11600 if bare else 14000,2048,'Elk')
    export(master,4400 if bare else 5300,1024,'Usual')
    export(master,3300 if bare else 3990,512,'Far')
    html=out/'Elk.html'
    options=''
    for key,label in stages.items():
        link=('' if stage=='hard' else '../')+('' if key=='hard' else key+'/')+'Elk.html'
        options+=f'<option value="{link}" {"selected" if key==stage else ""}>{label}</option>'
    picker=('<select aria-label="Antler stage" onchange="location.href=this.value" '
            'style="position:fixed;left:12px;top:64px;padding:8px;border-radius:12px;'
            'background:#302b28;color:#fff;border:none">'+options+'</select>')
    html.write_text(html.read_text().replace('<nav>',picker+'<nav>').replace('Elk · Sculpture study','Roosevelt bull · '+stages[stage]))
    if stage=='hard':
        game_preview(out,bull=True)
