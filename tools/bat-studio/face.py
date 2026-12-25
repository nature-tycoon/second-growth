# Smoothing and the face, run inside build.py: soften, then leave the push along the skin's normals in d.
p=get('co')*100;x,y,h=p.T;Y=abs(y)
R=np.array(EAR['root'],float);T_=np.array(EAR['tip'],float);ax=(T_-R)/np.linalg.norm(T_-R);along=(np.stack([x,Y,h],1)-R)@ax
EARW=S((along-14)/26)*(x<250)*(x>110)*S((h-60)/20)                        # how far out on the ear a point is
snout=S((x-254)/20)
smooth('skin',(1-.96*EARW)*(1-.6*snout),.8,26*(2/VOX)**2);smooth('ears',np.clip(EARW+.25,0,1),.5,5*(2/VOX)**2);me=o.data
p=get('co')*100;n=get('normal');x,y,h=p.T;Y=abs(y);g=lambda a:np.exp(-a*a)
i=np.argmin((x-EYE[0])**2+(h-EYE[2])**2+.3*(Y-EYE[1])**2+1e6*(Y<10));E=p[i].copy();E[1]=abs(E[1])
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(h-E[2])**2)
d=np.where(e<EYE_R,5.5*np.sqrt(np.clip(1-(e/EYE_R)**2,0,1)),0)-2.2*g((e-EYE_R-1.5)/3)
d+=3*g((e-EYE_R-9)/5)*S((h-E[2]+4)/10)                                    # a soft furry brow
d-=2.2*g((h-(2+.10*(280-x)))/2.6)*S((x-232)/14)*S((286-x)/4)              # the closed mouth
d-=3*g(np.hypot(x-289,(h-13))/4)*S((Y-3)/3)                               # nostrils
d-=2.*g(Y/3)*S((x-280)/5)*S((h-8)/5)
d+=3*g((x-256)/15)*g((h-14)/10)*S((Y-14)/8)                               # full glandular cheeks beside the nose
