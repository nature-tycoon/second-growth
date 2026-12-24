# Soft colour zones for the skin. The black V, head stripes, yellow of the face, streaks, eye and the bill's closing line are drawn per pixel in the game (meadowlark.js).
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back')
ax,ah=x-800,h-430;ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
side=td-np.interp(ta,[-60,0,60,150,240,330,400],[60,8,-32,-34,-30,-20,-8])
under=S((14-side)/30)*S((470-h)/26);paint(under,'flank')                          # whitish flanks and vent, under the wing
paint(S((h-452)/30)*S((x-745)/50)*S((x-(800+.4*(520-h)))/40),'cheek')
line=np.interp(h,[160,205,255,310,360,410,460],[672,696,742,790,812,826,846])     # the bright yellow, breast to belly
paint(S((x-line)/26+.2)*S((h-150)/12)*S((478-h)/20),'yellow')
paint(S((200-h)/18)*S((Y-24)/12)*S((728-x)/20),'thigh')
BASE=COL.copy()                                                                    # what the levels carry: the game draws the rest on it
# the same marks for the Blender board
crown=S((h-(548+.02*(x-860)))/8)*S((x-740)/30);paint(crown,'crown');paint(S((9-Y)/5)*S((h-530)/20)*(x<915),'pale')
brow=S((9-abs(h-np.interp(x,[750,786,836,866,920],[512,532,547,549,543])))/5)*S((x-752)/20);paint(brow*S((880-x)/20),'pale');paint(brow*S((x-862)/20),'yellow')
paint(S((8-abs(h-np.interp(x,[760,846],[505,523])))/5)*S((x-752)/14)*(x<850),'crown')
paint(S((x-np.interp(h,[440,463,488,508],[848,850,868,900]))/8)*S((512-h)/8)*S((h-430)/10),'yellow')
top=np.interp(Y,[0,20,48,74],[388,402,448,470]);bot=np.interp(Y,[0,28,46,58,76],[302,312,342,384,446])
COL=COL+(np.array([.10,.09,.085])-COL)*(S((top-h)/6)*S((h-bot)/6)*S((x-800)/12)*(Y<80))[:,None]
hw=np.interp(x,[905,930,960,990,1034],[27,19,13.5,9,2.5]);hh=np.interp(x,[905,930,960,990,1034],[15,18,15,10,3]);mid=np.interp(x,[905,930,960,1034],[521,522.5,521.5,515])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(910+.5*np.clip(h-512,0,40)))/8);bill=np.where(x>956,1,bill)*(h>490)
for K_ in('C','B'):
    t=COL if K_=='C' else BASE
    for w,c in((bill,'bill'),(bill*S((h-gape(x)-6)/9),'ridge')):t=t+(rgb(C[c])-t)*np.clip(w,0,1)[:,None]
    if K_=='C':COL=t
    else:BASE=t
