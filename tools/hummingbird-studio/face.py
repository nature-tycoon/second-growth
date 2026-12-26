# The hummingbird's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((950-x)/45,.04,1)*np.clip((h-78)/30,.12,1)          # the bill and thigh ends stay crisp
smooth('skin',keep*np.where((h>420)&(x>820),.5,1),.8,int(95*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<25));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-4.2*g((e-21)/9)+np.where(e<18.5,5*np.sqrt(np.clip(1-(e/18.5)**2,0,1)),0)
d+=2.4*g((e-26)/7)                                                # soft even lids
d-=2.8*g((h-(E[2]-2))/11)*g((x-896)/16)*S((Y-12)/10)              # the hollow between eye and bill
d+=3*g((x-800)/36)*g((h-452)/26)*S((Y-28)/18)                     # ear coverts
low=np.interp(x,[745,760,800,840,870],[380,366,346,333,322])
d+=2.6*S((h-low+4)/12)*S((np.interp(x,[745,752,800,845,890,935],[395,402,415,446,456,463])+4-h)/12)   # the throat's plates stand a little proud
bill=S((x-928)/12)
d-=1.6*g((h-gape(x))/2.2)*bill*S((1118-x)/20)*S((Y-1)/3)          # where the bill closes
d-=1.8*g((x-936-.3*(h-481))/5)*S((h-466)/8)                       # feathers meet the bill
