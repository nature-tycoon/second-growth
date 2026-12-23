# Swainson's thrush: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,391),m.radians(30),(690,268))
HIP=(646.,126.)                   # where the body tips from when it feeds
NECK=(786.,384.)                  # where the head turns
EYE=(872.,494.,58.)
TRUNK=[(396,160,0,9,22),(430,177,0,23,37),(470,197,0,37,51),(548,229,0,69,80),(642,257,0,99,111),(735,302,0,113,121),(795,362,0,103,107),(822,424,0,89,88),(834,474,0,79,75),(844,500,0,48,50)]
HEAD=[((842,0,482),(80,64,64)),((814,0,454),(64,74,60)),((884,0,485),(47,40,40))]
BILL=[(880,486,0,17,21),(915,492,0,16.5,16.5),(946,498,0,14,11),(970,503,0,10.5,7.8),(990,507.5,0,6.4,4.6),(1002,509.5,0,3,2.5),(1007,509.5,0,1,1)]
THIGH=[(664,190,48,42,32),(642,150,57,31,24),(630,126,62,19,16),(628,112,64,10,9)]
SHANK=[(626,122,64,8.5,8.5),(639,92,67,7,7),(672,42,73,7,7),(688,18,77,8.5,9),(696,9,78,7.5,9)]
TOES=[[(692,10,79,7.5,7.5),(732,6.5,81,6.6,6.6),(761,6.5,82,4.6,4.6),(773,7.5,82,3,2.7),(787,1,83,1,1)],
      [(692,10,82,7.5,7.5),(721,6.5,100,6.6,6.6),(742,6.5,112,4.6,4.6),(752,7.5,117,3,2.7),(763,1,122,1,1)],
      [(692,10,75,7.5,7.5),(722,6.5,60,6.6,6.6),(744,6.5,51,4.6,4.6),(754,7.5,46,3,2.7),(766,1,42,1,1)],
      [(696,10,78,7.5,7.5),(668,6.5,75,6.6,6.6),(647,7.5,73,4.2,4),(638,6.5,72,3,2.7),(626,.5,71,1,1)]]
gape=lambda x:np.interp(x,[905,936,970,1000],[482,490.5,499.5,507.5])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline)
WING_H=366
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder, span longer than the picture (real thrushes: about 1.75 body lengths)
    a=(772-np.asarray(col,float))*1.62+6;y=np.asarray(v,float)*1.80
    return np.stack([800-a,y,WING_H+lift+.045*(y-80)-8*((y-300)/320)**2+0*a],-1)
FEATHERS=[ # folded root (a, turn from the spine), folded tip, spread root, spread tip, spread half width; inner to outer
 ((116,34),(300,30),(712,44),(600,27),18),((122,42),(322,38),(714,60),(582,44),19),((128,50),(336,47),(716,78),(568,66),20),
 ((134,58),(344,56),(718,96),(560,92),21.1),((138,64),(350,63),(721,112),(558,121),21.1),((142,70),(356,69),(724,128),(564,146),21.1),
 ((146,75),(362,74),(728,143),(573,174),21.1),((149,79),(369,78),(733,157),(584,203),21.1),
 ((152,82),(377,80),(740,170),(594,230),21.1),((154,85),(385,82),(745,180),(606,257),21.1),((156,87),(394,83),(750,190),(616,280),20.5),
 ((158,89),(403,84),(754,199),(629,303),20.5),((160,91),(412,85),(757,208),(645,324),19.8),((162,93),(421,86),(760,217),(666,342),19.1),
 ((164,95),(430,87),(763,225),(688,356),17.8),((166,97),(436,88),(766,233),(716,357),15.8),((166,99),(428,90),(768,240),(738,338),13.2)]
LEAD=([24,60,98,169,210,250],[768,769,768,777,774,766])          # leading edge under the coverts, by distance out
COVER=([24,54,111,140,162,200,232,250],[648,636,638,655,671,692,718,744]) # where the coverts end
TAIL_ROOT=(388,7);TAIL_TIP=607
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-30,17,100,204,298,381,460],[-12,-20,-40,-37,-13,0,7])     # the middle of the body that the wing wraps round, tailward
FLOOR=([240,315,380,445],[0,56,42,32])                              # how close the wing tips come to it
SEAT=(62,84,54,14)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[21,19,12,7.5]);FOLD_ROUND=([100,240,330,440],[118,100,68,40])
COVERT=dict(near=24,span=226,lift=(7,15),arm=20,turn=(20,82),front=([0,.35,.7,.88,1],[38,6,0,10,46]),back=([0,.3,.7,1],[196,210,204,178]),off=([0,.12,.6,1],[1,9,14,13]),far=3.2)
TAIL_REST=(23,36,15);TAIL_FAN=(25,86,19);TAIL_CORNER=0             # root and tip half width, feather half width; no pale corners
# --- the levels (reduce.py). K: a thrush is drawn at four fifths of a robin's length
CAPS=(1600,3000,7400);K=.0168;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>420,.3),w.__setitem__(x>900,.62),w.__setitem__(h<146,.3)]
THIGH_JOINT=(646,58,178);BEAT=(54,80);ARM_ROOT=(745,44)
NECK_EASE=(18,105);THIGH_EASE=(184,60,18,22,600,34)
C=dict(back='7a634a',crown='745b41',buff='e2c08c',white='f0e9da',flank='9c8a6c',thigh='94795a',bill='4d3c36',base='d9a468',leg='c8917a',claw='5a4238',
       covert='756045',flight='5f4a36',edge='8d7354',tail='6c543b',lining='f0d9b0',under='d0bfa2',cheek='8f6c46')
