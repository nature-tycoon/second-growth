"""Reference colour samples in sRGB. Use local planes to wrap the lids and ear rims."""
import numpy as np

def ramp(a,b,t):
    t=np.clip((t-a)/(b-a),0,1)
    return t*t*(3-2*t)

def colour(v,buck=False,rack=None):
    x,y,z=v.T
    y=abs(y)
    def ellipse(x0,z0,w,h):return np.hypot((x-x0)/w,(z-z0)/h)
    c=np.zeros((len(x),3))
    def glaze(w,rgb):
        c[:]+=(rgb-c)*np.asarray(w).reshape(-1,1)
    if rack:
        hard=rack=='hard'
        glaze(1,[101,70,48] if hard else [104,76,58])
        glaze(ramp(771,980,z),[219,192,151] if hard else [158,121,90])
        glaze(ramp(770,748,z),[72,50,39])
        return c.astype('u1')
    glaze(1,[156,94,57] if buck else [187,111,65])
    glaze(ramp(482,617,z)*ramp(310,85,x),[116,69,45] if buck else [161,90,50])
    glaze(ramp(352,126,z),[205,144,92])
    glaze(ramp(120,35,z),[175,109,62])
    glaze(ramp(40,20,y)*ramp(483,343,z),[231,190,144])
    glaze(ramp(60,130,y)*ramp(355,459,z)*ramp(564,454,z),[191,117,70])
    glaze(ramp(427,390,z+.0008*(x-20)**2)*ramp(160,114,x)*ramp(-190,-110,x)*ramp(304,349,z),[233,199,160])
    glaze(ramp(310,360,x)*ramp(493,581,z)*ramp(64,35,y)*ramp(694,660,z),[245,211,171])
    glaze(ramp(-241,-306,x)*ramp(358,439,z)*ramp(580,517,z),[240,211,176])
    tail=ramp(-299,-324,x-.32*np.maximum(z-482,0))*ramp(365,393,z)
    glaze(tail,[247,221,187])
    glaze(tail*ramp(-318,-343,x+.32*y-.0009*(z-452)**2-.52*np.maximum(z-480,0))*ramp(397,441,z),[45,36,34])
    glaze(ramp(32,24,z),[60,43,36])
    glaze(ramp(4,1,abs(y-66))*ramp(28,12,z),[26,22,21])
    face=ramp(360,427,x)*ramp(613,656,z)
    glaze(face,[185,112,66] if not buck else [158,96,59])
    glaze(ramp(1.3,.7,ellipse(450,742,47,23)),[135,76,43] if not buck else [96,57,37])
    glaze(ramp(1.4,.62,ellipse(531,643,40,23)),[247,213,172])
    glaze(ramp(1.19,.87,ellipse(562,665,15,12)),[71,46,37])
    glaze(ramp(1.22,.74,ellipse(557,662,6,4))*ramp(7,15,y),[27,18,17])
    glaze(ramp(2,.6,abs(z-646+.09*(x-535)))*ramp(502,520,x)*ramp(560,553,x),[75,46,34])
    u=(x-474)*.84-(y-(51 if not buck else 55))*.54
    h=z-711+.14*u
    gate=ramp(18,35,y)*ramp(434,454,x)
    r=np.hypot(u/15,(h+.8)/8)+.12*abs(u*h)/80
    glaze(gate*ramp(2.95,1.29,r),[219,158,101])
    glaze(gate*ramp(1.25,1.04,r),[102,53,32])
    glaze(gate*ramp(1.16,.99,r),[35,21,17])
    glaze(gate*ramp(1,.78,np.hypot(u/10,h/8)),[127,72,34])
    glaze(gate*ramp(1.1,.9,np.hypot(u/7.5,(h-1)/4.4)),[22,15,14])
    glaze(gate*ramp(2.6,.9,abs(h-7+u*u*.032))*ramp(21,13,abs(u)),[40,23,18])
    glaze(gate*ramp(2.4,1.25,np.hypot(u+3,h-3)),[254,239,213])
    ear=ramp(731,757,z)*ramp(30,53,y)*ramp(428,404,x)
    glaze(ear,[118,71,48])
    lateral=y/(1.08 if buck else 1)-(51+.73*(z-750))
    bowl=np.hypot(lateral/30,(z-792)/53)
    glaze(ear*ramp(350,371,x-.31*lateral)*ramp(1.14,.82,bowl),[244,196,151])
    return np.clip(c,1,255).astype('u1')
