# Pileated woodpecker, a male: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((760,494),m.radians(32),(665,300))   # laid level, a point on the axis comes to x 848-a, h 414+d
HIP=(665.,165.)                   # where the body tips from when it feeds
NECK=(846.,470.)
EYE=(924.,592.,40.)
FACE_AT=(200,540)                  # where clay.py points its face pictures: past x 690, and up
TRUNK=[(306,190,0,9,20),(339,203,0,20,31),(387,223,0,36,46),(447,240,0,53,62),(540,262,0,82,82),(614,284,0,100,94),(702,334,0,104,99),(765,376,0,99,98),(812,412,0,88,90),(844,456,0,70,72),(866,500,0,56,58),(882,540,0,48,49),(894,568,0,38,38)]
HEAD=[((902,0,584),(62,50,48)),((934,0,582),(40,34,32)),((880,0,560),(50,46,46)),((868,0,590),(44,34,32))]
BILL=[(938,584,0,24,26),(966,584,0,23,20),(1000,583,0,19,15),(1036,581,0,15,11),(1066,579,0,10.5,8),(1086,577.5,0,6,6),(1097,576,0,2.4,4.4),(1100,575.5,0,1,3)]
CREST=[[(944,606,0,16,18),(922,616,0,28,28),(894,630,0,32,27),(862,644,0,27,21),(828,655,0,19,13),(796,662,0,10,7),(774,666,0,2.5,2.5)]]
THIGH=[(676,244,46,50,36),(662,190,56,42,29),(647,142,62,26,20),(652,113,66,15.5,14)]
SHANK=[(649,126,65,12.5,11.5),(664,90,68,12.4,11.6),(694,50,71,12,11.6),(712,24,74,14,14),(719,12,75,11.5,13)]
TOES=[[(715,14,72,12,12),(752,10.4,66,10.8,10.4),(784,10,62,7.6,7.4),(797,13,61,5,4.6),(812,1,60,1.2,1)],
      [(715,14,79,12,12),(752,10.4,92,10.8,10.4),(782,10,102,7.6,7.4),(795,13,106,5,4.6),(809,1,111,1.2,1)],
      [(719,14,79,12,12),(690,10.4,96,10.8,10.4),(668,10,110,7.6,7.4),(658,13,117,5,4.6),(647,1,125,1.2,1)],
      [(722,14,72,12,12),(696,10.4,64,10.8,10.4),(678,11,59,7,6.8),(669,12,56,4.8,4.4),(659,.6,53,1.2,1)]]
gape=lambda x:np.interp(x,[938,960,1000,1100],[577,579,579.5,575])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=388
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about 1.8 body lengths, as in the field guides
    a=(745-np.asarray(col,float))*2.4;y=np.asarray(v,float)*2.40
    return np.stack([850-a,y,WING_H+lift+.036*(y-80)-9*((y-400)/440)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(646,42),(622,48),(614,64),(612,87),(614,110),(618,132),(624,155),(629,179),(636,203),(644,229),(653,257),(665,289),(683,325),(711,345),(743,349),(769,324),(781,269)],float)   # read off the picture, inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[226,200,182,176,188]),_i([0,.12,.25,.5,1],[50,57,69,88,108])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[404,424,442,468,524,602,646,640]),_i([0,.06,.12,.25,.5,.75,1],[26,32,39,50,62,66,68])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[704,712,722,738,756]),_i([0,.06,.12,.25,.5,.75,1],[42,52,66,92,140,178,205])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.6,.75,.88,1],[32,36,34,26,19,16]))]
LEAD=([36,56,98,140,182,218],[741,744,750,758,765,769])                # leading edge under the coverts, by distance out
COVER=([36,56,90,124,155,170,190,218],[664,664,669,680,698,707,716,738]) # where the coverts end
TAIL_ROOT=(424,1);TAIL_TIP=770
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-43,5,61,138,240,311,400,460,520],[-78,-104,-106,-112,-106,-82,-50,-32,-18])   # the middle of the body that the wing wraps round, tailward
FLOOR=([280,360,440,520],[0,72,52,42])                              # how close the wing tips come to it
SEAT=(62,96,78,16)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[23,24,17,11]);FOLD_ROUND=([100,250,350,470,600],[130,124,96,62,50])
COVERT=dict(near=36,span=182,lift=(8,18),arm=26,turn=(30,82),front=([0,.15,.3,.45,.6,.75,.9,1],[104,68,36,12,-4,-8,12,60]),back=([0,.3,.7,1],[240,262,262,236]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.2)
TAIL_REST=(42,40,20);TAIL_FAN=(44,100,30);TAIL_ROUND=(70,80);TAIL_ROOF=20;TAIL_CORNER=0   # root and tip half width, feather half width; a short tail, square with softly rounded corners
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.028;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>480,.3),w.__setitem__((x>950)&(h<592),.62),w.__setitem__(h<160,.3)]
THIGH_JOINT=(664,60,190);BEAT=(34,72);ARM_ROOT=(736,22)
NECK_EASE=(18,105);THIGH_EASE=(172,46,24,14,592,30)
C=dict(back='494a50',crown='494a4e',breast='505052',belly='515153',rump='47484d',thigh='4c4c4e',bill='4b4c4f',leg='39393b',claw='29292a',white='8a8a90',
       covert='484954',flight='40414a',edge='5e5f69',tail='393a40',shoulder='494a50',lining='646569',under='5e5f65')
