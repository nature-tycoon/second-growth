# Steller's jay: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((830,420),m.radians(28),(690,268))
HIP=(690.,140.)                   # where the body tips from when it feeds
NECK=(828.,402.)                  # where the head turns
EYE=(916.,503.,58.)
TRUNK=[(404,186,0,10,22),(430,193,0,22,34),(460,201,0,34,46),(507,220,0,52,64),(572,240,0,82,88),(640,260,0,105,109),(706,284,0,113,120),(764,312,0,114,123),(808,346,0,111,119),(844,390,0,101,107),(862,440,0,84,91),(872,482,0,70,72),(878,510,0,46,48)]
HEAD=[((892,0,503),(76,64,56)),((866,0,474),(64,76,60)),((932,0,499),(48,42,40)),((926,0,520),(42,34,38)),((904,0,540),(44,36,40)),((918,0,470),(38,40,34))]
# The crest: three lobes of feathers, each growing out of the crown and lying against the next, fused into the one skin
CREST=[[(900,486,0,52,46),(890,522,0,62,50),(874,554,0,56,43),(858,584,0,45,34),(843,611,0,33,25),(829,635,0,21,16),(817,654,0,11,9),(808,668,0,3.5,3.5)],
       [(866,536,0,50,42),(844,564,0,37,31),(824,589,0,24,20),(806,609,0,12,11),(795,621,0,3.5,3.5)],
       [(852,514,0,46,46),(832,536,0,31,31),(812,556,0,17,17),(796,569,0,4.5,5)]]
BILL=[(944,487,0,22,27),(972,486.5,0,20.5,21),(1000,484,0,17.5,15),(1024,480,0,13.5,10.5),(1042,476,0,9.5,7),(1054,473,0,5.6,4.2),(1062,471,0,2.4,2),(1066,470,0,1,1)]
THIGH=[(706,216,50,50,34),(688,172,58,36,26),(674,147,64,20,17),(669,133,67,11.5,10.5)]
SHANK=[(675,148,66,8,8),(684,98,71,8.6,8.6),(722,46,79,8.6,8.6),(739,20,83,10,10.5),(746,9,84,8.5,10.5)]
TOES=[[(742,11,85,8.6,8.6),(790,7.6,87,8,8),(826,7.6,88,5.6,5.6),(841,9,88,3.8,3.4),(860,1,89,1,1)],
      [(742,11,89,8.6,8.6),(776,7.6,109,8,8),(801,7.6,124,5.6,5.6),(813,9,130,3.8,3.4),(827,1,137,1,1)],
      [(742,11,81,8.6,8.6),(777,7.6,65,8,8),(804,7.6,54,5.6,5.6),(816,9,49,3.8,3.4),(831,1,44,1,1)],
      [(747,11,84,8.6,8.6),(712,7.6,81,8,8),(688,8.4,79,5.2,5),(676,8.8,78,3.6,3.2),(660,.5,77,1,1)]]
gape=lambda x:np.interp(x,[936,960,993,1030,1066],[477,479,481,476.5,470])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=352
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about 1.4 body lengths, as in the field guides
    a=(825-np.asarray(col,float))*1.48;y=np.asarray(v,float)*1.80
    return np.stack([862-a,y,WING_H+lift+.045*(y-80)-8*((y-300)/320)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(655,58),(616,62),(594,80),(586,102),(586,118),(588,140),(597,167),(607,190),(616,208),(624,228),(633,250),(641,280),(657,308),(690,334),(728,347),(770,338),(812,280)],float)   # read off the picture, inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[196,168,150,150,166]),_i([0,.12,.25,.5,1],[48,56,68,83,99])],                      # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[330,356,372,390,416,446,472,466]),_i([0,.06,.12,.25,.5,1],[32,40,48,63,82,93])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[766,775,792,808,820]),_i([0,.06,.12,.25,.5,.75,1],[50,64,80,106,160,196,230])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.7,.88,1],[22,26,24,20,15]))]
LEAD=([36,70,130,170,200,250],[808,816,824,823,821,818])               # leading edge under the coverts, by distance out
COVER=([36,65,120,150,170,200,222,250],[694,686,688,710,732,755,782,804]) # where the coverts end
TAIL_ROOT=(430,3);TAIL_TIP=716
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-38,2,54,109,173,243,312,379,460],[-8,-33,-55,-64,-62,-52,-38,-25,-18])   # the middle of the body that the wing wraps round, tailward
FLOOR=([240,320,390,470],[0,62,47,35])                              # how close the wing tips come to it
SEAT=(64,86,80,14)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[24,22,13,8]);FOLD_ROUND=([100,250,350,470],[122,106,72,42])
COVERT=dict(near=36,span=214,lift=(7,15),arm=20,turn=(34,70),front=([0,.15,.3,.45,.6,.75,.9,1],[104,70,42,22,10,8,26,66]),back=([0,.3,.7,1],[214,228,218,190]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.4)
TAIL_REST=(28,48,20);TAIL_FAN=(34,112,28);TAIL_ROUND=(16,34);TAIL_ROOF=20;TAIL_CORNER=0   # root and tip half width, feather half width; a long rounded tail
# --- the levels (reduce.py). K: how large the bird is drawn, about a fifth longer than a robin
CAPS=(1700,3200,7600);K=.0235;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>430,.3),w.__setitem__((h>560)&(x<900),.6),w.__setitem__((x>955)&(h<520),.62),w.__setitem__(h<150,.3)]
THIGH_JOINT=(690,60,178);BEAT=(36,90);ARM_ROOT=(800,26)
NECK_EASE=(18,105);THIGH_EASE=(178,60,30,22,630,36)
C=dict(back='4a4543',crown='3e3b3a',breast='4b5362',belly='52667c',rump='4b617f',thigh='3c4550',bill='4b4d52',leg='353334',claw='232123',white='b4c9e4',
       covert='435874',flight='41567a',edge='57709a',outer='4a4c54',tail='405678',shoulder='474241',lining='7b818c',under='727b8a')
