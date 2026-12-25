# Soft fur colours for the skin. The eye, nose and wing markings are drawn per pixel in the game (sculpted bat's coat in bat.js).
COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back');mid=np.interp(x,[-250,-100,60,180,260],[0,-14,-14,-2,2])
paint(S((mid+22-h)/40),'flank');paint(S((mid-6-h)/44),'belly')
paint(S((x-222)/44)*.9,'face');paint(S((x-276)/8)*S((h-2)/8),'nose')
paint(EARW,'ear');nf=n[:,0]*EAR['face'][0]+n[:,1]*np.sign(y)*EAR['face'][1];paint(EARW*S((nf-.1)/.5),'inner')
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(h-E[2])**2);paint(S((EYE_R+7-e)/7)*.55,'nose');paint(S((EYE_R+.6-e)/1.5),'eye')
