# Wood duck: every number read off the references. Units are side.png pixels, h = 668 - row. Hen and drake share this one body.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,314),m.radians(12),(690,240))   # laid level, a point on the axis comes to x 813-a, h 289+d
HIP=(664.,128.)                   # where the body tips from when it feeds
NECK=(866.,385.)                  # where the neck bends
EYE=(923.,542.,47.)
FACE_AT=(215,515)
TRUNK=[(348,204,0,10,22),(384,209,0,30,42),(430,218,0,56,66),(500,228,0,84,92),(580,238,0,107,114),(660,247,0,123,126),(740,255,0,130,127),(815,272,0,113,117),(862,303,0,97,100),(880,346,0,82,79),(876,389,0,61,60),(868,426,0,49,49),(865,460,0,46,46),(868,495,0,46,46)]
HEAD=[((903,0,541),(83,55,54)),((912,0,506),(60,56,42)),((866,0,515),(50,52,56))]
CREST=[[(890,543,0,50,48),(842,526,0,48,46),(813,496,0,35,35),(796,468,0,24,24),(779,444,0,14.5,14.5),(765,427,0,8,9),(753,415,0,2,3)]]   # the drake's: the hen's rig draws its tip in
CREST_AT=lambda x,h:S((816-x)/14)*S((h-max(450-.75*(816-x),400))/8)   # all of it goes with the head, none of the nape below it or the back
BILL=[(955,500,0,24,25),(975,494,0,24,23),(995,489,0,21.5,20),(1015,479,0,15.5,18),(1032,470,0,10.5,17.5),(1046,464,0,8,15.5),(1055,460,0,5.5,10),(1059,457,0,1.5,4)]
THIGH=[(688,180,54,46,36),(674,146,60,29,25),(664,117,64,15.5,14),(661,104,65,11.5,10.8)]
SHANK=[(661,112,65,11,10),(664,70,66,9.4,8.4),(674,30,68,11,10),(680,12,69,9,11.5)]
TOES=[[(678,12,69,8.6,8.6),(724,8,70,7.4,7.4),(764,8,71,5.4,5.2),(777,9,71,3.8,3.4),(792,1,72,1,1)],
      [(678,12,73,8.6,8.6),(716,8,92,7.4,7.4),(746,8,108,5.4,5.2),(757,9,113,3.8,3.4),(770,1,119,1,1)],
      [(678,12,65,8.6,8.6),(718,8,49,7.4,7.4),(748,8,38,5.4,5.2),(760,9,34,3.8,3.4),(773,1,29,1,1)],
      [(684,13,69,7.4,7.4),(660,9,67,5.6,5.2),(646,8,66,3.8,3.6),(640,7,65,2.6,2.4),(631,1,65,1,1)]]
WEB=[[(684,8,71,4,8),(724,6.5,81,2.6,18),(758,5.5,89,2,24),(766,5,90,1,21)],[(684,8,67,4,8),(726,6.5,60,2.6,16),(760,5.5,54,2,21),(768,5,53,1,18)]]   # between the front toes
gape=lambda x:np.interp(x,[961,985,1010,1040,1058],[488,477,471,465,460])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=342
def open_wing(col,v,lift=0):                     # level frame
    v=np.asarray(v,float);c=np.asarray(col,float);y=v*1.7
    return np.stack([812+(c-722)*1.6+0*y,y+0*c,WING_H+lift+.036*(y-80)-9*((y-330)/360)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(560,56),(568,78),(570,95),(573,115),(578,133),(582,148),(587,163),(595,178),(603,194),(601,217),(605,241),(609,266),(617,293),(628,317),(642,337),(661,349),(685,349)],float)   # read off the picture, inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[190,168,152,150,166]),_i([0,.12,.25,.5,1],[36,44,56,70,82])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[356,374,392,402,412,438,466,460]),_i([0,.06,.12,.25,.5,.75,1],[22,27,33,45,56,48,40])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[696,706,714,720,716]),_i([0,.12,.25,.5,.75,1],[46,68,100,160,190,215])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.5,.6,.75,.88,1],[25,24,24,25,23,18,14]))]
LEAD=([30,60,110,165,200,235],[716,718,724,733,731,722])                # leading edge under the coverts, by distance out
COVER=([30,60,100,145,175,205,235],[612,617,622,635,658,670,690])       # where the coverts end
FEATHER_ID=.4
TAIL_ROOT=(400,-14);TAIL_TIP=590
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
_t=np.array([(x-800,h-314) for x,h,*_ in TRUNK[:8]][::-1],float)       # the middle of the body that the wing wraps round: the trunk's own
CENTRE=(-(_t[:,0]*FRAME.c+_t[:,1]*FRAME.s),-_t[:,0]*FRAME.s+_t[:,1]*FRAME.c)
FLOOR=([280,350,420,480],[0,82,76,70])                                  # how close the wing tips come to it
SEAT=(56,90,72,16)
FOLD_WIDE=([0,3,8,16],[28,26,18,11]);FOLD_ROUND=([100,250,350,470],[128,112,82,60])
COVERT=dict(near=30,span=205,lift=(7,15),arm=26,turn=(23,51),front=([0,.15,.3,.45,.6,.75,.9,1],[70,40,16,0,-8,-6,14,52]),back=([0,.3,.7,1],[232,240,212,160]),off=([0,.12,.6,1],[3.5,6.5,8.5,7]),far=2.2)
TAIL_COCK=9;TAIL_REST=(28,46,22);TAIL_FAN=(36,84,26);TAIL_ROUND=(18,24);TAIL_ROOF=14;TAIL_CORNER=0
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1500,3100,7600);K=.0225;X0=690
KEEP=lambda w,x,Y,h:[w.__setitem__(h>420,.3),w.__setitem__((x<818)&(h>405),.45),w.__setitem__((x>965)&(h>450),.62),w.__setitem__(h<125,.3)]
THIGH_JOINT=(664,65,166);BEAT=(34,72);ARM_ROOT=(693,12)
NECK_EASE=(25,150);THIGH_EASE=(140,36,22,16,600,28)
C=dict(back='5c5140',crown='54483a',breast='7a6650',belly='d2ccbe',rump='5a4e3e',thigh='a08c68',bill='8a4038',leg='94764a',claw='3a3026',white='e4e0d4',
       covert='5d5c52',flight='4e4a46',edge='6f6d6a',tail='3d3a32',shoulder='5a5444',lining='8c867a',under='7c776e')
