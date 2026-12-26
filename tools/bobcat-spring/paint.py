"""Pigment in neutral sculpt space (cm), sampled before skinning or UV splits."""
import numpy as np

def paint(points):
    x,side,z=points.T
    y=abs(side)
    def fade(v,a,b):
        t=np.clip((v-a)/(b-a),0,1)
        return t*t*(3-2*t)
    def soft(v,w=.13):
        return fade(v,-w,w)
    def band(v,width,blur=.12):
        return soft(width-abs(v),blur)
    def tint(mask,color):
        c[:]+=(np.asarray(color)-c)*np.asarray(mask)[...,None]
    def oval(u,v,a,b,w=.16):
        return soft(1-(u/a)**2-(v/b)**2,w)
    c=np.empty_like(points,dtype='f')
    c[:]=[205,142,87]
    cream=[255,232,204]
    buff=[237,193,146]
    soot=[55,34,27]
    black=[27,17,15]
    # Countershading, tawny shoulders, cream throat and pale legs.
    head=fade(x,20,26)*fade(z,30,35)
    tint(fade(z,38,22)*.64,buff)
    tint(fade(z,31+.13*x,25+.13*x)*fade(z,15,21)*fade(y,8,4),cream)
    tint(fade(z,10,3)*.72,buff)
    tint(fade(x,13,22)*fade(z,39,33)*fade(y,6,2)*fade(z,18,25),cream)
    tint(fade(z,36,43)*.28,[170,104,65])
    # Jittered follicles in 3D keep markings continuous across the flanks.
    def hash3(a,b,d):
        return np.mod(np.sin(73.454*a+39.25*b+14.713*d)*43123.342,1)
    u=(x-.32*z+.22*np.sin(z*2+side))/3.05
    v=side/3.4
    h=(z+.14*np.sin(3*x+side))/3.65
    fleck=np.zeros_like(x)
    for i in [-1,0,1]:
        for j in [-1,0,1]:
            for k in [-1,0,1]:
                a=np.floor(u)+i
                b=np.floor(v)+j
                d=np.floor(h)+k
                t=hash3(a,b,d)
                du=u-a-.21-.58*t
                dv=v-b-.2-.6*hash3(b,d,a+4)
                dz=h-d-.21-.58*hash3(d,a,b+1)
                r=np.sqrt(du**2+dv**2+dz**2)
                fleck=np.maximum(fleck,fade(r,.49,.13)*(.58+.42*t))
    tint(fleck*(1-head)*fade(z,3.8,9)*.77,[86,47,29])
    # Black dorsal band, cream underside and tip of bobbed tail.
    tail=fade(-x,21,24.8)*fade(z,24,30)
    t=-x+.76*(z-33)
    tint(tail*fade(t,27.8,30),cream)
    tint(tail*(band(t-26.2,1,.44)+band(t-30.05,1.08,.42))*fade(z,31,34),soot)
    tint(tail*fade(t,32,34)*fade(z,34,37),black)
    # Head planes. Follow the cheek locks out from the eyes, taper the stripes.
    tint(head,[222,158,103])
    tint(head*fade(z,41.3,35.7),cream)
    tint(head*fade(z,39,42)*fade(x,32,38),[230,171,116])
    cheek=fade(y,3.7,5.45)*fade(x,26.35,29.85)*fade(z,32,36)
    line=41.92-.12*(x-31.7)**2+.22*np.sin(x*1.3)
    tint(cheek*band(z-line,.36+.09*np.sin(x*2),.22),[96,55,34])
    tint(cheek*band(z-line+1.1,.57,.29),buff)
    tint(cheek*band(z-line+1.84+.38*np.sin(.94*x),.16,.22)*fade(x,28,31),[117,73,48])
    tint(cheek*band(z-line+3.25+.68*np.sin(.85*x),.24,.24)*fade(x,34.8,32),[104,62,42])
    tint(head*fade(z,42,43)*fade(y,3.2,5)*fleck*.64,soot)
    tint(cheek*band(x-28.65-.34*(z-36),.45,.3)*fade(z,39,36)*fade(z,32,34),[113,73,51])
    tint(head*fade(y,4.4,6.6)*fade(z,43,41)*fade(z,40,41)*fade(x,29,32),[102,60,37])
    # Crown, paired broken bars and pale crescents over the sockets.
    front=fade(x,28,33)
    for center,width in [(.43,.14),(1.45,.21),(2.5,.25)]:
        curve=center+.105*(z-44)+.09*np.sin(z*2.4+center)
        tint(front*band(y-curve,width,.145)*fade(z,42.6+center*.36,44.7+center*.24)*(.6+.31*np.cos(z*4+center*3)),soot)
    eye=fade(x,32.52,33.17)
    u=(y-3.38)*.91-(x-35.05)*.414
    v=z-41.5-.19*u
    tint(eye*oval(u,v-.58,2.03,1.16,.42),cream)
    tint(eye*oval(u,v+.55,1.86,.82,.35),[255,240,218])
    tint(eye*oval(u+1.17,v-1.48,.22,.79,.52),[104,61,38])
    tint(eye*oval(u-1.06,v-1.27,.52,.41,.44),[120,76,49])
    # Almond lid opening, dark canthi, round copper iris and tiny catchlights.
    opening=np.minimum(.73-.225*u*u-v,v+.84-.32*u*u)
    tint(eye*soft(opening+.17,.14),black)
    tint(eye*band(v-.68+.215*u*u,.105,.08)*band(u,1.60),black)
    tint(eye*oval(u+1.45,v+.47,.19,.61,.24),soot)
    inside=eye*soft(opening,.09)
    tint(inside,[78,48,32])
    radius=np.hypot(u+.23,z-41.53)
    tint(inside*soft(.98-radius,.06),black)
    tint(inside*soft(.86-radius,.055),[131,79,37])
    tint(inside*soft(.79-radius,.05)*fade(z,41.9,40.75),[234,173,81])
    tint(inside*soft(.49-radius,.045),[17,12,10])
    tint(inside*oval(u+.48,z-41.87,.179,.162,.29),[255,253,236])
    tint(inside*oval(u-.13,z-41.72,.088,.089,.3),cream)
    # Pale pads, rows of whisker follicles and the lip crease.
    chin=fade(x,34,37)
    tint(chin*fade(z,38.45,37.35),[255,237,212])
    tint(chin*band(z-(35.48+.54*np.exp(-(y/.72)**2)+.075*y),.092,.083)*fade(y,3.15,2.05),soot)
    tint(fade(x,38.05,38.7)*band(y,.084,.069)*band(z-36.86,.92),black)
    for j in range(3):
        for i in range(4):
            loc=.99+i*.54+j*.18
            tint(fade(x,36.8,38)*oval(y-loc,z-(36.49+j*.46+.068*i),.197,.109,.42),soot)
    nose=fade(x,38.85,39.26)*soft(38.96-z-.1*y*y)*soft(z-37.05-.67*y)*soft(1.59-y)
    tint(nose,soot)
    tint(nose*soft(38.86-z-.11*y*y)*soft(z-37.19-.64*y),[168,94,76])
    tint(nose*oval(y-.93,z-38.12,.45,.26),black)
    # Pale edging, a recessed warm bowl and black-backed ears with a white flash.
    ear=fade(z,44.2,46.7)*fade(y,2,4)*fade(x,31,29)
    e=y-5.37-.245*(z-46)
    tint(ear,[88,51,34])
    tint(ear*fade(z,47.8,51.6),[42,29,25])
    tint(ear*fade(x,27.4,25.6)*oval(e,z-48.22,1.45,1.75,.39),cream)
    bowl=ear*fade(x+.19*(z-47),26.3,27.2)*fade(z,51.7,50)
    tint(bowl,[246,204,158])
    tint(bowl*soft(1.4-.25*(z-46)-abs(e),.33),[167,105,83])
    tint(bowl*soft(1.1-.3*(z-46)-abs(e),.32)*fade(z,49,45),[101,62,49])
    grain=1+.021*np.sin(22*y+3*z+np.sin(4*x))+.012*np.sin(33*z-x*6)
    return np.clip(c*grain[:,None]/255,0,1)
