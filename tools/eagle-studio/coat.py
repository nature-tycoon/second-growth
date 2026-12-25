# Soft colour zones for the skin. The eye, the head's ragged edge, bill and cere are finished per pixel in the game (eagle.js).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'belly');paint(S((40-ta)/110),'breast')
paint(np.maximum(S((td-20)/46),S((td+22)/40)*S((ta+90)/50)*S((330-ta)/90)),'back')
paint(S((230-h)/60)*S((Y-30)/20)*S((x-570)/30),'thigh')
line=np.interp(x,*HOOD);tooth=abs(((np.arctan2(y,x-790)*9)%1)-.5)*2                    # points round the neck
paint(S((h-line-14*tooth+7)/7+.5)*(x>745),'head')
UNDER=COL.copy()
paint(S((x-966-.12*(h-545))/4)*np.maximum(S((h-514)/4),S((x-990)/4)),'bill');paint(S((x-960)/6)*S((534-h)/4)*S((h-512)/4),'bill')
paint(S((x-920)/6)*S((980-x)/6)*S((6-abs(h-gape(x)))/3)*S((Y-6)/6),'bill')
BASE=COL
