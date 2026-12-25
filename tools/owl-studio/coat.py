# Soft colour zones for the skin. Eyes, rims, brows, bars and blotches are drawn per pixel in the game (owl.js).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'belly');paint(S((40-ta)/110),'breast')
paint(np.maximum(S((td-20)/46),S((td+22)/40)*S((ta+90)/50)*S((300-ta)/80)*(1-S((x-588)/14)*S((222-h)/30))),'back')
paint(S((td-6)/12)*S((ta-225)/40),'back')                                              # the rump, down to the tail
paint(S((150-h)/50)*S((Y-20)/16)*S((x-590)/30),'thigh')
paint(S((h-446)/30)*S((812-x+.35*(h-530))/26),'head');paint(S((h-572)/18),'head')
paint(S((1.15-np.hypot(Y/74,(h-440)/26))/.35)*S((x-780)/20),'white')
u=(x-816)*.74+(Y-50)*.67;t=(h-534)*np.where(h<534,1.17,1);r=.7*np.sqrt(np.maximum((x-816)**2+(Y-50)**2-u*u+t*t,0))+.3*np.hypot(1.04*(Y-41),t)
disc=S((x-770)/16)*S((542+.78*(Y-8)-h)/6)*S((58-r)/5)
paint(disc,'face');paint(disc*S((56-Y)/16),'brow')
paint(S((h-612)/14)*S((Y-40)/16),'tuft')
UNDER=COL.copy()
paint(S((x-866)/5)*S((h-462)/4)*S((528-h)/6)*S((16-Y)/3),'bill')
BASE=COL
