# Coastal cutthroat trout: the shape every step shares. Units are side.png pixels: x toward the nose, h up (640 - row), y to the side.
# For another fish, start here: trace its own profile, fins, face lines and triangle caps, and leave the other steps alone.
import numpy as np, math as m
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
OX,OH,K=783.,50.3,.0119              # the game's origin in pixels, and game units per pixel
MID=252.                             # the body's midline is level
CAPS=(700,1500,4500)                 # far, usual, close
R=lambda pts:np.array([(x,640-r) for x,r in pts],float)
# x, top row, bottom row, half breadth, squareness (1 oval, under 1 fuller)
BODY=[(196,352,412,3,1),(214,340,424,8,1),(240,328,434,17,1),(275,322,437,29,1),(330,314,438,40,1),(400,296,455,52,1),(470,285,480,65,1),(540,274,499,78,1),(620,263,512,90,1),(700,253,520,101,1),(780,248,525,106,1),(860,250,526,106,1),(940,257,522,103,.98),(1010,268,512,96,.96),(1070,286,498,88,.94),(1120,302,485,79,.92),(1160,316,472,69,.9),(1195,329,458,58,.9),(1225,343,441,45,.9),(1248,356,426,32,.92),(1262,368,413,20,.95),(1270,379,403,9,1)]
# Fins in the middle plane: outline, thickness at the root and the edge
MEDIAN={
 'dorsal':R([(752,252),(735,231),(702,196),(667,164),(643,155),(624,164),(603,192),(578,226),(558,254),(563,262),(606,268),(620,300),(735,300)]),
 'adipose':R([(410,296),(386,288),(362,281),(341,284),(328,298),(332,313),(352,314),(372,310),(390,325),(415,320)]),
 'tail':R([(292,335),(262,322),(222,299),(172,263),(126,243),(92,240),(77,253),(80,290),(93,335),(102,379),(95,417),(83,460),(76,500),(84,518),(110,519),(162,500),(212,462),(262,436),(292,425)]),
 'anal':R([(474,488),(442,466),(420,440),(385,430),(372,447),(329,452),(332,476),(342,512),(350,545),(361,560),(386,557),(422,530),(456,504)])}
# Paired fins: root, direction out along the fin, direction across it, outline in (along, across)
def unit(v):v=np.array(v,float);return v/np.linalg.norm(v)
PAIRED={
 'pectoral':((1012,86,176),unit((-.76,.52,-.36)),unit((.6,.3,-.384)),[(-28,-16),(0,-22),(50,-42),(105,-64),(146,-66),(168,-44),(176,-8),(166,24),(118,32),(50,28),(0,20),(-28,14)]),
 'pelvic':((682,46,137),unit((-.70,.42,-.54)),unit((.72,.12,-.52)),[(-28,-18),(0,-26),(45,-46),(92,-56),(116,-42),(124,-8),(112,20),(50,28),(0,22),(-28,16)])}
# Face, all in (x, h) seen from the side
EYE=(1173.,274.)
MOUTH=R([(1276,391),(1243,395),(1213,403),(1190,413),(1166,424),(1144,433)])          # one closed line, back to just behind the eye
JAWBONE=R([(1226,386),(1195,393),(1168,406),(1148,421),(1140,433)])                    # top edge of the upper jaw bone
GILL=R([(1062,322),(1030,342),(1009,375),(1004,402),(1011,429),(1031,457),(1060,479),(1092,491)])
CHEEK=R([(1093,350),(1074,378),(1068,403),(1074,427),(1090,444),(1116,452)])
NOSTRIL=(1225.,281.)
PAIRED={k:(o,u,unit(v-(v@u)*u),P) for k,(o,u,v,P) in PAIRED.items()}
def curve(P):
    for _ in range(2):P=np.vstack([P[:1],np.stack([.75*P[:-1]+.25*P[1:],.25*P[:-1]+.75*P[1:]],1).reshape(-1,2),P[-1:]])
    return P
GILL,CHEEK,JAWBONE,MOUTH=map(curve,(GILL,CHEEK,JAWBONE,MOUTH))
def near(P,x,h):
    # distance to a line of points, and which side (+ behind/below its direction of travel)
    d=np.full(np.shape(x),1e9);s=np.zeros(np.shape(x))
    for a,b in zip(P[:-1],P[1:]):
        u=b-a;t=np.clip(((x-a[0])*u[0]+(h-a[1])*u[1])/(u@u),0,1);dx,dh=x-a[0]-t*u[0],h-a[1]-t*u[1];q=np.hypot(dx,dh)
        s=np.where(q<d,np.sign(u[0]*dh-u[1]*dx),s);d=np.minimum(d,q)
    return d,s
