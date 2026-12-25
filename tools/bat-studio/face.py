# Smoothing and the face, run inside build.py: soften, then leave the push along the skin's normals in d.
p=get('co')*100;x,y,h=p.T;Y=abs(y)
R=np.array(EAR['root'],float);T_=np.array(EAR['tip'],float);ax=(T_-R)/np.linalg.norm(T_-R);along=(np.stack([x,Y,h],1)-R)@ax
EARW=S((along-8)/24)*(x<205)*(x>95)*S((Y-(80-.25*(h-50)))/8)               # how far out on the ear a point is
snout=S((x-228)/20)
smooth('skin',(1-.96*EARW)*(1-.55*snout),.8,30*(2/VOX)**2);smooth('ears',np.clip(EARW+.25,0,1),.5,5*(2/VOX)**2);me=o.data
p=get('co')*100;n=get('normal');x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[2])**2+.3*(Y-EYE[1])**2+1e6*(Y<10));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(h-E[2])**2)
d=np.where(e<EYE_R,6*np.sqrt(np.clip(1-(e/EYE_R)**2,0,1)),0)-2.2*g((e-EYE_R-1.5)/3)
d+=4*g((h-(E[2]+27))/13)*g((x-196)/22)*(1-EARW)                           # the furry brow, straight across over the eyes
lip=lambda x:3-.13*(268-x)
d-=2.6*g((h-lip(x))/3)*S((x-196)/14)*S((276-x)/4)                         # the closed mouth, nearly level
d+=2.5*g((h-lip(x)-14)/9)*g((x-232)/20)*S((Y-20)/10)                      # full glandular pads beside the nose
d-=4.2*g(np.hypot(Y-12,h-27)/5)*S((x-250)/8)                              # nostrils
d-=2.4*g(Y/3.4)*S((x-262)/6)*S((h-13)/6)
