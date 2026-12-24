# Soft colour zones for the skin: charcoal, a shade cooler on the back. Eye, bristles and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-760,h-494;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'belly')
paint(S((td+190)/90)*S((120-ta)/120),'breast')
paint(S((td+90)/80),'back');paint(S((ta-330)/90)*S((td+60)/50),'rump')
paint(S(((h-490)+.35*(x-830))/70),'crown')
paint(S((180-h)/36)*S((Y-28)/16),'thigh')
UNDER=COL.copy()
bill=S((x-957-.45*np.clip(h-556,0,40))/9);paint(bill,'bill')
BASE=COL
