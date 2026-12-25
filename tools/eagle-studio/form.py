# Bald eagle: every number read off the references. Units are side.png pixels, h = 668 - row; about 10 to the centimetre.
import numpy as np, math as m
from bird import *
FRAME=Frame((765,350),m.radians(36),(700,300))                     # laid level, a point on the axis comes to x 782-a, h 302+d
A=lambda a,d:(765-a*FRAME.c-d*FRAME.s,350-a*FRAME.s+d*FRAME.c)     # a point on the body's axis (tailward, toward the back) in the side view
HIP=(695.,200.)                   # where the body tips from when it feeds
NECK=(856.,480.)                  # where the head turns
EYE=(926.5,562.,50.)
FACE_AT=(226,540)                 # where clay.py points its face pictures: past x 690, and up
TRUNK=[A(a,d)+(0,hd,hb) for a,d,hd,hb in [(384,38,8,24),(350,38,21,38),(300,34,45,57),(230,24,79,80),(160,13,100,101),(80,9,109,110),(0,5,109,111),(-60,8,103,104),(-110,21,94,88),(-150,44,85,80),(-185,66,71,72)]]
HEAD=[((888,0,542),(77,58,56)),((880,0,472),(40,60,52)),((864,0,526),(59,62,60)),((930,0,548),(46,38,47)),((884,0,508),(53,58,50)),((853,0,490),(61,72,68)),((952,0,544),(29,29,31)),((914,0,503),(40,29,34))]   # the last fills the chin, sloping back to the throat
BILL=[(948,546,0,28,28),(968,546,0,28,23.5),(983,543.5,0,28,20),(997,538,0,24.5,16),(1008,529,0,16.5,11.2),(1013,517,0,10,7.6),(1011.5,505,0,6.4,5.4),(1007,493,0,2.8,2.6)]
THIGH=[(698,268,46,74,46),(690,214,49,68,44),(680,164,51,61,41),(674,122,53,54,36),(677,94,53,42,28),(685,78,52,24,19),(689,70,51,14,14)]
SHANK=[(688,94,51,14,13.6),(697,62,50,14.6,14),(706,38,48,15.6,15),(711,24,47,18,18),(714,14,47,15,17)]
TOES=[[(711,16,47,16,16),(754,14.5,50,14.5,14),(786,16.5,52,12.6,11.5),(803,22,53,8.8,7.6),(822,1.5,54,1.3,1.1)],
      [(711,16,52,16,16),(740,14.5,75,14.5,14),(761,16.5,90,12.6,11.5),(772,22,98,8.8,7.6),(786,1.5,108,1.3,1.1)],
      [(711,16,42,16,16),(742,14.5,26,14.5,14),(764,16.5,14,12.6,11.5),(776,22,8,8.8,7.6),(790,1.5,1,1.3,1.1)],
      [(719,16,47,16,16),(683,14.5,43,14.5,14),(660,17.5,41,12.6,11),(645,23,40,9.2,8),(629,1.5,39,1.3,1.1)]]
gape=lambda x:np.interp(x,[921,942,960,983,1003],[533.5,536,534,526,519])
# --- wings. Spread points: tailward from the leading edge at the shoulder, and out from the midline. Read off flight.png, the
# span widened a tenth to a real eagle's 2.3 body lengths (the picture drew it short)
WING_H=388;SHOULDER=845
def open_wing(c,v,lift=0):
    c=np.asarray(c,float);y=np.asarray(v,float)
    return np.stack([SHOULDER-c,y,WING_H+lift+.045*(y-80)-10*((y-450)/450)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(339,100),(343,145),(349,195),(352,248),(354,300),(353,352),(350,405),(346,458),(340,518),(334,590),(326,662),(313,745),(296,858),(256,942),(197,990),(127,1001),(55,924)],float)   # inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[196,180,164,158,170]),_i([0,.12,.25,.5,1],[46,54,66,86,106])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[334,350,364,386,424,466,494,488]),_i([0,.06,.12,.25,.5,.75,1],[20,24,28,36,46,50,50])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[140,132,112,74,38]),_i([0,.06,.12,.25,.5,.75,1],[52,76,108,178,326,462,560])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.55,.75,.88,1],[48,51,51,43,33,26]))]
FINGERS=(.62,.52,.48)             # slotted wingtips, longer than the hawk's (parts.py)
LEAD=([36,110,240,304,414,496,543,606],[2,0,12,15,4,-2,0,14])           # leading edge under the coverts, by distance out
COVER=([36,110,240,330,430,500,560,606],[236,240,230,210,186,164,138,104])   # where the coverts end
TAIL_ROOT=(356,42);TAIL_TIP=562
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-150,-110,-60,0,80,160,230,300,380,460,560],[34,18,4,0,4,12,24,34,40,44,46])   # the middle of the body that the wing wraps round, tailward
FLOOR=([260,340,420,520],[0,60,54,50])                              # how close the wing tips come to it
SEAT=(60,100,58,16)               # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FAR_SINK=12                        # the far level's simpler back lies lower than the master's: seat its wings that much deeper, or a ledge stands over it on the downbeat
FOLD_WIDE=([0,3,8,16],[26,27,20,13]);FOLD_ROUND=([100,250,350,470,600],[122,98,74,58,48])
COVERT=dict(near=36,span=570,lift=(9,22),arm=32,turn=(24,90),front=([0,.15,.3,.45,.6,.75,.9,1],[20,-28,-66,-92,-100,-90,-52,0]),back=([0,.3,.7,1],[226,256,256,214]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=1.8)
TAIL_REST=(36,46,26);TAIL_FAN=(42,112,38);TAIL_ROUND=(12,40);TAIL_ROOF=16;TAIL_CORNER=0   # a medium tail, fanned to a blunt wedge when it soars
FEATHER_ID=.4                     # each flight feather carries its number (eagle.js)
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.0525;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>490,.3),w.__setitem__((x>962)&(h>492),.62),w.__setitem__(h<140,.3)]
THIGH_JOINT=(690,48,215);BEAT=(34,96);ARM_ROOT=(100,24)
NECK_EASE=(20,115);THIGH_EASE=(212,60,26,16,594,30)
C=dict(back='51453e',head='dedad1',breast='4d413a',belly='4a3f38',thigh='4a3f38',bill='d9a531',leg='cf9f38',claw='262422',white='dedad1',
       covert='54473f',flight='453a34',edge='6b5d52',tail='dcd8cf',shoulder='51453e',lining='4b403a',under='7d736b')
HOOD=([760,789,811,834,854,890,912],[501,484,468,456,444,419,411])   # the white head's edge, by x, half way down its points
