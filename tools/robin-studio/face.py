# The robin's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((905-x)/45,.04,1)*np.clip((h-96)/30,.12,1)          # the bill and thigh ends stay crisp
face=np.clip((900-x)/40,.1,1)*np.where(x>800,.45,1)
smooth('skin',keep*np.where((h>420)&(x>840),.35,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
# the face, pushed in and out along the skin's own normals
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-5*g((e-20)/10)+np.where(e<17,5*np.sqrt(np.clip(1-(e/17)**2,0,1)),0)
d+=4*g((e-26)/7)*(1+.5*np.clip((h-E[2])/20,-1,1))               # lids
d-=3.5*g((h-(E[2]-2+.12*(x-880)))/11)*g((x-878)/16)*S((Y-14)/10)   # the hollow between eye and bill
d+=4*g((x-812)/38)*g((h-470)/30)*S((Y-30)/20)                     # ear coverts
bill=S((x-874)/12)
d-=2.6*g((h-gape(x))/2.4)*bill*S((988-x)/20)*S((Y-1)/3)          # where the bill closes
d-=2.2*g(np.hypot(x-903,h-525)/4)*S((Y-5)/4)                      # nostril
d-=2.4*g((x-893-.35*(h-512))/5)*S((h-488)/12)                     # feathers meet the bill
