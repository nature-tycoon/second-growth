# Rough-skinned newt, standing: traced from side.png, breadths from top.png (they line up pixel for pixel). Units are its pixels: x toward the nose, h up from the ground, y out to the side.
# Three things are the real newt's, not the picture's: body and head level and lower to the ground, a slimmer trunk, and a tail a quarter longer (about as long as the body).
import numpy as np
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
CX,K=612.,.01045                     # the game's origin in pixels, and game units per pixel: the old newt's length and height
DIGIT=9.5
CAPS=(600,1400,4200)
# trunk, head and tail in one: x, top, bottom, half breadth, how much narrower the top is
BODY=[(-30,72,60,3,0),(-20,84,52,6,0),(5,99,46,9,0),(45,115,43,12,0),(110,131,42,16,0),(185,143,43,20,0),(260,152,45,25,0),(335,160,49,30,0),(410,168,54,36,0),(485,177,56,43,0),(555,189,50,54,.02),(600,196,45,67,.04),(650,202,39,83,.05),(710,207,35,95,.06),(770,209,34,100,.06),(830,208,34,99,.06),(890,204,37,94,.06),(940,200,44,88,.06),(980,197,53,84,.05),(1010,196,61,83,.05),(1040,196,68,86,.05),(1070,198,70,89,.06),(1100,198,71,91,.08),(1130,196,73,90,.1),(1160,192,75,85,.12),(1190,185,78,76,.12),(1215,177,82,64,.1),(1235,168,86,50,.08),(1248,158,91,36,.04),(1257,145,99,20,0),(1260,133,109,7,0)]
EYE=(1156.,153.,59.);EYE_R=22.
NOSTRIL=(1244.,146.,30.)
lip=lambda x:110+9*np.clip((x-1105)/140,0,1.05)**1.5
SHOULDER,HIP=(962.,118.,70.),(612.,114.,60.)     # where a leg swings from, and where its foot turns
WRIST,ANKLE=(968.,24.,170.),(612.,24.,162.)
# limbs: x, h, y; half height, half breadth
ARM=[(990,132,46,38,34),(966,126,80,36,33),(940,110,114,31,30),(925,88,140,29,29),(934,62,158,26,27),(956,37,169,21,24),(978,20,175,15,23),(994,13,178,10,20)]
LEG=[(592,124,34,42,38),(610,120,70,39,36),(634,104,102,34,33),(634,82,128,31,31),(615,56,146,28,29),(606,35,158,22,26),(617,19,167,15,25),(632,12,172,10,22)]
HAND,FOOT=(985.,13.,175.),(620.,13.,168.)
FINGERS=[(1008,217,.9),(1055,197,1.05),(1059,159,1.),(1025,132,.88)]     # x, y of each tip: four in front, five behind
TOES=[(603,224,.88),(655,235,1.05),(700,208,1.1),(702,167,1.),(666,134,.88)]
