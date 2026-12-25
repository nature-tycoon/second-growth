# Colour zones for the skin, the male's (SEX=hen: the female's, for her board). The game draws both per pixel (hummingbird.js): change both.
Y=abs(y);COL=np.ones((len(x),3));HEN=os.environ.get('SEX')=='hen'
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
fray=5*np.sin(ta*.11+Y*.05)+3*np.sin(ta*.23+1.7)
paint(1,'flank' if HEN else 'back')
if HEN:paint(S((td-np.interp(ta,[-120,0,120,260,400],[52,46,20,34,70])-fray)/18),'green')
else:paint(.35*S((td-60)/30),'crown')
pale=np.interp(ta,[-60,0,10,38,47,65,120,205,290,340,400,450],[60,52,45,-5,-50,-108,-130,-134,-118,-45,14,24])   # the white breast, narrowing under the belly, and the vent
paint(S((pale+8+fray-td)/16),'breast')
face=S((h-np.interp(x,[700,745,800,845,890,935],[400,398,415,446,456,463]))/6)*S((x-690)/20)
paint(face,'green' if HEN else 'back');paint(face*S((h-512)/18)*(1 if HEN else .6),'green' if HEN else 'crown')
low=np.interp(x,[738,760,800,840,870],[384,366,346,333,322]);up=np.interp(x,[745,752,800,845,890,935],[395,402,415,446,456,463])
throat=S((h-low+3)/6)*S((up+3-h)/6)*S((x-738)/8);paint(throat,'throat' if HEN else 'gorget')
paint(S((1-np.hypot((x-818)/13,(h-489)/9))/.3)*S((Y-30)/10),'white')
paint(S((96-h)/16)*S((Y-28)/12),'thigh')
bill=S((x-(930+.3*np.abs(h-481)))/6)*(h>455);paint(bill,'bill')
BASE=COL
