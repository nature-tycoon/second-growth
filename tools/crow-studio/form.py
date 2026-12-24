# American crow: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((760,494),m.radians(32),(665,300))   # laid level, a point on the axis comes to x 848-a, h 414+d
HIP=(665.,165.)                   # where the body tips from when it feeds
NECK=(828.,455.)                  # where the head turns
EYE=(918.,570.,50.)
FACE_AT=(200,540)                  # where clay.py points its face pictures: past x 690, and up
TRUNK=[(306,190,0,9,20),(339,203,0,20,31),(387,223,0,36,46),(447,240,0,55,66),(540,259,0,92,92),(614,275,0,117,107),(702,326,0,123,113),(765,370,0,119,113),(812,404,0,113,108),(838,450,0,102,96),(856,496,0,88,82),(868,530,0,70,69),(876,558,0,44,46)]
HEAD=[((880,0,555),(84,67,65)),((850,0,522),(72,74,70)),((924,0,552),(50,45,43)),((916,0,574),(46,37,40)),((880,0,583),(48,42,37)),((908,0,517),(42,42,36)),((812,0,478),(64,66,78)),((897,0,498),(44,46,50))]
BILL=[(930,558,0,25,32),(962,556.5,0,28,26),(998,553,0,24,19.5),(1028,548.5,0,19,14),(1048,545,0,13.5,9.5),(1061,541,0,8.5,5.8),(1069,535.5,0,4.2,3),(1073,531,0,1.3,1)]
THIGH=[(676,244,46,50,36),(662,190,56,42,29),(647,142,62,26,20),(652,113,66,15.5,14)]
SHANK=[(649,126,65,12.5,11.5),(664,90,68,12.4,11.6),(694,50,71,12,11.6),(712,24,74,14,14),(719,12,75,11.5,13)]
TOES=[[(715,14,75,12,12),(765,10.4,78,10.8,10.4),(796,10,80,7.6,7.4),(807,12,80,5,4.6),(822,1,81,1.2,1)],
      [(715,14,79,12,12),(752,10.4,100,10.8,10.4),(775,10,115,7.6,7.4),(785,12,121,5,4.6),(798,1,127,1.2,1)],
      [(715,14,71,12,12),(752,10.4,54,10.8,10.4),(775,10,43,7.6,7.4),(785,12,39,5,4.6),(797,1,35,1.2,1)],
      [(722,14,75,12,12),(686,10.4,70,10.8,10.4),(662,11,68,7,6.8),(650,12,67,4.8,4.4),(637,.6,66,1.2,1)]]
gape=lambda x:np.interp(x,[930,952,993,1040,1066,1073],[543,546,549,545,536,531])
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
TAIL_ROOT=(424,1);TAIL_TIP=694
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-43,5,61,138,240,311,400,460,520],[-78,-104,-106,-112,-106,-82,-50,-32,-18])   # the middle of the body that the wing wraps round, tailward
FLOOR=([280,360,440,520],[0,72,52,42])                              # how close the wing tips come to it
SEAT=(62,96,78,16)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[23,24,17,11]);FOLD_ROUND=([100,250,350,470,600],[130,124,96,62,50])
COVERT=dict(near=36,span=182,lift=(8,18),arm=26,turn=(30,82),front=([0,.15,.3,.45,.6,.75,.9,1],[104,68,36,12,-4,-8,12,60]),back=([0,.3,.7,1],[240,262,262,236]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.2)
TAIL_REST=(42,58,24);TAIL_FAN=(44,122,34);TAIL_ROUND=(7,16);TAIL_ROOF=20;TAIL_CORNER=0   # root and tip half width, feather half width; a short tail, square with softly rounded corners
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.030;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>480,.3),w.__setitem__((x>950)&(h<592),.62),w.__setitem__(h<160,.3)]
THIGH_JOINT=(664,60,190);BEAT=(58,100);ARM_ROOT=(736,44)
NECK_EASE=(18,105);THIGH_EASE=(172,46,24,14,592,30)
C=dict(back='494a50',crown='494a4e',breast='505052',belly='515153',rump='47484d',thigh='4c4c4e',bill='4b4c4f',leg='39393b',claw='29292a',white='8a8a90',
       covert='484954',flight='40414a',edge='5e5f69',tail='393a40',shoulder='494a50',lining='646569',under='5e5f65')
