# The thrush's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((938-x)/45,.04,1)*np.clip((h-106)/30,.12,1)          # the bill and thigh ends stay crisp
smooth('skin',keep*np.where((h>420)&(x>860),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.5*g((e-19)/9)+np.where(e<17,5*np.sqrt(np.clip(1-(e/17)**2,0,1)),0)
d+=3*g((e-25)/7)*(1+.5*np.clip((h-E[2])/20,-1,1))              # lids
d-=3*g((h-(E[2]+1+.10*(x-905)))/10)*g((x-906)/14)*S((Y-14)/10)    # the hollow between eye and bill
d+=3.5*g((x-842)/34)*g((h-458)/26)*S((Y-28)/18)                   # ear coverts
bill=S((x-908)/12)
d-=2.2*g((h-gape(x))/2.2)*bill*S((1003-x)/20)*S((Y-1)/3)         # where the bill closes
d-=1.9*g(np.hypot(x-944,h-505)/3.6)*S((Y-4)/4)                    # nostril
d-=2*g((x-922-.35*(h-496))/5)*S((h-474)/12)                       # feathers meet the bill
