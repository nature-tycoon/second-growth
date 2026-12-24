# Soft browns in vertex colour. The orange underside's edge, eye, lip and nostril are drawn per pixel in the game (rough-newt.js); BOARD (a copy here, for the Blender boards only) shows where the orange goes.
C=np.ones((len(x),4),'f')
def paint(w,h,A=C):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    A[:,:3]+=(a-A[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
trunk=T==0
paint(1,'645740')
paint(trunk*S((fn[:,2]-.1)/.8)*.8,'504734')                                    # darkest along the back
paint(trunk*S((120-z)/60)*.5,'716346')
paint((T>0)*S((fn[:,2]-.2)/.7)*.5,'584c39')
paint((T>0)*S((-fn[:,2]-.05)/.5)*S((z-14)/14)*.95,'e8922c')                     # under the legs
paint((T>0)*S((30-z)/22)*.7,'94683c')                                           # warmer toes
C[:,:3]=soften(C[:,:3],8)
