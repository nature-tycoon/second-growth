"""Coat as a function of the resting skin, so any mesh or texel can ask for its colour. Colours read from the references."""
import numpy as np, form, marks
from form import GROUND, sm
rgb = lambda s: np.array([int(s[i:i+2],16) for i in (0,2,4)])/255
FACE = [(1117,346),(1150,314),(1207,277),(1258,255),(1296,243),(1318,243),(1338,254),(1353,272),(1362,292),(1362,306),(1371,319),(1412,343),(1432,400),(1300,418),(1165,416),(1128,396)]
MASK = [(1186,363),(1200,340),(1220,317),(1258,288),(1298,270),(1320,266),(1329,259),(1340,277),(1358,300),(1367,324),(1350,338),(1329,351),(1293,365),(1262,378),(1235,384),(1205,378)]
def poly(P, x, r):
    """Signed distance in the side view, positive inside."""
    P = np.array(P, float); d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool)
    for a, b in zip(P, np.roll(P,-1,0)):
        e = b-a; t = np.clip(((x-a[0])*e[0]+(r-a[1])*e[1])/e.dot(e),0,1); d = np.minimum(d, np.hypot(x-a[0]-t*e[0], r-a[1]-t*e[1]))
        c = (a[1] > r) != (b[1] > r); ins ^= c & (x < (b[0]-a[0])*(r-a[1])/np.where(b[1]==a[1],1e-9,b[1]-a[1])+a[0])
    return np.where(ins, d, -d)
_T = np.random.default_rng(7).random((64,64,64)).astype('f')*2-1
def noise(a, b, c):
    """Smooth random field on a repeating 64-cell lattice, -1..1."""
    p = [np.asarray(v, float) for v in (a,b,c)]; i = [np.floor(v).astype(int) for v in p]; f = [v-k for v,k in zip(p,i)]; f = [t*t*(3-2*t) for t in f]; o = 0
    for q in range(8):
        k = [(q>>n)&1 for n in range(3)]; o = o+_T[tuple((i[n]+k[n])&63 for n in range(3))]*np.prod([f[n] if k[n] else 1-f[n] for n in range(3)], axis=0)
    return o
def strands(x, h, y, w, l):
    """Hair-like noise: w px across a strand, l px along it, combed back and down."""
    al, ac = .92*x+.39*h, .92*h-.39*x; return noise(al/l+7, ac/w+3, y/w+11)
def tuft(x, h, y): return .8*strands(x,h,y,5,18)                                      # a slight waver, so edges are soft but not ragged
lin = lambda c: np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def natural(C, x, h):
    """The last pass (Cole, 2026-12-22): gray fur, brighter mask and tail rings, a gently darker back, paler feet. Soft edges only."""
    L = lin(C); tone = L@[.3,.6,.1]; ink = lambda s: lin(rgb(s)); O = L*.15+.85*1.4*tone[:,None]*[1.16,.98,.90]
    def mix(c, w): O[...] += (c-O)*np.clip(w,0,1)[:,None]
    head = sm(1040,1160,x)*sm(400,480,h); brush = sm(455,395,x)*sm(594,526,.52*x+.855*h)
    mix(ink('f6e5c8'), sm(.26,.46,tone)*head*.75)
    back = sm(-130,95,h-560+.0007*(x-640)**2)*sm(490,720,x)*sm(1110,840,x); O[...] *= 1-back[:,None]*[.48,.50,.47]
    mix(ink('867870'), sm(210,50,h)*sm(440,480,x)*.6)
    t = sm(.055,.15,tone)[:,None]; mix(ink('261e20')*(1-t)+ink('e4d2b4')*t, brush)
    mix(L, sm(30,20,np.hypot(x-1325,h-576))*head)                                          # the eye stays as painted
    O[...] = np.clip(O,0,1); return np.where(O <= .0031308, O*12.92, 1.055*O**(1/2.4)-.055)
def coat(x, h, ys):
    y = np.abs(ys); r = GROUND-h; n = tuft(x,h,y); C = np.empty(x.shape+(3,)); C[:] = rgb('876a57')
    def paint(w, c): C[...] += (rgb(c)-C)*np.clip(w,0,1)[...,None]
    paint(sm(400,250,r)*sm(400,560,x), '7a6052')                                          # darker saddle
    legs = np.maximum(sm(700,560,x), sm(860,900,x)*sm(1130,1080,x))*sm(430,560,r)
    paint(legs*.75, '98775a')
    thigh = np.interp(r,[400,450,500,560,615,655],[708,720,723,717,698,682]); arm = np.interp(r,[440,500,560,620],[884,871,865,869])
    paint(.20*np.exp(-((x-thigh-5)/17)**2)*sm(400,470,r)*sm(690,630,r)*sm(60,130,y), '54412f')      # soft folds where the limbs meet the flank
    paint(.18*np.exp(-((x-arm+5)/17)**2)*sm(430,500,r)*sm(650,600,r)*sm(50,100,y), '54412f')
    paint(sm(505,565,r+n*4)*sm(670,720,x)*sm(900,860,x), 'c2a488')                         # belly
    paint(sm(560,610,r)*sm(120,80,y)*sm(620,700,x)*sm(1080,1020,x), 'c2a488')
    line = np.interp(r,[395,420,470,540,600,680],[1195,1158,1100,1048,1015,990])+.75*np.maximum(y-62,0)
    paint(sm(-26,40,x-line+n*4)*sm(380,402,r)*sm(690,600,r), 'c5a88c')                     # throat and chest
    paint(sm(665,790,r)*sm(440,470,x+(r-700)*.35), '514440'); paint(sm(800,850,r)*sm(480,500,x), '473b38')
    # tail, measured along its own axis
    s = -.573*(x-410)+.819*(r-482)-.0004*0; t = np.maximum(sm(-70,20,s), 0)*sm(485,440,x+.25*(r-482))
    paint(t*sm(-60,10,s), 'a4856a')
    for a, b in ((45,96),(148,207),(262,325),(376,900)): paint(t*sm(-5,5,s-a+n*3.4)*sm(5,-5,s-b+n*3.4), '3a302d')
    paint(sm(1115,1190,x)*sm(330,250,r), '755b4e')                                         # crown
    paint(sm(1112,1128,x)*sm(300,340,r)*sm(404,380,r)*.6, 'a5816a')
    inface = poly(FACE, x, r)+n*1.2; soften = 1+4*sm(1165,1120,x); paint(sm(-4.5,5,inface/soften), 'e2cbb5')
    inmask = poly(MASK, x, r)+n*1.1; paint(sm(-3.6,4,inmask), '2f2725')
    wide = np.interp(x,[1180,1290,1330,1362,1385,1405],[24,17,13,17,14,7])
    paint(sm(3.5,-3,y-wide+n*1.5)*sm(375,330,r)*sm(1200,1260,x), '7a6054')                 # stripe down the bridge
    paint(.3*sm(11,0,y)*sm(290,240,r)*sm(1230,1290,x), '4c3b35')
    # ears: cream rim and front, brown bowl, dark back
    a, b, c = form.ear_local(x,h,y); w = form.EAR['a']*(1-.30*np.clip(-b/form.EAR['b'],0,1)**1.5); rho = np.sqrt((a/w)**2+(b/form.EAR['b'])**2)
    dish = 30*rho**2-16; on = sm(1.25,1.12,rho)*sm(30,18,np.abs(c-dish))*sm(5,-5,form.ear(x,h,ys*0+y)-form.trunk(x,h,y,form.HEAD)); front = sm(-5,1,c-dish)
    paint(on*(1-front)*sm(.96,.86,rho), '5f4a41'); paint(on*np.maximum(front, sm(.90,.98,rho)), 'e0c8b2')
    bowl = np.sqrt(((a+2)/(w*.66))**2+((b+6)/(form.EAR['b']*.70))**2); paint(on*front*sm(1.10,.84,bowl+n*.03), '6a5143'); paint(on*front*sm(.8,.2,bowl), '4b382f')
    # nose, lips, whisker roots
    no, fr = marks.nose(x,h,y); paint(fr*sm(1.10,.98,no)*sm(1399,1403,x), '2f2b2c'); paint(fr*sm(1.05,.6,marks.nostril(x,h,y)), '100d0d')
    l, along = marks.lip(x,h,y); paint(.8*along*sm(2.4,.6,np.abs(l)), '5f463b'); paint(.5*along*sm(0,-14,l), 'c4a78f')
    paint(.6*sm(1.4,.5,y)*sm(1402,1410,x)*sm(484,488,h)*sm(499,495,h), '5f463b')
    for px,py in ((1372,352),(1386,356),(1377,364),(1392,367),(1366,366),(1399,357)): paint(.55*sm(1.9,.9,np.hypot(x-px,r-py))*sm(12,20,y), '7b5f50')
    # eyes
    u, v, q, rho = marks.eye(x,h,y); near = (np.abs(q) < 26)*1.
    paint(near*sm(1.75,1.25,rho)*sm(1.0,1.1,rho), '1f1918'); paint(near*sm(1.45,1.25,rho)*sm(1.12,1.25,rho)*.5*sm(0,6,v), '5a4b47')
    e = near*sm(1.06,.98,rho); d = np.hypot(u-.5,v); paint(e, 'b9a596'); paint(e*sm(13.2,12.0,d), '120c0a'); paint(e*sm(11.4,10.2,d), '472b1c'); paint(e*sm(10.5,6,d)*sm(3,-7,v)*.6, '6f472b')
    paint(e*sm(6.4,5.4,d), '0d0909'); paint(e*sm(-10.5,-7.5,u)*sm(9.5,11,d), '120c0a'); paint(e*sm(2.5,7,v)*.9, '120d0c'); paint(e*sm(2.6,1.7,np.hypot(u-3.4*np.where(ys<0,1,-1),v-3.4)), 'efe9e2')
    for p in form.PAWS:                                                                    # shaded grooves between the fingers
        f = np.array(p['fan'],float); t = np.clip((x-p['root']+30)/(p['tip'][2]-p['root']+20),0,1); go = sm(.18,.5,t)*sm(p['top']*1.7,p['top']*1.2,h)*(np.abs(x-p['root']) < 110)
        for m in (f[1:]+f[:-1])/2: paint(.62*go*np.exp(-((y-p['y']-m*(.75+.52*t))/2.6)**2), '241d1c')
    paint(.7*(form.claws(x,h,y) < .6), '5d4e47')
    return natural(np.clip(C,0,1), x, h)
