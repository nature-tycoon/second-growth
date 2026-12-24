# Soft colour zones for the skin. The eye, belly band, shoulder mottling, bill and cere are finished per pixel in the game (hawk.js).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'belly');paint(S((40-ta)/110),'breast')
paint(S((td-20)/46),'back');paint(S((ta-290)/60)*S((td-30)/30),'rump')
hood=S(((h-496)-.55*(x-880)+.0*Y)/44+.5)                           # the brown head comes down the neck's sides, the throat stays pale
paint(hood*S((ta+40)/-40),'nape');paint(hood*S((h-508)/40),'face');paint(S((h-572)/26),'crown')
paint(S((250-h)/60)*S((Y-30)/20)*S((x-600)/30),'thigh')
UNDER=COL.copy()
paint(S((x-966)/4)*S((988-x-.35*(h-556))/6)*S((h-538)/6),'cere');paint(S((x-981-.0*h)/6)+S((x-966)/5)*S((540-h)/4),'bill')
BASE=COL
