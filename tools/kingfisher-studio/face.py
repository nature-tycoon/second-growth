# The kingfisher's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
tip=np.maximum(S((h-540)/36)*S((900-x)/20),S((734-x)/34)*S((h-448)/16))   # the crest keeps its points
keep=np.clip((985-x)/45,.04,1)*np.clip((h-60)/30,.12,1)*(1-.8*tip)       # so do the bill and thigh ends
smooth('skin',keep*np.where((h>410)&(x>850),.35,1),.8,int(80*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.5*g((e-20)/9)+np.where(e<17,5*np.sqrt(np.clip(1-(e/17)**2,0,1)),0)
d+=2.6*g((e-25)/7)*(1+.2*np.clip((h-E[2])/20,-1,1))              # lids, level above and below: a heavy upper lid scowls
d-=2.4*g((h-(E[2]-10))/12)*g((x-922)/16)*S((Y-14)/10)              # the hollow between eye and bill
d+=3.4*g((x-838)/36)*g((h-436)/26)*S((Y-28)/18)                   # ear coverts
bill=S((x-952)/12)
d-=2.4*g((h-gape(x))/2.4)*S((x-896)/14)*S((1134-x)/20)*S((Y-1)/3)  # where the bill closes
d-=2.2*g((x-956-.35*(h-438))/5)*S((h-404)/8)                     # feathers meet the bill
d-=2*g((x-978)/9)*g((h-456)/4)*S((Y-5)/5)                         # nostril
# grooves between the crest's feathers, running up and back
u=np.clip((h-505)/60,0,1);d-=3*S(u)*(.5-.5*np.cos(2*np.pi*((x+.62*(h-560))/21)))*S((612-h)/10)
u=S((790-x)/50)*S((h-440)/20)*S((540-h)/30);d-=2.6*u*(.5-.5*np.cos(2*np.pi*((h+.35*(x-740))/20)))
