# Body sections read square to the axis: blender -b -P axis.py -- side.png x0 h0 tiltdeg from to step  (h = 668 - row)
import bpy as b,sys,numpy as np,math as m
A=sys.argv[sys.argv.index('--')+1:];i=b.data.images.load(A[0]);W,H=i.size;a=np.empty(W*H*4,'f');i.pixels.foreach_get(a);a=a.reshape(H,W,4)[::-1,:,:3]
lum=a.min(-1);sat=a.max(-1)-lum;M=(lum<.5)|(sat>.10)|(lum>.87)
x0,h0,t,f,e,s=map(float,A[1:]);c,q=m.cos(m.radians(t)),m.sin(m.radians(t))
for k in np.arange(f,e,s):
    d=np.arange(-330,330.);x=x0-k*c-d*q;h=h0-k*q+d*c;r=np.rint(668-h).astype(int);X=np.rint(x).astype(int);ok=(r>=0)&(r<756)&(X>=0)&(X<1344)
    v=np.zeros(len(d),bool);v[ok]=M[r[ok],X[ok]];z=len(d)//2;j=z
    if not v[z-6:z+6].any():print(int(k),'off');continue
    up=z
    while up<len(d)-4 and v[up:up+4].any():up+=1
    lo=z
    while lo>4 and v[lo-4:lo].any():lo-=1
    mid=(d[up]+d[lo])/2;print(int(k),'d',d[lo],d[up],'half',(d[up]-d[lo])/2,'centre x,h',round(x0-k*c-mid*q),round(h0-k*q+mid*c))
