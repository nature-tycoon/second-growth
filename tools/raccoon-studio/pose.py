"""Raccoon drinking fit for tools/wildlife_drink.py, in side.png pixels (x, y, h). Landmarks read off this sculpt only.
b.sh SCENE pose.py -- PACKET [REVISION [--lock]] : preview the pose, or check it against a locked revision."""
import sys, os, numpy as np
from pathlib import Path
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here), str(here.parent)]
from wildlife_drink import ramp, crouch, animate, review
PITCH, SKULL = -58, (1165, 540)

def weights(V):
    x, y, z = V.T; a = abs(y)
    w = dict(neck=ramp(950,1075,x+.35*(z-450))*ramp(300,430,z+.8*np.maximum(0,x-1080)), head=ramp(1035,1116,x+.9*np.minimum(0,z-480)), hock=ramp(50,115,z), knee=ramp(215,345,z), elbow=ramp(205,335,z),
             front=ramp(740,870,x), lift=ramp(42,95,z))
    side = ramp(25,80,a+ramp(246,205,z)*80); between = ramp(35,105,abs(x-795)+ramp(243,205,z)*105)
    brush = np.maximum(ramp(446,474,x)*ramp(300,270,z), ramp(75,125,a)*ramp(440,500,x))          # the tail rides the rump
    w['limb'] = ramp(505,300,z)*side*between*np.where(x < 640, brush, 1)*(1-w['head'])
    w['smooth'] = ramp(70,150,z)*(1-ramp(.55,.95,w['head']))
    return w

def raccoon_pose(V, edges, iterations=46):
    w = weights(V); x, y, z = V.T; s = w['head'] > .999; an = np.radians(PITCH)
    low = ((z[s]-SKULL[1])*np.cos(an)+(x[s]-SKULL[0])*np.sin(an)).min()      # travel that puts the lowest lip on the water
    arcs = dict(body=(590,400,0,-20,-17), neck=(1040,480,4,-165,-66), head=(*SKULL,-15,-SKULL[1]-low+1,PITCH), foot=(560,20,0,0,0), shin=(535,60,0,0,-6), thigh=(590,400,0,-20,9.3),
                forearm=(975,40,0,0,34), upper=(945,270,-124,-56,-41.5))
    return crouch(V, edges, arcs, w, ramp(700,900,x)*22, iterations)

if __name__ == '__main__':
    import bpy
    P, *rest = sys.argv[sys.argv.index('--')+1:]; o = bpy.data.objects['Master']; me = o.data
    p = np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co', p); p = p.reshape(-1,3).astype(float)
    e = np.empty(len(me.edges)*2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1,2); V = p*100+[800,0,0]
    step = np.median(np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1)); print('median edge px', round(float(step),2))
    f = raccoon_pose(V, e, int(np.clip(46*(4/step)**2, 20, 90)))
    if not me.shape_keys: o.shape_key_add(name='Basis')
    animate(o, bpy.context.scene, lambda t: f(t)-[800,0,0], .01)
    x, y, z = V.T; w = weights(V); sole = z < 14; m = dict(skull=w['head']>.999, lip=(w['head']>.999)&(x>1380), chest=(abs(x-1010)<40)&(abs(y)<30)&(z<330)&(z>230), nape=(abs(x-1060)<20)&(z>600)&(abs(y)<40), throat=(abs(x-1150)<25)&(abs(y)<30)&(z<440)&(z>330))
    for s, q in (('l',1),('r',-1)):
        m[s+'f'] = sole&(x>880)&(q*y>0); m[s+'h'] = sole&(x<760)&(x>500)&(q*y>0); m[dict(l='left',r='right')[s]] = (z>240)&(z<300)&(x>880)&(x<1000)&(q*y>60)
    rev = rest[0] if rest else None
    try: review(o, bpy.context.scene, m, Path(P), rev, create='--lock' in rest, water=0, tolerance=.06, edge_limit=8, resolution=min(.022, .999*step/100))
    finally:
        if rev: bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
