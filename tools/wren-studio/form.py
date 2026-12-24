# Pacific wren: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((790,430),m.radians(15),(690,268))
HIP=(640.,150.)                   # where the body tips from when it feeds
NECK=(770.,425.)                  # where the head turns
EYE=(868.,513.,84.)
TRUNK=[(446,336,0,16,14),(459,332,0,54,44),(482,331,0,81,74),(518,332,0,104,102),(565,336,0,123,126),(620,343,0,140,145),(690,352,0,155,155),(760,364,0,161,156),(820,369,0,152,145),(870,370,0,126,122),(900,370,0,92,90),(918,369,0,55,54),(926,369,0,23,22)]
HEAD=[((800,0,474),(126,116,127)),((735,0,440),(125,112,98)),((882,0,494),(56,54,52)),((862,0,428),(66,96,100)),((888,0,462),(50,70,60)),
      ((482,0,370),(48,46,38)),((464,0,380),(27,24,25))]                                      # the soft tail coverts the tail grows out of, cocked or level
BILL=[(895,512,0,20,22),(926,517,0,15.5,15),(952,519,0,11.8,9.6),(978,519.5,0,8.2,6.4),(1000,518.5,0,4.6,3.6),(1011,517.5,0,2.4,2),(1016,517,0,1,1)]
THIGH=[(672,240,76,54,44),(658,208,88,41,34),(642,178,102,27,23),(630,158,110,16,14),(625,144,111,10.5,10)]
SHANK=[(620,158,110,9.5,9.5),(635,108,114,8.4,8.4),(662,52,121,8,8),(679,22,125,9.5,10),(686,10,126,8.5,10)]
TOES=[[(684,11,127,8,8),(728,7.2,129,7.4,7.4),(762,7.2,130,5.2,5.2),(777,8.4,130,3.4,3),(795,1,131,1,1)],
      [(684,11,131,8,8),(713,7.2,152,7.4,7.4),(735,7.2,166,5.2,5.2),(747,8.4,172,3.4,3),(760,1,178,1,1)],
      [(684,11,123,8,8),(715,7.2,107,7.4,7.4),(739,7.2,97,5.2,5.2),(751,8.4,92,3.4,3),(765,1,87,1,1)],
      [(688,11,126,8,8),(655,7.2,123,7.4,7.4),(630,8,121,4.8,4.6),(619,8,120,3.4,3),(601,.5,119,1,1)]]
gape=lambda x:np.interp(x,[905,935,965,1016],[505,511,515,517])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 372)
WING_H=412
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about one and a half body lengths
    a=(768-np.asarray(col,float))*1.35-14;y=np.asarray(v,float)*1.42
    return np.stack([847-a,y,WING_H+lift+.05*(y-160)-9*((y-330)/330)**2+0*a],-1)
_u=np.linspace(0,1,17);_i=lambda t,v:np.interp(_u,t,v)
_tips=np.array([(535,57),(520,82),(515,110),(515,140),(520,169),(530,200),(543,232),(560,262),(582,292),(608,317),(638,337),(672,352),(708,356),(748,337)],float)   # read off the picture, inner to outer
_t=np.linspace(0,1,len(_tips));_q=np.linspace(0,1,17)
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.5,1],[92,122,140]),_i([0,.35,1],[34,68,103])],                                  # folded root (a, turn from the spine)
 np.c_[np.array([222,252,280,302,320,335,348,359,368,375,381,386,390,392,391,386,376]),np.array([36,45,54,63,71,79,87,94,100,105,109,112,115,117,118,119,120])],  # folded tip
 np.c_[_i([0,.3,.55,.8,1],[650,655,672,705,745]),_i([0,.3,.55,.8,1],[66,116,152,184,208])],   # spread root
 np.c_[np.interp(_q,_t,_tips[:,0]),np.interp(_q,_t,_tips[:,1])],                               # spread tip
 _i([0,.6,.85,1],[24,23,20,15]))]
LEAD=([50,100,150,190,240,250],[752,763,761,770,771,766])        # leading edge under the coverts, by distance out
COVER=([50,77,132,157,182,212,232,250],[606,605,608,620,635,665,700,742]) # where the coverts end
TAIL_ROOT=(300,12);TAIL_TIP=474
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-50,40,105,208,267,334,420],[-46,-46,-44,-43,-32,-12,0])      # the middle of the body that the wing wraps round, tailward
FLOOR=([200,280,330,395],[0,96,90,78])                              # how close the wing tips come to it
SEAT=(118,84,112,20)              # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[30,27,19,11]);FOLD_ROUND=([100,220,320,400],[165,140,110,85])
COVERT=dict(near=50,span=198,lift=(6,13),arm=18,turn=(20,82),front=([0,.35,.7,.88,1],[40,8,2,18,66]),back=([0,.3,.7,1],[178,192,188,164]),off=([0,.12,.6,1],[1,9,14,13]),far=3)
TAIL_REST=(24,44,19);TAIL_FAN=(28,78,20);TAIL_CORNER=0;TAIL_COCK=97;TAIL_ROOF=48;TAIL_ROUND=(30,30)
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1600,3000,7400);K=.0115;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>450,.3),w.__setitem__((x>928)&(h>490),.62),w.__setitem__((h<186)&(Y>78),.3)]
THIGH_JOINT=(645,104,188);BEAT=(135,95);ARM_ROOT=(745,95)
NECK_EASE=(70,200);THIGH_EASE=(196,44,76,20,570,34)
C=dict(back='70563f',crown='654c38',breast='987a5c',throat='a58768',belly='7f6750',flank='765d48',thigh='745b46',bill='3b302b',base='6d5342',leg='a3705c',claw='5a453d',white='9c7350',
       covert='70563f',flight='5f4735',edge='8a6b52',tail='785a42',lining='b8987a',under='a68a6e')
