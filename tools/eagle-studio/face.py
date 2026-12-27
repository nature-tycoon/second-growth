# The eagle's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((980-x)/36,.05,1)*np.clip((h-84)/30,.12,1)             # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>500)&(x>880),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<24));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-7.5*g(e/21)+np.where(e<13.5,4.6*np.sqrt(np.clip(1-(e/13.5)**2,0,1)),0)   # the eye, set deep
brow=E[2]+14.5-.2*(x-E[0])                                          # the brow ridge: a heavy shelf out over the eye, dipping a little to the bill
d+=9*np.where(h>brow,g((h-brow)/9),g((h-brow)/5.5))*S((x-E[0]+42)/34)*S((E[0]+42-x)/30)*S((Y-20)/14)*(1-S((n[:,2]-.3)/.4))   # sharp below, easing into the crown above; it pushes out, never up, or it stands over the crown from the side
d-=1.6*g((h-(E[2]-8))/12)*g((x-956)/14)*S((Y-10)/8)               # the hollow between eye and bill
d+=3*g((x-886)/36)*g((h-522)/28)*S((Y-28)/18)                     # cheek
d+=1.8*g((x-976)/8)*S((h-540)/8)*S((998-x)/10)                    # the cere's soft swelling
d-=2.4*g((h-gape(x))/2.8)*S((x-926)/14)*S((1000-x)/10)*S((Y-1)/3) # where the bill closes
d+=2.0*g((h-gape(x))/9)*g((x-938)/16)*S((Y-12)/8)                 # the fleshy yellow corner of the mouth
