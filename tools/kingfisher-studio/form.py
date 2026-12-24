# Belted kingfisher, female: every number read off the references. Units are side.png pixels, h = 668 - row.
import numpy as np, math as m
from bird import *
FRAME=Frame((800,385),m.radians(32),(690,235))
HIP=(670.,95.)                    # where the body tips from when it feeds
NECK=(815.,392.)                  # where the head turns
EYE=(879.,463.,66.)
FACE_AT=(200,470)                 # where clay.py points its face pictures: past x 690, and up
TRUNK=[(366,97,0,8,20),(398,117,0,21,34),(446,133,0,42,52),(524,160,0,76,80),(608,184,0,111,103),(686,226,0,122,112),(756,284,0,119,112),(800,338,0,114,101),(814,386,0,107,87),(822,430,0,103,79),(828,462,0,88,70)]
HEAD=[((832,0,456),(120,74,79)),((906,0,464),(60,50,52)),((902,0,430),(62,44,34)),((850,0,502),(80,50,48)),((762,0,470),(66,62,66))]
# The crest: a tall shaggy clump off the crown and another off the back of the head, a dip between them
CREST=[[(892,474,0,52,46),(886,516,0,50,46),(868,548,0,42,39),(846,574,0,31,28),(824,594,0,17,15),(805,608,0,4,5)],
       [(884,512,24,34,30),(874,546,27,24,20),(860,572,28,13,11),(850,588,28,3.5,3.5)],
       [(884,512,-24,34,30),(874,546,-27,24,20),(860,572,-28,13,11),(850,588,-28,3.5,3.5)],
       [(846,500,0,50,46),(822,540,0,40,40),(798,566,0,24,25),(778,582,0,5,6)],
       [(806,480,0,66,58),(776,512,0,54,48),(748,536,0,37,34),(722,552,0,19,18),(700,562,0,4,4)],
       [(782,470,0,54,52),(742,498,0,38,34),(714,512,0,20,17),(690,520,0,4,4)],
       [(772,446,0,50,52),(730,464,0,30,30),(704,473,0,14,13),(684,476,0,4,4)]]
BILL=[(940,440,0,30,33),(972,439,0,30,26),(1008,436,0,25.5,19.5),(1044,432,0,20.5,14.5),(1080,429,0,14.5,10),(1110,427,0,9,6.2),(1130,426,0,4.6,3.2),(1142,425.5,0,1.2,1)]
THIGH=[(696,158,50,54,40),(684,112,55,46,34),(672,78,60,30,23),(666,64,63,13,12)]
SOLE=26                           # the ground's height: the legs are shorter than the picture's, the body as drawn
SHANK=[(668,84,63,9,9),(672,68,65,9.4,9.4),(694,49,69,9.4,9.4),(706,40,71,10.4,11),(711,35,72,9,11)]
_t=[[(711,11,73,9,9),(750,7.6,74,8.4,8.4),(778,7.6,75,5.8,5.8),(790,9,75,4,3.6),(806,1,76,1,1)],
    [(711,11,75,9,9),(746,7.6,86,8.4,8.4),(772,7.6,94,5.8,5.8),(783,9,97,4,3.6),(798,1,101,1,1)],
    [(711,11,70,9,9),(738,7.6,57,8.4,8.4),(759,7.6,49,5.8,5.8),(769,9,45,4,3.6),(782,1,41,1,1)],
    [(715,11,72,9,9),(686,7.6,69,8,8),(666,8.4,67,5.2,5),(656,8.8,66,3.6,3.2),(642,.5,65,1,1)]]
TOES=[[(r[0]-3,r[1]+SOLE)+r[2:] for r in t] for t in _t]
gape=lambda x:np.interp(x,[894,930,1000,1080,1142],[430,430,429.5,427.5,425.5])
# --- wings. Spread points are flight.png pixels (column, distance out from the midline at row 380)
WING_H=326
def open_wing(col,v,lift=0):
    # level frame: chord from the leading edge at the shoulder; the span comes to about 1.7 body lengths, as in the field guides
    a=(825-np.asarray(col,float))*1.42;y=np.asarray(v,float)*2.08
    return np.stack([858-a,y,WING_H+lift+.045*(y-80)-8*((y-340)/360)**2+0*a],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(655,58),(616,62),(600,80),(594,102),(594,118),(596,140),(600,167),(606,190),(612,208),(618,228),(624,250),(630,280),(642,308),(666,338),(702,360),(748,352),(800,300)],float)
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[204,178,160,156,172]),_i([0,.12,.25,.5,1],[50,60,72,90,112])],                     # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[356,376,390,406,438,476,502,496]),_i([0,.06,.12,.25,.5,.75,1],[38,46,55,72,92,104,108])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[766,775,792,808,820]),_i([0,.06,.12,.25,.5,.75,1],[50,64,80,106,160,196,230])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.7,.88,1],[22,26,24,20,15]))]
LEAD=([36,70,130,170,200,250],[808,816,824,823,821,818])               # leading edge under the coverts, by distance out
COVER=([36,65,120,150,170,200,222,250],[694,686,688,710,732,755,782,804]) # where the coverts end
TAIL_ROOT=(462,2);TAIL_TIP=640
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-30,21,93,180,268,357,433,482],[-20,-49,-70,-74,-70,-48,-28,-14])   # the middle of the body that the wing wraps round, tailward
FLOOR=([240,330,400,510],[0,72,62,52])                              # how close the wing tips come to it
SEAT=(64,86,80,14)                # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FOLD_WIDE=([0,3,8,16],[24,23,15,9]);FOLD_ROUND=([100,250,350,500],[124,110,76,50])
COVERT=dict(near=36,span=214,lift=(7,15),arm=20,turn=(38,80),front=([0,.15,.3,.45,.6,.75,.9,1],[112,78,50,32,24,26,46,84]),back=([0,.3,.7,1],[224,242,236,206]),off=([0,.12,.6,1],[4.5,11,14.5,13.5]),far=1.9)
TAIL_REST=(30,44,20);TAIL_FAN=(34,96,27);TAIL_ROUND=(6,14);TAIL_ROOF=18;TAIL_CORNER=0   # root and tip half width, feather half width; a square-ended tail
FEATHER_ID=.4                     # each flight feather carries its number (kingfisher.js draws the white patch and spots by it)
# --- the levels (reduce.py). K: how large the bird is drawn, about a jay's length
CAPS=(1700,3200,7600);K=.0225;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__(h>420,.3),w.__setitem__((h>540)|(x<722)&(h>455),.6),w.__setitem__((x>955)&(h<480),.62),w.__setitem__(h<90,.3)]
THIGH_JOINT=(670,61,104);BEAT=(36,90);ARM_ROOT=(800,26)
NECK_EASE=(10,100);THIGH_EASE=(112,40,26,20,622,28)
C=dict(back='5b6975',crown='54626f',breast='55636f',white='d2d2cc',rust='8e5b3e',bill='35373b',billbase='7d8084',leg='4c4442',claw='232123',
       covert='5a6874',flight='4a5866',edge='6d7b87',outer='2c2f34',tail='4c5a67',shoulder='5b6975',lining='d6d6d2',under='a9adb0')
