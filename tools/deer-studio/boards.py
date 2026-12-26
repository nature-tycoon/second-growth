from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageOps
out=Path('tools/release-output/deer-studio')
packet=Path('tools/release-output/wildlife/pnw/deer')
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',17)
def get(key):return Image.open(out/(key+'.jpg')).convert('RGB')
def board(name,rows,w=340):
    h=w*3//4
    sheet=Image.new('RGB',((w+4)*len(rows[0][1])+12,(h+37)*len(rows)+10),'#18241e')
    draw=ImageDraw.Draw(sheet)
    for i,(label,images) in enumerate(rows):
        top=i*(h+37)+9
        draw.text((10,top),label,font=font,fill='#efebdd')
        for j,img in enumerate(images):
            sheet.paste(ImageOps.pad(img,(w,h),color='#887e7b'),(8+(w+4)*j,top+26))
    sheet.save(out/name)
angles=['side','quarter','rear','front']
rows=[]
for sex,label in enumerate(['Doe','Buck']):
    for tag,version in [('original','Original and last approved'),('coat','Blender candidate')]:
        rows.append((label+'   /   '+version,[get(tag+a+str(sex)) for a in angles]))
board('Comparison.jpg',rows,330)
refs=[Image.open(packet/(a+'.png')).crop(box) for a,box in zip(['front','quarter','side'],[(370,8,830,383),(956,0,1224,272),(1080,0,1390,264)])]
faces=[('Locked doe reference',refs)]
for tag,label in [('original','Original and last approved'),('clay','Sculpt in clay'),('coat','Baked coat')]:
    faces.append((label,[get(tag+'face'+a+'0') for a in ['front','quarter','side']]))
board('FaceReview.png',faces)
board('NeckReview.png',[(s+'  /  '+t,[get(t+'dip'+str(i)+str(j)) for i in range(3)]) for j,s in enumerate(['Doe','Buck']) for t in ['clay','coat']])
frames=[]
for i in range(79):
    sheet=Image.new('RGB',(800,334),'#18241e')
    draw=ImageDraw.Draw(sheet)
    for j,action in enumerate(['Doe   /   Drinking','Buck   /   Grazing']):
        draw.text((10+400*j,7),action,font=font,fill='#efebdd')
        sheet.paste(get('loop'+str(i)+'-'+str(j)).resize((400,300)),(400*j,34))
    frames.append(sheet)
frames[0].save(out/'Drinking-and-grazing.webp',save_all=True,append_images=frames[1:],duration=67,loop=0,quality=84)

for sex,label in enumerate(['Doe','Buck']):
    def shots(tag,names):
        return [get(tag+n+str(sex)) for n in names]
    rows=[]
    for tag,material in [('clay','Clay'),('coat','Coat')]:
        for angle in ['side','quarter']:
            rows.append((label+'   /   '+material+'   /   Halfway, drinking, grazing',
                         shots(tag+angle,['Half','Drink','Crop'])))
    board(label+'Reach.jpg',rows)
if (packet/'PoseReference.png').exists() and (out/'priorcoatdip20.jpg').exists():
    ref=Image.open(packet/'PoseReference.png')
    rows=[('ChatGPT reference   /   Lowering, drinking, grazing',
           [ref.crop((80,i,930,i+490)) for i in (0,490,985)])]
    for sex,label in enumerate(['Doe','Buck']):
        rows.append((label+'   /   Approved game, previous study, revised drink',
                     shots('', ['originalDip','priorcoatdip2','coatsideDrink'])))
        rows.append((label+'   /   Revised lowering, drinking, grazing',
                     shots('coat',['sideHalf','sideDrink','sideCrop'])))
    board('ReachComparison.jpg',rows,320)
