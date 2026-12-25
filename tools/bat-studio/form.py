# Little brown bat, flying: every number. Units are tenths of a millimetre: x forward, y to the bat's left, h up from the body's axis.
import numpy as np, math as m, os, sys
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','robin-studio'))
from bird import loft,ball,refine,Mesh,S,rgb          # (the birds' plain shape helpers, used as they are)
K=.0107;X0=-110;AXIS=3.84;CAPS=(600,1500,4400)        # drawn size; the model's middle; the height of its axis (the old bat's)
# --- the skin: rump to neck, x, h, y centre, half height, half breadth
TRUNK=[(-250,6,0,10,14),(-222,6,0,36,40),(-168,4,0,62,70),(-85,0,0,82,92),(5,-3,0,95,106),(70,1,0,96,106),(125,8,0,87,97),(175,16,0,74,82),(215,18,0,50,52),(238,16,0,26,28)]
HEAD=[((198,0,30),(66,70,62)),((228,0,20),(48,52,46)),((254,0,9),(34,37,29)),((274,0,10),(17,20,15))]
EYE=(248,36,33);EYE_R=9.5
# an ear: middle of its root, its tip, half width, how far its edges curl forward, thickness
EAR=dict(root=(192,50,62),tip=(170,116,156),wide=43,curl=26,thick=8,face=(.80,.55,-.02))
TRAGUS=((214,64,82),(210,82,116),8)
# --- the wing, spread, seen from above: (x, distance out, height)
SHOULDER=(112,58,26);ELBOW=(-28,250,34);WRIST=(196,545,30)
NECK=(168,52,22)                                       # where the skin ahead of the arm leaves the neck
THUMB=(262,560,22)
F2=[WRIST,(204,700,28),(196,868,20)]                   # second finger: short, stiffening the leading edge
F3=[WRIST,(182,880,20),(128,1050,8),(52,1180,-8)]
F4=[WRIST,(14,800,20),(-88,918,8),(-178,988,-6)]
F5=[WRIST,(-60,590,24),(-172,612,12),(-272,612,-2)]
HIP=(-196,34,0);KNEE=(-232,112,16);ANKLE=(-330,150,2);TOE=(-402,158,-8)
FLANK=[SHOULDER,(20,66,8),(-90,56,0),HIP]              # inside the body: the skin rises out of the fur
CALCAR=(-424,112,0);TAIL_TIP=(-596,0,-6)
HOLLOW=dict(arm=.10,hand=.10,tip=.12,tail=.10)         # how far each free edge bows in between its bones
BILLOW=30
C=dict(back='5a4434',flank='68503e',belly='a3907b',face='45332a',skin='322b2a',bone='4b3c36',ear='3b2e2a',inner='5c463c',nose='2a1f1d',eye='0c0a0a')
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
def patches(n):
    # every piece of the left wing's skin as a grid of points, with how freely each point billows
    out=[];g=lambda k:np.linspace(0,1,k+1)
    def add(G,s,t,free=1.):
        w=(4*s*(1-s))[None,:]*np.sqrt(np.clip(t,0,1))[:,None]*free;G=G.copy();G[...,2]+=BILLOW*w*np.clip(np.linalg.norm(G[:,-1]-G[:,0],axis=1)/300,.2,1)[:,None];out.append((G,w))
    # flank to little finger: a four-sided patch between arm, finger, free edge and body
    s=g(n['arm']);s=s if n['arm']%2 else s;t=g(n['chord']);top=hard([SHOULDER,ELBOW,WRIST],s)
    body=bone(FLANK+[KNEE,ANKLE],t);f=bone(F5,t);low=edge(ANKLE,F5[-1],HOLLOW['arm'],ELBOW,s)
    s_,t_=s[None,:,None],t[:,None,None];c=lambda p:np.array(p,float)
    G=(1-t_)*top[None]+t_*low[None]+(1-s_)*body[:,None]+s_*f[:,None]-((1-s_)*(1-t_)*c(SHOULDER)+s_*(1-t_)*c(WRIST)+(1-s_)*t_*c(ANKLE)+s_*t_*c(F5[-1]))
    add(G,s,t)
    s=g(n['hand']);t=g(n['chord']);add(fan(F5,F4,HOLLOW['hand'],s,t),s,t)
    s=g(n['tip']);add(fan(F4,F3,HOLLOW['tip'],s,t),s,t,.7)
    # the narrow leading strip between second and third finger, and the skin ahead of the arm
    u=g(n['chord']);a=bone(F3[:2]+[F3[2]],u);b_=bone(F2+[F3[2]],u);out.append((np.stack([a,b_],1),np.zeros((len(u),2))))
    s=g(n['arm']);lead=edge(NECK,WRIST,.045,ELBOW,s);arm=hard([SHOULDER,ELBOW,WRIST],s);k=n['fore'];r=g(k)
    G=arm[None]*(1-r)[:,None,None]+lead[None]*r[:,None,None];G[...,2]-=10*(r**2)[:,None]*np.sin(m.pi*s)[None];out.append((G,np.zeros(G.shape[:2])))
    # tail skin, half of it: from the leg to the tail in the middle
    s=g(n['tail']);t=g(n['tailw']);leg=bone([HIP,KNEE,ANKLE,CALCAR],s);tail=bone([(-215,0,0),(-400,0,2),TAIL_TIP],s);G=tail[None]*(1-t)[:,None,None]+leg[None]*t[:,None,None]
    e=edge(TAIL_TIP,CALCAR,HOLLOW['tail'],(-300,0,0),t);G+=((s**3)[None,:,None])*(e-G[:,-1])[:,None];out.append((G,np.zeros(G.shape[:2])))
    return out
GRID=(dict(arm=4,chord=2,hand=2,tip=2,fore=1,tail=2,tailw=1),dict(arm=6,chord=4,hand=3,tip=3,fore=1,tail=4,tailw=2),dict(arm=12,chord=7,hand=6,tip=5,fore=2,tail=7,tailw=4))
# bones laid along the skin: points, radius at each end, joints; and which levels carry them as shapes
BONES=[([SHOULDER,ELBOW],(17,11),(2,2,4),0),([ELBOW,WRIST],(11,8.5),(2,3,5),0),(F3,(6.5,2.2),(0,4,8),1),(F4,(6,2),(0,4,8),1),(F5,(6,2),(0,4,8),1),(F2,(5,2.4),(0,0,4),2),
       ([WRIST,THUMB],(7,3.5),(0,1,3),1),([HIP,KNEE],(15,9),(0,1,3),1),([KNEE,ANKLE],(8,6.5),(0,1,3),1),([ANKLE,TOE],(9,8),(1,1,2),0),([(-215,0,0),(-400,0,2),TAIL_TIP],(9,2.4),(0,3,7),1)]
