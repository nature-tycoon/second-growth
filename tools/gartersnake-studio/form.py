# Common garter snake, stretched out straight: the head traced from head.png, breadths from top.png (they line up pixel for pixel).
# Units are their pixels: d back from the nose, h up from the ground, y out to the side.
# The body is the real snake's, not side.png's (16 times as long as thick): 29 times, the last quarter tail.
import numpy as np
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
NOSE=1286;LENGTH=11045.;K=.0044       # the picture's x at the nose; nose to tail; game units per pixel (the old snake's length)
CAPS=(600,1400,4200)
# d, top, bottom (heights as in head.png)
SIDE=[(0,266,186),(45,288,150),(82,304,125),(122,313,105),(162,325,94),(202,338,87),(242,346,80),(282,351,72),(362,357,61),(442,358,50),(482,355,45),(522,349,40),(562,342,36),(602,333,32),(682,315,25),(762,299,17),(842,284,11),(922,273,6),(1002,267,3),(1286,265,0),(2300,272,0),(3600,282,0),(6200,280,0),(7400,258,0),(8300,218,0),(9000,170,0),(9800,112,0),(10500,60,0),(10900,30,0),(11045,12,0)]
WIDE=[(0,70),(45,85),(82,98),(122,113),(162,127),(202,138),(242,148),(282,160),(322,170),(362,178),(402,184),(442,187),(482,186),(522,180),(562,172),(602,161),(642,151),(682,142),(722,137),(762,134),(842,132),(922,133),(1042,138),(1286,148),(2300,172),(3600,188),(6200,186),(7400,166),(8300,136),(9000,105),(9800,68),(10500,36),(10900,17),(11045,5)]
EYE=(268.,261.);EYE_R=58.             # d, h of its middle
NOSTRIL=(68.,236.)
LIP=[(30,173),(46,167),(86,153),(136,145),(186,136),(246,128),(336,122),(396,128),(451,145),(480,160)]     # the mouth line: d, h
lip=lambda d:np.interp(d,*np.array(LIP).T)
DROP=.45                              # the head is held lower than in the picture: this share of the space under it is taken away
def smooth(f,x,r):                    # f(x) averaged over a reach r that grows from nothing at the nose
    r=np.minimum(r,.45*x);return sum(w*f(x+t*r) for t,w in ((-1,.12),(-.5,.23),(0,.3),(.5,.23),(1,.12)))
def table(T,i):T=np.array(T,float);return lambda x:np.interp(np.clip(x,0,LENGTH),T[:,0],T[:,i])
def profile(d):                       # top, bottom, half breadth; the snout and the tail's tip are round
    d=np.asarray(d,float);r=45+205*S((d-700)/1500)
    t,o,w=[smooth(table(T,i),d,r) for T,i in ((SIDE,1),(SIDE,2),(WIDE,1))]
    n=np.clip(1-(1-np.clip(d/45,0,1))**2,0,1)**.5;e=np.sqrt(np.clip((LENGTH-d)/40,0,1));m=t*.52+o*.48
    return m+(t-m)*n*e,m+(o-m)*n*e,w*n*e
