# Shared by every bird; its numbers come from that bird's form.py. Feathers, tail and legs, made directly at each level of detail so no triangle is wasted. detail: 0 far, 1 usual, 2 close.
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from form import *
COCK=m.radians(globals().get('TAIL_COCK',0));TAIL_ROUND=globals().get('TAIL_ROUND',(9,12));TAIL_ROOF=globals().get('TAIL_ROOF',0);TAIL_WHITE=globals().get('TAIL_WHITE',0);FEATHER_ID=globals().get('FEATHER_ID',0);FINGERS=globals().get('FINGERS');TAIL_POINT=globals().get('TAIL_POINT',.62);TAIL_FORK=globals().get('TAIL_FORK');TAIL_ID=globals().get('TAIL_ID',0);WING_EDGE=globals().get('WING_EDGE',0)   # a tail held up at rest (it comes down into line in flight); how much shorter the outer feathers are, at rest and fanned; how far its sides fall back at rest; the feathers from this far out are white, all along; FEATHER_ID (under .5): each flight feather's kind carries its place in the wing, inner to outer, for a coat that marks some of them; TAIL_POINT: how wide a tail feather still is at its tip, small for a stiff pointed tail; TAIL_FORK, a forked tail: how much longer a feather is by its place out from the middle (0 to 1), and the outermost one's width along its length, a streamer's; TAIL_ID (under .5): each tail feather's kind carries its place across the tail, as FEATHER_ID does in the wing; WING_EDGE: the spread feathers' ends are cut to one smooth trailing edge, this wide at the tip, instead of each rounded off
def folder(o,p):
    # a point on the folded wing: a tailward, turn (degrees from the spine), and how far it stands off the skin
    pts=[Vector(v) for v in p];tree=BVHTree.FromPolygons(pts,[tuple(f.vertices) for f in o.data.polygons])
    def at(a,turn,off,side):
        a,turn,off=np.broadcast_arrays(np.asarray(a,float),turn,off);out=np.zeros(a.shape+(3,));nor=np.zeros(a.shape+(3,))
        for k in np.ndindex(a.shape):
            t=m.radians(turn[k]);d0=float(np.interp(a[k],*CENTRE));o0=FRAME.world(a[k],d0,0.)
            dr=np.array([-FRAME.s*m.cos(t),m.sin(t)*side,FRAME.c*m.cos(t)])
            hit=tree.ray_cast(Vector(o0+dr*260),Vector(-dr),260)[0]
            r=np.linalg.norm(np.array(hit)-o0) if hit else 0
            floor=np.interp(a[k],*FLOOR);r=max(r,floor)
            out[k]=o0+dr*(r+off[k]);nor[k]=dr
        return out,nor
    return at
def seat(o,p,deep=0):
    # The spread wing grows out of the flank: near the body it lies on the skin, further out on its own plane.
    L=FRAME.level(p);near,ease,wide,high=SEAT;tree=BVHTree.FromPolygons([Vector(v) for v in L],[tuple(f.vertices) for f in o.data.polygons])
    def on(H,sink=3):
        H=H.copy();sink=sink+deep
        for k in np.ndindex(H.shape[:2]):
            x,y,h=H[k];w=float(1-S((y-near)/ease))
            if w>0:
                hit=tree.ray_cast(Vector((x,min(y,wide),900)),Vector((0,0,-1)))[0]
                if hit:H[k][2]=h+(min(hit[2],WING_H+high)-sink+(h-WING_H)*.35-h)*w   # (never up the neck)
        return H
    return on
def plumage(o,p,n,detail):
    at=folder(o,p);on=seat(o,p,globals().get('FAR_SINK',0) if detail==0 else 0);sh=Sheets();seg=(2,3,4)[detail];across=(2,3,3)[detail];N=len(FEATHERS)
    pick=range(N) if detail else [0,2,4,6,8,10,12,14,15]
    up=np.array([0,0,1.])
    for side in(1,-1):
        part=6 if side>0 else 7
        for i in pick:
            (ra,rt),(ta,tt),(rc,rv),(tc,tv),wid=FEATHERS[i]
            u=np.linspace(0,1,seg+1);v=np.linspace(-1,1,across);U,V=np.meshgrid(u,v,indexing='ij')
            blade=np.interp(u,[0,.25,.75,.92,1],[.7,1,1,.86,.5])                    # broad, then rounded off
            if WING_EDGE and i<N-1:blade=np.interp(u,[0,.25,.75,1],[.7,1,1,WING_EDGE])
            if FINGERS and i/N>FINGERS[0]:blade=np.interp(u,[0,.25,FINGERS[1]-.08,FINGERS[1]+.1,.92,1],[.7,1,1,FINGERS[2],FINGERS[2]*.95,FINGERS[2]*.5])   # slotted wingtips: (from this share of the way out, narrowed from here along, to this share of its width)
            w=wid*(1.35 if detail else 2.3)
            # spread: from the root under the coverts to its own tip, the vane across it
            r0,t0=open_wing(rc,rv),open_wing(tc,tv);ax=t0-r0;L=np.linalg.norm(ax);ax/=L;cr=np.cross(ax,up);cr/=np.linalg.norm(cr)       # +v is the leading edge spread, the outer edge folded: one hand for all, or a feather turns over as it folds
            Hh=r0+U[...,None]*L*ax+(V*w*blade[:,None])[...,None]*cr
            if WING_EDGE and 0<i<N-1:                                                  # the end is cut along the line of its neighbours' tips
                line=open_wing(*FEATHERS[i+1][3])-open_wing(*FEATHERS[i-1][3]);cut=np.clip((line@ax)/(line@cr),-1.8,1.8)
                Hh=Hh+(V*w*blade[:,None]*cut*U**4)[...,None]*ax
            Hh[...,2]+=3.0*(1-V**2)*(across>2)-V*2.2-6*U**2*(i/N)-.35*i
            Hh=on(Hh)
            # folded: laid along the flank, the inner feathers over the outer ones
            fw=np.interp(i,*FOLD_WIDE)*(1 if detail else 1.7)*np.interp(u,[0,.3,.75,.9,1],[1,1,1,.75,.3])
            ang=np.degrees(fw/np.interp(u*(ta-ra)+ra,*FOLD_ROUND))
            G,rad=at(ra+U*(ta-ra),rt+(tt-rt)*U**.8+V*ang[:,None],(2.5+(N-i)*.6)*(1-.85*np.clip(-V,0,1)*(i<3))-V*1.2+1.2*(1-V**2),side)
            Hh=Hh*[1,side,1]
            tone=rgb(C['flight'])*(1+.10*(1-i/N));lead=rgb(C['edge'])
            if 'outer' in C:                                                          # dusky outer flight feathers, their tips most
                dusk=S((i/N-.45)/.4)*S((U+.15)/.7)[...,None];tone=tone+(rgb(C['outer'])-tone)*dusk;lead=lead+(rgb(C['outer'])*1.25-lead)*dusk
            top=tone+(lead-tone)*(.42*S((V+.1)/1.1))[...,None]*(1-.4*U[...,None]);top=top*(1-.20*S((-V-.2)/.8))[...,None]
            sh.sheet(G,Hh,top,rgb(C['under'])*(1-.12*U[...,None]),np.stack([U,V],-1),part,2+FEATHER_ID*i/N,soft=(rad,.55),out=(rad,up))
        # coverts: one softly domed sheet over the feather roots, orange beneath
        ns,nt=((4,3),(7,5),(11,8))[detail];s,t=np.meshgrid(np.linspace(0,1,ns),np.linspace(0,1,nt),indexing='ij')
        v=COVERT['near']+s*COVERT['span'];lead=np.interp(v,*LEAD);end=np.interp(v,*COVER)-10
        Hh=open_wing(lead+(end-lead)*t,v,(COVERT['lift'][0]+COVERT['lift'][1]*np.sin(np.pi*np.clip(t*.8+.12,0,1))*(1-.55*s))*(.25+.75*S(s/.35)))
        tip=S((s-.86)/.14);Hh[...,0]-=tip*14*(1-t);Hh=on(Hh,1);arm=2.4+COVERT['arm']*np.sin(np.pi*np.clip(t/.55,0,1)**.7)*(1-s)**1.3;Hh=Hh*[1,side,1]
        turn=COVERT['turn'][0]+s*COVERT['turn'][1];a0=np.interp(s,*COVERT['front']);a1=np.interp(s,*COVERT['back'])
        G,rad=at(a0+(a1-a0)*t,turn+4*t*(s-.5),np.interp(t,*COVERT['off'])*(1 if detail else COVERT['far'])*np.interp(s,[0,.12,.9,1],[.1,1,1,.3]),side)
        top=rgb(C['covert'])*(1.06-.16*t)[...,None]
        if 'shoulder' in C:top=top+(rgb(C['shoulder'])-top)*(S((.34-s)/.24)*S((.95-t)/.5))[...,None]    # the back's colour runs out over the wing root
        sh.sheet(G,Hh,np.broadcast_to(top,G.shape),rgb(C['lining'])+(rgb(C['under'])-rgb(C['lining']))*(S((t-.5)/.3)*S((.45-s)/.3))[...,None],np.stack([s,t],-1),part,3,thick=2.4,arm=arm,soft=(rad,.45),out=(rad,up))
    # tail: overlapping feathers, narrow at rest and fanned in flight, the middle pair on top
    num=(5,9,11)[detail];seg=(1,2,3)[detail]
    for i in range(num):
        f=(i-(num-1)/2)/((num-1)/2);u=np.linspace(0,1,seg+1+(2 if TAIL_FORK and abs(f)==1 else 0));v=np.linspace(-1,1,across);U,V=np.meshgrid(u,v,indexing='ij')
        def tail(root,tip,wide,level):
            L=TAIL_TIP-TAIL_ROOT[0]-TAIL_ROUND[1 if level else 0]*f*f
            y=f*(root+(tip-root)*U)+V*wide*np.interp(U,[0,.7,.92,1],[.75,1,.95,TAIL_POINT])
            if COCK:L=TAIL_TIP-TAIL_ROOT[0]-TAIL_ROUND[1 if level else 0]*(y/(tip+wide))**2*1.6   # one rounded tip, not steps
            if TAIL_FORK:                                                             # each feather runs out along its own line of the fan, however long it is
                more,streamer=TAIL_FORK;far=L+more[1][-1];L=L+(np.interp(np.minimum(np.abs(f+V*wide*.9/tip),.93),*more) if abs(f)<1 else more[1][-1]);W=np.interp(U,*streamer) if abs(f)==1 else np.interp(U,[0,.7,.92,1],[.75,1,.95,TAIL_POINT])
                y=f*(root+(tip-root)*U*L/far)+V*wide*W
            a=TAIL_ROOT[0]+U*L;d=TAIL_ROOT[1]+(7-13*abs(f)**1.5+1.5*(1-V**2)*(across>2)-V*f*1.5)*(.4+.6*U)-(0 if level else TAIL_ROOF*(np.abs(y)/(tip+wide))**1.4*(.3+.7*U))
            if COCK and not level:a,d=a-TAIL_ROOT[0],d-TAIL_ROOT[1];a,d=TAIL_ROOT[0]+a*m.cos(COCK)-d*m.sin(COCK),TAIL_ROOT[1]+a*m.sin(COCK)+d*m.cos(COCK)
            P=FRAME.world(a,d,y)
            return FRAME.level(P) if level else P
        G,Hh=tail(*TAIL_REST[:2],TAIL_REST[2]*9/num,0),tail(*TAIL_FAN[:2],TAIL_FAN[2]*9/num,1)
        dors=FRAME.world(np.array(-m.sin(COCK) if COCK else 0.),np.array(m.cos(COCK) if COCK else 1.),0.)-FRAME.world(np.array(0.),np.array(0.),0.)
        tone=np.broadcast_to(rgb(C['tail'])*(1+.25*(1-abs(f))),G.shape).copy()
        corner=TAIL_CORNER*(abs(f)>.7)*S((U-.86)/.1);tone+=(rgb(C['white'])-tone)*(corner*.85)[...,None]
        und=np.broadcast_to(rgb(C['tail'])*1.35,G.shape)+(rgb(C['white'])-rgb(C['tail'])*1.35)*(corner*.85)[...,None]
        if TAIL_WHITE and abs(f)>TAIL_WHITE:tone[:]=und=rgb(C['white'])*np.ones(G.shape)
        sh.sheet(G,Hh,tone,und,np.stack([U,V],-1),5,4+TAIL_ID*(f+1)/2,out=(dors,up),lit=COCK>0)
    for a0,d0,y0 in globals().get('CURL',[])[:(1,2,2)[detail]]:                     # CURL: a drake's curled rump feathers, up and forward (kind 6, which a rig's omit leaves out)
        u=np.linspace(0,1,(4,6,9)[detail]);U,V=np.meshgrid(u,np.linspace(-1,1,2),indexing='ij');th=.35+U*4.0
        r=14+V*5*np.interp(U,[0,.5,1],[1,.9,.3]);a=a0+20*U*(1-U)+r*np.sin(th);d=d0+14-r*np.cos(th);G=FRAME.world(a,d,y0*(1+.6*U)+V*5)
        sh.sheet(G,FRAME.level(G),rgb('1c201e')*np.ones(G.shape),rgb('1c201e')*np.ones(G.shape),np.stack([U,V],-1),5,6,out=(np.array([0,np.sign(y0),.3]),)*2)
    if globals().get('PLUMES'):                                                    # PLUMES: loose narrow plumes on the head and neck (kind 7, part 8), each riding the neck from one place along it (stay)
        sh.stay=np.full(sh.n,-1.)
        for s0,wide,line in PLUMES:
            u=np.linspace(0,1,(3,5,8)[detail]);k=np.linspace(0,1,len(refine(line,2)));L=np.stack([np.interp(u,k,refine(line,2)[:,i]) for i in range(3)],-1)[:,[0,2,1]]
            U,V=np.meshgrid(u,np.linspace(-1,1,2),indexing='ij');G=L[:,None]+V[...,None]*(wide*(1.5 if detail==0 else 1)*np.interp(U,[0,.15,.6,1],[.6,1,.7,.12]))[...,None]*np.array([.35,.94*(1 if abs(line[0][2])<1e-6 else .75),.35])
            top=rgb(C['crest' if s0>.9 else 'plume'])*np.ones(G.shape);sh.sheet(G,G,top,top,np.stack([U,V],-1),8,7,thick=1.2,out=(np.array([.6,np.sign(line[0][2]),.5]),)*2)
            sh.stay=np.concatenate([sh.stay,np.full(sh.n-len(sh.stay),s0)])
    out=sh.arrays();return out if not hasattr(sh,'stay') else PlumeArrays(out,sh.stay)
class PlumeArrays(list):
    def __init__(s,v,stay):super().__init__(v);s.stay=stay
def legs(detail):
    out=[[] for _ in range(6)];F=[];n=0
    for s in(1,-1):
        for k,rows in enumerate([SHANK]+TOES+globals().get('WEB',[])):   # WEB: flat webs between the toes, no claw
            sides=((5,4),(6,4),(10,7))[detail][k>0];sub=(0,0,1)[detail]
            if detail==0 and k:rows=[rows[0],rows[2],rows[-1]]
            if detail==0 and not k:rows=[rows[0],rows[2],rows[-1]]
            R=loft(rows,s,sides,sub);c=np.array(refine(rows,sub))
            P=np.concatenate(R);ctr=np.repeat(np.stack([c[:,0],c[:,2]*s,c[:,1]],1),sides,0);N=P-ctr;N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
            claw=np.repeat(S((np.linspace(0,1,len(R))-.68)/.12)*(0<k<=len(TOES)),sides)[:,None];col=rgb(C['leg'])*(1-claw)+rgb(C['claw'])*claw
            for lst,v in zip(out,(P,N,col)):lst.append(v)
            for i in range(len(R)-1):
                for j in range(sides):
                    a,b,c2,d=n+i*sides+j,n+i*sides+(j+1)%sides,n+(i+1)*sides+(j+1)%sides,n+(i+1)*sides+j;F+=[(a,b,c2),(a,c2,d)]
            for e,flip in((0,1),((len(R)-1)*sides,0)):
                for j in range(1,sides-1):F.append((n+e,n+e+j+1,n+e+j) if flip else (n+e,n+e+j,n+e+j+1))
            out[3].append(np.full(len(P),1 if s>0 else 2));n+=len(P)
    P,N,CC,PART=[np.concatenate(v) for v in out[:4]];F=np.array(F)
    # wind every face outward
    fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);bad=(fn*N[F].mean(1)).sum(1)<0;F[bad]=F[bad][:,[0,2,1]]
    return P,P,N,N,CC,np.zeros((len(P),3)),PART,F
