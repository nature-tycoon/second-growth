# Rufous hummingbird, both sexes on one body: every number read off the references (axis.py, trace.py). Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((760,370),m.radians(42),(690,290))   # laid level, a point on the axis comes to x 795.5-a, h 302.6+d
HIP=(662.,130.)                   # where the body tips from when it feeds
NECK=(792.,404.)                  # where the head turns
EYE=(848.,484.,62.)
FACE_AT=(180,455)                  # where clay.py points its face pictures: past x 690, and up
def _body(rows):                   # sections square to the axis: tailward, dorsal centre, half depth, half breadth
    return [(*(lambda p:(float(p[0]),float(p[2])))(FRAME.world(np.array(float(a)),np.array(float(d)),0.)),0,r,w) for a,d,r,w in rows]
TRUNK=_body([(512,82,6,12),(478,74,19,31),(440,62,31,46),(395,48,43,60),(340,26,64,77),(280,-3,92,95),(220,-28,115,107),(155,-31,121,110),(95,-32,118,108),(45,-26,113,104),(0,-17,107,94),(-40,-6,97,82),(-75,8,86,73),(-105,18,74,66)])
HEAD=[((818,0,476),(101,75,70)),((874,0,478),(58,46,40)),((840,0,424),(64,63,90)),((752,0,440),(58,68,74)),((904,0,474),(34,28,28))]
BILL=[(912,480,0,21,21),(938,481,0,15,15),(965,482,0,11,10.5),(1005,483.5,0,8.2,7.8),(1055,484,0,7,6.5),(1100,483.5,0,5.4,5),(1124,482.5,0,3,2.8),(1133,482,0,1,1)]
THIGH=[(672,176,46,44,34),(658,136,50,33,26),(648,104,52,19,16),(645,86,53,10,9.5)]
SOLE=34                            # the ground's height: the legs are far shorter than the picture's
SHANK=[(646,98,53,7.6,7.6),(649,76,54,7.2,7.2),(655,58,55,7,7),(661,46,56,7.4,7.6),(664,42,56,7,8.4)]
TOES=[[(663,41,56,6,6),(686,39.4,57,5.4,5.4),(702,39.4,58,3.9,3.9),(710,40.4,58,2.7,2.5),(719,35,58,.9,.8)],
      [(663,41,58,6,6),(683,39.4,68,5.4,5.4),(698,39.4,75,3.9,3.9),(705,40.4,78,2.7,2.5),(713,35,81,.9,.8)],
      [(663,41,54,6,6),(683,39.4,46,5.4,5.4),(698,39.4,39,3.9,3.9),(705,40.4,36,2.7,2.5),(713,35,33,.9,.8)],
      [(666,41,56,6,6),(645,39.4,56,5.2,5.2),(630,39.4,56,3.6,3.6),(622,40.4,56,2.6,2.4),(613,35,56,.9,.8)]]
gape=lambda x:np.interp(x,[905,940,1000,1133],[474,478,482,482])
# --- wings. Spread points are top.png pixels (column, distance out from the midline at row 380)
WING_H=338
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to 1.2 times the length with the bill, as in the field guides
    a=(712-np.asarray(col,float))*1.45;y=np.asarray(v,float);y=y*1.45+.38*np.maximum(0,y-70)
    return np.stack([782-a,y,WING_H+lift+.03*(y-80)-8*((y-300)/330)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(592,58),(584,78),(580,97),(577,117),(573,137),(568,158),(562,180),(556,203),(551,226),(546,248),(541,270),(536,290),(531,309),(527,328),(526,345),(532,357),(550,340)],float)   # read off the picture, inner to outer
FEATHER_ID=.4
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[168,158,150,140,138]),_i([0,.12,.25,.5,1],[64,68,75,91,108])],                    # folded root (a, turn from the spine)
 np.c_[np.array([255,285,310,335,360,382,402,420,437,452,466,479,490,499,506,511,508.]),np.array([50,56,62,68,74,79,83,86,88,90,92,93,94,95,96,97,98.])],  # folded tip
 np.c_[_i([0,.3,.55,.8,1],[650,656,662,668,673]),_i([0,.3,.55,.8,1],[56,96,134,166,190])],                     # spread root
 _tips,                                                                                         # spread tip
 _i([0,.12,.6,.85,1],[15,20,20,17,14]))]
LEAD=([24,46,73,110,150,190,215],[706,709,712,700,687,666,652])         # leading edge under the coverts, by distance out
COVER=([24,46,60,80,110,140,170,195,215],[634,628,626,628,634,640,648,650,642]) # where the coverts end
TAIL_ROOT=(398,60);TAIL_TIP=622;TAIL_COCK=11
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-50,0,40,90,150,220,280,340,400,450,540],[-14,-24,-26,-34,-32,-28,-6,16,26,30,34])   # the middle of the body that the wing wraps round, tailward
FLOOR=([280,360,440,520],[0,62,46,36])                              # how close the wing tips come to it
SEAT=(70,92,82,12)               # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[30,28,19,11]);FOLD_ROUND=([100,250,350,470,600],[116,104,78,54,44])
COVERT=dict(near=24,span=191,lift=(6,12),arm=13,turn=(38,74),front=([0,.15,.3,.5,.7,.85,1],[92,62,42,30,34,52,92]),back=([0,.3,.7,1],[206,230,226,194]),off=([0,.12,.6,1],[2.5,9,12,11]),far=2.0)
TAIL_REST=(24,21,14);TAIL_FAN=(28,96,22);TAIL_ROUND=(70,60);TAIL_POINT=.22;TAIL_ROOF=14;TAIL_CORNER=0   # root and tip half width, feather half width; pointed feathers, the middle pair longest
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1200,2400,6400);K=.0105;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>410,.3),w.__setitem__((x>930)&(h>455),.62),w.__setitem__((h<100)&(Y>34),.3)]
THIGH_JOINT=(656,50,140);BEAT=(24,52);ARM_ROOT=(698,22)
NECK_EASE=(40,130);THIGH_EASE=(150,46,20,14,588,30)
C=dict(back='b5622f',crown='9a6a38',breast='ece4d8',flank='c27a42',gorget='d8431f',thigh='c98a56',bill='2c2927',leg='4a4340',claw='2a2624',white='ece6da',green='5f7a4c',throat='e6dfd0',
       covert='8a6240',flight='5e5048',edge='85766a',outer='4c423c',tail='a8582c',shoulder='b5622f',lining='b98a62',under='8d7d70')
