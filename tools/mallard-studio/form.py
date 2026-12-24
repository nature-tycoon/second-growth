# Mallard: every number read off the references. Units are side.png pixels, h = 668 - row. Hen and drake share this one body.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,310),m.radians(10),(700,235))   # laid level, a point on the axis comes to x 811-a, h 291+d
HIP=(672.,122.)                   # where the body tips from when it feeds
NECK=(862.,360.)                  # where the neck bends
EYE=(928.,556.,40.)
FACE_AT=(255,525)
TRUNK=[(330,198,0,8,22),(352,204,0,22,42),(390,212,0,33,64),(440,218,0,50,88),(510,226,0,78,112),(590,235,0,107,130),(680,241,0,119,138),(760,248,0,115,132),(822,266,0,103,114),(866,304,0,86,94),(878,352,0,69,72),(872,394,0,48,50),(864,424,0,42,43),(859,456,0,39.5,40),(857,490,0,42,42)]
HEAD=[((893,0,531),(74,57,48)),((931,0,522),(38,38,37)),((862,0,506),(48,48,46)),((904,0,507),(42,32,41))]
BILL=[(948,517,0,25,24),(972,514,0,24,22),(995,503,0,18.5,22),(1018,494,0,13,24),(1038,488,0,9.5,25.5),(1052,485.5,0,7,21.5),(1061,484,0,4,13),(1066,483,0,1.2,4)]
THIGH=[(690,176,58,48,36),(679,140,64,30,25),(671,110,69,15.5,14),(669,97,69,11.5,10.8)]
SHANK=[(669,106,69,11,10),(668,66,70,9.6,8.4),(672,30,72,11,10),(676,12,73,9,11.5)]
TOES=[[(674,12,73,8.6,8.6),(718,8,74,7.4,7.4),(754,8,75,5.4,5.2),(766,9,75,3.8,3.4),(780,1,76,1,1)],
      [(674,12,77,8.6,8.6),(710,8,96,7.4,7.4),(738,8,111,5.4,5.2),(748,9,116,3.8,3.4),(760,1,122,1,1)],
      [(674,12,69,8.6,8.6),(712,8,53,7.4,7.4),(740,8,42,5.4,5.2),(751,9,38,3.8,3.4),(763,1,33,1,1)],
      [(680,13,73,7.4,7.4),(656,9,71,5.6,5.2),(642,8,70,3.8,3.6),(636,7,69,2.6,2.4),(627,1,69,1,1)]]
WEB=[[(680,8,75,4,8),(718,6.5,85,2.6,18),(750,5.5,93,2,23),(757,5,94,1,20)],[(680,8,71,4,8),(720,6.5,64,2.6,16),(752,5.5,58,2,20),(759,5,57,1,17)]]   # between the front toes
gape=lambda x:np.interp(x,[957,975,1000,1040,1062],[499,493,488,484,482])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=342
def open_wing(col,v,lift=0):
    # level frame. The picture sweeps the wings forward; a mallard holds them nearly straight out, so they are turned back
    v=np.asarray(v,float);c=np.asarray(col,float)-.30*np.maximum(v-60,0);y=v*1.95
    return np.stack([291+(c-473)*2.09+0*y,y+0*c,WING_H+lift+.036*(y-80)-9*((y-400)/440)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(568,60),(580,78),(595,97),(601,115),(610,134),(619,152),(628,170),(637,190),(646,211),(650,232),(656,255),(667,278),(682,303),(699,326),(722,346),(754,362),(790,369)],float)   # read off the picture, inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[190,168,152,150,166]),_i([0,.12,.25,.5,1],[36,44,56,70,82])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[356,374,392,402,412,438,466,460]),_i([0,.06,.12,.25,.5,.75,1],[22,27,33,45,56,48,40])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[690,705,725,748,768]),_i([0,.12,.25,.5,.75,1],[46,72,110,180,212,238])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.5,.6,.75,.88,1],[27,26,27,28,25,19,14]))]
LEAD=([30,60,110,180,215,250],[722,723,733,751,762,776])                # leading edge under the coverts, by distance out
COVER=([30,60,100,145,190,215,250],[640,648,657,677,700,718,752])       # where the coverts end
FEATHER_ID=True
TAIL_ROOT=(388,-22);TAIL_TIP=524
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
_t=np.array([(x-800,h-310) for x,h,*_ in TRUNK[:9]][::-1],float)       # the middle of the body that the wing wraps round: the trunk's own
CENTRE=(-(_t[:,0]*FRAME.c+_t[:,1]*FRAME.s),-_t[:,0]*FRAME.s+_t[:,1]*FRAME.c)
FLOOR=([280,350,420,480],[0,74,64,56])                                  # how close the wing tips come to it
SEAT=(62,96,78,16)
FOLD_WIDE=([0,3,8,16],[28,26,18,11]);FOLD_ROUND=([100,250,350,470],[132,116,84,60])
COVERT=dict(near=30,span=220,lift=(7,15),arm=26,turn=(24,56),front=([0,.15,.3,.45,.6,.75,.9,1],[70,40,16,0,-8,-6,14,52]),back=([0,.3,.7,1],[232,240,212,160]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.2)
TAIL_COCK=8;TAIL_REST=(34,56,22);TAIL_FAN=(40,104,28);TAIL_ROUND=(34,40);TAIL_ROOF=16;TAIL_CORNER=0
CURL=[(424,2,6),(446,-3,-7)]      # the drake's two black curled feathers: where each leaves the rump (a, d, y); the hen's model leaves them out
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1500,3100,7600);K=.028;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>420,.3),w.__setitem__((x>965)&(h>470),.62),w.__setitem__(h<120,.3)]
THIGH_JOINT=(670,69,160);BEAT=(34,72);ARM_ROOT=(700,11)
NECK_EASE=(25,150);THIGH_EASE=(134,36,24,16,606,28)
C=dict(back='8a7355',crown='6d5a44',breast='8d7252',belly='96805f',rump='7a654b',thigh='96805f',bill='b9a13f',leg='c4702e',claw='4a3524',white='e4e0d4',
       covert='7d6c58',flight='6d6054',edge='a89273',tail='8f7d63',shoulder='826c50',lining='d0cbc0',under='a8a49c')
