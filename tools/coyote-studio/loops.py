"""Review the same 36 game shader phases at equal playback speed."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
d=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/coyote'
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',18)
def pair(names,labels,file):
    frames=[]
    for i in range(36):
        im=Image.new('RGB',(972,408),'#112825')
        draw=ImageDraw.Draw(im)
        for j,(name,label) in enumerate(zip(names,labels)):
            x=6+486*j
            draw.text((x+10,10),label,fill='#fff3d9',font=font)
            im.paste(Image.open(d/'frames'/f'{name}{i}.jpg'),(x,42))
        frames.append(im)
    frames[0].save(d/file,save_all=True,append_images=frames[1:],duration=30,loop=0,disposal=2)
pair(['walk','run'],['Walk','Gallop'],'Motion.gif')
pair(['rear','sprint'],['Walk   /   rear quarter','Gallop   /   front quarter'],'Oblique.gif')
