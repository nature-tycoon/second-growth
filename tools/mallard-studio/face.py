# The mallard's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
bill0=np.where(h>440,np.clip((948-x)/40,.03,1),1)
keep=bill0*np.clip((h-84)/24,.12,1)                 # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>455)&(x>830),.4,1),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<20));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-2.6*g((e-13)/6)+np.where(e<11,3.4*np.sqrt(np.clip(1-(e/11)**2,0,1)),0)
d+=1.8*g((e-17)/6)                                    # lids, level above and below
d+=3.2*g((x-868)/30)*g((h-486)/24)*S((Y-24)/14)       # full cheek
d-=1.8*g((h-502)/9)*g((x-916)/14)*S((Y-10)/10)        # the hollow between eye and bill
bill=S((x-938)/12)*S((h-440)/8)
d-=1.8*g((h-gape(x))/2.4)*bill*S((1054-x)/16)*S((Y-1)/3)  # where the bill closes
d+=2.0*g((x-1052)/7)*g(Y/7)*S((h-464)/3)              # the nail at its tip
