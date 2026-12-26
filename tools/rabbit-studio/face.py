# Face relief on the continuous skin, displaced along its own normals. Runs inside build.py.
x,y,z=co();Y=abs(y)
nr=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3)
g=lambda a:np.exp(-a*a); sm=lambda a:np.clip(a,0,1)**2*(3-2*np.clip(a,0,1))
EX,EZ=875.,459.
i=np.argmin((x-EX)**2+(z-EZ)**2+1e6*(y<30)); eyeC=np.array([x[i],y[i],z[i]]); print('EYE',eyeC)
eye=np.sqrt((x-eyeC[0])**2+.6*(Y-eyeC[1])**2+(1.12*(z-eyeC[2]))**2)/21
d=-6*g(eye/1.9)
d+=np.where(eye<1,12*np.sqrt(np.clip(1-eye**2,0,1)),0)                 # the ball
d+=2*g((eye-1.3)/.35)*(1+.8*np.clip((z-eyeC[2])/24,-1,1))             # wrapped lids, heavier above
d+=2*g((x-880)/40)*g((z-497)/14)*sm((Y-35)/20)                          # brow
d+=9*g(np.hypot((x-835)/60,(z-385)/45))*sm((Y-60)/25)                   # full cheek
front=sm((x-950)/30)
# a rabbit's nose: a small Y, the nostrils slanting down to the cleft
nose=np.hypot(Y/28,(z-392)/16)
d+=front*3*sm((1.3-nose)*2)
slit=(z-(377+.62*Y))
nost=g(slit/3.6)*sm((27-Y)/6)*sm((x-968)/14)
d-=4*nost
d-=front*2.5*g(Y/3.6)*sm((380-z)/8)*sm((z-346)/8)                         # cleft of the lip
lip=z-(352-.42*np.clip(994-x,0,70)+.0058*np.clip(994-x,0,70)**2+3*g(Y/9))
lipm=sm((x-926)/20)*sm((56-Y)/16)
d-=2.5*g(lip/4)*lipm
d+=sm((x-925)/28)*7*g(np.hypot((Y-30)/28,(z-372)/22))                   # whisker pads
d+=sm((x-930)/25)*3.5*g(np.hypot(Y/30,(z-335)/10))                      # chin
x=x+nr[:,0]*d;y=y+nr[:,1]*d;z=z+nr[:,2]*d
put(x,y,z)
np.savez(D+'fields.npz',eyeC=eyeC,eye=eye,nost=nost,nose=np.where(x>950,nose,9),lip=lip,lipm=lipm)
