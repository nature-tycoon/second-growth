# build.py PACKET REV OUT.js : Blender builds the three insects at each of the game's three distances, saves the close ones as the
# master (.blend and .ply) and writes the game's data. Each wing is one sheet of triangles per face, cut along its own markings,
# so the colours stay crisp without a texture or a shader of their own.
import sys;sys.dont_write_bytecode=True
import bpy,sys,json,math,random
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from form import INSECTS
PACKET,REV,OUT=sys.argv[sys.argv.index('--')+1:]
#        curve tolerance, relief spacing (crop pixels), body segments, ring step, fine markings
LEVEL=[dict(tol=17,grid=0,seg=6,fine=False),dict(tol=5.5,grid=150,seg=10,fine=False),dict(tol=3.6,grid=84,seg=18,fine=True)]
CAPS={'swallowtail':(5151,6040,6936),'mourningcloak':(4587,5420,6316),'yellowfacedbee':(1348,1480,3872)} # (what the old models drew)
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
def curve(pts,closed,n=5):
    if len(pts)<3:return [tuple(map(float,p)) for p in pts]
    P=np.array(pts,float);m=len(P);out=[]
    for i in range(m if closed else m-1):
        a,b,c,d=[P[j%m] if closed else P[min(m-1,max(0,j))] for j in(i-1,i,i+1,i+2)]
        for t in np.arange(n)/n:out.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return out if closed else out+[tuple(P[-1])]
def thin(p,tol):
    def dp(l):
        if len(l)<3:return l
        a,b=np.array(l[0]),np.array(l[-1]);d=b-a;L=np.hypot(*d)+1e-9;q=np.array(l)-a
        e=np.abs(q[:,0]*d[1]-q[:,1]*d[0])/L if L>1e-6 else np.hypot(q[:,0],q[:,1]);i=int(e.argmax())
        return [l[0],l[-1]] if e[i]<tol else dp(l[:i+1])[:-1]+dp(l[i:])
    return dp(p)
def ring(pts,tol):
    p=curve(pts,True);i=max(range(len(p)),key=lambda k:math.dist(p[0],p[k]));return thin(p[:i+1],tol)[:-1]+thin(p[i:]+[p[0]],tol)[:-1]
def strip(pts,w,tol):
    p=np.array(thin(curve(pts,False),tol));d=np.gradient(p,axis=0);d/=np.hypot(d[:,0],d[:,1])[:,None]+1e-9;n=np.stack([-d[:,1],d[:,0]],1)*w/2
    return [tuple(q) for q in p+n]+[tuple(q) for q in (p-n)[::-1]]
def oval(x,y,rx,ry,turn,n):
    t=math.radians(turn);return [(x+rx*math.cos(a)*math.cos(t)-ry*math.sin(a)*math.sin(t),y+rx*math.cos(a)*math.sin(t)+ry*math.sin(a)*math.cos(t)) for a in np.arange(n)/n*2*math.pi+.3]
def shapes(marks,lod,tol):
    out=[]
    for m in marks:
        c=m[0]
        if m[1]=='spots':
            for s in m[2]:out.append((c,oval(*s,(5,8,14)[lod])))
        elif m[1]=='row': # (a row of dashes: at the far level one thin line of the same area)
            if lod==0:
                gap=math.dist(m[2][0],m[2][-1])/(len(m[2])-1);out.append((c,strip(m[2],math.pi*m[3][0]*m[3][1]/gap,tol)))
            else:
                for x,y in m[2]:out.append((c,oval(x,y,*m[3],m[4],(0,7,12)[lod])))
        elif len(m)>2:out.append((c,strip(m[1],max(m[3],(30,14,0)[lod]) if m[3]>8 else m[3],tol)))
        else:out.append((c,ring(m[1],tol)))
    return out
def inside(poly,x,y):
    c=False;j=len(poly)-1
    for i in range(len(poly)):
        (ax,ay),(bx,by)=poly[i],poly[j]
        if (ay>y)!=(by>y) and x<(bx-ax)*(y-ay)/(by-ay)+ax:c=not c
        j=i
    return c
def sheet(I,outline,marks,base,lod,face,scale):
    tol=LEVEL[lod]['tol']*scale;edge=ring(outline,tol);polys=[(base,edge)]+shapes(marks,lod,tol);vs=[];es=[]
    for _,p in polys:
        i=len(vs);vs+=p;es+=[(i+k,i+(k+1)%len(p)) for k in range(len(p))]
    g=LEVEL[lod]['grid']*scale;xs,ys=zip(*edge)
    if g:
        for r,y in enumerate(np.arange(min(ys)+g/2,max(ys),g*.87)):
            for x in np.arange(min(xs)+(g/2 if r%2 else 0),max(xs),g):
                if inside(edge,x,y):vs.append((float(x),float(y)))
    V,_,F,*_=delaunay_2d_cdt([Vector(v) for v in vs],es,[],0,1.2*scale)
    ax,jt,k=I['axis'],I['joint'],I['k'];R=max(math.hypot(x-ax,y-jt) for x,y in edge)
    root=lambda x:x-(60*S(0,1,(260-x)/110) if ax<200 else 0)
    def high(x,y): # the sculpted relief: a soft arch out from the body, and furrows fanning between the veins
        r=math.hypot(x-ax,y-jt);a=math.atan2(y-jt,x-ax);return R*(.05*math.sin(math.pi*min(1,r/R)**.8)+.0075*math.cos(a*17)*S(.12,.4,r/R))
    def vert(i,c): # (a bee's wing is thin and clear: its lower face takes the light from above too)
        x,y=V[i];e=4.;nx,ny=(high(x-e,y)-high(x+e,y))/(2*e),(high(x,y-e)-high(x,y+e))/(2*e)
        n=np.array([-ny,1,nx]);n/=np.linalg.norm(n);r=math.hypot(x-ax,y-jt)/R;a=math.atan2(y-jt,x-ax)
        shade=(.70+.30*S(.05,.42,r))*(1+.05*math.cos(a*17)*S(.15,.4,r))*(.97+.07*r)
        return [-(y-jt)*k,high(x,y)*k,(root(x)-ax)*k],(n*(face if ax<200 else 1)).tolist(),np.clip(rgb(c)*shade,0,1).tolist()
    out=dict(p=[],n=[],c=[],t=[]);seen={}
    for f in F:
        for t in ([f[0],f[i],f[i+1]] for i in range(1,len(f)-1)):
            (x0,y0),(x1,y1),(x2,y2)=(V[i] for i in t);area=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
            if abs(area)<3*scale*scale:continue
            cx,cy=(x0+x1+x2)/3,(y0+y1+y2)/3
            if not inside(edge,cx,cy):continue
            c=next(c for c,p in reversed(polys) if inside(p,cx,cy))
            if (area>0)!=(face<0):t=t[::-1]
            for i in t:
                if (i,c) not in seen:
                    seen[i,c]=len(out['p']);p,n,q=vert(i,c);out['p'].append(p);out['n'].append(n);out['c'].append(q)
                out['t'].append(seen[i,c])
    return out
# ---- bodies: rings along x (x, height, half height, half width); paint(x, up, side) gives a colour, by the face
class Body:
    def __init__(s,lod):s.lod=lod;s.p=[];s.f=[];s.c=[];s.r=random.Random(7)
    def loft(s,rings,seg,paint,fur=0,zig=()):
        i0=len(s.p);seg=max(3,seg);m=len(rings)
        for q,(x,y,ry,rz) in enumerate(rings):
            for j in range(seg):
                a=2*math.pi*(j+.5*(q%2))/seg;w=1+(s.r.uniform(-fur,fur) if fur else 0)
                s.p.append([x+(zig[q] if zig else 0)*(1 if j%2 else -1),y+ry*w*math.cos(a),rz*w*math.sin(a)])
        def face(*t):
            c=np.mean([s.p[i] for i in t],0);q=min(rings,key=lambda r:abs(r[0]-c[0]));s.f.append(t);s.c.append(paint(c[0],(c[1]-q[1])/max(q[2],.05),c[2]))
        for q in range(m-1):
            for j in range(seg):
                a,b=i0+q*seg+j,i0+q*seg+(j+1)%seg;c,d=a+seg,b+seg
                if q%2:face(a,d,b);face(a,c,d)
                else:face(a,c,b);face(b,c,d)
        for q,o in((0,1),(m-1,-1)):
            k=len(s.p);s.p.append([rings[q][0]+.02*o,rings[q][1],0])
            for j in range(seg):
                a,b=i0+q*seg+j,i0+q*seg+(j+1)%seg;face(*((k,a,b) if o>0 else (k,b,a)))
    def ball(s,at,r,seg,c,n=None):
        n=n or max(3,seg//2);i0=len(s.f);keep=len(s.p)
        s.loft([(at[0]+r[0]*math.cos(math.pi*(i+.5)/n),at[1],r[1]*math.sin(math.pi*(i+.5)/n),r[2]*math.sin(math.pi*(i+.5)/n)) for i in range(n)],seg,lambda *_:c)
        for i in range(keep,len(s.p)):s.p[i][2]+=at[2]
    def tube(s,pts,rad,c,seg=3):
        i0=len(s.p);P=[np.array(p,float) for p in pts]
        for q,p in enumerate(P):
            d=P[min(q+1,len(P)-1)]-P[max(q-1,0)];d/=np.linalg.norm(d);u=np.cross(d,[0,1,.01]);u/=np.linalg.norm(u)+1e-9;v=np.cross(d,u)
            for j in range(seg):a=2*math.pi*j/seg;s.p.append((p+(u*math.cos(a)+v*math.sin(a))*rad[q]).tolist())
        for q in range(len(P)-1):
            for j in range(seg):
                a,b=i0+q*seg+j,i0+q*seg+(j+1)%seg
                for t in((a,b,a+seg),(b,b+seg,a+seg)):s.f.append(t);s.c.append(c)
    def done(s):
        P=np.array(s.p);N=np.zeros_like(P);out=dict(p=[],n=[],c=[],t=[]);seen={}
        for t in s.f:
            n=np.cross(P[t[1]]-P[t[0]],P[t[2]]-P[t[0]])
            for i in t:N[i]+=n
        N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
        for t,c in zip(s.f,s.c):
            if np.linalg.norm(np.cross(P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]))<1e-6:continue
            for i in t:
                if (i,c) not in seen:
                    seen[i,c]=len(out['p']);out['p'].append(P[i].tolist());out['n'].append(N[i].tolist());out['c'].append(np.clip(rgb(c)*(1+.10*((i*37%11)/10-.5)),0,1).tolist())
                out['t'].append(seen[i,c])
        return out
def lerp(rows,xs):
    r=np.array(rows)[::-1];return [(x,*(float(np.interp(x,r[:,0],r[:,i])) for i in range(1,r.shape[1]))) for x in xs]
def butterfly(I,lod,name):
    b=Body(lod);y=I['by'];seg=(5,8,14)[lod];tiger=name=='swallowtail';D,L=('#1c1813','#e2c040') if tiger else ('#33241f','#5a4238')
    prof=[(1.5,y,.28,.28),(1.05,y+.05,.58,.55),(.45,y+.08,.72,.64),(-.2,y+.05,.62,.58),(-.65,y,.42,.42),(-1.2,y,.50,.50),(-2.1,y-.06,.50,.50),(-2.9,y-.14,.38,.38),(-3.5,y-.22,.20,.20),(-3.75,y-.26,.06,.06)]
    rows=prof if lod else [prof[i] for i in(0,2,4,6,9)]
    if lod==2:rows=lerp(prof,[1.5,1.28,1.05,.75,.45,.1,-.2,-.45,-.65,-.9,-1.2,-1.5,-1.8,-2.1,-2.5,-2.9,-3.2,-3.5,-3.75])
    paint=(lambda x,u,z:L if (.62>u>-.75 and abs(z)>.12) else D) if tiger else (lambda x,u,z:L if (x>-.6 and u<.7) else D)
    b.loft(rows,seg,paint,(0,.02,.035)[lod]);b.ball((1.68,y+.02,0),(.32,.33,.34),(4,7,12)[lod],D)
    for s in(1,-1):
        if lod:b.ball((1.78,y+.06,s*.27),(.21,.22,.17),(0,6,10)[lod],'#0f0c0b')
        a=[(1.85,y+.2,s*.14),(3.0,y+.75,s*.75),(4.15,y+1.0,s*1.42)];w=[.05,.045,.045]
        b.tube(a if lod else [a[0],a[2]],w if lod else [.07,.07],D)
        if lod:b.ball((4.2,y+1.0,s*1.45),(.24,.09,.09),(0,4,6)[lod],D)
        if lod: # legs, down to the flower
            for x,fx,fz in((.95,1.35,.6),(.45,.3,.85),(-.05,-.65,.75)):b.tube([(x,y-.45,s*.25),((x+fx)/2,y*.62,s*(fz+.25)),(fx,.05,s*fz)],[.07,.055,.035],D)
    return b.done()
def bee(I,lod,name):
    b=Body(lod);y=I['by'];K,Y='#1a1614','#efcf57';seg=(8,12,24)[lod];fur=(0,.03,.045)[lod];z=(0,.05,.055)[lod]
    ab=[(-.80,y,.72,.78),(-1.1,y,1.02,1.08),(-1.7,y-.04,1.12,1.2),(-2.3,y-.12,1.08,1.17),(-2.74,y-.2,.95,1.04),(-3.28,y-.32,.66,.74),(-3.65,y-.42,.38,.42),(-3.9,y-.5,.10,.12)]
    xs=[(-.8,-1.7,-2.72,-3.3,-3.9),(-.8,-1.1,-1.7,-2.3,-2.74,-3.28,-3.65,-3.9),(-.8,-.92,-1.1,-1.4,-1.7,-2.0,-2.3,-2.52,-2.74,-3.0,-3.28,-3.48,-3.65,-3.8,-3.9)][lod]
    b.loft(lerp(ab,xs),seg,lambda x,u,s:Y if -3.29<x<-2.75 else K,fur,[z if x in(-2.74,-3.28) else 0 for x in xs])
    th=[(1.02,y-.02,.42,.45),(.85,y,.74,.78),(.55,y+.05,.96,.98),(.22,y+.1,1.04,1.05),(-.3,y+.1,1.05,1.04),(-.75,y+.02,.84,.86),(-1.02,y,.5,.5)]
    xs=[(1.02,.6,.2,-.4,-1.02),(1.02,.85,.55,.22,-.3,-.75,-1.02),(1.02,.95,.85,.7,.55,.38,.22,0,-.3,-.55,-.75,-.9,-1.02)][lod]
    b.loft(lerp(th,xs),seg,lambda x,u,s:Y if x>.2 and u>-.35 else K,fur,[z if x==.22 else 0 for x in xs])
    b.ball((1.28,y-.18,0),(.42,.60,.56),(5,9,16)[lod],K,(3,5,8)[lod])
    b.ball((1.42,y-.06,0),(.40,.55,.36),(5,8,14)[lod],Y,(3,4,7)[lod]) # the furry yellow crown and face
    for s in(1,-1):
        if lod:b.ball((1.33,y-.14,s*.50),(.27,.40,.17),(0,7,12)[lod],'#0d0b0a')
        a=[(1.68,y+.05,s*.17),(2.05,y+.42,s*.45),(2.55,y+.25,s*.90)];b.tube(a if lod else [a[0],a[2]],[.06,.055,.06] if lod else [.08,.08],K)
        for x,kx,kz,fx,fz in((.5,.95,1.25,1.35,1.35),(-.1,-.35,1.55,-.75,1.95),(-.55,-1.2,1.45,-1.9,1.75)):
            p=[(x,y-.7,s*.55),(kx,y-.75,s*kz),(fx,.12,s*fz)];b.tube(p,[.15,.17,.05],K,(3,4,6)[lod])
    return b.done()
def wings(I,lod,name):
    scale=1 if name!='yellowfacedbee' else .8;out=[]
    for w,up in(('fore',.14 if scale==1 else .07),('hind',0)):
        for face in(1,-1):
            L=I['look'](face<0);m=L[w]+(L[w[0]*(w=='hind')+'fine' if w=='hind' else 'ffine'] if LEVEL[lod]['fine'] else [])
            s=sheet(I,I[w],m,L['base'],lod,face,scale)
            for p in s['p']:p[1]+=up
            out.append((1 if w=='fore' else 2,s))
    return out
bpy.ops.wm.read_factory_settings(use_empty=True);data={};mat=bpy.data.materials.new('Coat');mat.use_nodes=True
a=mat.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';mat.node_tree.links.new(a.outputs[0],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
ints=lambda v,k:np.rint(np.array(v)*k).astype(int).ravel().tolist()
for at,(name,I) in enumerate(INSECTS.items()):
    levels=[];shoulder=[0,I['by']+(.45 if name!='yellowfacedbee' else .85),.3 if name!='yellowfacedbee' else .55]
    for lod in range(3):
        g=[(0,(bee if name=='yellowfacedbee' else butterfly)(I,lod,name))]+wings(I,lod,name);p,n,c,part,t=[],[],[],[],[]
        for w,s in g:t+=[i+len(part) for i in s['t']];p+=s['p'];n+=s['n'];c+=s['c'];part+=[w]*len(s['p'])
        tris=len(g[0][1]['t'])//3+2*sum(len(s['t'])//3 for w,s in g[1:]);print('LOD',name,lod,'triangles',tris,'body',len(g[0][1]['t'])//3,'of',CAPS[name][lod],flush=True);assert tris<=CAPS[name][lod]
        levels.append([ints(p,1000),ints(n,127),ints(c,255),part,t])
        if lod==2: # the editable master: both sides, wings spread
            P=[q if not w else [q[0],q[1]+shoulder[1],q[2]] for q,w in zip(p,part)];T=[t[i:i+3] for i in range(0,len(t),3)];C=c
            M=len(P);keep=[f for f in T if part[f[0]]];P=P+[[q[0],q[1],-q[2]] for q in P];C=C+C;T=T+[[i+M for i in f[::-1]] for f in keep]
            me=bpy.data.meshes.new(name);me.from_pydata([(q[0],-q[2]+at*22,q[1]) for q in P],[],T);col=me.color_attributes.new('Col','FLOAT_COLOR','POINT')
            for i,q in enumerate(C):col.data[i].color=(*(((v+.055)/1.055)**2.4 if v>.04 else v/12.92 for v in q),1)
            me.materials.append(mat);bpy.context.scene.collection.objects.link(bpy.data.objects.new(name,me))
    data[name]=dict(shoulder=[round(v,3) for v in shoulder],sweep=I['sweep'],flat=name=='yellowfacedbee',levels=levels)
Path(PACKET).mkdir(parents=True,exist_ok=True);target=f'{PACKET}/{REV}.blend';assert not Path(target).exists(),'use a new revision'
bpy.ops.wm.save_as_mainfile(filepath=target);bpy.ops.wm.ply_export(filepath=f'{PACKET}/{REV}.ply',export_selected_objects=False,export_triangulated_mesh=True,export_uv=False,export_colors='SRGB')
Path(OUT).write_text('// Generated by tools/insects-studio/build.py. For each insect: the shoulder, how far each wing sweeps back when folded and whether it lies flat, then the far, usual and close\n// models: [xyz*1000, normal*127, sRGB, piece (0 body, 1 forewing, 2 hindwing; one side\'s, measured from the shoulder height), triangles].\nexport default '+json.dumps(data,separators=(',',':'))+';\n')
