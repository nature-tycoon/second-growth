"""Enforce a minimum edge length through the interpolated poses, welding UV copies."""
import numpy as np
def relax(p,delta,faces):
    rest,ids,inverse=np.unique(p,axis=0,return_index=True,return_inverse=True)
    inverse=inverse.ravel()
    tri=inverse[faces[faces.max(1)<len(p)]]
    edges=np.unique(np.sort(np.vstack([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),axis=1),axis=0)
    x,y,z=rest.T
    free=(x>110)&(z>300)&(z<702)&(x<429)
    i,j=edges[free[edges].any(axis=1)].T
    length=np.linalg.norm(rest[i]-rest[j],axis=1)
    poses=rest+np.concatenate([np.zeros((1,len(rest),3)),delta[:,ids]])
    for step in range(24):
        for key in range(6):
            for t in [.25,.5,.75,1]:
                a,b=poses[key:key+2]
                v=(1-t)*(a[i]-a[j])+t*(b[i]-b[j])
                distance=np.linalg.norm(v,axis=1)
                mask=distance<length*.36
                if not mask.any():continue
                u,w=i[mask],j[mask]
                correction=v[mask]*(length[mask]*.36/distance[mask]-1)[:,None]*.33
                for frame,weight in [(key,1-t),(key+1,t)]:
                    if not frame or not weight:continue
                    np.add.at(poses[frame],u,correction*free[u,None]*weight)
                    np.add.at(poses[frame],w,-correction*free[w,None]*weight)
    return poses[1:,inverse]-p
