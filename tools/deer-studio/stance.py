"""Finish the planted blacktail stance in studio coordinates before packing."""
import numpy as np

def planted(p, delta):
    x, _, height = p.T
    def smooth(a,b,v):
        u=np.clip((v-a)/(b-a),0,1)
        return u*u*(3-2*u)
    # Keep the loaded cannon close to vertical. Let the elbow take a little
    # weight under the brisket, blending into the original shoulder motion.
    mask=smooth(60,130,x)*smooth(350,285,x)*smooth(452,302,height)*smooth(35,85,height)
    for index, offset in enumerate(delta):
        t=(index+1)/len(delta)
        offset[:,0]+=mask*(t*(5*smooth(40,210,height)-17*smooth(210,352,height))-offset[:,0])
        offset[:,1]*=1-.8*mask
    return delta
