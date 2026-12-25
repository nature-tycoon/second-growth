# Soft fur colours for the skin. The eye, fur strands and wing markings are drawn per pixel in the game (little-brown-bat.js).
COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back');mid=np.interp(x,[-290,-100,60,130,200],[0,-10,-8,0,4])
paint(S((mid+26-h)/44),'flank');paint(S((x-70)/70)*S((h-30)/30)*.8,'crown')
paint(np.exp(-((x-118-.10*h)/34)**2)*S((Y-26)/40)*S((78-h)/40)*.85,'collar')    # the pale ruff behind the face
paint(S((mid-2-h)/40),'belly')
mask=S((x-(172+.75*np.clip(h-22,0,70)-.25*np.clip(-h,0,60)))/26);paint(mask*.95,'face');paint(S((x-238)/22)*S((h+14)/16)*.8,'nose')
paint(EARW,'ear');nf=n[:,0]*EAR['face'][0]+n[:,1]*np.sign(y)*EAR['face'][1];paint(EARW*S((nf-.1)/.5),'inner')
e=np.sqrt((x-E[0])**2+(Y-E[1])**2+(h-E[2])**2);paint(S((EYE_R+.6-e)/1.5),'eye')
