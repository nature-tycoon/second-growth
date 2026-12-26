"""Convert Blender metres to a third-scale profile sheet, then protect the face during reduction."""
from pathlib import Path
import numpy as np, trimesh, fast_simplification, sys
out=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/coyote'
if __name__=='__main__':
    m=trimesh.load(out/'v04.ply')
    print(m.bounds,m.is_volume,m.euler_number,m.body_count,flush=True)
    x,y,z=m.vertices.T*1000
    m=trimesh.Trimesh(np.column_stack((800+x,854-z,-y))/3,m.faces[:,::-1])
    if not m.is_volume or m.body_count!=1:
        m=max(m.split(only_watertight=False),key=lambda part:part.area)
    assert m.is_volume and m.euler_number==2,(m.is_volume,m.euler_number)
    m.export(out/'master.ply')
    v=m.vertices.copy()
    v[:,0]+=2.8*np.maximum(v[:,0]-383,0)
    for name,limit in zip(('Far','Usual','Close'),(2975,4652,12753)):
        for agg in (7,6,8,5):
            p,f=fast_simplification.simplify(v,m.faces,target_count=limit-60,agg=agg)
            p[:,0]-=2.8/3.8*np.maximum(p[:,0]-383,0)
            low=trimesh.Trimesh(p,f)
            if low.is_volume and low.body_count==1 and low.euler_number==2 and len(f)<=limit:break
        else:raise ValueError((name,len(f),low.euler_number))
        low.export(out/(name+'.ply'))
        print(name,len(low.faces),flush=True)
