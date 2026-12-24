# Soft colour zones in vertex colour, on the sitting pose. Bars, patches, mask and eye are drawn per pixel in the game (treefrog.js); MARKS=1 paints a stand-in for the Blender boards.
Y=abs(y);C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
trunk=T==0;hind=(T>=1)&(T<=3);arm=T==4
paint(1,'739d44')
paint(trunk*S((z-330)/140),'82ac4e')
low=np.interp(x,[300,400,480,560,620,690,760,800,870,1000,1097],[110,132,168,186,206,254,300,318,352,384,412])
paint(trunk*S((low+12-z)/26),'f6edd4')                                        # belly and throat
paint(trunk*S((-fn[:,2]-.55)/.3),'f6edd4')
paint(trunk*np.exp(-((x-520)/60)**2-((z-222)/26)**2)*.8,'d9ad2c')             # yellow by the groin
paint((hind&(T<3)|arm)*S((-fn[:,2]-.25)/.5)*.85,'d9cf9c')
paint((T==1)*S((-fn[:,2]-.1)/.5)*.6,'d8b548')
paint(((T==3)|arm)*S((44-z)/34),'b99a72')                                     # tan toes
paint((T==3)*S((20-z)/14)*S((x-560)/40),'c4a07c')
C[:,:3]=soften(C[:,:3],10)
