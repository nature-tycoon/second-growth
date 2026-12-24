# Face relief on the continuous skin, along its own normals. Eye, mask, eardrum, nostril and lip lines are drawn per pixel in the game.
x,y,z=co();Y=abs(y);nr=normals();g=lambda a:np.exp(-a*a);head=(T==0)&(x>740)
e=np.sqrt((x-EYE[0])**2+(z-EYE[1])**2+(Y-EYE[2])**2)
e2=np.hypot(x-EYE[0],z-EYE[1]);out=S((Y-88)/20)
d=-3.5*g((e2-51)/7)*out*S((EYE[1]+28-z)/20)                                           # the socket's lower edge
d+=3.5*g((e2-55)/9)*S((z-EYE[1]-8)/20)*out                                      # upper lid
li=z-lip(x);mouth=S((x-868)/20)
d-=4.5*g(li/5)*mouth;d+=1.5*g((li-13)/11)*mouth;d+=5*g((li+34)/30)*mouth       # lip over a slightly set-back jaw
t=np.hypot(x-EAR[0],z-EAR[1]);near=S((Y-90)/20)
d+=near*(np.where(t<24,-2.5,0)+3*g((t-29)/5))                                 # eardrum in its ring
d-=5*g(np.sqrt((x-NOSTRIL[0])**2+(z-NOSTRIL[1])**2+(Y-NOSTRIL[2])**2)/7)
d-=3.5*g((z-(440+.02*(x-900)))/16)*S((x-985)/20)*S((Y-60)/20)                   # hollow in front of the eye
d=np.where(head,d,0)
put(x+nr[:,0]*d,y+nr[:,1]*d,z+nr[:,2]*d)
