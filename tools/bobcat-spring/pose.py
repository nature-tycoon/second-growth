# Landmark arcs in the sagittal plane. Keep the skull rigid, with a short
# cervical arc. Fold knees forward and elbows back while the heels descend.
x,y,z=V.T
def ramp(a,b,t):
    q=np.clip((t-a)/(b-a),0,1)
    return q*q*(3-2*q)
def pose(t):
    def rotate(cx,cz,dx,dz,degrees):
        a=np.radians(degrees*t)
        return np.array([cx+dx*t+(x-cx)*np.cos(a)-(z-cz)*np.sin(a),y,
                         cz+dz*t+(z-cz)*np.cos(a)+(x-cx)*np.sin(a)]).T
    def mix(A,B,w):return A+(B-A)*w[:,None]
    torso=rotate(-15,33,0,-9,-14)
    head=rotate(28,40,0,-29.4,-43)
    neck=rotate(15,33,-.7,-17,-57)
    trunk=mix(torso,neck,ramp(10,23,x+.22*(z-33)))
    trunk=mix(trunk,head,ramp(18,24,x-.22*(z-36)))
    hind=mix(rotate(-19,3,0,0,30),rotate(-20,12,-4.4,-1.7,-15),ramp(8,16,z))
    hind=mix(hind,rotate(-15,33,0,-9,27),ramp(17,26,z))
    fore=mix(rotate(17.5,4,0,0,39),rotate(11,21,-7,-6, -59),ramp(15,24,z))
    leg=mix(hind,fore,ramp(-6,5,x))
    leg[:,1]+=np.sign(y)*t*ramp(-3,10,x)*4.5
    leg=mix(V,leg,ramp(3,9,z))
    w=ramp(31,17,z)*ramp(1,6,abs(y)+ramp(22,16,z)*6)
    w*=ramp(3,10,abs(x)+ramp(21,15,z)*10)
    target=mix(trunk,leg,w)
    # Smooth the posed surface across the thigh and elbow creases along
    # connected edges so adjacent skin across a gap cannot pull together.
    delta=target.copy()
    edges=np.empty(len(mesh.edges)*2,dtype=np.int32)
    mesh.edges.foreach_get("vertices",edges)
    a,b=edges.reshape(-1,2).T
    ids=np.r_[a,b]
    neighbors=np.r_[b,a]
    n=np.maximum(1,np.bincount(ids))[:,None]
    weight=(ramp(6,15,z)*ramp(35,26,z)*ramp(25,15,x))[:,None]
    for j in range(46):
        mean=np.array([np.bincount(ids,values[neighbors]) for values in delta.T]).T/n
        delta+=(mean-delta)*weight*.48
    return delta
for i in range(1,7):
    key=cat.shape_key_add(name=f'Fold {i}')
    key.data.foreach_set('co',(pose(i/6)*.01).astype('f').ravel())
    for j in sorted({0,i-1,i,min(6,i+1)}):
        key.value=float(i==j)
        for frame in {1+j*4,61-j*4}: key.keyframe_insert('value',frame=frame)
scene.frame_start=1
scene.frame_end=61
scene.frame_set(1)
