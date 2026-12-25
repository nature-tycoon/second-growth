# The eagle's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((980-x)/36,.05,1)*np.clip((h-84)/30,.12,1)             # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>500)&(x>880),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<24));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-3.8*g((e-17)/8)+np.where(e<14.5,4.4*np.sqrt(np.clip(1-(e/14.5)**2,0,1)),0)
brow=E[2]+15-.16*(x-E[0])                                          # the brow ridge: a heavy shelf out over the eye, dipping a little to the bill
d+=6.4*g((h-brow)/7)*g((x-(E[0]+8))/32)*S((Y-12)/14)
d-=2.8*g((h-(E[2]-8))/12)*g((x-956)/14)*S((Y-10)/8)               # the hollow between eye and bill
d+=3*g((x-886)/36)*g((h-522)/28)*S((Y-28)/18)                     # cheek
d+=1.8*g((x-976)/8)*S((h-540)/8)*S((998-x)/10)                    # the cere's soft swelling
d-=2.4*g((h-gape(x))/2.8)*S((x-926)/14)*S((1000-x)/10)*S((Y-1)/3) # where the bill closes
d+=2.0*g((h-gape(x))/9)*g((x-938)/16)*S((Y-12)/8)                 # the fleshy yellow corner of the mouth
