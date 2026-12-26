import numpy as np,json
from scipy.spatial import cKDTree
for k in ['Far','Usual','Close']:
 v=np.asarray(json.load(open('../'+k+'.json'))['verts'])
 p=np.fromfile('../'+k+'.bin',dtype='f').reshape(3,36,len(v),3)*22.2
 leg=(v[:,0]==3)|(v[:,0]==4)
 brush=(v[:,0]==5)&(v[:,5]<15.6)
 for name,cycle in zip(['walk','transition','run'],p):
    distance=min(cKDTree(a[leg]).query(a[brush])[0].min() for a in cycle)
    heights=np.array([[a[v[:,0]==i,1].min() for i in range(1,5)] for a in cycle])
    print(k,name,'mm',round(distance,1),'air',(heights.min(axis=1)>2).sum(),'height',round(heights.min(axis=1).max()),'land',np.argmax((heights<2)&(np.roll(heights,1,axis=0)>=2),axis=0))
    assert distance>25, 'brush approaches a hind leg'
    air=heights.min(axis=1)>2
    if name=='run':
        land=np.argmax((heights<2)&(np.roll(heights,1,axis=0)>=2),axis=0)
        assert list(np.argsort(land))==[2,3,1,0], 'rotary footfall order'
        assert np.count_nonzero(air & ~np.roll(air,1))==2, 'two suspensions'
        assert heights.min(axis=1).max()>10
    else:
        assert not air.any(), 'unexpected suspension'
