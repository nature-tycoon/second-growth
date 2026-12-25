# The wood duck's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
bill0=np.where(h>445,np.clip((984-x)/34,.03,1),1)
crest0=1-.8*S((822-x)/24)*S((h-402)/10)            # the crest keeps its point
keep=bill0*crest0*np.clip((h-102)/26,.12,1)        # and so do the bill and thigh ends
smooth('skin',keep*np.where((h>470)&(x>840),.4,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<20));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-2.6*g((e-14)/6)+np.where(e<12,3.2*np.sqrt(np.clip(1-(e/12)**2,0,1)),0)
d+=2.2*g((e-18)/6)*(1+.4*np.clip((h-E[2])/14,-1,1))                                    # lids, level above and below
d+=3.0*g((x-895)/30)*g((h-505)/24)*S((Y-24)/14)       # full cheek
d-=1.8*g((h-528)/10)*g((x-956)/14)*S((Y-10)/10)        # the hollow between eye and bill
bill=S((x-972)/10)*S((h-452)/8)
d-=1.8*g((h-gape(x))/2.4)*bill*S((1054-x)/12)*S((Y-1)/3)  # where the bill closes
d+=2.2*g((x-1053)/6)*g(Y/7)*S((h-460)/3)              # the hook at its tip
crest=S((832-x)/24)*S((h-412)/10)                      # long feathers in the crest, only as soft grooves
d+=crest*.9*np.sin((.62*(x-800)-.78*(h-470))*.36+.9*np.sin(Y*.11))*S((Y-3)/10)
