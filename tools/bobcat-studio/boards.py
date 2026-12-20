from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

tools=Path(__file__).resolve().parents[1]
o=tools/'release-output/bobcat-studio'
d=tools/'release-output/wildlife/pnw/bobcat'
s=d/'sculpt/tools/release-output/bobcat-studio'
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
    return [(o if tag=='review2' else d)/('bobcat-close-'+v+'-'+tag+'.jpg') for v in views]

versions=[('Original   /   last approved','original'),('New sculpt','review2')]
angles=['side','quarter','rear','front-rest']
board('Cascadia    /    Bobcat',['Profile','Front quarter','Rear quarter','Front'],
      [(label,photos(tag,angles)) for label,tag in versions],362,249).save(o/'Comparison.jpg',quality=95)
face=['front','head','headside']
clay=Image.open(o/'bobcat-close-sheet-clay.jpg')
reference=[(Image.open(d/'quarter.png').crop((896,0,1364,356)) if v=='quarter' else d/(v+'-face.png')) for v in ['front','quarter','side']]
rows=[('Reference',reference),('Clay',[clay.crop((i*288,24,(i+1)*288,240)) for i in [3,4,5]]),
      ('New sculpt   /   game lighting',photos('review2',face))]
board('Face study    /    Lynx rufus',['Front','Front quarter','Profile'],rows,384,292).save(o/'FaceReview.png')
board('Bobcat    /    Face comparison',['Front','Front quarter','Profile'],
      [(label,photos(tag,face)) for label,tag in versions],354,262).save(o/'FaceHistory.jpg',quality=95)
def crop(tag,pose,level):
    im=Image.open(o/f'bobcat-{level}-sheet-{tag}.jpg')
    return im.crop((0,240*pose+24,576,(pose+1)*240))
rows=[]
for level in ['detail','close']:
    for i,name in enumerate(['Neutral','Drink','Walk']):
        rows.append([level+'   /   '+name,[crop(t,i,level) for t in ['clay','skin' if level=='close' else 'usual']]])
board('Neck and shoulder',['Clay','Coat'],rows,536,201).save(o/'NeckReview.png')
board('Distance models',['Profile','Quarter','Front'],
      [(name,[Image.open(o/file).crop((j*288,24,(j+1)*288,240)) for j in range(3)]) for name,file in [
      ('Far   /   4,052','bobcat-detail-sheet-far.jpg'),('Usual   /   6,852','bobcat-detail-sheet-usual.jpg')]]+
      [('Close   /   18,252',photos('review2',['side','quarter','front-rest']))],288,216).save(o/'Levels.jpg',quality=93)

# The incoming studio board uses the same three cameras and row spacing.
if (d/'Previous.png').exists():
    previous=Image.open(d/'Previous.png')
    old=[previous.crop((x,765,x+384,1057)) for x in (24,414,804)]
    board('Bobcat    /    Face revision',['Front','Front quarter','Profile'],
          [('Reference',reference),('Before this pass',old),('Revised sculpt and coat',photos('review2',face))],
          384,292).save(o/'Eyes.png')

# Keep the incoming drinking pose alongside its face for revision reviews.
prior_neck=d/'pre-drink/NeckReview.png'
if prior_neck.exists() and (d/'Previous.png').exists() and (o/'bobcat-close-sheet-approved.jpg').exists():
    def drinks(im):
        w=im.width//2
        return [im.crop((x,0,x+w,im.height)) for x in (0,w)]
    before=Image.open(prior_neck).crop((566,1057,1102,1258))
    board('Bobcat    /    Face and drinking pose',['Front','Front quarter','Drinking','Drinking  /  quarter'],
          [('Original   /   last approved',photos('original',face[:2])+drinks(crop('approved',1,'close'))),
           ('Before this pass',old[:2]+drinks(before)),
           ('Revised',photos('review2',face[:2])+drinks(crop('skin',1,'close')))],
          334,250).save(o/'Revision.jpg',quality=96)
