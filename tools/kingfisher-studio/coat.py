# Colour zones for the skin: slate cap, white collar, slate breast band, white, rusty band, white belly. The game draws the
# same edges again per pixel (kingfisher.js zones): change both.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
edge=lambda v,s=5:S(v/s*.5+.5)
paint(1,'white')
low=np.interp(x,[590,630,690,740,815,880],[172,116,118,150,176,180])                 # the rusty band: its lower edge, and the white gap above it in front
top=208+92*S((Y-34)/66)+200*S((800-x)/50)
paint(edge(h-low)*edge(top-h)*edge(x-598,20),'rust')
bib=np.maximum(edge(h-(238+70*np.clip(Y/96,0,1.2)**2))*S((x-770)/20),edge(td+44))
paint(bib,'back');paint(S((x-800)/30)*bib,'breast')
collar=np.interp(x,[690,738,785,833,880,914],[380,365,353,348,334,322])
cap=np.interp(x,[690,740,800,846,872,890,910,935,960],[404,414,408,398,388,400,414,422,430])
paint(edge(h-collar),'white')
capw=edge(h-cap)
paint(capw,'crown')
bill=S((x-(956+.35*(h-438)))/6);bill=np.where(x>1000,1,bill)*(h>395)
paint(bill,'bill');paint(bill*S((1046-x)/70)*S((gape(x)+3-h)/5),'billbase')
BASE=COL
