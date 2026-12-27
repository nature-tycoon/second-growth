# The jay's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
tip=S((h-560)/40)*S((900-x)/20)                                     # the crest keeps its points
keep=np.clip((985-x)/45,.04,1)*np.clip((h-108)/30,.12,1)*(1-.72*tip)   # so do the bill and thigh ends
smooth('skin',keep*np.where((h>440)&(x>880),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.5*g((e-19)/9)+np.where(e<16,5*np.sqrt(np.clip(1-(e/16)**2,0,1)),0)
d+=2.6*g((e-24)/7)*(1+.2*np.clip((h-E[2])/20,-1,1))              # lids, level above and below: a heavy upper lid scowls
d-=2.6*g((h-(E[2]-3+.06*(x-950)))/11)*g((x-952)/15)*S((Y-14)/10)  # the hollow between eye and bill
d+=3.8*g((x-880)/34)*g((h-466)/27)*S((Y-28)/18)                   # ear coverts
d+=3*g((x-972)/16)*g((h-500)/10)*S((Y-3)/6)                       # bristly tufts over the nostrils
bill=S((x-960)/12)
d-=2.4*g((h-gape(x))/2.4)*bill*S((1060-x)/20)*S((Y-1)/3)         # where the bill closes
d-=2*g((x-968-.3*(h-486))/5)*S((h-470)/12)                       # feathers meet the bill
# shallow grooves down the crest, between its feathers
u=np.clip((h-545)/60,0,1);d-=2.4*S(u)*S((655-h)/12)*(.5-.5*np.cos(2*np.pi*((x+.62*(h-560))/19)))
