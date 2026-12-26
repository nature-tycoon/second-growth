# The Pacific wren's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((948-x)/45,.04,1)*np.clip((h-118)/36,.12,1)          # the bill and thigh ends stay crisp
smooth('skin',keep*np.where((h>450)&(x>860),.5,1),.8,int(110*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.5*g((e-18.5)/9)+np.where(e<16.5,5*np.sqrt(np.clip(1-(e/16.5)**2,0,1)),0)
d+=2.6*g((e-24)/7)                                                # soft even lids: a heavy brow makes a wren look cross
d-=3*g((h-(E[2]+2+.06*(x-905)))/10)*g((x-908)/14)*S((Y-14)/10)    # the hollow between eye and bill
d+=4*g((x-822)/40)*g((h-474)/30)*S((Y-28)/18)                     # ear coverts
bill=S((x-916)/12)
d-=2.0*g((h-gape(x))/2.2)*bill*S((1010-x)/20)*S((Y-1)/3)          # where the bill closes
d-=1.7*g(np.hypot(x-946,h-522)/3.4)*S((Y-4)/4)                    # nostril
d-=2*g((x-930-.35*(h-512))/5)*S((h-494)/12)                       # feathers meet the bill
