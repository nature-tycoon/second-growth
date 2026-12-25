# Soft colour zones for the skin. SEX=hen leaves the hen's plain brown; otherwise the drake is painted for the Blender board.
# The levels carry only the hen's brown (BASE): both coats are drawn per pixel in the game (woodduck.js, the same edges: change both).
import os
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    c=rgb(C[c]) if c in C else rgb(c);COL=COL+(c-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
neck=np.where(x>795,h-398,-99);face=S((x-969-.62*np.clip(h-478,0,60)*(h>478))/4)*S((h-448)/5)
paint(1,'belly');paint(S((h-176)/40),'breast');paint(S((h-290)/50),'back');paint(S((neck+10)/30),'crown');paint(face,'bill')
BASE=COL.copy()
if os.environ.get('SEX')!='hen':
    COL=np.ones((len(x),3));paint(1,'d8d4c8');paint(S((h-176-.12*(x-700))/10),'b08c54');paint(S((h-318)/16)*S((820-x)/10),'34352a')
    paint(S((x-np.interp(h,[150,240,340],[850,826,800]))/4),'1a1a1a');paint(S((x-np.interp(h,[150,240,340],[866,843,812]))/4),'dcd8cc');paint(S((x-np.interp(h,[150,240,340],[880,857,822]))/4)*S((h-190)/20),'6a2f28')
    paint(S((540-x)/8)*S((h-160)/10),'4c2026');paint(S((430-x)/8),'2a2b24')
    paint(S(neck/4),'1d1c1c');paint(S((h-512)/16)*S(neck),'1c4733');paint(S((40-abs(h-455))/4)*S((x-880)/6)*S(neck),'dcd8cc');paint(face,'bill')
