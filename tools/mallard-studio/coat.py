# Soft colour zones for the skin. SEX=hen leaves the hen's plain brown; otherwise the drake is painted for the Blender board.
# The levels carry only the hen's brown (BASE): both coats are drawn per pixel in the game (mallard.js, the same edges: change both).
import os
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    c=rgb(C[c]) if c in C else rgb(c);COL=COL+(c-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ring=np.where(x>800,h-380-.24*(x-835),-99)                                # up from the lower edge of the neck ring
face=S((x-964-.42*(h-505))/5)*S((h-470)/5)
paint(1,'belly');paint(S((h-270)/60),'back');paint(S((x-780)/60),'breast');paint(S((ring+20)/40),'crown');paint(face,'bill')
BASE=COL.copy()
if os.environ.get('SEX')!='hen':
    COL=np.ones((len(x),3));paint(1,'b0aea8');paint(S((h-318+.1*(x-700))/40)*S((x-470)/60),'857c70')
    paint(S((x-np.interp(h,[110,152,230,330,378],[842,858,876,860,833]))/6),'5c3a34');paint(S((420+.6*(h-160)-x)/6),'1c211f')
    paint(S(ring/2),'e4e0d4');paint(S((ring-13)/2),'1c4a33');paint(face,'bill')
