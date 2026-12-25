# Canada goose: every number read off the references. Units are side.png pixels, h = 668 - row, y the bird's left.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,304),m.radians(12),(690,260))   # laid level, a point on the axis comes to x 807-a, h 280+d
HIP=(668.,190.)                   # where the body tips from
NECK=(806.,278.)                  # where the neck leaves the shoulders
# the neck's own middle line, shoulders to skull: the skin is numbered along it, and canada_goose.js bends it (rig.sneck, the same points)
NECK_LINE=[(806,278),(822,312),(838,350),(849,390),(847,430),(841,465),(836,498),(836,535),(842,565),(858,592)]
SKULL=lambda x,h:(h>598)|((x>868)&(h>572))
NECK_FROM=lambda x,h:S((x-766)/46)                              # the back stays with the body: carried along by the neck, it rose into a hump in flight
EYE=(891.,628.,27.)
FACE_AT=(205,612)
TRUNK=[(372,216,0,7,18),(396,221,0,17,32),(440,231,0,29,48),(505,246,0,50,68),(580,262,0,76,86),(660,279,0,93,97),(735,293,0,97,99),(800,306,0,90,91),(846,340,0,73,73),
       (857,384,0,51,52),(852,420,0,38,38),(843,456,0,31,31),(837,490,0,28.5,28.5),(834,520,0,28,28),(836,550,0,28.5,28.5),(845,580,0,31,31)]
HEAD=[((880,0,618),(52,34,30)),((860,0,604),(44,38,30)),((886,0,600),(38,23,28)),((910,0,614),(24,20,19))]
BILL=[(908,603,0,20,18),(924,600,0,19.5,16),(942,595.5,0,14.5,13.5),(958,591,0,10.2,12.5),(972,587.5,0,7,11.5),(980,586,0,5,8.5),(986,584.5,0,1.6,3)]
THIGH=[(676,208,46,40,36),(664,168,51,29,26),(655,143,55,17,16),(649,126,56,11.8,11)]
SHANK=[(648,134,56,12,11),(650,100,57,10.8,9.8),(652,66,57,10,9),(655,34,58,12,11.5),(658,13,58,9,12)]
_foot=lambda rows:[(x-17,h,y-15,a,b) for x,h,y,a,b in rows]
TOES=[_foot(r) for r in [[(674,12,73,8.6,8.6),(718,8,74,7.4,7.4),(754,8,75,5.4,5.2),(766,9,75,3.8,3.4),(780,1,76,1,1)],
      [(674,12,77,8.6,8.6),(710,8,96,7.4,7.4),(738,8,111,5.4,5.2),(748,9,116,3.8,3.4),(760,1,122,1,1)],
      [(674,12,69,8.6,8.6),(712,8,53,7.4,7.4),(740,8,42,5.4,5.2),(751,9,38,3.8,3.4),(763,1,33,1,1)],
      [(680,13,73,7.4,7.4),(656,9,71,5.6,5.2),(642,8,70,3.8,3.6),(636,7,69,2.6,2.4),(627,1,69,1,1)]]]
WEB=[_foot(r) for r in [[(680,8,75,4,8),(718,6.5,85,2.6,18),(750,5.5,93,2,23),(757,5,94,1,20)],[(680,8,71,4,8),(720,6.5,64,2.6,16),(752,5.5,58,2,20),(759,5,57,1,17)]]]
gape=lambda x:np.interp(x,[912,940,965,986],[593,589.5,585.5,583])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 378)
WING_H=338
def open_wing(col,v,lift=0):
    # level frame, matched to it at the tail tip and the breast. The picture's wings are short: drawn out to a goose's own span, 1.65 of its length
    v=np.asarray(v,float);c=np.asarray(col,float);y=v*1.95
    return np.stack([324+(c-403)*1.51+0*y,y+0*c,WING_H+lift+.036*(y-80)-9*((y-400)/440)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(537,62),(540,80),(543,98),(549,118),(555,138),(563,158),(571,178),(579,198),(584,218),(588,238),(593,258),(599,278),(607,298),(617,318),(632,336),(652,349),(674,346)],float)   # read off the picture, inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[182,162,148,146,160]),_i([0,.12,.25,.5,1],[36,44,56,70,82])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[336,352,368,380,398,428,460,455]),_i([0,.06,.12,.25,.5,.75,1],[22,27,33,45,54,44,36])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[668,678,690,692,690]),_i([0,.12,.25,.5,.75,1],[46,70,104,160,208,246])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.5,.6,.75,.88,1],[29,28,29,29,26,22,17]))]
FINGERS=(.70,.66,.66)             # the outer feathers part a little at the tip
LEAD=([30,56,70,98,126,154,168,196,224,250,285],[712,705,700,696,703,715,717,713,708,702,690])   # leading edge under the coverts, by distance out
COVER=([30,60,100,150,200,240,285],[602,594,596,614,641,667,686])       # where the coverts end
FEATHER_ID=.4
TAIL_ROOT=(368,4);TAIL_TIP=483
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
_t=np.array([(x-800,h-304) for x,h,*_ in TRUNK[:9]][::-1],float)       # the middle of the body that the wing wraps round: the trunk's own
CENTRE=(-(_t[:,0]*FRAME.c+_t[:,1]*FRAME.s),-_t[:,0]*FRAME.s+_t[:,1]*FRAME.c)
FLOOR=([270,340,410,470],[0,62,52,44])                                  # how close the wing tips come to it
SEAT=(60,96,64,16)
FOLD_WIDE=([0,3,8,16],[28,26,18,11]);FOLD_ROUND=([100,250,350,470],[104,90,70,54])
COVERT=dict(near=30,span=255,lift=(7,15),arm=26,turn=(24,56),front=([0,.15,.3,.45,.6,.75,.9,1],[66,38,16,0,-8,-6,14,52]),back=([0,.3,.7,1],[224,232,204,154]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.0)
FAR_SINK=14                       # the far level's simpler back lies lower than the master's: feather roots stood over it on the downbeat
TAIL_REST=(30,40,20);TAIL_FAN=(44,82,29);TAIL_ROUND=(18,30);TAIL_ROOF=12;TAIL_CORNER=0
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.052;X0=690
KEEP=lambda w,x,Y,h:[w.__setitem__(h>405,.3),w.__setitem__((x>915)&(h>570),.62),w.__setitem__(h<140,.3)]
THIGH_JOINT=(660,58,166);BEAT=(34,72);ARM_ROOT=(690,14)
NECK_EASE=(20,115);THIGH_EASE=(156,36,22,16,590,28)
C=dict(back='6f6256',breast='c0b6a7',flank='8d7f70',belly='d9d5cb',vent='e0ddd5',neck='1c1b1d',cheek='e3dfd5',bill='262527',leg='2f2d2d',claw='191819',white='e3dfd5',
       covert='74685c',flight='453c35',edge='6d6156',tail='201e1f',shoulder='6f6256',lining='7a6f63',under='5f564d',outer='2f2925')
