# Great blue heron: every number read off the references. Written in side.png pixels, h = 668 - row, then drawn U times larger (R, A),
# so the shared feather offsets, made for bigger bodies, suit so slim a bird. y is the bird's left.
import numpy as np, math as m
from bird import *
U=1.6
X=lambda x:690+(x-690)*U
R=lambda rows:[(X(r[0]),r[1]*U)+tuple(v*U for v in r[2:]) for r in rows]        # rows of x, h, then lengths
FRAME=Frame((X(760),350*U),m.radians(32),(690,300*U))             # laid level, a point on the axis comes to x 827-1.6a, h 489+1.6d
def A(a,d):                                                       # a point on the body's axis (tailward, toward the back) in the side view, reference pixels
    return (760-a*FRAME.c-d*FRAME.s,350-a*FRAME.s+d*FRAME.c)
HIP=(X(665),235*U)                # where the body tips from when it feeds
NECK=(X(785),398*U)               # where the neck leaves the shoulders
# the neck's own middle line, shoulders to skull: skin and plumes are numbered along it, and heron.js bends it (rig.sneck, the same points)
NECK_LINE=[(X(x),h*U) for x,h in [(785,398),(803,422),(815,446),(819,472),(811,500),(796,524),(782,545),(778,566),(790,592)]]
SKULL=lambda x,h:(x>X(822))&(h>560*U)
EYE=(X(835),603*U,17*U)
FACE_AT=(X(862)-690,592*U)        # where clay.py points its face pictures
VIEW=U                            # clay.py stands back this much further
FINE=.8                           # a finer sculpt than usual, for a bill this thin
TRUNK=R([A(a,d)+(0,hd,hb) for a,d,hd,hb in [(290,-5,6,14),(262,2,17,27),(225,10,34,38),(185,14,51,47),(140,14,66,55),(95,15,73,59),(50,19,70,56),(12,26,60,50)]]
 +[(779,380,0,51,41),(796,412,0,37,31),(812,443,0,28,23),(818,472,0,24,19.5),(811,500,0,22.5,18),(796,525,0,20,16.5),(783,546,0,17.5,15),(779,566,0,17,15),(788,588,0,18,16)])
HEAD=[(tuple(v*U if i else X(v) for i,v in enumerate(c)),tuple(v*U for v in r)) for c,r in
 [((806,0,604),(37,23,21)),((788,0,600),(24,22,18.5)),((834,0,600),(29,18,16)),((818,0,591),(34,15,16.5)),((846,0,596),(20,15,13))]]
BILL=R([(845,595,0,14.5,11.5),(864,593,0,13.5,9),(886,589.5,0,11,7),(910,585.5,0,8.6,5.6),(934,581.5,0,6,4.2),(954,578,0,3.6,2.6),(968,575.5,0,1.5,1.2)])
THIGH=R([(676,262,21,27,19),(668,236,23,25,17),(661,210,24,18.5,13),(657,192,24,10.5,8.6),(655,178,24,7.4,6.8)])
SHANK=R([(655.5,186,24,6.6,6),(653,162,24,5.8,5.2),(650,137,24,8.6,7.6),(652,119,24,6,5.4),(660,62,24,5.4,5),(667,18,24,6.6,6),(668,7,24,6.2,6.8)])
TOES=[R(r) for r in [[(667,7,24,6,6),(698,5.6,25,4.8,4.6),(726,5.4,26,4,3.7),(738,7,26.5,2.8,2.4),(750,.6,27,.6,.5)],
      [(667,7,25,6,6),(692,5.6,37,4.6,4.4),(713,5.4,48,3.8,3.6),(722,7,53,2.7,2.3),(732,.6,58,.6,.5)],
      [(667,7,22.5,6,6),(692,5.6,12,4.6,4.4),(714,5.4,3,3.8,3.6),(723,7,-.5,2.7,2.3),(734,.6,-4,.6,.5)],
      [(670,7,24,6,6),(648,5.6,21,4.6,4.4),(630,5.6,19,3.6,3.4),(622,7,18,2.6,2.3),(611,.6,17,.6,.5)]]]
gape=lambda x:np.interp((np.asarray(x,float)-690)/U+690,[838,856,880,920,968],[590,588.5,586,581,575.3])*U
# --- wings. Spread points: tailward from the leading edge at the shoulder, and out from the midline, read off flight.png times 1.36
WING_H=305*U+72*U;SHOULDER=827+20*U
def open_wing(c,v,lift=0):
    c=np.asarray(c,float);y=np.asarray(v,float)
    return np.stack([SHOULDER-c,y,WING_H+lift+.05*(y-80)-12*((y-345)/345)**2+0*c],-1)
_n=17;_i=lambda x,y:np.interp(np.linspace(0,1,_n),x,y)
_tips=np.array([(742-c,v) for c,v in [(577,52),(578,73),(577,94),(580,116),(586,138),(592,160),(598,182),(604,204),(609,225),(613,246),(618,267),(624,287),(633,307),(645,325),(662,340),(685,349),(709,344)]],float)*1.36*U   # inner to outer
FEATHERS=[tuple(map(tuple,r[:4]))+(r[4],) for r in zip(
 np.c_[_i([0,.12,.25,.5,1],[196,182,168,162,170]),_i([0,.12,.25,.5,1],[40,48,62,88,108])],                    # folded root (a, turn from the spine)
 np.c_[_i([0,.06,.12,.25,.5,.75,.94,1],[330,348,362,390,430,470,494,488]),_i([0,.06,.12,.25,.5,.75,1],[18,23,30,44,60,63,55])],  # folded tip
 np.c_[_i([0,.3,.5,.75,1],[196,180,150,92,40]),_i([0,.06,.12,.25,.5,.75,1],[52,84,120,205,370,505,640])],   # spread root
 _tips,                                                                                         # spread tip
 _i([0,.2,.55,.75,.88,1],[38,40,40,34,26,20]))]
FINGERS=(.66,.60,.55)             # slotted wingtips, short: a heron's are blunt
LEAD=([36,110,217,294,359,435,544,653,745],[24,18,12,-10,-24,-22,-6,16,52])            # leading edge under the coverts, by distance out
COVER=([36,110,280,360,430,500,560,650,745],[262,258,252,226,196,166,140,112,96])   # where the coverts end
FAR_SINK=16                        # the far level's simpler back lies lower than the master's: its feather roots stood over it on the downbeat
TAIL_ROOT=(392,-12);TAIL_TIP=484
# --- the folded wing on the body, the wing's seat on the flank, the tail (parts.py)
CENTRE=([-30,20,80,152,224,296,360,420,520],[44,40,30,26,27,32,32,28,24])   # the middle of the body that the wing wraps round, tailward
FLOOR=([240,330,410,500],[0,60,52,46])                              # how close the wing tips come to it
SEAT=(56,92,58,14)
FOLD_WIDE=([0,3,8,16],[27,27,20,13]);FOLD_ROUND=([100,240,340,460,600],[116,94,72,56,46])
COVERT=dict(near=36,span=640,lift=(8,18),arm=26,turn=(20,98),front=([0,.15,.3,.45,.6,.75,.9,1],[52,22,0,-14,-20,-16,4,40]),back=([0,.3,.7,1],[222,250,250,212]),off=([0,.12,.6,1],[4.5,10,13,12]),far=1.7)
TAIL_REST=(30,40,24);TAIL_FAN=(38,92,32);TAIL_ROUND=(10,26);TAIL_ROOF=14;TAIL_CORNER=0
FEATHER_ID=.4                     # each flight feather carries its number (heron.js)
# --- loose plumes, thin sheets that go with the neck (parts.py): how far along the neck line they hang from, half width, the line they follow (x, h, y)
_p=lambda s,w,rows:(s,w*U,np.array([(X(x),h*U,y*U) for x,h,y in rows]))
PLUMES=[_p(1,2.6,[(782,616,7),(756,606,9),(734,592,9),(712,574,6)]),_p(1,2.6,[(782,616,-7),(758,604,-9),(738,586,-9),(719,565,-7)]),
        _p(1,2.2,[(780,612,2),(758,598,2),(742,582,0),(728,560,-1)]),
        _p(.10,4,[(806,384,14),(806,350,17),(797,318,16),(786,290,14)]),_p(.10,4,[(806,384,-14),(806,350,-17),(797,318,-16),(786,290,-14)]),
        _p(.12,4,[(815,392,5),(815,356,7),(806,324,6),(797,300,4)]),_p(.12,4,[(815,392,-5),(815,356,-7),(806,324,-6),(797,300,-4)]),
        _p(.07,4,[(793,372,24),(789,340,28),(778,312,26),(768,290,22)]),_p(.07,4,[(793,372,-24),(789,340,-28),(778,312,-26),(768,290,-22)]),
        _p(.15,3.4,[(824,412,0),(825,378,0),(818,346,0),(808,316,0)])]
# --- the levels (reduce.py). K: how large the bird is drawn
CAPS=(1700,3200,7600);K=.052;X0=690
def KEEP(w,x,Y,h):
    w[h>420*U]=.26;w[(x>X(850))&(h>560*U)]=.62;w[h<215*U]=.3
THIGH_JOINT=(X(672),22*U,246*U);BEAT=(34,90);ARM_ROOT=(96,22)
NECK_EASE=(20,115);THIGH_EASE=(236*U,30*U,8*U,8*U,X(640),10*U)
C=dict(back='77828d',neck='a3969a',head='e4e2dc',crown='262b35',breast='8f8a90',belly='3a424e',vent='c9c8c3',thigh='745043',bill='cf9434',leg='544d46',claw='2a2623',white='e4e2dc',
       covert='76828e',flight='3f4854',edge='6d7885',tail='566270',shoulder='77828d',lining='68727d',under='4b535e',plume='c4c1bf',crest='22262f')
