# Face and back relief on the continuous skin, along its own normals. Eye, mask, eardrum, nostril and lip lines are drawn per pixel in the game.
x,y,z=co();Y=abs(y);nr=normals();g=lambda a:np.exp(-a*a);head=(T==0)&(x>740)
e=np.sqrt((x-EYE[0])**2+(z-EYE[1])**2+(Y-EYE[2])**2)
e2=np.hypot(x-EYE[0],z-EYE[1]);out=S((Y-72)/20)
d=-3.5*g((e2-48)/7)*out*S((EYE[1]+24-z)/20)                                           # the socket's lower edge
d+=3.5*g((e2-52)/9)*S((z-EYE[1]-6)/20)*out                                      # upper lid
li=z-lip(x);mouth=S((x-872)/20)
d-=4.5*g(li/5)*mouth;d+=1.5*g((li-13)/11)*mouth;d+=4*g((li+34)/30)*mouth       # lip over a slightly set-back jaw
d+=5*g((x-838)/26)*g((z-347-.42*(x-838))/11)*S((Y-90)/20)+3*g((x-783)/17)*g((z-328)/15)*S((Y-90)/20)   # the jaw stripe's end, and the gland behind it
t=np.hypot(x-EAR[0],z-EAR[1]);near=S((Y-88)/20)
d+=near*(np.where(t<27,-1.5,0)+2.2*g((t-31)/5))                                 # eardrum in its low ring
d-=5*g(np.sqrt((x-NOSTRIL[0])**2+(z-NOSTRIL[1])**2+(Y-NOSTRIL[2])**2)/7)
d-=4*g((z-(447+.02*(x-900)))/16)*S((x-985)/20)*S((Y-50)/20)                    # hollow in front of the eye
d=np.where(head,d,0)
back=(T==0)*S((nr[:,2]-.05)/.3)*S((x-430)/120)*S((930-x)/70)
d+=back*(7.5*g((Y-RIDGE(x))/8)-2.5*g((Y-RIDGE(x)-20)/10)-2*g((Y-RIDGE(x)+20)/12))  # the ridge down each side of the back
d+=(T==0)*S((nr[:,2]-.2)/.3)*6*g((x-548)/34)*g((Y-34)/24)                        # the hips' hump
put(x+nr[:,0]*d,y+nr[:,1]*d,z+nr[:,2]*d)
