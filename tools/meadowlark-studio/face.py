# The western meadowlark's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((946-x)/45,.04,1)*np.clip((h-98)/32,.12,1)          # the bill and thigh ends stay crisp
smooth('skin',keep*np.where((h>430)&(x>856),.4,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.5*g((e-18.5)/9)+np.where(e<15.5,4.6*np.sqrt(np.clip(1-(e/15.5)**2,0,1)),0)
d+=2.6*g((e-23.5)/7)                                              # soft even lids: a heavy brow makes a bird look cross
d-=3*g((h-(E[2]-3+.10*(x-900)))/11)*g((x-900)/16)*S((Y-14)/10)    # the hollow between eye and bill
d+=3.5*g((x-822)/38)*g((h-488)/28)*S((Y-30)/20)                   # ear coverts
bill=S((x-908)/12)
d-=2.2*g((h-gape(x))/2.3)*bill*S((1026-x)/20)*S((Y-1)/3)          # where the bill closes
d-=1.8*g(np.hypot((x-938)*.7,h-528)/3.6)*S((Y-5)/4)               # nostril
d-=2.2*g((x-917-.35*(h-512))/5)*S((h-494)/12)                     # feathers meet the bill
