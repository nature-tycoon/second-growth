# Soft colour zones in vertex colour. Spots, eye, throat slashes, fin rays and face lines are drawn per pixel in the game (cutthroat.js).
Y=abs(y);C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
t=np.clip((z-hm)/np.maximum(hh,1),-1.3,1.3);body=L==0                          # -1 belly, 1 back
paint(1,'c9b670');paint(S((t-.12)/.6),'8c874e');paint(S((t-.55)/.45),'686a3c')  # brassy flank, olive back
paint(S((-.06-t)/.42),'d6cca4');paint(S((-.36-t)/.36),'f6f1e6')                # creamy belly
paint(.42*np.exp(-((t-.12)/.2)**2)*S((x-330)/200)*S((1010-x)/60),'c58f77')     # a faint rose band
head=S((x-1000)/30)
paint(head*S((.45-t)/.3)*S((t+.75)/.3)*.55,'c3b264')
paint(.88*np.exp(-((x-1038)/34)**2-((z-250)/52)**2)*body,'d6837e')             # rose gill cover
paint(.6*np.exp(-((x-1108)/30)**2-((z-262)/34)**2)*body,'d69a86')
paint(S((x-1185)/60)*S((t-.05)/.4),'5c5f36')
paint(head*S((214-z)/22)*S((x-1130)/40),'f2ebdb')                              # pale jaw and chin
fin=L>0;paint((L==1),'8f8a55');paint((L==1)*(x<330)*S((260-x)/120),'9a9166')
low=(L>1)|((L==1)&(z<220)&(x>315)&(x<480))
fo=np.where(L>1,FW,S((205-z)/110));paint(low,'a39468');paint(low*S(fo/.55),'bd8a62');paint(low*S((fo-.75)/.25)*.5,'cda383')
ed=np.empty(len(me.edges)*2,'i');me.edges.foreach_get('vertices',ed);ed=ed.reshape(-1,2);deg=np.bincount(ed.ravel(),minlength=len(x))[:,None]
for _ in range(int(9*2/VOX)):                                                  # soft joins between areas
    s=np.zeros((len(x),3));np.add.at(s,ed[:,0],C[ed[:,1],:3]);np.add.at(s,ed[:,1],C[ed[:,0],:3]);C[:,:3]=.4*C[:,:3]+.6*s/deg
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel())
me.color_attributes.active_color=me.color_attributes['Coat']
