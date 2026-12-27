# Face relief on the continuous skin, displaced along its own normals. Runs inside build.py.
x,y,z=co();Y=abs(y)
nr=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3)
g=lambda a:np.exp(-a*a); sm=lambda a:np.clip(a,0,1)**2*(3-2*np.clip(a,0,1))
EX,EZ=1212.,428.
i=np.argmin((x-EX)**2+(z-EZ)**2+1e6*(y<30)); eyeC=np.array([x[i],y[i],z[i]]); print('EYE',eyeC)
eye=np.sqrt((x-eyeC[0])**2+(Y-eyeC[1])**2+(1.08*(z-eyeC[2]))**2)/14.5
d=-8*g(eye/2.2)
d+=np.where(eye<1,13*np.sqrt(np.clip(1-eye**2,0,1)),0)       # the ball itself
d+=4*g((eye-1.4)/.26)*(1+.6*np.clip((z-eyeC[2])/18,-1,1))      # wrapped lids, heavier above
front=sm((x-1235)/25)
nose=np.hypot(Y/(25+.55*np.clip(z-377,-22,8)),(z-377)/17)     # broad above, narrowing to the philtrum
d+=front*3.5*sm((1.25-nose)*2.2)-front*1.6*g((nose-1.4)/.25)
d-=front*6*g(np.hypot((Y-15-.3*(z-372))/5,(z-371)/5))
d-=front*4*g(Y/3.5)*sm((358-z)/8)*sm((z-322)/8)                # philtrum
lip=z-(316-.16*(1275-x)+.0022*np.clip(1275-x,0,99)**2+6*g(Y/9)+5*sm((Y-20)/24))
d-=5*g(lip/3.6)*sm((x-1234)/22)*sm((46-Y)/16)
d+=sm((x-1215)/30)*7*g(np.hypot((Y-30)/24,(z-338)/19))         # whisker pads
x+=nr[:,0]*d;y+=nr[:,1]*d;z+=nr[:,2]*d
me.vertices.foreach_set('co',(np.stack([x-760,y,z],1)/100).astype('f').ravel());me.update()
np.savez(D+'fields.npz',eyeC=eyeC,eye=eye,nose=np.where(x>1235,nose,9),lip=lip)
