# Soft colour zones for the skin. Eye, spectacle, cheek mottling, breast spots and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back')
ax,ah=x-800,h-391;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
side=td+34-np.interp(ta,[-80,-20,20,110,220,300],[86,58,36,0,-6,-10])
low=S((26-side)/26)*S((432-h)/16)
paint(low,'white')
paint(low*S((h-250)/130)*S((x-690)/80),'buff')                                    # buffy breast, paler down to the belly
paint(S((26-side)/26)*S((Y-50)/50)*S((ta-10)/60)*.75,'flank');paint(S((ta-190)/40)*S((14-td)/22)*.55,'flank')
paint(S((150-h)/14)*S((ta-90)/30),'thigh')
UNDER=COL.copy()
# the buff throat and neck run up in front of this line (front(h) in thrush.js), brown behind it
line=np.interp(h,[404,430,450,468,480,490],[800,808,822,858,902,930])
buff=S((h-404)/20)*S((x-line)/20)*S((492-h)/8);paint(buff,'buff')
hood=S((h-404)/20)*(1-buff);paint(hood*S((h-430)/60),'crown')
hw=np.interp(x,[905,936,960,980,1007],[23,17,11,7,4]);hh=np.interp(x,[905,936,960,980,1007],[18,17,14,10,5]);mid=np.interp(x,[905,936,970,1007],[491,496,503,509])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(908+.5*np.clip(h-488,0,40)))/8);bill=np.where(x>950,1,bill)*S((h-gape(x)+4+np.clip((x-908)*.35,0,12))/4)     # (the chin below stays buff)
paint(bill,'bill');paint(bill*S((gape(x)+2-h)/4)*S((978-x)/40),'base')
# What the levels carry: near the throat's edge, the brown behind it. The game draws that edge per pixel (birdCoat).
BASE=np.where((h>424)[:,None]&(x<925)[:,None],np.where((bill>.5)[:,None],COL,rgb(C['crown'])*S((h-430)/60)[:,None]+rgb(C['back'])*(1-S((h-430)/60))[:,None]),COL)
