# The owl's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
# The face is two shallow dishes turned about 40 degrees out from straight ahead, not one flat plate, so each eye shows from the side too.
p=co();x,y,h=p.T
keep=np.clip((886-x)/30,.05,1)*np.clip((h-66)/30,.12,1)*np.clip((640-h)/40,.08,1)          # the bill, thigh ends and tuft tips keep their shape
smooth('skin',keep*np.where((h>480)&(x>760),.35,1)*np.clip((np.sqrt((x-810)**2+(abs(y)-45)**2+(h-543)**2)-25)/14,.04,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
E=np.array([810.,45.,543.])                                         # the middle of the eyeball (HEAD in form.py; owl.js draws the iris on it)
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(h-E[2])**2);front=S((x-752)/34)*S((h-462)/14)
u=(x-816)*.74+(Y-50)*.67;t=(h-534)*np.where(h<534,1.17,1);r=.7*np.sqrt(np.maximum((x-816)**2+(Y-50)**2-u*u+t*t,0))+.3*np.hypot(1.04*(Y-41),t)                                              # out from the middle of one dish
d=front*(4.2*g((r-60)/8)*S((Y-34)/22)*S((842-x)/26)-2.2*g((r-34)/17)*S((Y-14)/14))   # its raised ruff, and the hollow inside it
brow=538+.78*(Y-8)                                                  # the brow: a ridge from over the bill out to the tuft. It pushes forward, never up
d+=front*6.0*np.where(h>brow,g((h-brow-5)/11),g((h-brow-5)/6))*S((Y-4)/8)*S((84-Y)/16)*np.clip((e-23)/4,0,1)
d+=front*3.0*g((Y-15)/10)*g((h-508)/20)                             # bristles either side of the bill
L=np.array([.86,0,.51]);side=np.c_[x,Y,h]-E;fore=side@np.array([L[0],L[2],0]);out=np.sqrt(np.maximum(e*e-fore*fore,0));flat=S((e-23.4)/2)*S((44-out)/20)*S((brow+1-h)/9)*S((Y-20)/14)*S((fore+30)/18)
face=n[:,0]*L[0]+np.sign(y)*n[:,1]*L[2]
d=d*(1-flat)+flat*np.clip((10-fore)/np.maximum(face,.35),-16,16)     # the socket: flat round the ball, square to the way it looks, so the eye shows as a true circle
d-=front*(1-flat)*2.2*g((Y-24)/7)*g((h-530)/16)                              # the crease between them and the eye
