"""Contact sheets and loops from the isolated renderer. No painted model pixels."""
from PIL import Image,ImageDraw,ImageFont,ImageOps
from pose import D
F=D/'frames'
ink='#243832'
paper='#F4F2EB'
def font(n,kind='Arial'):
    return ImageFont.truetype('/System/Library/Fonts/Supplemental/'+kind+'.ttf',n)
def put(im,x,y,t,n=24,kind='Arial',color=ink):
    ImageDraw.Draw(im).text((x,y),t,font=font(n,kind),fill=color)
def frame(name):
    return Image.open(F/(name+'.png')).convert('RGB')
def tile(im,img,x,y,w,h):
    im.paste(ImageOps.fit(img,(w,h),method=Image.Resampling.LANCZOS),(x,y))
def page(title,w,h):
    im=Image.new('RGB',(w,h),paper)
    put(im,40,26,'SECOND GROWTH     /     PACIFIC NORTHWEST                                     WILDLIFE STUDY     02',17,'Arial Bold','#527263')
    put(im,38,58,title,45,'Georgia')
    return im
hero=page('North American river otter',1500,1032)
put(hero,1139,76,'Lontra canadensis',28,'Georgia Italic')
tile(hero,frame('quarter'),40,134,838,501)
tile(hero,frame('quarterFace'),890,134,570,501)
tile(hero,frame('side'),40,647,838,335)
tile(hero,frame('rear'),890,647,570,335)
hero.save(D/'Ripple.jpg',quality=96,subsampling=0)
board=page('Silhouette and expression',1544,1338)
for j,label in enumerate(['Current game   /   baseline','Alternate stance   /   03','Selected sculpt   /   02']):
    put(board,40+j*492,132,label,21,'Arial Bold')
for i,view in enumerate(['side','rear','quarter','front']):
    if view=='front':
        for j,img in enumerate([Image.open(D/'otter-close-front-original.jpg'),Image.open(D/'rev3/frames/frontFace.png'),frame('frontFace')]):
            tile(board,img,40+j*492,176+284*i,480,272)
        continue
    for j,img in enumerate([Image.open(D/f'otter-close-{view}-original.jpg'),Image.open(D/f'rev3/frames/{view}.png'),frame(view)]):
        tile(board,img,40+j*492,176+284*i,480,272)
board.save(D/'Compare.jpg',quality=95)
faces=page('Face from three angles',1544,1360)
for j,label in enumerate(['Design reference','Clay','Baked coat']):
    put(faces,40+j*492,132,label,21,'Arial Bold')
for i,(view,box) in enumerate([('front',(637,39,1032,335)),('quarter',(1110,86,1540,409)),('side',(1225,84,1625,384))]):
    for j,img in enumerate([Image.open(D/(view+'.png')).crop(box),frame(view+'Clay'),frame(view+'Face')]):
        tile(faces,img,40+j*492,176+390*i,480,360)
faces.save(D/'Faces.jpg',quality=96)
loop=[]
for i in range(24):
    im=Image.new('RGB',(1000,644),paper)
    for j,(action,label) in enumerate([('walk','Walk'),('drink','Drink'),('crop','Feeding reach'),('water','Waterline study')]):
        x=12+j%2*494
        y=6+j//2*320
        put(im,x,y+1,label,18,'Arial Bold')
        tile(im,frame('close'+action+str(i)),x,y+29,482,280)
    loop.append(im)
loop[0].save(D/'Motion.gif',save_all=True,append_images=loop[1:],duration=85,loop=0)
for level in ['close','detail','far']:
    im=Image.new('RGB',(1200,1200),paper)
    for i,k in enumerate(['walk','run','drink','crop','water']):
        for j in range(4):
            tile(im,frame(level+k+str(j*(6 if level=='close' or k=='water' else 1))),300*j,240*i,300,225)
    im.save(D/(level+'-contact.jpg'),quality=93)
