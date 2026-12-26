# Soft colour zones for the skin. The neck's edge, white cheek, bars, rump and bill are finished per pixel in the game (canada_goose.js, the same edges: change both).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-800,h-304;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c                 # tailward, dorsal
paint(1,'flank');paint(S((x-770)/90),'breast');paint(S((-40-td)/40)*S((x-600)/60),'breast')
paint(np.maximum(S((640-x+.55*(168-h))/22)*S((14-td)/14),0),'vent')
paint(S((td-26)/40)*S((ta+40)/50),'back')
paint(S((td-8)/8)*S((ta-262)/40)*(ta<352),'tail');paint(S((ta-348)/8),'vent')
paint(S((h-(400+.25*(x-812)))/5)*(x>795),'neck')
cheek=np.minimum.reduce([(913-x)*.72-(h-582)*.69,x-847-.08*np.abs(h-604),634-h,h-(568+.20*(878-x))])
paint(S((cheek+1.5)/3)*(h>560),'cheek')
paint(S((x-921-.30*(h-600))/4)*(h>570),'bill')
BASE=COL.copy()
