# American robin: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,378),m.radians(29),(690,268))
HIP=(650.,545-422.)               # where the body tips from when it feeds
NECK=(782.,372.)                  # where the head turns
EYE=(843.,518.,60.)
TRUNK=[(392,166,0,10,24),(425,176,0,24,40),(470,193,0,42,56),(545,222,0,78,88),(635,243,0,112,124),(722,298,0,130,134),(782,366,0,116,118),(812,430,0,92,94),(822,482,0,74,78),(826,508,0,50,56)]
HEAD=[((824,0,507),(86,70,66)),((800,0,478),(66,76,62)),((868,0,508),(48,42,44))]
BILL=[(872,511,0,20,25),(900,513,0,19,18.5),(925,516.5,0,16,13),(950,518,0,11.8,9),(972,516.5,0,7,5.8),(985,513.5,0,3.4,3),(991,511.5,0,1,1)]
THIGH=[(672,185,52,44,34),(652,140,62,34,27),(644,118,66,22,19),(645,103,67,12,11)]
SHANK=[(642,112,67,9.5,9.5),(652,88,69,8,8),(676,46,74,8,8),(692,20,78,9.5,10),(700,9,79,8,10)]
TOES=[[(696,11,80,8,8),(742,7,82,7.6,7.6),(776,7,83,5,5),(790,8,83,3.4,3),(806,1,84,1,1)],
      [(696,11,84,8,8),(728,7,104,7.6,7.6),(752,7,118,5,5),(764,8,124,3.4,3),(776,1,130,1,1)],
      [(696,11,76,8,8),(730,7,60,7.6,7.6),(756,7,50,5,5),(768,8,45,3.4,3),(782,1,40,1,1)],
      [(700,11,79,8,8),(668,7,76,7.6,7.6),(644,8,74,4.6,4.4),(634,7,73,3.2,3),(620,0.5,72,1,1)]]
gape=lambda x:np.interp(x,[866,880,900,930,990],[498,502,508.5,513.5,513])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline)
WING_H=364
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder, span a little longer than the picture (real robins: about 1.5 body lengths)
    a=(772-np.asarray(col,float))*1.62+6;y=np.asarray(v,float)*1.80
    return np.stack([800-a,y,WING_H+lift+.045*(y-80)-8*((y-300)/320)**2+0*a],-1)
FEATHERS=[ # folded root (a, turn from the spine), folded tip, spread root, spread tip, spread half width; inner to outer
 ((120,34),(330,30),(712,44),(612,30),20),((126,42),(352,38),(714,62),(592,50),19),((132,50),(366,47),(716,82),(580,72),18),
 ((138,58),(374,56),(718,102),(576,95),16),((142,64),(380,63),(721,116),(577,112),16),((146,70),(386,69),(724,130),(578,129),16),
 ((150,75),(392,74),(728,143),(582,146),16),((153,79),(399,78),(733,156),(588,163),16),
 ((156,82),(407,80),(740,167),(595,181),16),((158,85),(415,82),(745,174),(602,200),16),((160,87),(424,83),(750,180),(609,220),16),
 ((162,89),(433,84),(754,186),(617,243),16),((164,91),(442,85),(757,192),(628,270),15.5),((166,93),(451,86),(760,198),(645,300),15),
 ((168,95),(459,87),(763,203),(671,325),14),((170,97),(465,88),(766,208),(704,341),12.5),((170,99),(456,90),(768,212),(737,326),10)]
LEAD=([24,48,83,143,183,212],[768,770,768,779,775,769])      # leading edge under the coverts, by distance out
COVER=([24,48,83,113,143,183,212],[640,634,640,658,682,716,752]) # where the coverts end
TAIL_ROOT=(398,8);TAIL_TIP=628
C=dict(back='6a635b',crown='2f2c2b',breast='d47040',white='e6e3da',vent='cfccc4',bill='e0ab36',tip='4a4038',leg='7b5a49',claw='3a302b',
       covert='6c645b',flight='544c45',edge='8a8074',tail='3b3836',lining='f09a62',under='ddd5c9')
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-30,60,150,220,300,390,470],[-10,-24,-34,-32,-14,2,8])     # the middle of the body that the wing wraps round, tailward
FLOOR=([250,330,400,470],[0,62,46,36])                              # how close the wing tips come to it
SEAT=(66,84,96,16)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[21,19,12,7.5]);FOLD_ROUND=([100,250,350,470],[125,108,74,44])
COVERT=dict(near=24,span=192,lift=(7,15),arm=20,turn=(20,80),front=([0,.35,.7,.88,1],[40,8,3,14,50]),back=([0,.3,.7,1],[214,226,214,186]),off=([0,.12,.6,1],[1,10,15.5,14.5]),far=2.1)
TAIL_REST=(24,40,16);TAIL_FAN=(26,88,19);TAIL_CORNER=1              # root and tip half width, feather half width; pale outer corners
# --- the levels (reduce.py)
CAPS=(1600,3000,7400);K=.0205;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>420,.3),w.__setitem__(x>872,.62),w.__setitem__(h<140,.3)]   # hold triangles at the head, bill and thighs
THIGH_JOINT=(655,62,175);BEAT=(58,80);ARM_ROOT=(745,44)            # thigh pivot; where the wingbeat starts, and over how far; where the wing turns
NECK_EASE=(18,105);THIGH_EASE=(178,62,20,24,560,50)
