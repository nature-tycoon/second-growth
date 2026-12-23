# Shared by every bird built this way: lofts, the folded-wing surface, and feathers that carry a folded and a spread pose.
# Units are side.png pixels: x forward, y to the bird's left, h up from the soles.
import numpy as np, math as m
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
def refine(P,sub):
    P=np.array(P,float)
    for _ in range(sub):P=np.vstack([P[0],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,P.shape[1]),P[-1]])
    return P
def loft(rows,side=1,n=32,sub=3):
    # rows: x, h, y centre, half height, half breadth. Sections stand across the path. Returns rings.
    P=refine(rows,sub);R=[]
    T=np.gradient(P[:,:3],axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    for p,t in zip(P,T):
        w=np.cross(t,[0,1,0]);w=w/np.linalg.norm(w) if np.linalg.norm(w)>.35 else np.array([0,0,1.])
        w=w if w[2]>0 else -w
        u=np.cross(w,t);a=np.arange(n)*2*m.pi/n
        q=p[:3]+np.outer(np.cos(a)*p[3],u)+np.outer(np.sin(a)*p[4],w)
        R.append(np.stack([q[:,0],q[:,2]*side,q[:,1]],1))
    return R
def ball(c,r,n=32,k=16):
    R=[]
    for i in range(1,k):
        t=m.pi*i/k;a=np.arange(n)*2*m.pi/n
        R.append(np.stack([np.full(n,c[0]-r[0]*m.cos(t)),c[1]+r[1]*m.sin(t)*np.cos(a),c[2]+r[2]*m.sin(t)*np.sin(a)],1))
    return R
class Mesh:
    def __init__(s):s.V=[];s.F=[];s.L=[]
    def rings(s,R,label):
        n=len(R[0])
        for i,r in enumerate(R):
            k=len(s.V);s.V.extend(map(tuple,r));s.L.extend([label]*n)
            if i:s.F.extend((k-n+j,k-n+(j+1)%n,k+(j+1)%n,k+j) for j in range(n))
            else:s.F.append(tuple(reversed(range(k,k+n))))
        s.F.append(tuple(range(k,k+n)))
class Frame:
    # The body's own axis: a runs tailward from the shoulder, d toward the back, y to the left. Level flight lays a flat.
    def __init__(s,origin,tilt,pivot):
        s.o=np.array(origin,float);s.tilt=tilt;s.pivot=np.array(pivot,float);s.c,s.s=m.cos(tilt),m.sin(tilt)
    def world(s,a,d,y):return np.stack([s.o[0]-a*s.c-d*s.s,np.broadcast_to(y,np.shape(a)),s.o[1]-a*s.s+d*s.c],-1)
    def level(s,p):
        # turned nose down by the tilt about the pivot: how the shader draws the body in flight
        x,h=p[...,0]-s.pivot[0],p[...,2]-s.pivot[1]
        return np.stack([s.pivot[0]+x*s.c+h*s.s,p[...,1],s.pivot[1]-x*s.s+h*s.c],-1)
def normals(G,flip):
    # smooth normals of a grid of points (rows, columns, 3)
    u=np.gradient(G,axis=0) if G.shape[0]>1 else np.zeros_like(G);v=np.gradient(G,axis=1)
    n=np.cross(u,v);n/=np.linalg.norm(n,axis=-1)[...,None]+1e-9
    return -n if flip else n
class Sheets:
    # Thin closed sheets (feathers, coverts, tail), each with two poses and its own coat coordinates.
    def __init__(s):s.p=[];s.q=[];s.pn=[];s.qn=[];s.c=[];s.uv=[];s.part=[];s.F=[];s.n=0
    def sheet(s,G,H,top,under,uv,part,kind,thick=1.6,soft=None,out=None,arm=None,lit=0):
        # G folded, H spread (rows, cols, 3); out: the way the upper face looks, folded and spread
        rows,cols=G.shape[:2]
        gn,hn=normals(G,0),normals(H,0)
        if (gn*out[0]).sum(-1).mean()<0:gn=-gn
        if (hn*out[1]).sum(-1).mean()<0:hn=-hn
        if soft is not None:gn=gn*(1-soft[1])+soft[0]*soft[1];gn/=np.linalg.norm(gn,axis=-1)[...,None]+1e-9
        wind=np.sign((np.cross(H[1,0]-H[0,0],H[0,1]-H[0,0])*out[1]).sum())
        hn=hn*.45+(np.asarray(out[1])*.55 if soft is not None else hn*.55);hn/=np.linalg.norm(hn,axis=-1)[...,None]
        arm=thick if arm is None else arm[...,None]                             # a thicker spread pose: the muscled inner wing
        for face in(1,-1):
            # (folded, both sides are lit as plumage: a lifted edge never shows black. lit: each side by its own light, for a cocked tail seen from behind)
            k=s.n;s.n+=rows*cols
            s.p.append((G+gn*face*thick/2).reshape(-1,3));s.q.append((H+hn*face*arm/2).reshape(-1,3))
            s.pn.append((gn*face if lit else gn).reshape(-1,3));s.qn.append((hn*face).reshape(-1,3))
            s.c.append(np.broadcast_to(top if face>0 else under,G.shape).reshape(-1,3))
            s.uv.append(np.concatenate([uv.reshape(-1,2),np.full((rows*cols,1),kind if face>0 else -kind)],1))
            s.part.append(np.full(rows*cols,part))
            for i in range(rows-1):
                for j in range(cols-1):
                    a,b,c,d=k+i*cols+j,k+(i+1)*cols+j,k+(i+1)*cols+j+1,k+i*cols+j+1
                    s.F+= [(a,b,c),(a,c,d)] if face*wind>0 else [(a,c,b),(a,d,c)]
    def arrays(s):return [np.concatenate(v) for v in(s.p,s.q,s.pn,s.qn,s.c,s.uv,s.part)]+[np.array(s.F)]
def rgb(h):return np.array([int(h[i:i+2],16) for i in(0,2,4)])/255
