# Western meadowlark: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,430),m.radians(32),(690,268))
HIP=(640.,128.)                   # where the body tips from when it feeds
NECK=(790.,418.)                  # where the head turns
EYE=(862.,527.,60.)
TRUNK=[(392,200,0,10,22),(420,206,0,27,38),(465,220,0,47,56),(523,236,0,72,82),(611,260,0,103,108),(697,303,0,116,124),(762,356,0,116,122),(800,408,0,104,108),(818,452,0,88,88),(830,488,0,74,72),(838,516,0,48,50)]
HEAD=[((834,0,505),(90,55,68)),((806,0,478),(66,76,66)),((884,0,515),(50,37,45))]
BILL=[(888,517,0,22,27),(915,520,0,21,22),(938,521.5,0,17,16.5),(962,521,0,13.5,12.2),(985,519.5,0,10,9),(1005,517.5,0,6.6,5.8),(1021,516,0,3.8,3.2),(1031,515,0,1.8,1.6),(1035,514.8,0,.8,.8)]
THIGH=[(682,222,48,42,30),(656,176,56,32,24),(635,143,63,20.5,17),(624,122,66,12,11)]
SHANK=[(622,130,66,9.5,9.5),(636,94,69,8.2,8.2),(668,45,75,8.2,8.2),(684,20,79,9.5,10),(692,9,80,8,10)]
TOES=[[(688,11,81,8,8),(734,7,83,7.4,7.4),(770,7,84,5,5),(785,8,84,3.4,3),(803,1,85,1,1)],
      [(688,11,85,8,8),(720,7,105,7.4,7.4),(745,7,119,5,5),(757,8,125,3.4,3),(770,1,131,1,1)],
      [(688,11,77,8,8),(722,7,61,7.4,7.4),(749,7,51,5,5),(761,8,46,3.4,3),(775,1,41,1,1)],
      [(692,11,80,8,8),(658,7,77,7.4,7.4),(630,8.5,75,4.8,4.6),(614,8.5,74,3.4,3),(592,.5,73,1,1)]]       # the long hind claw of a bird that walks in grass
gape=lambda x:np.interp(x,[900,930,966,1034],[505,511.5,516,514.5])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline)
WING_H=364
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about 1.65 body lengths, short for so stout a bird
    a=(772-np.asarray(col,float))*1.5+4;y=np.asarray(v,float)*1.76
    return np.stack([800-a,y,WING_H+lift+.045*(y-80)-8*((y-300)/320)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(596,30),(566,56),(550,84),(550,110),(557,135),(566,160),(576,182),(586,203),(596,226),(606,252),(617,278),(631,305),(649,328),(674,341),(704,341)],float)   # read off the picture, inner to outer
_t=np.linspace(0,1,len(_tips));_q=np.linspace(0,1,_n)
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.25,.5,1],[118,142,153,168]),_i([0,.25,.5,1],[34,64,82,98])],                      # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[326,350,364,380,408,438,462,456]),_i([0,.06,.12,.25,.5,1],[30,38,46,62,81,92])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[712,724,740,757,768]),_i([0,.06,.12,.25,.5,.75,1],[44,60,78,112,170,208,240])],   # spread root
 np.c_[np.interp(_q,_t,_tips[:,0]),np.interp(_q,_t,_tips[:,1])],                                # spread tip
 _i([0,.2,.7,.88,1],[18,22,21,18,13.5]))]
LEAD=([24,60,98,150,190,230,250],[768,768,767,770,764,756,750])          # leading edge under the coverts, by distance out
COVER=([24,54,83,103,133,163,193,213,232,250],[640,622,616,624,645,668,692,706,724,738]) # where the coverts end
TAIL_ROOT=(396,8);TAIL_TIP=578
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-30,0,60,150,220,300,400,470],[-10,-22,-44,-54,-46,-27,-3,4])   # the middle of the body that the wing wraps round, tailward
FLOOR=([240,320,390,460],[0,60,46,35])                              # how close the wing tips come to it
SEAT=(62,84,88,14)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[22,20,12,7.5]);FOLD_ROUND=([100,250,350,460],[122,104,70,42])
COVERT=dict(near=24,span=226,lift=(7,15),arm=20,turn=(20,82),front=([0,.35,.7,.88,1],[40,8,2,12,48]),back=([0,.3,.7,1],[212,224,214,186]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.4)
TAIL_REST=(24,42,17);TAIL_FAN=(27,100,22);TAIL_ROUND=(6,14);TAIL_CORNER=0;TAIL_WHITE=.7   # root and tip half width, feather half width; the outer feathers from here out are white
# --- the levels (reduce.py). K: how large the bird is drawn, a little shorter than a robin
CAPS=(1600,3000,7400);K=.0195;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>430,.3),w.__setitem__(x>915,.62),w.__setitem__(h<146,.3)]
THIGH_JOINT=(650,60,180);BEAT=(56,80);ARM_ROOT=(745,44)
NECK_EASE=(18,105);THIGH_EASE=(182,60,20,24,560,50)
C=dict(back='93846a',crown='4a3828',pale='e4d6b6',yellow='edcb22',flank='dccfb4',cheek='a3988a',thigh='c4b292',bill='7f8894',ridge='4c4f57',leg='c08a7c',claw='4d3e38',white='efece4',
       covert='8d7e66',flight='71634f',edge='ab9a7a',tail='695b49',lining='f4ecda',under='d6c8ae')
