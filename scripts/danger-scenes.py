from PIL import Image,ImageFilter
import numpy as np
from pathlib import Path
from urllib.request import urlretrieve

here=Path('.workshop')
here.mkdir(exist_ok=True)
for cache,key in [('sunrise','umhlanga_sunrise'),('bund','shanghai_bund')]:
    target=here/(cache+'.jpg')
    if not target.exists():urlretrieve('https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/'+key+'.jpg',target)
out=Path('components/crimson-typhoon')
W,H=2160,1464
rng=np.random.default_rng(256)
def px(im): return np.array(im.convert('RGB'),dtype=np.float32)/255
def im(a):return Image.fromarray((255*np.clip(a,0,1)).astype('uint8'))
def noise(w,h):return np.asarray(Image.fromarray(rng.normal(size=(h,w)).astype('f')).resize((W,H),Image.Resampling.BICUBIC))[:,:,None]
def save(a,name):
    a+=rng.normal(size=(H,W,1))*.006
    plate=im(a)
    plate.save(out/(name+'.webp'),quality=92,method=6)
    plate.thumbnail((960,660));plate.save(here/(name+'-test.jpg'),quality=93)
y,x=np.mgrid[:H,:W].astype('f');x=x[:,:,None]/W;y=y[:,:,None]/H
def glow(cx,cy,w,h):return np.exp(-((x-cx)/w)**2-((y-cy)/h)**2)
def fade(a,b,z):
    k=np.clip((z-a)/(b-a),0,1);return k*k*(3-2*k)
mist=noise(7,11)*.55+noise(18,28)*.28+noise(45,70)*.17+noise(123,152)*.08
sea=Image.open(here/'sunrise.jpg')
sky=np.empty((H,W,3),dtype='f')
line=1134
water=px(sea.crop((4480,2051,5960,2190)).resize((W,H-line)))
water=(water**2.7)*[.82,1.21,1.34]+[.015,.019,.021]
sky[line:]=water
# Reproject the sky before adding the independent foreground waterline.
sky[:line]=px(sea.crop((4370,978,6230,2047)).resize((W,line)))
s=sky[:line];lum=s.mean(axis=2,keepdims=True)
s[:]=(s*.47+lum*.53)**3.35*[.84,1.05,1.15]+[.028,.07,.096]
s[:]+=glow(.293,.738,.32,.26)[:line]*[.54,.213,.042]+glow(.293,.738,.077,.078)[:line]*[.6,.48,.38]
s[:]-=glow(.83,.19,.69,.36)[:line]*[.082,.11,.117]
for j in range(3):
    heights=(np.maximum(0,x[0,:,0]-.49-.12*j)*.29 +np.maximum(0,.185-x[0,:,0])*.39)
    heights*=np.clip(1+noise(19,1)[0,:,0]*.21+noise(68,1)[0,:,0]*.084+noise(300,1)[0,:,0]*.025,0,1.43)
    mask=fade(-.003,.002,y-line/H+heights[None,:,None])*(y<line/H)
    sky=sky*(1-mask)+mask*([.34,.412,.47]-np.array([.092,.081,.067])*j+glow(.16,.73,.41,.17)*[.496,.226,.037])
sky+=glow(.29,.782,.32,.074)*[.305,.166,.076]*(.9+.27*mist)+glow(.293,.914,.063,.27)*[.31,.15,.037]
sky+=glow(.52,.773,1,.044)*[.17,.17,.16]*(.95+.42*mist)
sky*=1-.54*fade(.84,1.03,y)-.24*fade(.6,.03,y)
save(sky,'pacific-dawn')

# Mix the distant lit waterfront with the existing industrial harbour matte.
port=px(Image.open(out/'storm.webp').resize((W,H)))
city=Image.open(here/'bund.jpg').crop((3180,1270,6480,2060)).resize((W,517))
town=np.zeros_like(port);town[696:1213]=np.roll(px(city),479,axis=1)
town=np.clip(town-[.462,.43,.524],0,1)*[1.46,1.68,1.92]
town[1213:]=town[1212:961:-1]
for i in range(1213,H):town[i]=np.roll(town[i],int(rng.normal()*(1+(i-1213)*.125)),axis=0)
town*=1-.92*fade(.825,.96,y)
port=port**1.22*[.64,.91,1.08]+[.009,.022,.037]
port+=px(im(town).filter(ImageFilter.GaussianBlur(2.6)))*.5+px(im(town).filter(ImageFilter.GaussianBlur(25)))*.54
port+=glow(.29,.38,.29,.41)*[.128,.255,.327]*(1+mist*.41)+glow(.91,.59,.22,.35)*[.29,.061,.066]*(1+mist*.38)
port+=glow(.57,.804,1,.081)*[.1,.16,.18]*(.66+mist*.61)
port[1215:]+=water[-249:]*[.18,.265,.31]
port*=.9-.48*fade(.86,1,y)
save(port,'harbour-squall')
