# Soft colour zones for the skin. SEX=drake paints the drake for the Blender board; the levels carry the hen's plain
# brown (BASE), and both coats are drawn per pixel in the game (mallard.js: the same edges, change both).
import os
Y=abs(y);COL=np.ones((len(x),3));DRAKE=os.environ.get('SEX','drake')=='drake'
def paint(w,c):
    global COL
    c=rgb(C[c]) if c in C else rgb(c);COL=COL+(c-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
up=.45*(x-850)+.89*(h-335)                            # along the neck
paint(1,'belly');paint(S((h-230)/80),'back');paint(S((x-720)/80),'breast');paint(S((up-60)/60),'crown')
paint(S((x-936-.5*np.clip(h-488,0,30))/6)*S((h-440)/6),'bill')
BASE=COL.copy()
if DRAKE:
    COL=np.ones((len(x),3));paint(1,'b4b2ab');paint(S((h-268)/50)*S((x-420)/60),'8b8277')
    paint(S((x-738+.25*(h-200)-.10*Y)/10),'5e3a2b');paint(S((416-x)/8),'1e211f')
    paint(S((up-46)/4),'e4e0d4');paint(S((up-64)/4),'1f4a34')
    paint(S((x-936-.5*np.clip(h-488,0,30))/6)*S((h-440)/6),'bill')
