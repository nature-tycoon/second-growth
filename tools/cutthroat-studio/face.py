# The face, pushed out of and into the continuous skin along its own normals (run inside build.py).
i=np.argmin((x-EYE[0])**2+(z-EYE[1])**2+1e6*((y<25)|~skin));E=np.array([x[i],y[i],z[i]])
e=np.hypot(x-EYE[0],z-EYE[1])/24.;ey=side*(Y>25)
d=ey*(-3.6*g((e-1.12)/.2)+np.where(e<1,5.2*np.sqrt(np.clip(1-e*e,0,1)),0)+2.6*g((e-1.5)/.26)*(1+.5*np.clip((z-EYE[1])/22,-1,1)))   # flat round eye in a soft socket
dm,_=near(MOUTH,x,z);fade=S((x-1141)/14);d-=5.*g(dm/3.4)*fade                                       # mouth, right round the snout
dj,sj=near(JAWBONE,x,z);mj,sm=near(MOUTH,x,z);bone=((sj>0)&(sm<0))*S((x-1134)/12)*S((1236-x)/34)
d+=side*(-2.6*g(dj/3.)*S((1226-x)/34)+3.*S(np.minimum(dj,mj)/7)*bone)                               # the upper jaw bone lies on the cheek
d+=side*2.2*g((mj-9)/6)*(sm>0)*S((x-1165)/20)                                                        # lower lip
dg,sg=near(GILL,x,z);dg*=sg;d+=side*(4.4*S((dg+4)/9)*S(1-dg/34)-3.*g((dg+6)/6))*S((1100-x)/25)            # the gill cover laps the body
dc,sc=near(CHEEK,x,z);dc*=sc;d+=side*(2.*S((dc+3)/7)*S(1-dc/22)-1.4*g((dc+4)/5))*S((1120-x)/20)
d-=side*2.6*g(np.hypot(x-NOSTRIL[0],z-NOSTRIL[1])/4.2)
d-=3.*g((Y-20)/5)*S((z-150)/12)*S((210-z)/10)*S((x-1085)/25)*S((1228-x)/20)                          # the two folds under the jaw that hold the slashes
d=np.where(skin&(x>990),d,0)
