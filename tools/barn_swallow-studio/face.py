# The swallow's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.clip((896-x)/30,.04,1)*np.clip((h-42)/22,.12,1)          # the bill and thigh ends stay crisp
smooth('skin',keep*np.where((h>262)&(x>830),.45,1),.8,int(60*(2.5/VOX)**2));smooth('all',keep,.5,int(8*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<14));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-2.8*g((e-13)/6)+np.where(e<11,3.2*np.sqrt(np.clip(1-(e/11)**2,0,1)),0)
d+=1.9*g((e-17)/5)*(1+.5*np.clip((h-E[2])/13,-1,1))              # lids, a little more above
d-=1.8*g((h-(E[2]-3))/7)*g((x-861)/10)*S((Y-8)/6)                # the hollow between eye and bill
d+=2.0*g((x-812)/24)*g((h-280)/17)*S((Y-18)/10)                  # ear coverts
bill=S((x-874)/8)
d-=1.2*g((h-gape(x))/1.7)*bill*S((914-x)/12)*S((Y-1)/2)          # where the bill closes
d-=1.2*g((x-878-.3*(h-284))/4)*S((h-272)/6)                      # feathers meet the bill
