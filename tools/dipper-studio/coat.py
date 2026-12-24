# Soft tone zones for the skin: one slate grey, lighter on throat and breast, browner on the head. Eye, white lid edge and the bill's closing line are drawn per pixel in the game.
Y=abs(y);COL=np.ones((len(x),3))
def paint(w,c):
    global COL
    COL=COL+(rgb(C[c])-COL)*np.clip(np.broadcast_to(w,x.shape),0,1)[:,None]
paint(1,'back')
line=np.interp(x,[430,540,660,760,820,880,930],[262,285,318,370,430,500,522])
low=S((line+45-h)/110);paint(low,'belly')
paint(low*S((x-690)/150)*S((h-215)/110),'breast')                              # palest across the breast
paint(low*S((Y-80)/50)*S((760-x)/120)*.7,'flank')
paint(S((h-438+.35*(x-800))/90)*S((x-690)/70),'crown')                         # the brown of the head fades into the grey nape
paint(S((x-838)/60)*S((522-h)/34)*S((h-420)/60)*.8,'throat')
paint(S((186-h)/18)*S((Y-44)/14),'thigh')
hw=np.interp(x,[935,960,982,1002,1040],[24,18,13.5,10,4]);hh=np.interp(x,[935,960,982,1002,1040],[20,17.5,14.5,11.5,4]);mid=np.interp(x,[935,960,1002,1040],[533,536,537.5,537.6])
bill=S((1.32-((Y/hw)**2+((h-mid)/hh)**2))/.22)*S((x-(938+.4*np.clip(h-532,0,40)))/8);bill=np.where(x>978,1,bill)*(h>505)
paint(bill,'bill');paint(bill*S((gape(x)+1-h)/4)*S((1000-x)/50),'base')
BASE=COL
