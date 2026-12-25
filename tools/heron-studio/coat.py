# Soft colour zones for the skin. Eye, black stripe, bill, neck streaks and wrist patch are finished per pixel in the game (heron.js).
Y=abs(y);COL=np.ones((len(x),3));rx=(x-690)/U+690;rh=h/U;rY=Y/U                          # reference pixels
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s)/U;td=(-ax*FRAME.s+ah*FRAME.c)/U   # tailward, dorsal
paint(1,'belly');paint(S((ta-215)/40)*S((24-td)/24),'vent')
paint(np.maximum(S((td-8)/26),S((td+18)/30)*S((ta+40)/40)),'back')
up=S((rh-365-.55*(810-rx))/34);paint(S((40-ta)/40)*S((36-td)/40),'breast');paint(up,'neck')
paint(S((rh-572-.35*(800-rx))/16)*(rx>740),'head')
paint(S((252-rh)/10)*S((rY-8)/6)*S((rx-630)/8)*S((702-rx)/10),'thigh');paint(S((186-rh)/4),'leg')
UNDER=COL.copy()
stripe=S((rh-606)/4)*S((rx-770)/6)*S((838-rx)/6)*S((rY-7)/5);paint(stripe,'crown')
paint(S((rx-854)/5)*(rh>560),'bill')
BASE=COL
