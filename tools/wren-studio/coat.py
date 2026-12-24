# Soft colour zones for the skin. Eye, eyebrow, barring and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back');paint(S((h-440)/70)*S((x-690)/80),'crown')
# paler tawny below a long soft line from the bill, under the wing, to the vent
line=np.interp(x,[470,560,680,760,830,880,935],[250,262,300,372,448,484,506])
low=S((line+34-h)/90);paint(low,'breast')
paint(low*S((730-x)/200)*.8,'belly');paint(low*S((250-h)/70)*S((800-x)/160)*.5,'belly')
paint(low*S((Y-80)/60)*S((760-x)/120)*.6,'flank');paint(S((500-x)/40)*S((330-h)/60)*.6,'flank')
paint(S((h-300)/190)*S((x-740)/190)*low*.7,'throat')
paint(S((190-h)/18)*S((Y-78)/12),'thigh')
hw=np.interp(x,[915,936,960,985,1016],[23,16,10.5,6.5,3]);hh=np.interp(x,[915,936,960,985,1016],[19,16.5,13.5,9,4]);mid=np.interp(x,[915,936,960,1016],[514,518,519,517])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(918+.4*np.clip(h-512,0,40)))/8);bill=np.where(x>955,1,bill)*(h>488)
paint(bill,'bill');paint(bill*S((gape(x)+1-h)/4)*S((985-x)/50),'base')
BASE=COL
