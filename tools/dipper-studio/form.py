# American dipper: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,402),m.radians(18),(690,268))
HIP=(625.,150.)                   # where the body tips from when it feeds
NECK=(800.,450.)                  # where the head turns
EYE=(893.,548.,62.)
# (the belly is a little shallower than in the pictures and the back runs straight from nape to tail: Cole, on the wren)
TRUNK=[(392,302,0,8,12),(414,303,0,31,32),(470,305,0,65,64),(536,313,0,95,100),(657,339,0,127,132),(762,386,0,128,134),(818,450,0,113,113),(838,490,0,95,92),(850,525,0,78,76),(856,548,0,50,52)]
HEAD=[((852,0,532),(94,72,78)),((818,0,492),(80,82,70)),((872,0,502),(62,62,48)),((915,0,540),(46,42,38)),
      ((424,0,301),(66,30,41)),((382,0,291),(48,10,28))]                                      # the soft tail coverts the short tail grows out of
BILL=[(915,534,0,20,26),(940,535,0,18,21),(960,536,0,15.5,16),(982,537,0,12.5,11.8),(1002,537.5,0,9.4,8.4),(1020,538,0,6,5.2),(1033,538,0,3,2.6),(1040,537.6,0,1,1)]
THIGH=[(660,256,52,44,36),(634,204,64,33,28),(615,172,72,24,20),(605,150,76,13.5,12.5)]
SHANK=[(604,158,76,11,11),(618,112,79,9.6,9.6),(648,50,84,9.4,9.4),(662,22,87,11,11.5),(670,10,88,9,11)]      # long and sturdy, with strong toes
TOES=[[(666,12,88,9,9),(712,8,91,8.4,8.4),(750,8,92,6,6),(766,9,92,3.8,3.4),(785,1,93,1,1)],
      [(666,12,92,9,9),(698,8,112,8.4,8.4),(724,8,126,6,6),(737,9,132,3.8,3.4),(751,1,138,1,1)],
      [(666,12,84,9,9),(700,8,67,8.4,8.4),(728,8,57,6,6),(741,9,52,3.8,3.4),(756,1,47,1,1)],
      [(670,12,88,9,9),(636,8,85,8.4,8.4),(612,9,83,5.4,5.2),(600,9,82,3.8,3.4),(584,.5,81,1,1)]]
gape=lambda x:np.interp(x,[925,950,985,1040],[526,530.5,534,537.5])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 378)
WING_H=412
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; short, broad, rounded wings, about one and a half body lengths across
    a=(758-np.asarray(col,float))*1.55+4;y=np.asarray(v,float)*1.70
    return np.stack([812-a,y,WING_H+lift+.045*(y-80)-8*((y-300)/320)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(590,38),(578,54),(569,74),(568,95),(572,118),(577,142),(584,165),(591,187),(597,210),(602,234),(609,259),(619,284),(632,308),(649,327),(674,340),(705,333)],float)   # read off the picture, inner to outer
_t=np.linspace(0,1,len(_tips));_q=np.linspace(0,1,_n)
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.25,.5,1],[105,130,142,156]),_i([0,.25,.5,1],[34,64,82,98])],                      # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[306,330,344,362,390,418,440,434]),_i([0,.06,.12,.25,.5,1],[32,42,52,68,86,97])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[698,710,726,743,754]),_i([0,.06,.12,.25,.5,.75,1],[44,60,78,112,170,208,240])],   # spread root
 np.c_[np.interp(_q,_t,_tips[:,0]),np.interp(_q,_t,_tips[:,1])],                                # spread tip
 _i([0,.2,.7,.88,1],[14,21,21,18,13.5]))]
LEAD=([24,60,98,138,178,210,250],[752,750,749,757,755,749,741])          # leading edge under the coverts, by distance out
COVER=([24,45,70,95,118,143,175,200,230,250],[630,632,636,642,650,660,683,700,720,730]) # where the coverts end
TAIL_ROOT=(368,28);TAIL_TIP=520
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-34,42,158,281,343,420],[25,-6,-20,-10,6,18])              # the middle of the body that the wing wraps round, tailward
FLOOR=([240,300,370,440],[0,62,46,36])                              # how close the wing tips come to it
SEAT=(74,84,68,14)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[22,20,12,7.5]);FOLD_ROUND=([100,230,330,440],[134,116,80,46])
COVERT=dict(near=24,span=226,lift=(7,15),arm=20,turn=(20,82),front=([0,.35,.7,.88,1],[40,8,2,12,48]),back=([0,.3,.7,1],[200,212,204,178]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.4)
TAIL_REST=(24,38,16);TAIL_FAN=(27,78,19);TAIL_ROUND=(5,12);TAIL_CORNER=0;TAIL_COCK=21;TAIL_ROOF=12   # root and tip half width, feather half width; held just a little up at rest
# --- the levels (reduce.py). K: how large the bird is drawn, about seven tenths of a robin's length
CAPS=(1600,3000,7400);K=.0155;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>480,.3),w.__setitem__(x>938,.62),w.__setitem__((h<214)&(Y>26),.35)]
THIGH_JOINT=(628,68,186);BEAT=(68,84);ARM_ROOT=(730,44)
NECK_EASE=(18,105);THIGH_EASE=(228,56,32,24,540,40)

C=dict(back='7c7e81',crown='7f7772',breast='969799',throat='9a9590',belly='898a8c',flank='7b7c7f',thigh='818285',bill='2f2e2e',base='55514c',leg='c9a596',claw='6b5a50',white='dcd8d0',
       covert='757779',flight='606266',edge='8e8f91',tail='646669',lining='929395',under='7d7e80')
