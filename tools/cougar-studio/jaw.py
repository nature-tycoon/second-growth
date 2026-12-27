"""Fit the underside of the head against the style sheet's side silhouette."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d

# Lowest coat pixels at four-pixel intervals across the side view. The nose
# tip anchors the profile, at 490 px/metre using the front and side head size.
pixels = np.arange(1490,1567,4)
target = np.array([147,147,147,147,147,147,147,148,149,151,
                   153,155,156,156,156,155,151,141,139,133])
stations = .726+(pixels-1575)/490


def bottom(vertices,edges):
    a,b = vertices[edges].transpose(1,0,2)
    out = []
    for x in stations:
        crossing = (a[:,0]<x)!=(b[:,0]<x)
        start = a[crossing]
        delta = b[crossing]-start
        out.append(np.min(start[:,1]+delta[:,1]*(x-start[:,0])/delta[:,0]))
    return 120+(.668-np.array(out))*490


def fit(vertices,faces):
    edges = np.vstack([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
    initial = bottom(vertices,edges)
    result = vertices.copy()
    x,y,z = vertices.T
    # Recess the lower jaw behind the two forward pads. Preserve the nose
    # and taper the fit smoothly into the neck instead of pulling the throat.
    def smooth(t):
        t = np.clip(t,0,1)
        return t*t*(3-2*t)
    chin = smooth((.632-y)/.033)*smooth((x-.624)/.063)
    pad = smooth((x-.657)/.055)*smooth((.669-y)/.039)
    result[:,0] -= .010*chin+.013*pad
    result[:,2] *= 1-.105*chin
    # Keep the projecting edge of the upper lip rounded in profile.
    cushion = np.exp(-((y-.636)/.014)**2)*smooth((x-.651)/.048)
    result[:,0] += .005*cushion
    result[:,1] -= .003*cushion
    influence = smooth((.635-y)/.034)*smooth((x-.518)/.071)
    for _ in range(3):
        error = bottom(result,edges)-target
        offsets = gaussian_filter1d(error,1.0)
        shift = PchipInterpolator(stations,offsets)(np.clip(result[:,0],*stations[[0,-1]]))
        result[:,1] += influence*shift/490
    final = bottom(result,edges)
    rms = lambda values: np.sqrt(np.mean((values-target)**2))
    print('Lower profile RMS (reference px)',round(rms(initial),2),'to',round(rms(final),2))
    assert rms(final)<min(1.5,rms(initial))
    return result
