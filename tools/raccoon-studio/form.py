"""Raccoon body as one implicit surface, fitted fresh to side.png and front.png.
Units are side.png pixels: x forward, h up from the soles (873 - row), y to the side (mirrored)."""
import numpy as np
GROUND = 873.
TAIL = [(505,378,92,100),(452,418,92,88),(405,492,95,81),(352,585,98,80),(300,668,97,80),(240,742,89,78),(187,776,81,70)]

def sm(a, b, v):
    t = np.clip((v-a)/(b-a), 0, 1); return t*t*(3-2*t)

def curve(rows, t):
    """Smooth (monotone-ish) interpolation of table columns against its first column."""
    r = np.array(rows, float); r = r[np.argsort(r[:,0])]; k = r[:,0]; out = []
    for c in r.T[1:]:
        d = np.diff(c)/np.diff(k); m = np.r_[d[0], np.where(d[:-1]*d[1:]>0, 2*d[:-1]*d[1:]/(d[:-1]+d[1:]+1e-9), 0), d[-1]]
        i = np.clip(np.searchsorted(k, t)-1, 0, len(k)-2); H = k[i+1]-k[i]; u = np.clip((t-k[i])/H, 0, 1)
        out.append((1+2*u)*(1-u)**2*c[i]+u*(1-u)**2*H*m[i]+u*u*(3-2*u)*c[i+1]+u*u*(u-1)*H*m[i+1])
    return out

def union(a, b, k):
    q = np.clip(.5+.5*(a-b)/k, 0, 1); return a+(b-a)*q-k*q*(1-q)

def trunk(x, h, y, rows, squash=0):
    """Upright sections: x, top row, bottom row, half breadth, low-slung share, side bulge power."""
    top, bot, w, q = curve(rows, x)
    top, bot = GROUND-top, GROUND-bot; mid = (top+bot)/2; hh = np.maximum((top-bot)/2, 3)
    v = (h-mid)/hh; ww = np.maximum(w*(1-q*np.clip(v,-1,1)), 3)
    f = (np.sqrt(v*v+(y/ww)**2)-1)*np.minimum(hh, ww)
    lo, hi = rows[0][0], rows[-1][0]
    return np.maximum(f, np.maximum(lo-x, x-hi)) if squash == 0 else np.hypot(np.maximum(f,0), np.maximum(np.maximum(lo-x, x-hi),0))+np.minimum(np.maximum(f, np.maximum(lo-x,x-hi)),0)

def column(x, h, y, rows):
    """Flat sections up a leg: row, rear edge, front edge, sideways centre, sideways radius."""
    a, b, c, r = curve(rows, GROUND-h); rx = (b-a)/2; cx = (a+b)/2
    f = (np.sqrt(((x-cx)/rx)**2+((y-c)/r)**2)-1)*np.minimum(rx, r)
    lo, hi = GROUND-rows[-1][0], GROUND-rows[0][0]
    return np.maximum(f, np.maximum(lo-h, h-hi))

def ell(x, h, y, c, r):
    q = np.sqrt(((x-c[0])/r[0])**2+((h-c[1])/r[1])**2+((y-c[2])/r[2])**2); return (q-1)*min(r)

def cone(x, h, y, a, b, ra, rb, flat=1.):
    a, b = np.array(a, float), np.array(b, float); d = b-a
    t = np.clip(((x-a[0])*d[0]+(h-a[1])*d[1]+(y-a[2])*d[2])/d.dot(d), 0, 1)
    return np.sqrt((x-a[0]-t*d[0])**2+(h-a[1]-t*d[1])**2+((y-a[2]-t*d[2])/flat)**2)-(ra+(rb-ra)*t)

BODY = [(398,400,500,50,0),(430,330,560,115,.04),(460,294,588,152,.08),(500,263,606,178,.12),(550,237,618,197,.14),(610,216,623,207,.15),(670,208,626,208,.15),
        (730,210,627,204,.15),(790,222,627,195,.14),(850,243,627,181,.13),(910,262,622,164,.12),(970,262,610,148,.1),(1030,251,584,136,.08),(1080,235,548,126,.04),
        (1120,220,508,118,0),(1160,208,464,112,0),(1200,206,432,100,0),(1235,212,412,80,0)]
HEAD = [(1108,268,384,84,.1),(1128,228,398,130,.18),(1150,206,407,152,.23),(1172,195,409,157,.25),(1194,190,408,150,.24),(1220,189,405,136,.22),(1246,191,402,120,.2),(1272,198,400,103,.2),
        (1298,212,400,80,.26),(1324,229,401,58,.28),(1350,258,402,49,.22),(1374,293,401,45,.14),(1394,318,398,38,.10),(1408,336,393,29,.05),(1418,350,386,18,0)]
HIND = [(318,560,640,105,45),(350,508,675,118,72),(390,480,700,132,90),(440,460,716,142,96),(500,453,722,148,93),(560,463,717,153,85),(615,487,697,158,74),(655,499,680,162,63),
        (690,497,654,166,53),(720,490,623,170,46),(750,485,594,174,41),(780,488,579,178,38),(810,500,581,183,37),(840,514,592,188,39),(868,532,606,192,42)]
FORE = [(330,955,1040,72,38),(365,920,1078,86,64),(410,897,1098,98,80),(460,881,1106,105,83),(520,870,1093,109,77),(580,866,1056,109,66),(630,872,1023,107,54),(670,883,1008,105,45),
        (700,894,1001,103,39),(750,911,994,100,34),(790,924,994,98,32),(820,933,1001,97,34),(850,945,1013,97,37),(868,956,1020,97,38)]
EAR = dict(c=np.array([1178, GROUND-216, 100.]), n=np.array([.73, .10, .68]), a=62., b=74.)

def ear_frame():
    n = EAR['n']/np.linalg.norm(EAR['n']); up = np.array([-.10,1.,.20]); up -= n*up.dot(n); up /= np.linalg.norm(up)
    return n, up, np.cross(up, n)

def ear_local(x, h, y):
    n, up, side = ear_frame(); p = [x-EAR['c'][0], h-EAR['c'][1], y-EAR['c'][2]]
    dot = lambda v: p[0]*v[0]+p[1]*v[1]+p[2]*v[2]
    return dot(side), dot(up), dot(n)

def ear(x, h, y):
    a, b, c = ear_local(x, h, y); b2 = b/EAR['b']
    w = EAR['a']*(1-.30*np.clip(-b2,0,1)**1.5); rho = np.sqrt((a/w)**2+b2**2)
    dish = 30*rho**2-16
    slab = np.abs(c-dish)-(9+3*np.clip(-b2,0,1)); edge = (rho-1)*52
    k = 9; q = np.clip(.5+.5*(slab-edge)/k,0,1)          # smooth intersection rolls the rim
    return edge+(slab-edge)*q+k*q*(1-q)

# toes: heel x, root x, root spread, tip x (per toe), sideways middle
PAWS = [dict(y=196, heel=548, root=618, fan=(-34,-17,0,17,33), tip=(672,692,700,694,674), r=(15.5,16.5,17,16.5,15.5), pad=46, top=36),
        dict(y=98, heel=968, root=1012, fan=(-29,-15,0,15,29), tip=(1052,1072,1082,1074,1052), r=(13,13.5,14,13.5,13), pad=38, top=30)]

def paw(x, h, y, p):
    """A sloping hand: each finger runs from the wrist over a knuckle to the ground."""
    f = cone(x, h, y, (p['heel'],p['top']*.60,p['y']-3), (p['root']-4,p['top']*.50,p['y']), p['top']*.62, p['top']*.50, p['pad']/(p['top']*.66))
    for s, tip, r in zip(p['fan'], p['tip'], p['r']):
        a = (p['root']-30, p['top']*.98, p['y']+s*.72); k = (p['root']+(tip-p['root'])*.42, r*1.45, p['y']+s*1.08); e = (tip-r*.8, r*.80, p['y']+s*1.30)
        f = union(f, union(cone(x,h,y,a,k,r*.92,r*.90), cone(x,h,y,k,e,r*.90,r*.76), 6), 3)
    return f

def claws(x, h, y):
    f = np.full(np.broadcast(x,h,y).shape, 99., 'f')
    for p in PAWS:
        for s, tip, r in zip(p['fan'], p['tip'], p['r']):
            f = np.minimum(f, cone(x,h,y,(tip-r*.55,r*1.0,p['y']+s*1.30),(tip+r*.35,r*.42,p['y']+s*1.33),3.6,1.8))
    return f

def tail(x, h, y):
    f = None
    for (x0,p0,r0,w0),(x1,p1,r1,w1) in zip(TAIL, TAIL[1:]):
        c = cone(x, h, y, (x0,GROUND-p0,0), (x1,GROUND-p1,0), r0, r1, (w0+w1)/(r0+r1)); f = c if f is None else union(f, c, 34)
    return f

SOCKET = ((1364,GROUND-292,88), 0)

def surface(x, h, y):
    f = trunk(x, h, y, BODY)
    f = union(f, tail(x,h,y), 44)
    f = union(f, column(x,h,y,HIND), 18)
    f = union(f, column(x,h,y,FORE), 34)
    f = union(f, trunk(x,h,y,HEAD), 26)
    c = SOCKET[1]*1.-ell(x,h,y,SOCKET[0],(34,26,30)); k = 16; q = np.clip(.5+.5*(c-SOCKET[1]-f)/k,0,1)   # hollow beside the muzzle turns the eye forward
    f = np.where(x > 1270, f+(c-SOCKET[1]-f)*q+k*q*(1-q)*.6, f)
    f = union(f, ear(x,h,y), 13)
    f = union(f, ell(x,h,y,(1419,GROUND-357,0),(22,20.5,21.5)), 7)
    for p, k in zip(PAWS, (18,15)): f = union(f, paw(x,h,y,p), k)
    return np.minimum(f, claws(x,h,y))
