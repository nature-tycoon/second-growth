# Pileated woodpecker, a male: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((760,440),m.radians(32),(690,285))   # laid level, a point on the axis comes to x 832-a, h 379+d
HIP=(680.,150.)                   # where the body tips from when it feeds
NECK=(838.,420.)                  # where the head turns
EYE=(931.,573.,42.)
FACE_AT=(225,545)                  # where clay.py points its face pictures: past x 690, and up
TRUNK=[(358,126,0,8,16),(395,140,0,21,30),(440,160,0,38,46),(510,189,0,68,72),(621,228,0,103,96),(705,274,0,115,106),(766,311,0,114,106),(816,350,0,104,100),(846,392,0,88,88),(864,444,0,69,72),(873,496,0,55,60),(882,528,0,46,50)]
HEAD=[((902,0,566),(72,52,55)),((950,0,558),(48,34,40)),((880,0,540),(54,48,56)),((930,0,522),(56,38,45))]
BILL=[(946,543,0,36,38),(972,550,0,28,31),(995,551.5,0,23.5,25),(1030,550,0,18,17.5),(1065,549,0,13,12.5),(1095,548,0,8.5,8.5),(1113,547,0,5,6),(1121,547,0,1.8,4),(1124,547,0,.8,3)]
CREST=[[(980,584,0,10,18),(952,598,0,20,30),(915,603,0,27,36),(878,604,0,28,33),(845,607,0,24,25),(815,615,0,17,17),(790,627,0,9.5,9),(767,640,0,2.5,3)],
       [(868,590,0,34,30),(840,588,0,26,22),(812,597,0,16,14),(788,609,0,7,7),(770,619,0,2,2)],
       [(860,570,0,34,38),(836,571,0,27,27),(812,581,0,15,15),(794,593,0,6,6),(782,602,0,2,2)]]
THIGH=[(706,214,50,46,34),(694,170,58,38,28),(680,126,62,25,20),(671,94,66,15,14)]
SHANK=[(669,106,66,12.5,11.5),(684,76,68,12.5,11.5),(704,46,71,12,11.5),(722,24,74,14,14),(727,13,75,11.5,13)]
TOES=[[(724,15,72,12.5,12.5),(768,11.5,64,11.5,11),(804,11,59,8,8),(818,15,57,5.2,4.8),(834,1.5,55,1.2,1)],
      [(724,15,79,12.5,12.5),(766,11.5,95,11.5,11),(800,11,107,8,8),(813,15,112,5.2,4.8),(828,1.5,118,1.2,1)],
      [(728,15,79,12.5,12.5),(694,11.5,98,11,10.4),(664,11,113,7.4,7),(652,15,120,5,4.6),(639,1.5,127,1.2,1)],
      [(730,15,72,12.5,12.5),(696,11.5,62,10.8,10.4),(668,11,55,7,6.8),(655,15,52,4.8,4.4),(641,1.5,49,1.2,1)]]
gape=lambda x:np.interp(x,[966,985,1060,1124],[545,547,548,547])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=354
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about 1.8 body lengths, as in the field guides
    a=(752-np.asarray(col,float))*1.8;y=np.asarray(v,float)*2.2
    return np.stack([833-a,y,WING_H+lift+.036*(y-80)-9*((y-400)/440)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(590,42),(578,60),(573,80),(570,100),(572,122),(576,146),(586,170),(597,195),(612,222),(622,252),(632,282),(648,310),(671,332),(702,347),(735,340),(765,300),(781,222)],float)   # read off the picture, inner to outer
FEATHER_ID=.4
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[226,200,182,176,188]),_i([0,.12,.25,.5,1],[50,57,69,88,108])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[372,384,396,414,452,506,540,532]),_i([0,.06,.12,.25,.5,.75,1],[26,32,39,50,62,66,68])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[690,694,704,722,752]),_i([0,.06,.12,.25,.5,.75,1],[44,54,68,92,135,172,205])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.6,.75,.88,1],[32,36,34,26,19,16]))]
LEAD=([36,56,98,140,182,218],[758,761,762,769,775,776])                # leading edge under the coverts, by distance out
COVER=([36,56,90,124,155,170,190,218],[652,646,650,666,690,702,714,745]) # where the coverts end
TAIL_ROOT=(424,-62);TAIL_TIP=758;TAIL_COCK=8
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-47,-1,62,134,230,346,420,468,540],[-95,-104,-111,-110,-106,-81,-68,-61,-50])   # the middle of the body that the wing wraps round, tailward
FLOOR=([280,360,440,520],[0,72,52,42])                              # how close the wing tips come to it
SEAT=(62,96,78,16)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[23,24,17,11]);FOLD_ROUND=([100,250,350,470,600],[130,124,96,62,50])
COVERT=dict(near=36,span=182,lift=(8,18),arm=26,turn=(30,82),front=([0,.15,.3,.45,.6,.75,.9,1],[104,68,36,12,-4,-8,12,60]),back=([0,.3,.7,1],[240,262,262,236]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=2.2)
TAIL_REST=(40,30,17);TAIL_FAN=(44,100,30);TAIL_ROUND=(105,95);TAIL_POINT=.16;TAIL_ROOF=20;TAIL_CORNER=0   # root and tip half width, feather half width; a short tail, square with softly rounded corners
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.028;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>480,.3),w.__setitem__((x>985)&(h<580),.62),w.__setitem__(h<125,.3)]
THIGH_JOINT=(688,60,185);BEAT=(34,72);ARM_ROOT=(740,24)
NECK_EASE=(18,150);THIGH_EASE=(150,46,24,14,610,30)
C=dict(back='454549',crown='c8392c',breast='4a4a4b',belly='4c4c4c',rump='424246',thigh='474748',bill='77787a',leg='6b6c6d',claw='353536',white='dcdad2',mask='3c3c40',
       covert='434347',flight='3b3b3f',edge='5a5a5e',tail='35353a',shoulder='454549',lining='dcdad2',under='5c5b5c')
