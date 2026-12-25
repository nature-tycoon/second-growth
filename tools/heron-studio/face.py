# The heron's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.where(h>540*U,np.clip((X(872)-x)/40,.02,1),1)*np.clip((h-182*U)/40,.10,1)      # the bill and thigh ends keep their shape
smooth('skin',keep*np.where(h>575*U,.22,np.where(h>430*U,.5,1)),.8,int(80*(2.5/VOX)**2));smooth('all',keep,.5,int(8*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<12));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-2.6*g((e-13)/6)+np.where(e<11,3.0*np.sqrt(np.clip(1-(e/11)**2,0,1)),0)              # the eye in its socket
d+=2.6*g((h-(E[2]+15))/6)*g((x-E[0]-2)/24)*S((Y-10)/10)                               # a flat brow over it, level
d-=1.8*g((h-(E[2]-6))/8)*g((x-(E[0]+26))/16)*S((Y-6)/8)                              # the bare lores, hollowed toward the bill
d+=2.4*g((x-X(812))/30)*g((h-592*U)/16)*S((Y-14)/10)                                  # cheek
d-=1.7*g((h-gape(x))/2.2)*S((x-X(850))/14)*S((X(964)-x)/14)*S((Y-1)/3)               # where the bill closes
d+=.9*g((h-(gape(x)+9))/5)*S((x-X(862))/10)*S((X(930)-x)/30)*S((Y-3)/5)              # the groove's upper lip along the bill
