# Red-tailed hawk: every number read off the references. Units are side.png pixels, h = 668 - row; about 17 to the centimetre.
import numpy as np, math as m
from bird import *
FRAME=Frame((777,366),m.radians(36),(700,300))                     # laid level, a point on the axis comes to x 801-a, h 308+d
A=lambda a,d:(777-a*FRAME.c-d*FRAME.s,366-a*FRAME.s+d*FRAME.c)     # a point on the body's axis (tailward, toward the back) in the side view
HIP=(705.,205.)                   # where the body tips from when it feeds
NECK=(866.,492.)                  # where the head turns
EYE=(926.,570.,54.)
FACE_AT=(226,552)                 # where clay.py points its face pictures: past x 690, and up
TRUNK=[A(a,d)+(0,hd,hb) for a,d,hd,hb in [(384,34,8,24),(350,34,21,38),(300,32,46,57),(230,24,78,80),(160,12,102,98),(80,7,113,106),(0,8,113,108),(-60,13,107,100),(-110,20,99,89),(-150,30,88,78),(-185,44,64,64)]]
HEAD=[((894,0,560),(76,60,55)),((866,0,546),(70,62,62)),((930,0,556),(46,43,43)),((892,0,522),(58,52,48)),((850,0,505),(66,70,68)),((950,0,554),(30,27,28))]
BILL=[(950,557,0,27,29),(968,556.5,0,21.5,21),(982,554,0,18.5,15.5),(993,548,0,15.5,11.5),(1002,540,0,11.5,8),(1007,531,0,7.2,5.4),(1009,523,0,3.8,3),(1008.5,517,0,1.1,1)]
THIGH=[(724,268,52,74,46),(714,214,62,65,41),(706,164,67,50,35),(708,122,70,32,26),(712,102,71,19,17),(713,92,71,14,13)]
SHANK=[(709,112,71,13.5,13),(724,78,73,13,12.4),(741,42,75,13.4,13),(749,24,76,16,16),(754,13,76,13,15)]
TOES=[[(752,15,76,14,14),(794,13,79,13,12.4),(825,15,81,11,10),(841,20,82,7.6,6.6),(859,1.5,83,1.2,1)],
      [(752,15,81,14,14),(780,13,103,13,12.4),(800,15,117,11,10),(811,20,125,7.6,6.6),(824,1.5,134,1.2,1)],
      [(752,15,71,14,14),(782,13,56,13,12.4),(803,15,45,11,10),(815,20,39,7.6,6.6),(828,1.5,32,1.2,1)],
      [(760,15,76,14,14),(724,13,72,13,12.4),(702,16,70,11,9.6),(687,21,69,8,7),(671,1.5,68,1.2,1)]]
gape=lambda x:np.interp(x,[930,952,975,990,1004],[541,541,543,539,527])
# --- wings. Spread points: tailward from the leading edge at the shoulder, and out from the midline. Read off flight.png, the
# span widened a fifth to a real red-tail's (the picture drew it short)
WING_H=398;SHOULDER=872
def open_wing(c,v,lift=0):
    c=np.asarray(c,float);y=np.asarray(v,float)
    return np.stack([SHOULDER-c,y,WING_H+lift+.05*(y-80)-10*((y-450)/450)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(300,88),(326,142),(338,206),(342,266),(343,326),(340,390),(334,454),(324,514),(312,568),(302,620),(288,700),(256,777),(224,837),(178,884),(130,894),(84,862),(36,784)],float)   # inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[196,180,164,158,170]),_i([0,.12,.25,.5,1],[46,54,66,86,106])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[344,362,378,400,440,484,512,504]),_i([0,.06,.12,.25,.5,.75,1],[20,24,28,36,46,50,50])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[132,126,108,72,36]),_i([0,.06,.12,.25,.5,.75,1],[50,72,100,160,292,412,500])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.55,.75,.88,1],[38,41,42,37,30,24]))]
FINGERS=(.68,.55,.5)              # slotted wingtips (parts.py)
LEAD=([36,90,180,300,400,480,540],[8,6,0,-10,-14,-4,12])                # leading edge under the coverts, by distance out
COVER=([36,90,180,300,400,480,540],[196,200,196,176,146,108,64])        # where the coverts end
TAIL_ROOT=(356,38);TAIL_TIP=575
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-150,-110,-60,0,80,160,230,300,380,460,560],[30,18,8,2,3,12,24,32,36,38,38])   # the middle of the body that the wing wraps round, tailward
FLOOR=([260,340,420,520],[0,60,54,50])                              # how close the wing tips come to it
SEAT=(60,100,58,16)               # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[26,27,20,13]);FOLD_ROUND=([100,250,350,470,600],[122,98,74,58,48])
COVERT=dict(near=36,span=504,lift=(9,22),arm=32,turn=(24,90),front=([0,.15,.3,.45,.6,.75,.9,1],[20,-28,-66,-92,-100,-90,-52,0]),back=([0,.3,.7,1],[226,256,256,214]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=1.8)
TAIL_REST=(36,46,26);TAIL_FAN=(42,108,36);TAIL_ROUND=(10,34);TAIL_ROOF=16;TAIL_CORNER=0   # a short broad tail, fanned round when it soars
FEATHER_ID=.4                     # each flight feather carries its number (hawk.js)
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.0385;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>500,.3),w.__setitem__((x>962)&(h>505),.62),w.__setitem__(h<160,.3)]
THIGH_JOINT=(708,68,215);BEAT=(34,96);ARM_ROOT=(100,24)
NECK_EASE=(20,115);THIGH_EASE=(212,60,26,16,600,40)
C=dict(back='6b5748',crown='7b6350',face='846b56',nape='876c56',throat='cfc3b0',breast='ddd3c1',belly='d8ccb8',rump='6f5a4a',thigh='c6b096',bill='565a5f',cere='c2a654',leg='bfa150',claw='292724',white='d8cdbb',
       covert='69554a',flight='55453a',edge='85705f',tail='7c4633',shoulder='6b5748',lining='d8c7ac',under='d8d3c9')
