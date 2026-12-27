"""Face landmarks shared by the sculpt and the coat. Same units as form.py; pass y >= 0."""
import numpy as np, form
from form import GROUND, sm
def _seat():
    a = lambda *p: float(form.surface(*[np.array([[[c]]], float) for c in p])[0,0,0]); x, h = 1325., GROUND-297; ys = np.arange(20, 110, .5)
    f = np.array([a(x,h,q) for q in ys]); y = ys[np.where(f < 0)[0].max()]; e = 3.
    n = np.array([a(x+e,h,y)-a(x-e,h,y), a(x,h+e,y)-a(x,h-e,y), a(x,h,y+e)-a(x,h,y-e)]); n /= np.linalg.norm(n); return np.array([x,h,y]), n
EYE, SKIN = _seat(); EYE[2] -= 5; N = np.array([.74,.05,.67]); N /= np.linalg.norm(N)
U = np.array([N[2],0,-N[0]]); U /= np.linalg.norm(U); V = np.cross(U, N); V *= np.sign(V[1])
g = lambda a: np.exp(-a*a)
def eye(x, h, y):
    """u toward the nose, v up, n out of the socket; rho = 1 on the lid edge."""
    d = [x-EYE[0], h-EYE[1], y-EYE[2]]; dot = lambda a: d[0]*a[0]+d[1]*a[1]+d[2]*a[2]
    u, v, n = dot(U), dot(V), dot(N); t = np.radians(-9); u, v = u*np.cos(t)-v*np.sin(t), u*np.sin(t)+v*np.cos(t)
    half = np.where(v > 0, 10.8, 9.2); rho = np.sqrt((np.abs(u)/15.5)**2.1+(np.abs(v)/half)**2)
    return u, v, n, rho
LIP = np.array([(1300,516),(1322,503),(1342,493),(1362,487),(1385,484),(1402,485),(1418,489)], float)
def lip(x, h, y):
    return h-np.interp(x, LIP[:,0], LIP[:,1])-3*g(y/9), sm(1318,1334,x)*(1-sm(1412,1420,x))
def nose(x, h, y):
    return np.sqrt(((h-(GROUND-357))/(20+0*h))**2+(y/(21.5+.25*np.clip(h-(GROUND-357),-20,10)))**2), sm(1402,1409,x+.18*(h-516))
def nostril(x, h, y):
    c = np.hypot((y-10.5-.25*(h-511))/5.2, (h-511)/5.0); s = np.hypot((h-513-.35*(x-1428))/3.0, (x-1428)/9.)+9*(1-sm(11,16,y)); return np.minimum(c, s)
