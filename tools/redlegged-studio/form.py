# Northern red-legged frog, sitting: traced from side.png, breadths from top.png (they line up pixel for pixel). Units are its pixels: x toward the nose, h up (660 - row; the near leg stands lower in the picture, so 672 - row), y out to the side.
import numpy as np, math as m
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
CX,K=640.,.0105                      # the game's origin in pixels, and game units per pixel: the old frog's length
DIGIT=11.
KNOB=[(0,1.35),(.2,1.15),(.45,1.),(.7,.9),(.95,.68)];PAD=(8.2,7.6);WEB=.62   # toes that taper to plain tips, the hind ones webbed
CAPS=(600,1400,4200)
# trunk and head in one: x, top, bottom, half breadth, how much narrower the top is, squareness
BODY=[(318,236,196,12,0),(334,262,172,42,.02),(365,296,140,76,.06),(420,333,112,112,.12),(470,369,98,138,.18),(520,408,94,155,.22),(570,426,93,165,.24),(640,434,94,171,.26),(700,446,106,168,.25),(760,470,136,157,.22),(810,485,172,146,.18),(860,498,218,137,.14),(910,504,264,129,.12),(960,503,307,115,.1),(1000,500,344,99,.1),(1035,495,370,81,.08),(1064,487,386,61,.05),(1088,474,402,41,.03),(1105,455,420,17,0)]
EYE=(955.,464.,74.);EYE_R=41.
BROW=((950,470,62),(68,64,50))
EAR=(868.,407.);NOSTRIL=(1056.,466.,47.)
lip=lambda x:360+48*np.clip((x-870)/215,0,1.1)**1.6
# the skin ridge from behind the eye to the hip: how far out it runs, seen from above
RIDGE=lambda x:np.interp(x,[440,480,540,640,740,880,925],[60,67,79,81,76,74,78])
# joints, sitting; the leg folds and unfolds about upright axes through them
HIP,KNEE,ANKLE=(380.,205.,58.),(572.,132.,240.),(290.,170.,90.)
SHOULDER=(806.,268.,118.)
OPEN=[m.radians(a) for a in (62,-86,108)]       # from sitting to the half-open pose it is sculpted in
STRETCH=[m.radians(a) for a in (55,-68,71)]     # from there to the stretched leg of a leap or a kick
def spin(x,y,c,a):
    s,k=np.sin(a),np.cos(a);dx,dy=x-c[0],y-c[2];return c[0]+dx*k-dy*s,c[2]+dx*s+dy*k
def unfold(x,y,seg):                             # a rigid piece: 1 thigh, 2 shin, 3 foot
    if seg>2:x,y=spin(x,y,ANKLE,OPEN[2])
    if seg>1:x,y=spin(x,y,KNEE,OPEN[1])
    return spin(x,y,HIP,OPEN[0])
def moved(j,seg):x,y=unfold(j[0],j[2],seg);return (float(x),j[1],float(y))
KNEE_O,ANKLE_O=moved(KNEE,1),moved(ANKLE,2)
def fold(x,y,w):                                 # skin, bent by its share of each joint
    for c,a,k in ((ANKLE_O,OPEN[2],2),(KNEE_O,OPEN[1],1),(HIP,OPEN[0],0)):x,y=spin(x,y,c,-a*w[...,k])
    return x,y
# limbs: x, h, y; half height, half breadth
THIGH=[(340,205,14,62,52),(382,206,58,64,54),(440,196,112,61,51),(500,178,170,57,46),(548,150,216,50,42),(574,134,240,43,39)]
SHIN=[(576,130,244,42,37),(545,132,230,57,43),(480,142,194,66,46),(410,154,154,63,45),(350,166,121,53,41),(308,172,98,44,36),(288,170,89,38,32)]
TARSUS=[(288,166,89,37,31),(300,130,108,33,29),(335,86,156,31,27),(392,54,208,27,26),(455,36,246,21,28),(515,23,269,17,33),(550,15,280,12,32)]
FOOT=(500.,19.,256.)
TOES=[(594,324,.9),(657,326,1.),(717,295,1.1),(690,254,1.),(642,226,.9)]   # x, y of each tip
ARM=[(822,300,96,56,45),(800,268,126,54,45),(770,226,164,48,41),(748,186,194,43,38),(744,158,210,40,37),(762,126,222,40,37),(795,88,230,38,37),(830,54,232,31,34),(858,28,230,21,34),(884,16,226,13,28)]
HAND=(850.,17.,228.)
FINGERS=[(828,156,.95),(900,152,1.),(982,193,1.05),(953,266,1.)]
