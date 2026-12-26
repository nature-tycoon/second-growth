# Soft colour zones in vertex colour. Plate seams, flecks, eye and mouth are drawn per pixel in the game (pond-turtle.js).
Y=abs(y);C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
paint(1,'6c6c53')                                                             # olive skin
paint(S((z-120)/90)*(T!=3),'78765a')
paint((T==3)*S((z-285)/60),'5b5d47')                                          # darker crown and nape
edge=np.interp(x,[930,985,1040,1100,1150,1175,1200,1236],[204,226,254,287,294,293,292,303])
paint((T==3)*S((edge+7-z)/15),'f4e8bb')                                      # pale chin and throat
paint(np.isin(T,(5,6))*S((60-z)/50),'585943');paint(T==4,'62634c')
paint(T==7,'37332b')
paint(T==2,'d6bb79')
blot=S((np.sin(x/31+1.3)*np.sin(Y/27+x/90)-.35)/.4)
paint((T==2)*blot*.4,'7d6a45')
sh=T==1
paint(sh,'5e583e');paint(sh*S((z-300)/90),'6f6845');paint(sh*S((r-.72)/.25),'4d4934')
paint(sh*S((r-.98)/.015)*.8*(fn[:,2]<.5),'a08a55')                                         # worn rim
paint(sh*(fn[:,2]<-.15),'cdb274')
ed=np.empty(len(me.edges)*2,'i');me.edges.foreach_get('vertices',ed);ed=ed.reshape(-1,2);deg=np.bincount(ed.ravel(),minlength=len(x))[:,None]
for _ in range(int(6*3/VOX)):                                                 # no saw teeth where shell meets skin
    s=np.zeros((len(x),3));np.add.at(s,ed[:,0],C[ed[:,1],:3]);np.add.at(s,ed[:,1],C[ed[:,0],:3]);C[:,:3]=.4*C[:,:3]+.6*s/deg
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel())
me.color_attributes.active_color=me.color_attributes['Coat']
