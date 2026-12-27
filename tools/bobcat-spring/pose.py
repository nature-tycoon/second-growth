# Spring's own rest-space fit in centimetres. Replay from the repo root.
import sys
sys.path.insert(0, str(root/'tools'))
from wildlife_drink import animate, crouch, ramp

def spring_pose(V, edges):
    x, y, z = V.T
    arcs = dict(body=(-15,33,0,-9,-14), head=(28,40,0,-29.1,-43),
                neck=(15,33,-.7,-17,-57), foot=(-19,3,0,0,30),
                shin=(-20,12,-4.4,-1.7,-15), thigh=(-15,33,0,-9,27),
                forearm=(17.5,4,0,0,39), upper=(11,21,-7,-6,-59))
    weights = dict(neck=ramp(10,23,x+.22*(z-33)), head=ramp(18,24,x-.22*(z-36)),
                   hock=ramp(8,16,z), knee=ramp(17,26,z), elbow=ramp(15,24,z),
                   front=ramp(-6,5,x), lift=ramp(3,9,z),
                   limb=ramp(31,17,z)*ramp(1,6,abs(y)+ramp(22,16,z)*6)
                        *ramp(3,10,abs(x)+ramp(21,15,z)*10),
                   smooth=ramp(6,15,z)*ramp(35,26,z)*ramp(25,15,x))
    return crouch(V, edges, arcs, weights, ramp(-3,10,x)*4.5)

if 'cat' in globals():
    edges = np.empty(len(mesh.edges)*2, dtype=np.int32)
    mesh.edges.foreach_get('vertices', edges)
    animate(cat, scene, spring_pose(V, edges.reshape(-1,2)), .01)
