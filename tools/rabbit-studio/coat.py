# Coat in the game's house style: a few warm, smooth colour areas with soft edges, painted by hand. The plates give
# the markings' places only; never project their brushwork or shading (Cole, 2026-12-21: "too realistic").
q=np.load(D+'fields.npz')
nr=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3)
C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.asarray(w,'f').reshape(-1,1)
earness=S((z-528)/20)
paint(1,'a07c55')
paint(S((z-255)/170)*S((800-x)/120),'7f6046')                                        # darker back
paint(S((x-745)/90)*S((z-330)/60),'987450')                                           # head
paint(S((z-470)/70)*S((x-770)/60),'87664a')                                           # crown
paint(np.exp(-(((x-722)/62)**2+((z-400)/85)**2))*.75,'b98146')                        # rufous nape
paint(S((175-z)/110)*S((z-20)/30)*S((x-590)/50)*S((Y-30)/30),'b58552')               # warm forelegs
paint(S((130-z)/90)*S((430-x)/60)*S((x-262)/40),'b08254')                             # and shanks
r_=np.hypot((x-362)/126,(z-186)/121);paint(S((1.12-r_)/.4)*S((Y-95)/40)*.4,'b48e64')      # the thigh, a shade lighter
belly=S((-nr[:,2]+.05)/.75)*S((215-z)/80)*S((z-62)/30)*S((x-330)/90)
paint(belly,'e2cfae')
paint(S((nr[:,0]+.05)/.95)*S((x-715)/110)*S((345-z)/120)*S((z-105)/50)*S((112-Y)/75),'e2cfae')   # chest
paint(S((56-z)/40)*S((x-290)/20),'c9a47a')                                            # feet
tail=S((222-x)/22)*S((190-z)/14)*S((z-60)/14)*S((56-Y)/10)
paint(tail,'efe6d6');paint(tail*S((nr[:,2]*.75+nr[:,0]*.6-.1)/.5)*.8,'86684c')
paint(S((x-850)/80)*S((384-z)/44),'ecdcc0');paint(S((x-925)/50)*S((398-z)/26)*S((Y-6)/14)*.8,'ecdcc0')                                           # muzzle and chin
paint(S((352-z)/28)*S((x-790)/60),'e0ccab')                                           # throat
for s in (-1,1):
    R0=np.array([784.,48*s,506.]);T0=np.array([742.,121*s,682.]);up=T0-R0;L=np.linalg.norm(up);up/=L
    ax=np.array([.5,.86*s,0]);ax-=up*ax.dot(up);ax/=np.linalg.norm(ax);rt=np.cross(up,ax)
    r=np.stack([x,y,z],1)-R0;u=r@up/L;t=r@rt/np.interp(u,[0,.08,.2,.35,.5,.65,.78,.88,.95,.985,1],[31,33,39,48,56,58,52,41,26,14,3])
    e=S((u-.05)/.12)*(y*s>20);inn=S((nr@ax-.0)/.4)
    paint(e,'8c6a4b');paint(e*S((u-.70)/.3)*(1-inn)*.6,'66503d')
    ins=e*inn;paint(ins,'e6c09e');paint(ins*S((.95-abs(t))/.6)*S((1-u)/.3),'e0a289')
eye=q['eye'];paint(S((1.95-eye)/.75)*(.5+.3*S((z-q['eyeC'][2]+6)/24)),'dcc49d');paint(S((1.2-eye)*8),'1d120c')
C=np.clip(C,0,1)
a=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',C.ravel())
me.color_attributes.active_color=me.color_attributes['Coat']
