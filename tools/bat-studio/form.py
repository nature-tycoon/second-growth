# Little brown bat, flying: every number. Units are tenths of a millimetre: x forward, y to the bat's left, h up from the body's axis.
import numpy as np, math as m, os, sys
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','robin-studio'))
from bird import loft,ball,refine,Mesh,S,rgb          # (the birds' plain shape helpers, used as they are)
K=.0107;X0=-130;AXIS=3.84;CAPS=(600,1500,4400)        # drawn size; the model's middle; the height of its axis (the old bat's)
# --- the skin: rump to neck, x, h, y centre, half height, half breadth
TRUNK=[(-292,2,0,12,14),(-265,1,0,42,48),(-200,-2,0,72,82),(-110,-6,0,89,101),(-10,-7,0,99,114),(60,1,0,103,116),(115,11,0,98,107),(155,18,0,78,86),(188,18,0,46,52),(206,20,0,20,22)]
HEAD=[((146,0,32),(80,79,80)),((194,0,27),(50,51,64)),((228,0,15),(35,28,53)),((250,0,20),(23,20,37))]
EYE=(208,57,28);EYE_R=11
# an ear: middle of its root, its tip, half width, how far its edges curl forward, thickness, which way the hollow looks
EAR=dict(root=(140,82,46),tip=(120,132,150),wide=38,curl=26,thick=8,face=(.84,.50,-.02))
TRAGUS=((160,94,48),(157,106,97),7.5)
# --- the wing, spread, seen from above: (x, distance out, height)
SHOULDER=(78,66,30);ELBOW=(-30,276,34);WRIST=(198,535,30)
NECK=(128,62,26)                                       # where the skin ahead of the arm leaves the neck
THUMB=(272,526,22)
F2=[WRIST,(222,680,28),(218,800,22)]                   # second finger: short, stiffening the leading edge
F3=[WRIST,(204,860,20),(150,1030,8),(56,1172,-8)]
F4=[WRIST,(40,775,20),(-46,898,8),(-112,984,-6)]
F5=[WRIST,(-56,585,24),(-170,606,12),(-270,615,-2)]
HIP=(-222,48,0);KNEE=(-268,134,14);ANKLE=(-384,196,2);TOE=(-428,214,-2)
FLANK=[SHOULDER,(0,74,8),(-120,68,0),HIP]              # inside the body: the skin rises out of the fur
CALCAR=(-486,152,0);TAIL_TIP=(-606,0,-6)
HOLLOW=dict(lead=.12,arm=.13,hand=.11,tip=.12,tail=.11) # how far each free edge bows in between its bones
TOES=[(-472,190,-6),(-484,206,-8),(-486,224,-8),(-480,241,-8),(-466,256,-6)]
BILLOW=30
C=dict(back='644a35',crown='735740',flank='7a634d',collar='9a7d5a',belly='b3a48e',face='57443e',skin='3a302d',bone='644a43',ear='43342f',inner='5a443d',nose='6c544d',eye='0c0a0a')
def bone(P,t):
    # a point t (0 to 1) of the way along a bent bone, by length, softened at the joints
    q=refine(P,2);d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]);return np.stack([np.interp(np.asarray(t)*d[-1],d,q[:,i]) for i in range(3)],-1)
def hard(P,t):
    q=np.array(P,float);d=np.linspace(0,1,len(q));return np.stack([np.interp(t,d,q[:,i]) for i in range(3)],-1)
def edge(a,b,bow,inward,s):
    a,b=np.array(a,float),np.array(b,float);s=np.asarray(s)[:,None];L=np.linalg.norm(b-a)
    v=np.array(inward,float)-(a+b)/2;v/=np.linalg.norm(v);return a+(b-a)*s+v*bow*L*4*s*(1-s)
def fan(A,B,bow,s,t):
    # the skin between two fingers from the wrist: rows along the fingers, columns from A to B
    a,b=bone(A,t),bone(B,t);E=edge(A[-1],B[-1],bow,WRIST,s)
    G=a[:,None]*(1-s)[None,:,None]+b[:,None]*s[None,:,None];return G+(np.asarray(t)**2)[:,None,None]*(E-(np.array(A[-1])*(1-s)[:,None]+np.array(B[-1])*s[:,None]))
# with few points, the wing's skin and the tail's must share the leg's own joints or a gap opens beside it
LEGSIDE={2:[SHOULDER,HIP,ANKLE],4:[SHOULDER,FLANK[1],HIP,KNEE,ANKLE]};TAILSIDE={2:[HIP,ANKLE,CALCAR],4:[HIP,KNEE,ANKLE,tuple((a+c)/2 for a,c in zip(ANKLE,CALCAR)),CALCAR]}
def patches(n):
    # every piece of the left wing's skin as a grid of points, with how freely each point billows
    out=[];g=lambda k:np.linspace(0,1,k+1)
    def add(G,s,t,free=1.):
        w=(4*s*(1-s))[None,:]*np.sqrt(np.clip(t,0,1))[:,None]*free;G=G.copy();G[...,2]+=BILLOW*w*np.clip(np.linalg.norm(G[:,-1]-G[:,0],axis=1)/300,.2,1)[:,None];out.append((G,w))
    # flank to little finger: a four-sided patch between arm, finger, free edge and body
    s=g(n['arm']);s=s if n['arm']%2 else s;t=g(n['chord']);top=hard([SHOULDER,ELBOW,WRIST],s)
    body=np.array(LEGSIDE[n['chord']],float) if n['chord'] in LEGSIDE else bone(FLANK+[KNEE,ANKLE],t);f=bone(F5,t);low=edge(ANKLE,F5[-1],HOLLOW['arm'],ELBOW,s)
    s_,t_=s[None,:,None],t[:,None,None];c=lambda p:np.array(p,float)
    G=(1-t_)*top[None]+t_*low[None]+(1-s_)*body[:,None]+s_*f[:,None]-((1-s_)*(1-t_)*c(SHOULDER)+s_*(1-t_)*c(WRIST)+(1-s_)*t_*c(ANKLE)+s_*t_*c(F5[-1]))
    add(G,s,t)
    s=g(n['hand']);t=g(n['chord']);add(fan(F5,F4,HOLLOW['hand'],s,t),s,t)
    s=g(n['tip']);add(fan(F4,F3,HOLLOW['tip'],s,t),s,t,.7)
    # the narrow leading strip between second and third finger, and the skin ahead of the arm
    u=g(n['chord']);a=bone(F3[:2]+[F3[2]],u);b_=bone(F2+[F3[2]],u);
    if n['chord']==2:a=bone(F3,u);b_=a+[[0,0,0],[18,0,0],[0,0,0]]          # (far: on the finger's own points, so no sliver shows)
    out.append((np.stack([a,b_],1),np.zeros((len(u),2))))
    s=g(n['arm']);lead=edge(NECK,WRIST,HOLLOW['lead'],ELBOW,s);arm=hard([SHOULDER,ELBOW,WRIST],s);k=n['fore'];r=g(k)
    G=arm[None]*(1-r)[:,None,None]+lead[None]*r[:,None,None];G[...,2]-=10*(r**2)[:,None]*np.sin(m.pi*s)[None];out.append((G,np.zeros(G.shape[:2])))
    # tail skin, half of it: from the leg to the tail in the middle
    s=g(n['tail']);t=g(n['tailw']);leg=np.array(TAILSIDE[n['tail']],float) if n['tail'] in TAILSIDE else bone([HIP,KNEE,ANKLE,CALCAR],s);tail=bone([(-262,0,0),(-400,0,2),TAIL_TIP],s);G=tail[None]*(1-t)[:,None,None]+leg[None]*t[:,None,None]
    e=edge(TAIL_TIP,CALCAR,HOLLOW['tail'],(-300,0,0),t);G+=((s**3)[None,:,None])*(e-G[:,-1])[:,None];out.append((G,np.zeros(G.shape[:2])))
    return out
GRID=(dict(arm=4,chord=2,hand=2,tip=2,fore=1,tail=2,tailw=1),dict(arm=6,chord=4,hand=3,tip=3,fore=1,tail=4,tailw=2),dict(arm=12,chord=7,hand=6,tip=5,fore=2,tail=7,tailw=4))
# bones laid along the skin: points, radius at each end, joints; and which levels carry them as shapes
BONES=[([SHOULDER,ELBOW],(17,11),(2,2,4),0),([ELBOW,WRIST],(11,8.5),(2,3,5),0),(F3,(6.5,2.2),(0,4,8),1),(F4,(6,2),(0,4,8),1),(F5,(6,2),(0,4,8),1),(F2,(5,2.4),(0,0,4),2),
       ([WRIST,THUMB],(7,3.5),(0,1,3),1),([HIP,KNEE],(15,9),(0,1,3),1),([KNEE,ANKLE],(8,6.5),(0,1,3),1),([ANKLE,TOE],(9,8),(1,1,2),0),([(-262,0,0),(-400,0,2),TAIL_TIP],(9,2.4),(0,3,7),1)]
BONES+=[([TOE,t],(4.2,1.4),(0,0,1),1) for t in TOES]
