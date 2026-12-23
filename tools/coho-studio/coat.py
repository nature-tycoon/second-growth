# Soft colour zones in vertex colour. Spots, eye, fin rays and face lines are drawn per pixel in the game (coho.js).
Y=abs(y);C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.broadcast_to(np.asarray(w,'f'),x.shape).reshape(-1,1)
t=np.clip((z-hm)/np.maximum(hh,1),-1.3,1.3);body=L==0                          # -1 belly, 1 back
edge_=np.interp(x,[190,260,400,560,760,900,1000],[.02,.14,.34,.44,.5,.4,.2])     # where the green back gives way to red
paint(1,'96332f');paint(.55*np.exp(-((t-.05)/.3)**2),'a83c35')                  # crimson sides
paint(S((-.38-t)/.4),'6f322f');paint(S((-.68-t)/.3),'6f5c56')                   # maroon low down, dusky belly
paint(S((t-edge_+.14)/.3),'5f6540');paint(S((t-edge_-.2)/.4),'44513a')          # olive, darker along the back
head=S((x-985)/45)
paint(head,'6d7646');paint(head*S((t-.3)/.45),'3e4b35')                        # green head
paint(.95*np.exp(-((x-1012)/34)**2-((z-222)/46)**2)*body,'a3453d')             # red gill cover
paint(.6*np.exp(-((x-1062)/22)**2-((z-238)/26)**2)*body,'a5553f')
paint(S((x-1168)/60)*S((t-.0)/.4),'3b4834')
paint(head*S((198-z)/26)*S((x-1010)/40),'8b8672')                              # dusky jaw and throat
paint(S((x-1140)/30)*S((near(MOUTH,x,z)[1]>0)*S((near(MOUTH,x,z)[0]-1)/7))*S((236-z)/8),'8b8672')
fin=L>0;paint((L==1),'59602f');paint((L==1)*(x<300)*S((262-x)/90),'4c5434')
paint((L==1)*(x>540)*(z>380)*S((z-400)/90),'8a8350')
paint((L==1)*(x>300)*(x<420)*(z>320)*S((z-335)/25),'9a7c50')
low=(L>1)|((L==1)&(z<200)&(x>302)&(x<505))
fo=np.where(L>1,FW,S((185-z)/105));paint(low,'7c3a32');paint(low*S(fo/.7),'71564c')
ed=np.empty(len(me.edges)*2,'i');me.edges.foreach_get('vertices',ed);ed=ed.reshape(-1,2);deg=np.bincount(ed.ravel(),minlength=len(x))[:,None]
for _ in range(int(9*2/VOX)):                                                  # soft joins between areas
    s=np.zeros((len(x),3));np.add.at(s,ed[:,0],C[ed[:,1],:3]);np.add.at(s,ed[:,1],C[ed[:,0],:3]);C[:,:3]=.4*C[:,:3]+.6*s/deg
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel())
me.color_attributes.active_color=me.color_attributes['Coat']
