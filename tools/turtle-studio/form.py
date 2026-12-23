# Western pond turtle: the shape every step shares. Units are side.png pixels: x forward, h up from the soles (row 607), y to the side.
import numpy as np, math as m
CX,AX,AY=617.5,367.5,275.        # shell plan: centre, half length, half width
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
SCUTES=[(327,0),(452,0),(595,0),(744,0),(868,0),(381,111),(506,170),(649,170),(815,146)]  # five down the spine, four a side
RING=.81                          # where the rim plates start
def plan(x,a): return ((abs(x-CX)/AX)**2.4+(a/AY)**2.4)**(1/2.4)
def scutes(x,a):
    # distance to the nearest seam in pixels, and offset from the plate's centre
    d=np.stack([np.hypot(x-sx,a-sy) for sx,sy in SCUTES]);o=np.sort(d,0);k=d.argmin(0)
    r=plan(x,a);seam=np.minimum((o[1]-o[0])*.6,abs(r-RING)*300)
    t=np.arctan2(a/AY,(x-CX)/AX)/m.pi*12;f=np.abs(t-np.round(t))
    q=np.array(SCUTES)[k]
    return np.where(r>RING,np.minimum(f*72,abs(r-RING)*300),seam),x-q[...,0],a-q[...,1],r
EYE=(1179.,326.,55.)
lip=lambda x:302-11*S((1236-x)/58)+3*S((1195-x)/40)   # dips behind the beak, then a level corner
