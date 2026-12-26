"""Assemble the studio review from the offline renders."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'release-output/wildlife/pnw/bobcat'
def image(name):
    return Image.open(out/(name+'.png')).convert('RGB')
def title(pic,pos,label):
    font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',23)
    ImageDraw.Draw(pic).text(pos,label,font=font,fill='#f8ebd9')
def row(level):
    board=Image.new('RGB',(1440,480),'#253434')
    for j,name in enumerate(('Front','Oblique','Profile')):
        board.paste(image(level+name),(480*j,0))
    return board
row('Close').save(out/'Face.jpg',quality=96)
board=Image.new('RGB',(1440,1608),'#223432')
for i,(label,pic) in enumerate([('Design reference',image('Portrait').resize((1440,540)).crop((0,21,1440,501))),
                                ('Sculpt',row('Clay')),('Baked coat   /   19,010 triangles',row('Close'))]):
    title(board,(24,i*536+13),label)
    board.paste(pic,(0,i*536+56))
board.save(out/'FaceReview.jpg',quality=95)
levels=Image.new('RGB',(1440,536),'#223432')
for i,l in enumerate(['Far','Usual','Close']):
    title(levels,(480*i+24,13),l)
    levels.paste(image(l+'Body'),(480*i,56))
levels.save(out/'Levels.jpg',quality=95)
seq=[]
for i in range(1,26):
    b=Image.new('RGB',(1280,460))
    for j in range(2):b.paste(image(f'drink-{j}-{i}'),(640*j,0))
    seq.append(b.resize((1024,368),Image.Resampling.LANCZOS))
seq[0].save(out/'Stand.jpg',quality=95)
seq[-1].save(out/'Water.jpg',quality=95)
seq[0].save(out/'PaintedDrink.gif',save_all=True,append_images=seq[1:]+seq[-2:0:-1],
            duration=[550]+[50]*23+[950]+[50]*23,loop=0)
