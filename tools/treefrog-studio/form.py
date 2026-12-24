# Pacific chorus frog, sitting: traced from side.png, breadths from top.png (they line up pixel for pixel). Units are its pixels: x toward the nose, h up (662 - row), y out to the side.
import numpy as np, math as m
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
CX,K=640.,.0083                      # the game's origin in pixels, and game units per pixel: the old frog's length and height
DIGIT=13.
CAPS=(600,1400,4200)
# trunk and head in one: x, top, bottom, half breadth, how much narrower the top is, squareness
BODY=[(314,214,186,14,0),(332,236,160,46,0),(365,266,122,86,.04),(420,314,90,120,.06),(470,360,74,138,.08),(520,395,66,157,.09),(580,412,63,171,.1),(640,427,68,175,.1),(700,443,84,169,.1),(760,464,118,157,.1),(820,484,164,147,.1),(870,497,214,142,.1),(920,502,262,141,.1),(970,498,300,136,.1),(1010,490,328,122,.1),(1045,481,358,99,.08),(1070,471,382,72,.05),(1087,455,400,45,0),(1097,436,415,20,0)]
EYE=(953.,462.,91.);EYE_R=44.
BROW=((940,462,72),(84,66,60))
EAR=(862.,397.);NOSTRIL=(1057.,465.,33.)
lip=lambda x:355+50*np.clip((x-870)/215,0,1.1)**2
# joints, sitting; the leg folds and unfolds about upright axes through them
HIP,KNEE,ANKLE=(365.,200.,52.),(556.,118.,222.),(288.,112.,82.)
SHOULDER=(800.,268.,118.)
OPEN=[m.radians(a) for a in (63,-85,107)]       # from sitting to the half-open pose it is sculpted in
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
THIGH=[(322,190,10,66,54),(366,194,50,64,54),(430,184,112,58,52),(495,160,166,52,47),(540,134,204,47,42),(558,118,222,40,37)]
SHIN=[(560,118,226,40,37),(530,120,214,54,45),(470,122,184,65,51),(400,122,146,62,48),(340,118,112,51,42),(300,113,88,41,36),(284,110,80,36,32)]
TARSUS=[(284,108,80,35,31),(300,82,96,33,30),(345,50,130,29,29),(400,30,168,25,30),(450,22,202,21,33),(505,17,234,17,38),(535,14,248,12,32)]
FOOT=(490.,16.,228.)
TOES=[(545,172,.85),(592,186,.95),(647,219,1.05),(700,278,1.1),(604,305,1.)]   # x, y of each pad
ARM=[(816,302,98,56,46),(794,270,128,52,45),(765,228,164,45,41),(742,186,192,41,38),(738,160,203,38,37),(758,128,210,39,38),(795,88,217,37,38),(832,52,222,30,35),(862,26,222,21,36),(890,16,220,13,30)]
HAND=(850.,17.,222.)
FINGERS=[(866,151,.9),(936,165,1.),(995,217,1.1),(951,279,1.)]
