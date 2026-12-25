# The woodpecker's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
tip=S((840-x)/30)*S((h-566)/20)                                       # the crest keeps its points
keep=np.clip((1012-x)/45,.04,1)*np.clip((h-84)/30,.12,1)*(1-.85*tip)  # so do the bill and thigh ends
smooth('skin',keep*np.where((h>505)&(x>850),.35,1),.8,int(80*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-3.5*g((e-18)/8)+np.where(e<15,4.2*np.sqrt(np.clip(1-(e/15)**2,0,1)),0)
d+=2.4*g((e-22)/7)*(1+.2*np.clip((h-E[2])/20,-1,1))              # lids, level above and below: a heavy upper lid scowls
d-=2.0*g((h-(E[2]-4))/10)*g((x-966)/14)*S((Y-14)/10)              # the hollow between eye and bill
d+=3*g((x-885)/34)*g((h-538)/24)*S((Y-30)/18)                     # ear coverts
d+=2.6*g((x-946-.35*(h-527))/40)*g((h-527-.35*(x-946))/12)*S((Y-14)/10)   # the moustache stripe stands a little proud
bill=S((x-992)/12)
d-=2.4*g((h-gape(x))/2.6)*S((x-972)/12)*S((1112-x)/20)*S((Y-1)/3) # where the bill closes
d-=2*g((x-994)/5)*S((h-528)/8)                                    # feathers meet the bill
d-=1.8*g((x-1012)/9)*g((h-558)/3.6)*S((Y-5)/5)                    # nostril
u=S((930-x)/40)*S((h-592-.25*(x-900))/14);d-=2.4*u*(.5-.5*np.cos(2*np.pi*((h-.28*(x-860))/17)))*S((x-790)/30)   # grooves between the crest's feathers
