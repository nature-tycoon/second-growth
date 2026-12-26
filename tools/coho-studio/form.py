# Coho salmon, a male in spawning colour: traced from side.png, breadths from top.png (the two line up pixel for pixel). Units are its pixels: x toward the nose, h up (640 - row), y to the side.
# The build itself is the trout's (tools/cutthroat-studio); this folder holds only what makes this fish a coho.
import numpy as np, math as m
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
OX,OH,K=783.6,49.,.0197              # the game's origin in pixels, and game units per pixel: the old model's length, nose and midline
MID=252.                             # the body's midline is level
CAPS=(700,1500,4500)                 # far, usual, close
R=lambda pts:np.array([(x,640-r) for x,r in pts],float)
# x, top row, bottom row, half breadth, squareness (1 oval, under 1 fuller)
BODY=[(190,356,424,3,1),(212,338,436,8,1),(240,327,439,24,1),(275,324,437,33,1),(315,318,438,42,1),(355,304,447,50,1),(400,291,473,58,1),(450,281,499,67,1),(495,271,515,76,1),(540,261,527,86,1),(600,250,534,98,1),(650,239,541,106,1),(700,226,546,111,1),(748,217,548,114,1),(800,218,550,115,1),(860,224,549,114,1),(920,237,542,111,1),(980,259,533,106,.98),(1040,285,519,97,.96),(1100,307,503,86,.94),(1150,324,486,72,.92),(1200,340,462,54,.9),(1228,349,444,42,.9),(1246,356,430,32,.92),(1257,362,419,23,.95),(1264,367,408,17,1),(1270,374,404,11,1),(1276,384,396,4,1)]
# Fins in the middle plane
MEDIAN={
 'dorsal':R([(750,217),(735,208),(705,183),(675,158),(645,139),(626,133),(612,138),(600,166),(587,193),(575,212),(558,234),(552,247),(562,253),(606,258),(622,300),(735,300)]),
 'adipose':R([(402,294),(388,287),(370,279),(348,275),(326,284),(317,300),(322,314),(345,316),(368,312),(388,325),(412,316)]),
 'tail':R([(290,332),(262,322),(225,300),(180,269),(135,241),(100,229),(80,227),(72,238),(80,275),(88,320),(103,375),(100,410),(92,445),(84,490),(74,522),(77,534),(100,534),(130,524),(170,501),(210,472),(258,444),(290,432)]),
 'anal':R([(497,514),(470,534),(440,556),(410,571),(392,575),(383,568),(365,543),(350,518),(335,487),(327,466),(315,455),(324,449),(356,448),(368,425),(420,440),(482,480)])}
# Paired fins: root, direction out along the fin, direction across it, outline in (along, across)
def unit(v):v=np.array(v,float);return v/np.linalg.norm(v)
PAIRED={
 'pectoral':((990,84,160),unit((-.70,.67,-.24)),unit((.6,.3,-.384)),[(-30,-17),(0,-24),(55,-44),(112,-64),(154,-64),(178,-42),(186,-8),(176,24),(126,33),(54,30),(0,22),(-30,15)]),
 'pelvic':((684,52,112),unit((-.70,.46,-.55)),unit((.72,.12,-.52)),[(-34,-20),(0,-30),(50,-52),(85,-58),(115,-44),(142,-14),(146,8),(130,20),(60,30),(0,24),(-34,18)])}
# Face, all in (x, h) seen from the side
EYE=(1147.5,257.)
MOUTH=R([(1280,407),(1262,405),(1249,401),(1236,399),(1222,402),(1206,409),(1190,417),(1174,426),(1158,437),(1144,445),(1131,449)])   # the upper jaw hooks down over the lower
JAWBONE=R([(1196,399),(1174,408),(1152,418),(1135,428),(1125,439),(1123,447),(1129,451)])
GILL=R([(1041,335),(1020,341),(1000,362),(985,388),(976,418),(982,440),(994,457),(1006,476),(1024,494),(1050,505)])
CHEEK=R([(1061,370),(1050,383),(1040,404),(1040,430),(1048,457),(1062,468),(1078,471),(1094,470)])
NOSTRIL=(1196.,271.)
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
