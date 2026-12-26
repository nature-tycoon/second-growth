# The garter snake, built fresh from head/top/front/quarter/rear/side.png. blender -b -P build.py -- PACKET REV
# One closed skin of rings by segments; the face is relief on that skin. Its vertex order (nose, rings, tail) is what reduce.py reads.
import bpy as b,numpy as np,math as m,os,sys
H=os.path.dirname(os.path.abspath(__file__));sys.dont_write_bytecode=True;sys.path.insert(0,H)
from form import *
A=sys.argv[sys.argv.index('--')+1:];D,REV=A[0]+'/',A[1]
SEG=192
R=np.concatenate([36*np.linspace(.05,1,20)**2,np.arange(39,900,3.),np.linspace(900,LENGTH-6,560)]);N=len(R)
f=np.arange(SEG)*2*m.pi/SEG;u,v=np.cos(f),np.sin(f)
top,bot,wide=[a[:,None] for a in profile(R)]
head=S((760-R)/260)[:,None]
mid=(top+bot)/2-.04*(top-bot)*head
pw=lambda a,e:np.sign(a)*np.abs(a)**e
Y=wide*pw(v,.90)*(1-(.17*head+.05)*np.clip(u,0,1)**1.5)                          # (narrower above: a flat crown, a ridged back)
Z=mid+np.where(u>0,(top-mid)*pw(u,1-.12*head),(mid-bot)*pw(u,.80))              # (and flatter below)
X=np.repeat(R[:,None],SEG,1)
def normals(X,Y,Z):
    P=np.stack([-X,Y,Z],2);dr=np.gradient(P,axis=0);ds=np.roll(P,-1,1)-np.roll(P,1,1);n=np.cross(ds,dr);n/=np.linalg.norm(n,axis=2)[...,None]+1e-9
    return n if n[N//2,0,2]>0 else -n
g=lambda a:np.exp(-a*a)
def push(d,near=1):
    global X,Y,Z
    n=normals(X,Y,Z);d=d*near;X=X-n[...,0]*d;Y=Y+n[...,1]*d;Z=Z+n[...,2]*d
face=S((620-X)/60);a=abs(Y);out=S((a-40)/40)
e=np.hypot(X-EYE[0],Z-EYE[1])
# broad planes first: a hollow before the eye, the ridge over it, full cheeks at the jaw's hinge
push(-6*g(np.hypot(X-165,Z-245)/48)*out+7*g((X-275)/75)*g((Z-333)/20)*S((a-70)/30)+6*g(np.hypot((X-430)/90,(Z-185)/60))*out,face)
e=np.hypot(X-EYE[0],Z-EYE[1]);a=abs(Y)
push(-5*g((e-68)/13)*out,face)                                                    # the socket's rim
rim=.35*abs(Y)+.65*121;ball=rim+26*np.sqrt(np.clip(1-(e/(EYE_R+2))**2,0,1));q=S((EYE_R+6-e)/16)*S((a-55)/20)     # and the eye itself, rounding gently out of it
Y=np.sign(Y)*(abs(Y)*(1-q)+ball*q)
li=Z-lip(X);mouth=S((X-14)/16)*S((492-X)/30)*S((a-8)/14)
push(mouth*(-5*g(li/5)+2.2*g((li-17)/14)+1.6*g((li+17)/14)),face)                   # the lips either side of the mouth line
push(-9*g(np.hypot(X-NOSTRIL[0],Z-NOSTRIL[1])/10)*S((abs(Y)-25)/20),face)
keep=Z.copy()                                                                    # heights as in the pictures: the coat is drawn by these
Z=Z-DROP*np.maximum(bot,0)*S((1000-R)/500)[:,None]
n=normals(X,Y,Z)
V=[(LENGTH/2,0,float(Z[0].mean()))]+[(LENGTH/2-x,y,z) for x,y,z in zip(X.ravel(),Y.ravel(),Z.ravel())]+[(-LENGTH/2,0,float(Z[-1].mean()))]
F=[(0,1+j,1+(j+1)%SEG) for j in range(SEG)]+[(1+i*SEG+j,1+(i+1)*SEG+j,1+(i+1)*SEG+(j+1)%SEG,1+i*SEG+(j+1)%SEG) for i in range(N-1) for j in range(SEG)]+[(len(V)-1,1+(N-1)*SEG+(j+1)%SEG,1+(N-1)*SEG+j) for j in range(SEG)]
b.ops.wm.read_factory_settings(use_empty=True)
me=b.data.meshes.new('GarterSnake');me.from_pydata([(x/100,y/100,z/100) for x,y,z in V],[],F);me.update()
o=b.data.objects.new('Master',me);b.context.scene.collection.objects.link(o);b.context.view_layer.objects.active=o;o.select_set(True)
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent();b.ops.object.mode_set(mode='OBJECT')
for p in me.polygons:p.use_smooth=True
exec(open(H+'/coat.py').read())
c=np.ones((len(V),4));c[1:-1,:3]=C.reshape(-1,3);c[0]=c[1];c[-1]=c[-2]
t=me.color_attributes.new('Coat','FLOAT_COLOR','POINT');t.data.foreach_set('color_srgb',np.clip(c,0,1).ravel());me.color_attributes.active_color=me.color_attributes['Coat']
np.savez(D+'fields.npz',r=R,h=keep,n=n,coat=C)
print('MASTER',len(V),'rings',N,'width',2*abs(Y).max(),'height',Z.max(),'eye out to',abs(Y)[e<20].max(),'nostril y',abs(Y)[np.hypot(X-NOSTRIL[0],keep-NOSTRIL[1])<8].max())
b.ops.wm.save_as_mainfile(filepath=D+REV+'.blend')
