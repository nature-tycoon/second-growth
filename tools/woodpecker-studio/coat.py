# Colour zones for the skin: charcoal, with the red crest and moustache, the white face stripes and neck stripe. The game draws the same
# edges again per pixel (woodpecker.js): change both.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
ax,ah=x-FRAME.o[0],h-FRAME.o[1];ta=-(ax*FRAME.c+ah*FRAME.s);td=-ax*FRAME.s+ah*FRAME.c   # tailward, dorsal
edge=lambda v,s=4:S(v/s*.5+.5)
def between(v,lo,hi):return edge(v-lo)*edge(hi-v)
paint(1,'belly');paint(S((td+190)/90)*S((120-ta)/120),'breast');paint(S((td+90)/80),'back');paint(S((ta-330)/90)*S((td+100)/50),'rump')
paint(S((130-h)/30)*S((Y-28)/16),'thigh')
left=np.interp(h,[300,350,395,425,440,500,540,560],[838,842,850,836,832,834,828,826]);right=np.interp(h,[300,350,385,425,470,500,512],[842,864,882,880,872,872,880])
paint(between(x,left,right)*edge(h-300,20)*edge(542-h),'white')                                                     # down the side of the neck
top=np.interp(x,[826,870,900,940,966,1000],[546,549,552,550,556,558]);low=np.interp(x,[826,868,890,905,930,960,990],[500,504,514,520,530,543,548])
paint(between(h,low,top)*edge(x-826)*edge(1000-x),'white')                                                             # across the cheek
paint(edge(np.interp(x,[890,930,970,1015],[491,502,518,532])-h)*edge(h-np.interp(x,[890,935],[482,470]))*edge(x-890-.2*(h-480)),'white')   # the chin
paint(edge(1-np.hypot(((x-947)+.36*(h-527))/47,((h-527)-.36*(x-947))/12.5),.12),'crown')                               # the moustache
cap=np.interp(x,[780,815,835,850,870,895,920,950,975,998],[540,552,560,570,583,597,602,595,578,570])
mask=edge(h-top)*edge(cap-h)*edge(x-822)
paint(mask,'mask')
brow=np.interp(x,[842,880,915,945],[571,584,593.5,590]);paint(mask*edge(1-abs(h-brow)/5,.6)*S((x-838)/12)*S((952-x)/14),'white')   # the line over the eye
paint(edge(h-cap)*edge(x-770),'crown')
bill=S((x-(996+.2*(h-548)))/6)*(h>515);paint(bill,'bill')
BASE=COL
