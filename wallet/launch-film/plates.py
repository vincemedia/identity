"""Generate high resolution title plates from Assert's own brand assets."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
src=Path('../apps/mobile/assets')
out=Path('work')
out.mkdir(exist_ok=True)
ink='#0b1431'
blue='#0748ff'
pale='#9ce1ff'
white='#ffffff'
def font(size,weight=650):
    f=ImageFont.truetype(str(src/'fonts/Chillax-Variable.ttf'),size)
    f.set_variation_by_axes([weight])
    return f
def text(s,f,c,tracking=0):
    a=Image.new('RGBA',(int(f.getlength(s)+max(0,tracking)*len(s)+120),int(f.size*2)))
    d=ImageDraw.Draw(a)
    if tracking:
        x=30
        for char in s:
            d.text((x,5),char,font=f,fill=c)
            x+=f.getlength(char)+tracking
    else:d.text((30,5),s,font=f,fill=c)
    return a.crop(a.getbbox())
for key,s,c in [
    ('one','One',white),('answer','answer.',pale),('is','Is my card',white),('active','active?',pale),
    ('scanThe','Scan the',ink),('request','request.',blue),
    ('match','Match the codes.',white),('they','You see',ink),('status','card status.',blue),
    ('issuer','The issuer sees',ink),('both','both wallet IDs',blue),('number','and my card number.',blue),
    ('i','I decide.',white),('ok','Status',white),('yes','confirmed.',pale),
    ('stay','Still mine.',ink),('your','Your identity.',ink),('call','Your call.',blue),
    ('tag','Your identity. Your call.',ink),('question','Just one question.',ink),
    ('name','My name.',white),('num','Passport number.',white),('pic','That photo.',white),
    ('privacy','What stays private?',white),('you','The other phone',ink),('no','On file and not paused.',white),
    ('all','All this.',ink),('mine','stays with me.',blue)]:
    text(s,font(300 if len(s)<12 else 190,610 if key not in ('no','tag') else 500),c).save(out/(key+'.png'))
text('ASSERT',font(332,700),ink,43).save(out/'word.png')
for key,s,c in [('intro','INTRODUCING',blue),('check','CARD STATUS',pale),('hold','YOUR CHOICE',pale),('live','ASSERT',blue),('demo','DEMO',ink)]:
    text(s,font(104,650),c,16).save(out/(key+'.png'))
for key,box in [('passport',(0,568,800,1135)),('surname',(232,667,455,715)),('serial',(499,624,689,676)),('portrait',(27,656,220,892))]:
    a=Image.open(src/'images/welcome/passport-specimen.jpg').crop(box).convert('RGB')
    a.save(out/(key+'.png'))
Image.open(src/'images/icon.png').save(out/'icon.png')
for key in ('qr','ask','received','done'):
    a=Image.open('assets/'+key+'.png').convert('RGB')
    d=ImageDraw.Draw(a)
    d.rectangle((0,0,1440,156),fill=a.getpixel((60,160)))
    # Uniform clock and signal marks for the demo handset.
    d.text((119,43),'9:41',font=ImageFont.truetype('/System/Library/Fonts/HelveticaNeue.ttc',47,index=1),fill=ink)
    for i in range(4):d.rounded_rectangle((1180+i*15,83-i*9,1190+i*15,94),4,fill=ink)
    d.rounded_rectangle((1261,60,1335,95),9,outline=ink,width=4)
    d.rounded_rectangle((1269,68,1327,87),4,fill=ink)
    a.save(out/(key+'.png'))
# Crops use only data from the specimen passport bundled with the app.
for k,area in [('Name',(226,668,493,786)),('Number',(496,620,740,697)),('Photo',(25,650,222,899))]:
    im=Image.new('RGB',(1260,790),'#f7faff')
    d=ImageDraw.Draw(im)
    for i in range(65):
        d.ellipse((680+i*8,-680+i*5,1720+i*10,450+i*8),outline='#bdd8ff',width=2)
    d.text((70,53),'PASSPORT    /    '+k.upper(),font=font(43),fill='#35518b')
    if k=='Photo':
        p=Image.open(src/'images/welcome/document-photo.jpg').resize((456,526))
        mask=Image.new('L',p.size)
        ImageDraw.Draw(mask).rounded_rectangle((0,0,p.width,p.height),38,fill=255)
        im.paste(p,(402,165),mask)
    else:
        t=text('Vzorka Specimen' if k=='Name' else 'XR1231883',font(116,600),ink)
        im.paste(t,((im.width-t.width)//2,(im.height-t.height)//2),t)
    d.text((72,685),'SPECIMEN',font=font(35),fill='#53688c')
    im.save(out/('detail'+k+'.png'))
for k in ['move','renew','backup','scan','recovery','chipnew','home','found']:
    if not Path('assets/'+k+'.png').exists():continue
    a=Image.open('assets/'+k+'.png').convert('RGB').resize((1440,3120),Image.Resampling.LANCZOS)
    a.paste(Image.open(out/'ask.png').crop((0,0,1440,150)))
    a.save(out/(k+'.png'))
for k,s,c in [
    ('meet','Meet',ink),('intro1','Your identity',ink),('intro2','wallet.',blue),
    ('paper','On paper.',ink),('private','In private.',blue),('twenty','24',white),('words','recovery words',pale),
    ('passport1','Scan your',ink),('passport2','passport.',blue),('read1','Read the',white),('read2','chip.',pale),
    ('signed','Issuer-signed.',ink),('service','Same service.',blue),('two','Two phones.',ink),
    ('remind','Expiry',ink),('reminders','reminders.',blue),('new','New phone?',white),
    ('open1','24 words',ink),('open2','open your wallet.',blue),
    ('file1','An encrypted file',ink),('file2','restores your cards.',blue),
    ('alert','Optional',ink),('choose','You decide.',blue),('show','Card status only.',white),
    ('key1','Keep both',ink),('key2','safe.',blue),('secret','Keep them secret.',white),
    ('mobile','Your identity wallet',ink),('match1','Match the',white),('match2','codes.',pale)]:
    text(s,font(310 if len(s)<12 else 205,620),c).save(out/(k+'.png'))

for key,s,rect in [('leftCode','qr',(429,1724,1009,1858)),('rightCode','ask',(429,765,1009,899))]:
    a=Image.new('RGB',(1010,327),'white')
    b=Image.open(out/(s+'.png')).crop(rect).convert('RGB')
    # Both codes share the same visual treatment.
    if key=='rightCode':
        import numpy as np
        b=np.array(b)
        b[(b[:,:,0]>230)&(b[:,:,2]<247)]=255
        b=Image.fromarray(b)
    im=b.resize((862,199),Image.Resampling.LANCZOS)
    a.paste(im,(74,64))
    a.save(out/(key+'.png'))
a=Image.new('RGBA',(400,400))
d=ImageDraw.Draw(a)
d.ellipse((1,1,399,399),fill='white')
d.line((105,200,174,268,298,140),width=36,fill=blue,joint='curve')
a.save(out/'matched.png')

Image.open('assets/card.png').crop((62,1162,1378,1956)).save(out/'issued.png')
