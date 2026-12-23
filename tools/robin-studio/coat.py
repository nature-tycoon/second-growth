# Soft colour zones for the skin. Eye, white arcs, throat streaks and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back')
ax,ah=x-800,h-378;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
side=td+34-np.interp(ta,[-80,-20,20,110,220,300],[86,58,36,0,-6,-10])
paint(S((26-side)/26)*S((430-h)/16),'breast')
paint(S((ta-206)/30)*S((14-td)/22),'white')                                       # under the tail
paint(S((252-1.2*Y-h)/34)*(x>640)*S((x-600)/80),'white')                         # the belly, a wedge up between the legs
paint(S((ta-300)/60)*S((14-td)/20)*.6,'vent');paint(S((148-h)/14)*S((ta-100)/30),'white')
UNDER=COL.copy();line=404+np.interp(x,[720,780,830,890],[92,44,12,10])
hood=S((h-(404+np.interp(x,[720,780,830,890],[92,44,12,10])))/24)
paint(hood,'crown')
wide=np.interp(h,[404,440,470,495],[72,58,42,30])
throat=S((wide-Y)/9)*S((x-830)/20)*S((500-h)/8)*S((h-(402+.10*Y))/14)
paint(throat,'white')
hw=np.interp(x,[872,900,925,950,990],[27,20.5,15,11,6]);hh=np.interp(x,[872,900,925,950,990],[19,20,18,14,9]);mid=np.interp(x,[872,900,925,950,990],[507,513,516.5,518,512])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(874+.5*np.clip(h-506,0,40)))/8);bill=np.where(x>918,1,bill)
paint(bill,'bill');paint(bill*S((x-945)/36)*S((h-gape(x)+6)/8)*.85,'tip')
# What the levels carry: near the hood's edge, the colour beneath it. The game draws that edge and the throat per pixel (birdCoat).
BASE=np.where((h<line+50)[:,None],UNDER,COL)
