from build import *
from PIL import Image,ImageDraw
m=trimesh.load(out/'Close.ply')
board=Image.new('RGB',(1280,500),'#deddd9')
for i,(name,a) in enumerate(zip(['side','front','quarter','rear'],[0,90,52,-138])):
    ref=Image.open(out/(name+'.png'))
    print(name,ref.size)
    ref.thumbnail((320,250))
    board.paste(ref,(320*i,0))
    c,s=np.cos(np.radians(a)),np.sin(np.radians(a))
    mat=np.array([[c,0,s],[0,1,0],[-s,0,c]])
    v=(m.vertices-[200,100,0])@mat
    n=m.face_normals@mat
    scale=min(300/np.ptp(v[:,0]),240/np.ptp(v[:,1]))
    xy=(v[:,:2]-(v[:,:2].min(0)+v[:,:2].max(0))/2)*scale+[160+i*320,375]
    d=ImageDraw.Draw(board)
    for j in np.argsort(v[m.faces,2].mean(1)):
        if n[j,2]<0:continue
        t=int(128+88*(n[j]@[.3,-.74,.58]))
        d.polygon(list(map(tuple,xy[m.faces[j]])),(t,t,t))
board.save(out/'clay.jpg',quality=95)
