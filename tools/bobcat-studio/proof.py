from coat import *
m=trimesh.load(out/'Close.glb',force='mesh',process=False)
v=m.vertices*[500,-500,500]+[200,202,0]
uv=m.visual.uv*[1,-1]+[0,1]
tex=np.array(m.visual.material.baseColorTexture)
board=[]
for angle in [90,52,0]:
    a=np.radians(angle)
    c,s=np.cos(a),np.sin(a)
    q=(v-[299,45,0]).dot(np.array([[c,0,s],[0,1,0],[-s,0,c]]))
    pixels=np.zeros((360,360,3),dtype='u1')+135
    depth=np.full((360,360),-999.)
    faces=m.faces[np.argsort(q[m.faces,2].mean(1))]
    for xy,i,w in texels(q[faces,:2]*4+180):
        good=((xy>=0)&(xy<360)).all(1)
        x,y=xy[good].T
        f=faces[i[good]]
        z=(q[f,2]*w[good]).sum(1)
        vis=z>depth[y,x]
        u,t=np.einsum('nij,ni->nj',uv[f],w[good]).T
        pixels[y[vis],x[vis]]=tex[(t[vis]*len(tex)).astype(int),(u[vis]*len(tex)).astype(int)]
        depth[y[vis],x[vis]]=z[vis]
    board.append(pixels)
Image.fromarray(np.hstack(board)).save(out/'proof.jpg',quality=95)
