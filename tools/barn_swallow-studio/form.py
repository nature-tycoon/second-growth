# Barn swallow: every number, in side.png pixels, h = 668 - row, y the bird's left. The body is read off the picture; the wings and tail
# are a real one's (about 58 pixels to a centimetre), since the picture draws both short.
import numpy as np, math as m
from bird import *
FRAME=Frame((790,215),m.radians(20),(690,190))   # laid level, a point on the axis comes to x 793-a, h 179+d
HIP=(690.,62.)                    # where the body tips from
NECK=(772.,262.)                  # where the head turns
EYE=(837.,298.,36.)
FACE_AT=(135,288)
FINE=.72                          # a small bird: a finer sculpt
def _body(rows):                  # sections square to the axis: tailward, dorsal centre, half depth, half breadth
    return [(*(lambda p:(float(p[0]),float(p[2])))(FRAME.world(np.array(float(a)),np.array(float(d)),0.)),0,r,w) for a,d,r,w in rows]
TRUNK=_body([(386,-6,4,10),(356,-6,13,22),(304,-6,27,36),(244,-9,43,50),(188,-13,57,62),(132,-13,67,70),(76,-9,73,75),(26,-1,73,74),(-14,11,69,67),(-44,28,58,56),(-68,46,45,47)])
HEAD=[((812,0,291),(56,42,43)),((845,0,285),(35,29,28)),((786,0,268),(46,46,48)),((830,0,266),(25,28,24))]
BILL=[(868,284,0,14,18),(882,284.5,0,9.5,14),(892,284,0,6.4,9.4),(900,283,0,4.2,5.8),(907,281.5,0,2.3,2.9),(911,280.4,0,.9,1)]
THIGH=[(704,152,26,42,32),(699,122,29,40,31),(695,94,30,31,25),(693,72,30,20,17),(692,56,30,11.5,10.5),(693,46,30,7,6.6)]   # rooted deep in the flank and flaring into it: set shallow, they hung under the belly like cones (Cole, 2026-12-25)
SOLE=16                            # the ground's height: a swallow's legs are shorter than the picture's
SHANK=[(692,52,30,5.6,5.6),(696,38,31,4.8,4.8),(702,27,32,5,5.2),(705,21,32,4.4,5.4)]
TOES=[[(704,22,32,4.2,4.4),(721,20.4,32.5,3.8,3.8),(734,20.4,33,2.6,2.6),(740,21,33,1.9,1.8),(747,17,33,.6,.6)],
      [(704,22,34,4.2,4.4),(717,20.4,42,3.8,3.8),(729,20.4,48,2.6,2.6),(734,21,51,1.9,1.8),(741,17,54,.6,.6)],
      [(704,22,30,4.2,4.4),(718,20.4,23,3.8,3.8),(730,20.4,18,2.6,2.6),(735,21,16,1.9,1.8),(742,17,14,.6,.6)],
      [(706,22,32,4.2,4.4),(691,20.4,31,3.8,3.8),(679,20.4,30.5,2.5,2.5),(674,21,30,1.8,1.7),(667,17,30,.6,.6)]]
gape=lambda x:np.interp(x,[848,868,890,911],[276,280,282,280])
# --- wings, in the level frame itself: (x, distance out from the midline). A real one's: span 1.77 of the whole length, narrow, pointed, the hand swept back
WING_H=212
def open_wing(col,v,lift=0):
    y=np.asarray(v,float);return np.stack([np.asarray(col,float)+0*y,y+0*np.asarray(col,float),WING_H+lift+.05*(y-60)-13*((y-420)/420)**2],-1)
_x=lambda a:793-np.asarray(a,float)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(212,88),(221,116),(225,147),(225,181),(224,219),(223,257),(224,296),(227,337),(233,382),(241,434),(250,492),(259,553),(267,614),(274,674),(279,731),(281,783),(279,826)],float)   # tailward, out; inner to outer
_roots=np.array([(108,64),(104,82),(99,102),(94,123),(88,146),(82,172),(76,198),(69,224),(60,244),(50,257),(42,267),(34,276),(26,284),(18,291),(10,297),(2,302),(-6,306)],float)
FEATHER_ID=.4;WING_EDGE=.8
FEATHERS=[tuple(map(tuple,r[:4]))+(float(r[4]),) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[128,120,112,104,100]),_i([0,.12,.25,.5,1],[52,58,66,80,96])],                    # folded root (a, turn from the spine)
 np.c_[np.array([222,246,270,294,318,342,364,384,408,436,464,492,520,546,568,584,590.]),np.array([34,42,50,56,61,65,68,70,71,71,70,69,67,65,63,61,60.])],  # folded tip
 np.c_[_x(_roots[:,0]),_roots[:,1]],np.c_[_x(_tips[:,0]),_tips[:,1]],                                         # spread root, spread tip
 _i([0,.12,.6,.85,1],[19,22,22,18,13]))]
LEAD=([22,60,120,180,240,285,320,360,405],_x([24,8,0,-8,-17,-20,-11,10,38]))           # leading edge under the coverts, by distance out
COVER=([22,60,120,180,240,290,330,365,405],_x([118,124,126,120,104,82,62,46,36]))       # where the coverts end
TAIL_ROOT=(352,-1);TAIL_TIP=560;TAIL_COCK=12
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-50,0,60,130,200,280,340,400,500,600],[12,-4,-10,-14,-12,-6,0,12,34,50])   # the middle of the body that the wing wraps round, tailward
FLOOR=([200,290,380,480,600],[0,50,44,32,22])                       # how close the wing tips come to it
SEAT=(50,74,58,10)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[21,19,13,8]);FOLD_ROUND=([80,180,260,400,600],[78,72,58,42,28])
COVERT=dict(near=20,span=385,lift=(4,10),arm=13,turn=(34,66),front=([0,.15,.3,.5,.7,.85,1],[70,46,30,20,22,34,62]),back=([0,.3,.7,1],[178,200,198,166]),off=([0,.12,.6,1],[2,6.5,9,8]),far=2.0)
TAIL_REST=(12,24,11);TAIL_FAN=(16,122,18);TAIL_ROUND=(0,0);TAIL_ROOF=8;TAIL_CORNER=0;TAIL_ID=.4;TAIL_POINT=.6
TAIL_FORK=(([0,.25,.5,.75,.88,1],[0,8,26,62,96,236]),([0,.3,.5,.62,.8,1],[.8,1,.72,.36,.24,.12]))   # the outer pair run out into fine streamers
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1500,3000,7200);K=.0165;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>250,.3),w.__setitem__((x>866)&(h>268),.62),w.__setitem__((h<70)&(Y>16),.3)]
THIGH_JOINT=(692,28,72);BEAT=(28,46);ARM_ROOT=(748,27)
NECK_EASE=(26,80);THIGH_EASE=(80,28,10,9,640,20)
C=dict(back='27344a',crown='27344a',rust='8c4229',band='232f42',breast='d9a878',vent='dcb68e',bill='242324',leg='4a3a36',claw='26201f',white='e9e4da',
       covert='253145',flight='33353d',edge='4a4e58',outer='2c2e34',tail='292e3a',shoulder='27344a',lining='cbb293',under='75706c')
