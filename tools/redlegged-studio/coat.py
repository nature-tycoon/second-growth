# Soft colour zones in vertex colour, on the sitting pose. Flecks, bars, flank mottling, mask, jaw stripe and eye are drawn per pixel in the game (redlegged.js).
Y=abs(y);C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
trunk=T==0;hind=(T>=1)&(T<=3);arm=T==4
paint(1,'996f57')
paint(trunk*S((z-330)/140),'8d624c')
paint(trunk*np.exp(-((Y-RIDGE(x))/13)**2)*S((fn[:,2]-.05)/.3)*S((x-450)/60)*S((925-x)/40)*.7,'b2896e')   # the ridge, paler
low=np.interp(x,[330,400,480,560,620,690,760,800,870,1000,1097],[150,150,176,190,200,232,280,312,354,388,412])
paint(trunk*S((low+104-z)/60)*S((x-430)/70)*S((840-x)/60),'aea33c')            # yellow-green flank and groin
paint(trunk*S((low+8-z)/36),'e2d8ba')                                         # belly and throat
paint(trunk*S((-fn[:,2]-.6)/.3),'e2d8ba')
paint(trunk*S((700-x)/110)*S((low-6-z)/34),'c4584a')                          # rosy lower belly
paint(hind*.55,'9d7a64');paint(arm*.5,'9e7e68')
paint((hind&(T<3))*S((-fn[:,2]-.10)/.42),'bd483f')                             # the red undersides of the hind legs
paint((T==3)*S((-fn[:,2]-.1)/.5)*.7,'c05e4e')
paint(arm*S((-fn[:,2]-.2)/.5)*.8,'d3bd94')
paint(((T==3)|arm)*S((40-z)/34)*.7,'b08468')                                  # paler toes
C[:,:3]=soften(C[:,:3],9)
