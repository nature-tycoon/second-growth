# The crow's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((980-x)/45,.04,1)*np.clip((h-114)/30,.12,1)            # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>500)&(x>880),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4*g((e-18)/8)+np.where(e<15,4.6*np.sqrt(np.clip(1-(e/15)**2,0,1)),0)
d+=2.6*g((e-22)/7)*(1+.2*np.clip((h-E[2])/20,-1,1))              # lids, level above and below: a heavy upper lid scowls
d-=2.4*g((h-(E[2]-6))/11)*g((x-948)/14)*S((Y-14)/10)              # the hollow between eye and bill
d+=3.6*g((x-872)/36)*g((h-536)/28)*S((Y-30)/18)                   # ear coverts
d+=2.4*g((x-976)/22)*S((h-556)/9)*S((Y-3)/6)                      # bristly tufts lying over the nostrils
bill=S((x-954)/12)
d-=2.6*g((h-gape(x))/2.6)*bill*S((1066-x)/20)*S((Y-1)/3)         # where the bill closes
