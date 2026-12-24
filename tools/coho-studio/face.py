# The face, pushed out of and into the continuous skin along its own normals (run inside the trout studio's build.py).
t=np.clip((z-hm)/np.maximum(hh,1),-1,1);y=y*(1-(.16*t+.1*S((t-.55)/.45))*(1-.5*S((x-1000)/100)));Y=abs(y)   # egg shaped from in front: a narrow back, fullest low down (front.png)
i=np.argmin((x-EYE[0])**2+(z-EYE[1])**2+1e6*((y<25)|~skin));E=np.array([x[i],y[i],z[i]])
e=np.hypot(x-EYE[0],z-EYE[1])/19.;ey=side*(Y>22)
d=ey*(-3.2*g((e-1.14)/.22)+np.where(e<1,4.6*np.sqrt(np.clip(1-e*e,0,1)),0)+1.5*g((e-1.6)/.34)*(1+.9*np.clip((z-EYE[1])/19,-1,1)))   # small eye, under a heavy brow
dm,sm=near(MOUTH,x,z);fade=S((x-1128)/14);deep=S((x-1195)/45);d-=(4.6+2.4*deep)*g(dm/(3.2+1.2*deep))*fade     # mouth, deepest under the hook
dj,sj=near(JAWBONE,x,z);bone=((sj>0)&(sm<0))*S((x-1122)/12)*S((1206-x)/34)
d+=side*(-2.8*g(dj/3.)*S((1196-x)/30)+3.2*S(np.minimum(dj,dm)/7)*bone)                                  # the long upper jaw bone lies on the cheek
d+=side*2.6*g((dm-9)/6)*S((x-1150)/20)                                                                  # both lips
d+=3.6*g(np.hypot(x-1240,z-216)/13)                                                                      # the knob on the lower jaw
dg,sg=near(GILL,x,z);dg*=sg;d+=side*(4.6*S((dg+4)/9)*S(1-dg/34)-3.2*g((dg+6)/6))*S((1062-x)/22)          # the gill cover laps the body
dc,sc=near(CHEEK,x,z);dc*=sc;d+=side*(2.*S((dc+3)/7)*S(1-dc/22)-1.4*g((dc+4)/5))*S((1098-x)/20)
d-=side*2.6*g(np.hypot(x-NOSTRIL[0],z-NOSTRIL[1])/4.2)
d=np.where(skin&(x>950),d,0)
# kype: the snout's tip drawn out and down over the lower jaw
hook=S((x-1222)/50)*S((dm*(sm<0)-1)/6);z=z-13*hook;x=x+5*hook
