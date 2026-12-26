from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

tools=Path(__file__).resolve().parents[1]
o=tools/'release-output/beaver-studio'
d=tools/'release-output/wildlife/pnw/beaver'
s=d/'sculpt/tools/release-output/beaver-studio'
style='/System/Library/Fonts/Supplemental/Arial'
def font(size,bold=False):
    return ImageFont.truetype(style+(' Bold' if bold else '')+'.ttf',size)

def board(title,labels,rows,w,h):
    n=len(labels)
    canvas=Image.new('RGB',(44+n*(w+6),110+len(rows)*(h+36)),'#112825')
    draw=ImageDraw.Draw(canvas)
    draw.text((23,15),title,fill='#fff3d9',font=font(26,True))
    for j,label in enumerate(labels):
        draw.text((24+j*(w+6),56),label,fill='#b1cdbd',font=font(16,True))
    for i,(label,images) in enumerate(rows):
        y=83+i*(h+36)
        draw.text((24,y),label,fill='#ffc874' if i==len(rows)-1 else '#fff3d9',font=font(17,True))
        for j,src in enumerate(images):
            image=Image.open(src) if isinstance(src,Path) else src
            canvas.paste(ImageOps.fit(image,(w,h),method=Image.Resampling.LANCZOS),(24+j*(w+6),y+26))
    return canvas

def photos(tag,views):
    return [(o if tag=='review2' else d)/('beaver-close-'+v+'-'+tag+'.jpg') for v in views]

versions=[('Original   /   last approved','original'),('First rebuild','review'),('New sculpt','review2')]
angles=['side','quarter','rear','front-rest']
board('Cascadia    /    North American beaver',['Profile','Front quarter','Rear quarter','Front'],
      [(label,photos(tag,angles)) for label,tag in versions],362,249).save(o/'Comparison.jpg',quality=95)
face=['front','head','headside']
clay=Image.open(o/'beaver-close-sheet-clay.jpg')
reference=[d/(v+'-face.png') for v in ['front','quarter','side']]
rows=[('Reference',reference),('Clay',[clay.crop((i*288,24,(i+1)*288,240)) for i in [3,4,5]]),
      ('New sculpt   /   game lighting',photos('review2',face))]
board('Face study    /    Castor canadensis',['Front','Front quarter','Profile'],rows,384,292).save(o/'FaceReview.png')
board('North American beaver    /    Face comparison',['Front','Front quarter','Profile'],
      [(label,photos(tag,face)) for label,tag in versions],354,262).save(o/'FaceHistory.jpg',quality=95)
def crop(tag,pose,level):
    im=Image.open(o/f'beaver-{level}-sheet-{tag}.jpg')
    return im.crop((0,240*pose+24,576,(pose+1)*240))
rows=[]
for level in ['detail','close']:
    for i,name in enumerate(['Neutral','Nibble','Walk']):
        rows.append([level+'   /   '+name,[crop(t,i,level) for t in ['clay','skin' if level=='close' else 'usual']]])
board('Neck and shoulder',['Clay','Coat'],rows,536,201).save(o/'NeckReview.png')
board('Distance models',['Profile','Quarter','Front'],
      [(name,[Image.open(o/file).crop((j*288,24,(j+1)*288,240)) for j in range(3)]) for name,file in [
      ('Far   /   1,854','beaver-detail-sheet-far.jpg'),('Usual   /   3,204','beaver-detail-sheet-usual.jpg')]]+
      [('Close   /   8,730',photos('review2',['side','quarter','front-rest']))],288,216).save(o/'Levels.jpg',quality=93)
