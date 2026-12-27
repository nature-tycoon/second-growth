# Soft colour zones for the skin: sooty head, back and breast shading into blue. Eye, forehead streaks and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-830,h-420;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'belly');paint(S((td+20)/70),'rump')
hood=np.interp(td,[-170,-110,-70,-10,40],[-46,-30,8,110,205])      # how far tailward the dark reaches, belly to back
paint(S((hood+88-ta)/150)*S((-30-td)/50),'breast')                 # a dusky slate breast between
dark=S((hood+24-ta)/96);paint(dark,'back')
paint(S(((h-405)+.35*(x-830))/90),'crown')
paint(S((158-h)/26)*S((Y-28)/16)*S((x-600)/30),'thigh')
UNDER=COL.copy()
hw=np.interp(x,[960,985,1010,1035,1066],[24,18,12,8,4]);hh=np.interp(x,[960,985,1010,1035,1066],[21,20,16.5,11.5,4]);mid=np.interp(x,[960,985,1010,1035,1066],[487,485.5,482.5,477.5,470])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(963+.45*np.clip(h-484,0,40)))/9);bill=np.where(x>1000,1,bill)
paint(bill,'bill')
BASE=COL
