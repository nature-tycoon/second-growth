# The wing and tail skin with its bones, made afresh for each level (0 far, 1 usual, 2 close). Both faces are drawn, so each is its own sheet.
from form import *
def wings(level):
    P,N,Cc,W,PART,F=[],[],[],[],[],[];n=0;skin,bon=rgb(C['skin']),rgb(C['bone'])
    def push(p,nn,c,w,part,f):
        nonlocal n
        P.append(p);N.append(nn);Cc.append(np.broadcast_to(c,p.shape));W.append(w);PART.append(np.full(len(p),part));F.append(np.array(f)+n);n+=len(p)
    for s in(1,-1):
        for i,(G,w) in enumerate(patches(GRID[level])):
            G=G*[1,s,1];r,c=G.shape[:2];tail=i==5;part=5 if tail else 6 if s>0 else 7
            # smooth normals, from a finer copy of the same patch so few triangles still shade round
            u=np.gradient(G,axis=0) if r>1 else 0;v=np.gradient(G,axis=1);nn=np.cross(u,v);L=np.linalg.norm(nn,axis=-1);nn/=L[...,None]+1e-9
            nn=np.where((nn[...,2]<0)[...,None],-nn,nn);nn=np.where((L<1e-3)[...,None],[0,0,1.],nn)
            for face in(1,-1):
                f=[]
                for a in range(r-1):
                    for b in range(c-1):
                        q=[a*c+b,(a+1)*c+b,(a+1)*c+b+1,a*c+b+1];g=G.reshape(-1,3)
                        for t in((q[0],q[1],q[2]),(q[0],q[2],q[3])):
                            z=np.cross(g[t[1]]-g[t[0]],g[t[2]]-g[t[0]])
                            if np.linalg.norm(z)<1:continue                       # (a fan's first row meets in one point)
                            f.append(t if z[2]*face>0 else t[::-1])
                push(G.reshape(-1,3),(nn*face).reshape(-1,3),skin,np.stack([w.ravel(),np.zeros(w.size)],1),part,f)
        for pts,(r0,r1),segs,first in BONES:
            k=segs[level];mid=pts[0][1]==0 and pts[-1][1]==0
            if not k or mid and s<0:continue
            t=np.linspace(0,1,k+1);q=(bone(pts,t))*[1,s,1];d=np.gradient(q,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];side=np.cross(d,[0,0,1.]);side/=np.linalg.norm(side,axis=1)[:,None];up=np.cross(side,d);up*=np.sign(up[:,2:])
            m_=(4,4,6)[level] if first==0 else (4,4,5)[level];ang=np.arange(m_)*2*m.pi/m_;R=[];NN=[]
            for a in range(k+1):
                rad=r0+(r1-r0)*t[a];e=np.outer(np.cos(ang),side[a])+np.outer(np.sin(ang),up[a]);R.append(q[a]+e*rad);NN.append(e)
            R=np.concatenate(R);NN=np.concatenate(NN);f=[]
            for a in range(k):
                for b in range(m_):
                    i0,i1,i2,i3=a*m_+b,a*m_+(b+1)%m_,(a+1)*m_+(b+1)%m_,(a+1)*m_+b
                    for tr in((i0,i1,i2),(i0,i2,i3)):
                        z=np.cross(R[tr[1]]-R[tr[0]],R[tr[2]]-R[tr[0]]);f.append(tr if z@(NN[tr[0]]+NN[tr[1]]+NN[tr[2]])>0 else tr[::-1])
            if level and first==0 or level==2:
                f+=[(k*m_,k*m_+j,k*m_+j+1) for j in range(1,m_-1)] if s*1>0 else [(k*m_,k*m_+j+1,k*m_+j) for j in range(1,m_-1)]
            leg=pts[0] in(HIP,KNEE,ANKLE,TOE);push(R,NN,bon,np.stack([np.zeros(len(R)),np.ones(len(R))],1),5 if leg or mid else 6 if s>0 else 7,f)
    return dict(p=np.concatenate(P),n=np.concatenate(N),c=np.concatenate(Cc),w=np.concatenate(W),part=np.concatenate(PART),F=np.concatenate(F))
