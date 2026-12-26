# Soft colour zones for the skin. The hood, rufous face, breast band and bill are finished per pixel in the game (barn_swallow.js, the same edges: change both).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
paint(1,'breast');paint(S((ta-250)/80),'vent')
side=np.interp(ta,[-60,-20,40,140,240,320,390],[30,12,2,-6,-5,-5,-7])                      # the blue back's lower edge, along the flank
paint(S((td-side+4)/8),'back')
neck=S((h-np.interp(x,[740,780,810,835,860],[262,238,214,206,206]))/7)*S((x-742)/10)     # everything above the breast band's lower edge
paint(neck,'band')
low=np.interp(x,[790,812,835,858,880],[262,248,236,229,228]);up=np.interp(x,[790,806,828,850,872],[266,274,275,277,284])
throat=S((h-low)/5)*S((up-h)/5)*S((x-794)/6);paint(throat,'rust')
paint(S((x-848-.35*(Y-8))/6)*S((h-286)/5)*S((332-h)/6),'rust')                            # the forehead
paint(S((x-(874+.25*np.abs(h-284)))/4)*(h>266),'bill')
BASE=COL
