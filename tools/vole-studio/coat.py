# Coat in vertex colour, sampled from side.png. Eyes, nose, lip and whisker spots are also drawn per pixel (townsend.js).
q=np.load(D+'fields.npz');Y=abs(y)
S=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
C=np.ones((len(x),4),'f')
def paint(w,h):
    a=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    C[:,:3]+=(a-C[:,:3])*np.asarray(w,'f').reshape(-1,1)
paint(1,'976e48')
paint(S((x-560)/200)*S((1010-x)/150)*S((330-z)/90),'ac7a4c')                      # ochre flank
paint(S((z-300)/150+(Y<60)*.15),'70503f')                                          # dark back
paint(S((z-385)/70)*S((x-1000)/90),'7b5746')                                       # crown
face=S((x-1120)/80)
paint(face*S((455-z)/60)*.75,'9f7350')
paint(face*np.exp(-(((x-1190)/34)**2+((z-455)/17)**2))*.8,'b98e60')                # brow
low=95+75*S((x-800)/120)*S((1010-x)/60)+215*S((x-1000)/190)                        # belly edge rises to the throat
under=S((low+45-z)/90)
paint(under*(1-.35*S((620-x)/120)),'cdb595')
paint(S((x-1205)/50)*S((374-z)/34),'d6bda2')                                       # muzzle and chin
tailm=S((438-x)/30)*S((104-z)/14)
paint(tailm,'66504a');paint(tailm*S((40-z)/30),'54423c')
foot=S((52-z)/22)*(1-tailm)*((x>560)*((abs(x-1018)<100)|(abs(x-705)<120)))*S((Y-52)/14)
paint(foot,'b8978a')
for sd in (-1,1):
    r=np.sqrt((x-1096)**2+(y-138*sd)**2+(z-470)**2)
    ax=np.array([.72,.68*sd,.08]);ax/=np.linalg.norm(ax)
    out=((x-1096)*ax[0]+(y-138*sd)*ax[1]+(z-470)*ax[2])
    ear=S((60-r)/6)*S((Y-132)/10)
    paint(ear,'b48d78');paint(ear*S((41-r)/12)*S((out+26)/10),'94705f')
eye=q['eye'];paint(S((2.0-eye)*3)*.55,'5a3a29');paint(S((1.25-eye)*8),'17110f')
paint(S((1.22-q['nose'])*7),'a27b6c')
paint(np.exp(-(q['lip']/3)**2)*S((x-1234)/22)*S((46-Y)/16),'5e3b30')
for n in ('Coat',):
    a=me.color_attributes.new(n,'FLOAT_COLOR','POINT');a.data.foreach_set('color_srgb',np.clip(C,0,1).ravel())
me.color_attributes.active_color=me.color_attributes['Coat']
