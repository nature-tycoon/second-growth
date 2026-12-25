# The hawk's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((984-x)/36,.05,1)*np.clip((h-104)/30,.12,1)            # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>505)&(x>880),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<24));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-3.6*g((e-18)/8)+np.where(e<16,4.6*np.sqrt(np.clip(1-(e/16)**2,0,1)),0)
brow=E[2]+17-.10*(x-E[0])                                          # the brow ridge: a soft shelf, nearly level, so it shades the eye and does not scowl
d+=4.6*g((h-brow)/7)*g((x-(E[0]+4))/30)*S((Y-14)/14)
d-=2.4*g((h-(E[2]-6))/12)*g((x-956)/14)*S((Y-10)/8)               # the hollow between eye and bill
d+=3*g((x-884)/36)*g((h-536)/30)*S((Y-28)/18)                     # cheek
d+=1.8*g((x-974)/8)*S((h-546)/8)*S((998-x)/10)                    # the cere's soft swelling
d-=2.2*g((h-gape(x))/2.6)*S((x-934)/14)*S((1000-x)/10)*S((Y-1)/3) # where the bill closes
