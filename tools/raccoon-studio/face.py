# Sculpt the face into the continuous skin along its own normals. Runs inside build.py.
import marks; from marks import g
p = read(); nr = read('normal'); x, h, s_ = p[:,0]*100+800, p[:,2]*100, np.sign(p[:,1]); y = np.abs(p[:,1])*100; near = x > 1230
u, v, nn, rho = marks.eye(x, h, y); near0 = near & (np.abs(nn) < 40)
w = .92*np.where(near0, g(np.hypot(u,1.15*v)/27)**.8, 0)                 # turn the orbit to face forward
q = -nn*w; x = x+marks.N[0]*q; h = h+marks.N[1]*q; y = y+marks.N[2]*q
p = np.stack([(x-800)/100, s_*y/100, h/100], 1); me.vertices.foreach_set('co', p.astype('f').ravel()); me.update(); nr = read('normal')
u, v, nn, rho = marks.eye(x, h, y); near_eye = near & (np.abs(nn) < 34)
d = np.zeros(len(x))
eyeD = -6.5*g(rho/2.1)                                                  # socket under the brow
ball = np.sqrt(np.clip(1-(u/19)**2-(v/19)**2, 0, 1))
eyeD += 8*ball*(1-sm(.80, 1.10, rho))         # the ball, seated behind the lids
eyeD += (6.6+.9*np.clip(v/9,-1,1))*g((rho-1.2)/.19)                     # wrapped lids, heavier above
eyeD += 3.2*g(np.hypot((u+2)/22, (v-21)/8))                              # brow
d += eyeD*near_eye
no, front = marks.nose(x, h, y)
d -= .8*g((x-1403+.18*(h-516))/3.2)*sm(478, 496, h)*(1-sm(545,552,h))   # step where fur meets the leather
d -= front*3.8*sm(1.25, .55, marks.nostril(x, h, y))                      # nostrils with their side slits
d -= front*.7*g(y/2.0)*(1-sm(516,524,h))                                 # groove
l, along = marks.lip(x, h, y); d -= 3.6*g(l/2.6)*along
d -= 1.6*g(y/2.2)*sm(1402,1412,x)*sm(486,489,h)*(1-sm(497,500,h))         # philtrum
d += 3.4*g(np.hypot((x-1378)/26, (h-503)/13))*sm(12,30,y)                 # whisker pad
p[:,0] += nr[:,0]*d/100; p[:,1] += nr[:,1]*d/100; p[:,2] += nr[:,2]*d/100
me.vertices.foreach_set('co', p.astype('f').ravel()); me.update()
k = np.argmin((x-marks.EYE[0])**2+(h-marks.EYE[1])**2+1e6*(s_<=0)); print('eye', marks.EYE, 'skin', marks.SKIN)
