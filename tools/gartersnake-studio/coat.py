# The same markings the game draws per pixel (js/render3d/animals/garter-snake.js), softly, in vertex colour: for the Blender boards and for anything drawn without the coat.
hx=lambda h:np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
C=np.empty(X.shape+(3,));C[:]=hx('2f2d22')
def paint(w,h):
    global C
    C=C+(hx(h)-C)*np.broadcast_to(w,X.shape)[...,None]
tp,bt,wd=[q[:,None] for q in profile(R)]
an=np.arctan2(abs(Y)/np.maximum(wd,1),(keep-(tp+bt)/2)/np.maximum((tp-bt)/2,1))
cut=lambda a,c,s:S((c+s-a)/(2*s))
body=S((X-600)/40)
bar=np.abs((X/300)%1-.5)/(.16+.10*np.abs((an-1.)/.35));paint(cut(bar,1,.15)*S((an-.62)/.08)*cut(an,1.36,.05)*S((8800-X)/1500)*S((X-900)/200),'b03a26')
paint(cut(an,.24,.04)*S((X-545)/30),'dcc35c');paint(S((an-1.32)/.06),'d6c068');paint(S((an-1.80)/.12),'a3a78f')
top_=S((keep-(212+22*g((X-420)/170)))/16)
paint(1-body,'d8cda2');paint((1-body)*top_,'776d4e');paint((1-body)*S((lip(X)-keep)/10),'cdcbb4')
paint(face*cut(np.hypot(X-EYE[0],keep-EYE[1]),EYE_R,3)*(abs(Y)>60),'8f8a35');paint(face*cut(np.hypot(X-EYE[0],keep-EYE[1]),33,3)*(abs(Y)>60),'0c0c0a')
