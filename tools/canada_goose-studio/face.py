# The goose's skin smoothing and face, run inside build.py: soften with smooth(), then leave the push along the skin's normals in d.
p=co();x,y,h=p.T
keep=np.where(h>560,np.clip((930-x)/34,.03,1),1)*np.clip((h-126)/26,.12,1)                 # the bill and thigh ends keep their shape
smooth('skin',keep*np.where((h>572)&(x>872),.35,np.where((h>440)&(h<540),.6,1)),.8,int(90*(2.5/VOX)**2));smooth('all',keep,.5,int(10*2.5/VOX));me=o.data
p=co();n=nrm();x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[1])**2+1e6*(Y<12));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(.8*(Y-E[1]))**2+(h-E[2])**2)
d=-2.4*g((e-11.5)/5)+np.where(e<9,2.8*np.sqrt(np.clip(1-(e/9)**2,0,1)),0)              # the eye in its socket
d+=1.8*g((e-15)/5)*(1+.5*np.clip((h-E[2])/12,-1,1))                                     # lids, a little more above
d+=2.6*g((x-868)/26)*g((h-600)/20)*S((Y-14)/10)                                         # full cheek
d-=1.6*g((h-616)/9)*g((x-911)/11)*S((Y-7)/8)                                            # the hollow before the bill
bill=S((x-918)/8)*S((h-566)/8)
d-=1.6*g((h-gape(x))/2.2)*bill*S((982-x)/10)*S((Y-1)/3)                                 # where the bill closes
d-=1.5*g((x-946)/7)*g((h-603)/3.4)*S((Y-3)/3)                                           # the nostril's hollow
d+=1.6*g((x-980)/5)*g(Y/6)*S((h-584)/3)                                                 # the nail at its tip
