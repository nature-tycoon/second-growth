# Great horned owl: every number read off the references. Units are side.png pixels, h = 668 - row; about 11 to the centimetre.
import numpy as np, math as m
from bird import *
FRAME=Frame((715,365),m.radians(48),(700,300))                     # laid level, a point on the axis comes to x 758-a, h 332+d
A=lambda a,d:(715-a*FRAME.c-d*FRAME.s,365-a*FRAME.s+d*FRAME.c)     # a point on the body's axis (tailward, toward the back) in the side view
HIP=(690.,200.)                   # where the body tips from when it feeds
NECK=(724.,476.)                  # where the head turns
EYE=(827.,544.,45.)
FACE_AT=(118,532)                 # where clay.py points its face pictures: past x 690, and up
TRUNK=[A(a,d)+(0,hd,hb) for a,d,hd,hb in [(392,20,7,24),(345,12,22,38),(300,2,44,56),(250,-12,74,86),(205,-24,94,112),(150,-26,110,130),(80,-12,122,143),(0,-2,119,143),(-60,9,118,134),(-110,24,117,122),(-150,40,103,108),(-185,50,80,88)]]
HEAD=[((742,0,526),(78,98,70)),((740,0,506),(76,104,80)),((746,0,492),(70,101,72)),((775,24,546),(50,42,61)),((775,-24,546),(50,42,61)),((780,0,546),(52,46,68)),((770,60,547),(40,40,40)),((770,-60,547),(40,40,40)),     # each is a middle (x, side, h), then its half-length, half-width and half-height. Broad and round behind,
      ((802,0,522),(70,30,48)),((806,0,556),(66,44,50)),((806,0,482),(54,30,40)),((810,45,543),(23,23,23)),((810,-45,543),(23,23,23))]                                   # with a narrow keel in front: the face slopes back either side of it, so the eyes, balls of their own, sit well behind the bill
BILL=[(848,519,0,22,11.5),(864,514,0,16,10.3),(875,505,0,11.5,8.8),(881.5,495,0,9,7.3),(883.5,484,0,7,5.5),(880.5,474,0,4.5,3.6),(877.5,468,0,1.3,1.2)]
_tuft=[(812,574,50,9,9),(799,592,60,21,17),(778,616,79,24,18),(757,633,93,18,13),(742,645,102,9,7),(735,651,106,2,1.8)]
CREST=[_tuft,[(x,h,-y,a,c) for x,h,y,a,c in _tuft]]                # the ear tufts, wide apart, leaning out and back
THIGH=[(684,236,46,54,56),(680,188,50,60,60),(677,152,49,60,56),(672,124,43,47,41),(668,98,38.5,32,24),(668.5,76,38,26.5,20.5),(670,60,38,20,16)]
SHANK=[(668,84,38,27.5,21.5),(671,52,38,25.5,20.3),(677,29,38,23,19),(682,14,38,15,17)]      # legs feathered to the claws, and close together, or the feet hang either side of a snag's top
TOES=[[(684,16,38,16,16),(712,15,39,15,14),(734,16,40,12.5,11.5),(745,20,41,8,7),(759,1.5,42,1.3,1.1)],
      [(684,16,43,16,16),(704,15,62,15,14),(720,16,76,12.5,11.5),(728,20,84,8,7),(739,1.5,94,1.3,1.1)],
      [(684,16,34,16,16),(708,15,22,15,13),(725,16,14,12.5,10.5),(734,20,9.5,8,6.5),(746,1.5,5,1.3,1.1)],
      [(690,16,38,16,16),(662,15,36,14,13),(645,17,34,11.5,10.5),(635,21,33,8,7),(620,1.5,32,1.3,1.1)]]
# --- wings. Spread points: tailward from the leading edge at the shoulder, and out from the midline. Read off flight.png at 1.22 (its
# whole bird against the side view's): a span of 2.2 body lengths, a real one's
WING_H=424;SHOULDER=820
def open_wing(c,v,lift=0):
    c=np.asarray(c,float);y=np.asarray(v,float)
    return np.stack([SHOULDER-c,y,WING_H+lift+.05*(y-80)-10*((y-420)/420)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(368,95),(374,150),(375,205),(371,258),(368,310),(365,358),(358,408),(347,455),(332,502),(314,552),(300,605),(280,652),(248,700),(202,735),(138,754),(66,756),(-6,736)],float)   # inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[172,160,146,138,146]),_i([0,.12,.25,.5,1],[46,54,66,86,104])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[296,312,326,344,374,404,424,418]),_i([0,.06,.12,.25,.5,.75,1],[20,24,28,38,52,60,60])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[138,126,98,46,-6]),_i([0,.06,.12,.25,.5,.75,1],[50,70,96,150,262,366,438])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.55,.75,.88,1],[38,42,43,39,33,27]))]
FINGERS=(.74,.66,.6)              # shallow slots: an owl's wingtip is rounder than a hawk's
LEAD=([36,100,170,267,365,440,491],[16,12,9,-8,-39,-46,-38])            # leading edge under the coverts, by distance out
COVER=([36,100,170,267,365,440,491],[224,228,222,200,158,112,66])       # where the coverts end
TAIL_ROOT=(296,22);TAIL_TIP=490
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-150,-110,-60,0,80,160,230,300,380,460],[34,20,6,-2,-4,2,6,10,14,16])   # the middle of the body that the wing wraps round, tailward
FLOOR=([215,285,350,440],[0,50,36,24])                              # how close the wing tips come to it
SEAT=(66,104,64,16)               # the spread wing lies on the flank to here, eases off over this, looks for skin no wider than this, and climbs no higher
FAR_SINK=9                         # the far level's simpler back lies lower than the master's: seat its wings that much deeper
FOLD_WIDE=([0,3,8,16],[27,28,24,18]);FOLD_ROUND=([85,210,290,390,500],[134,108,82,62,50])
COVERT=dict(near=36,span=455,lift=(9,22),arm=30,turn=(22,100),front=([0,.15,.3,.45,.6,.75,.9,1],[18,-20,-44,-54,-54,-46,-22,14]),back=([0,.3,.7,1],[200,236,252,226]),off=([0,.12,.6,1],[5,15,22,18]),far=1.6)
TAIL_REST=(40,50,28);TAIL_FAN=(48,112,38);TAIL_ROUND=(12,34);TAIL_ROOF=16;TAIL_CORNER=0   # a short broad tail, fanned round
FEATHER_ID=.4                     # each flight feather carries its number (owl.js)
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.043;X0=700
KEEP=lambda w,x,Y,h:[w.__setitem__((h>470)&(x>770),.42),w.__setitem__((x>874)&(h>462),.62),w.__setitem__((h>622),.55),w.__setitem__(h<120,.3)]
THIGH_JOINT=(684,39,205);BEAT=(36,98);ARM_ROOT=(100,24)
NECK_EASE=(48,190);THIGH_EASE=(180,60,12,14,580,40)
C=dict(back='5a5047',head='655a4f',face='8f7558',brow='b5ada1',breast='978874',belly='aea28f',thigh='ae9d86',bill='3a3b3e',leg='ae9d86',claw='24211f',white='d9d4c9',tuft='3d322a',
       covert='534a42',flight='4f463e',edge='5e544a',tail='5a4f45',shoulder='5a5047',lining='b3a38c',under='b3a794')
