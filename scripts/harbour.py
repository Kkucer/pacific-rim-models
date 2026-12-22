"""Bake a repeatable, layered harbour matte. Only needed to edit the scenery."""
from pathlib import Path
import random
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

random.seed(207)
r, ri, pick = random.uniform, random.randint, random.choice
rng=np.random.default_rng(146)
W,H=2520,1640
y,x=np.ogrid[0:H,0:W]
def noise(nx,ny):
    a=rng.normal(0,1,(ny,nx)).astype('float32')
    return np.array(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC))

def cloud(freq,octaves):
    return sum(noise(freq*2**i,freq*2**i)*.59**i for i in range(octaves))

def mix(a,b,f):
    return np.asarray(a)+(np.asarray(b,dtype='float32')-a)*np.clip(f,0,1)[:,:,None]

def raster(a):
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))

def glow(px,py,rx,ry):
    return np.exp(-((x-px)/rx)**2-((y-py)/ry)**2).astype('float32')

weather=cloud(5,9)
sky=mix([31,49,69],[190,193,188],y/H*1.22+.09*weather)
sky=mix(sky,[244,229,203],glow(1110,782,803,753)*.82+weather*.045)
sky=mix(sky,[255,172,99],glow(587,1114,590,299)*.87)
sky=mix(sky,[255,244,210],glow(558,1102,280,123)*.9)
sky=mix(sky,[23,39,54],(.21*cloud(3,10)+.27)*np.clip(1-y/995,0,1))
canvas=raster(sky)
del sky
lights=[]
for layer in range(3):
    plane=Image.new('RGBA',canvas.size);d=ImageDraw.Draw(plane)
    def line(points,c,w=2):d.line(points,fill=c,width=w)
    for a in range(-50,W,ri(16,27)):
        top=ri(1090,1250)+layer*76+int(math.sin(a*.017)*39)
        if ri(1,7)==1:top-=ri(37,131)
        width=ri(20,64)
        tone=ri(0,20)
        col=(36+tone,48+tone,59+tone)
        d.rectangle((a,top,a+width,1550),col)
        d.rectangle((a+5,top-10,a+width-7,top),col)
        d.rectangle((a,top,a+width//4,1550),(19+tone,35+tone,46+tone))
        if ri(0,2)==1:line([(a+11,top),(a+11,top-ri(20,95))],col)
        for xx in range(a+4,a+width-4,7):
            for yy in range(top+7,1390,11):
                if r(0,1)>.69:d.rectangle((xx,yy,xx+3,yy+3),pick(['#ecaf66','#d39151','#708389','#242e38']))
    for ax,ay,scale,s in [[(410,884,1.15,1),(2050,957,.91,-1)],[(226,765,1.38,1),(2266,854,1.24,-1)],[(550,1119,.55,-1),(1834,1070,.71,1)]][layer]:
        c=('#374350','#1e2b35','#192530')[layer];p=lambda u,v:(ax+scale*s*u,ay+scale*v)
        def truss(a,b,w,t,n):
            u,v=a;dx,dy=(b[0]-u)/n,(b[1]-v)/n
            for k in [-1,1]:line([p(u+k*w,v+k*t),p(b[0]+k*w,b[1]+k*t)],c,4)
            line([p(u+i*dx+(-1)**i*w,v+i*dy+(-1)**i*t) for i in range(n+1)],c,2)
        truss((-65,445),(-8,0),12,0,28);truss((82,445),(13,0),13,0,28)
        truss((-123,0),(325,-57),0,11,36);truss((0,0),(23,-111),7,0,10)
        for k in [-112,90,224,319]:line([p(k,-.13*k-14),p(21,-111)],c)
        for k in [261,268]:line([p(k,-27),p(k,146)],c,1)
        for u,v,w,h in [(-111,8,46,29),(-35,-23,66,57),(26,-25,27,21),(257,143,16,9),(-65,204,129,12)]:
            d.polygon([p(u,v),p(u+w,v),p(u+w,v+h),p(u,v+h)],c)
        for u in range(-27,44,9):line([p(u,-16),p(u+6,-16)],'#e7b981',3)
        lights.extend([p(23,-110),p(325,-57)])
    plane=plane.filter(ImageFilter.GaussianBlur([2.8,1.3,.65][layer]))
    canvas=Image.blend(canvas,Image.alpha_composite(canvas.convert('RGBA'),plane).convert('RGB'),[.27,.57,.75][layer])

for a,b,k in [(593,386,1.02),(2012,515,1.38),(2177,433,.61),(742,337,.54)]:
    d=ImageDraw.Draw(canvas);c='#263541';pt=lambda u,v:(a+u*k,b+v*k)
    d.polygon([pt(u,v) for u,v in [(-34,-4),(-37,-13),(-34,-13),(-29,-7),(-12,-4),(-6,-8),(5,-7),(14,0),(11,5),(-8,5),(-14,1)]],c)
    for u,v,f,g in [(-28,-12,28,-10),(0,-4,0,-11),(-10,8,9,8),(-7,4,-7,8),(6,4,6,8),(-38,-8,-31,-11)]:d.line([pt(u,v),pt(f,g)],c,2)
    lights.append(pt(-33,-7))

a=np.array(canvas,dtype='float32');fog=cloud(9,8)
a=mix(a,[186,192,188],glow(1362,1265,1511,154)*(.71+.12*fog))
a=mix(a,[247,164,88],glow(488,1136,490,207)*(.39+.11*fog))
street=cloud(17,6)*4+noise(188,1460)*6+noise(814,1638)*4
road=mix([87,100,104],[6,15,22],(y-1340)/283+street*.025)
road=mix(road,[255,150,65],glow(471,1400,223,201)*np.maximum(0,.75+street*.038))
road=mix(road,[161,187,197],glow(2026,1476,203,192)*np.maximum(0,.56+street*.021))
a=mix(a,road,(y-1312+fog*24)/126)
canvas=raster(a);d=ImageDraw.Draw(canvas);del a,road,street
for i in range(800):
    u=ri(-15,W+14);v=ri(1336,1391);h=ri(4,38);w=ri(2,62)
    if 741<u<1823:continue
    d.rectangle((u,v-h,u+w,1398),'#263440');d.line((u,v-h,u+w,v-h),'#67767a',1)
    if ri(0,15)==0:lights.append((u,v-h))
mist=glow(1190,1388,1990,105)*np.clip(.61+fog*.19,0,1)
canvas=raster(mix(np.array(canvas,dtype='float32'),[92,102,103],mist))
for i in range(3):
    layer=Image.new('RGB',canvas.size);d=ImageDraw.Draw(layer)
    for u,v in lights:
        rad=[19,6,2][i];d.ellipse((u-rad,v-rad,u+rad,v+rad),['#582007','#ff7312','#ffeab7'][i])
    canvas=raster(np.array(canvas,dtype='float32')+np.array(layer.filter(ImageFilter.GaussianBlur([20,6,.9][i]))))
canvas=raster(np.array(canvas,dtype='float32')+rng.normal(0,2.35,(H,W,1)))
canvas.save(Path('components/crimson-typhoon/quay.webp'),quality=88)

# A second exposure of the same skyline. Only lit windows, ships, and wet
# reflections keep their colour under the blue storm light.
base=np.array(canvas,dtype='float32')
value=base.mean(axis=2)/255
night=mix([2,7,15],[69,123,163],value**2.2)
night=mix(night,[137,198,228],glow(1674,596,576,772)*np.clip(.42+.125*weather,0,1))
night=mix(night,[28,116,151],glow(471,788,529,572)*np.clip(.41+.16*fog,0,1))
night=mix(night,[211,94,43],glow(1946,1107,321,285)*np.clip(.54+.19*fog,0,1))
night+=np.maximum(0,base-185)*np.clip((base[:,:,0]-base[:,:,2]-32)/82,0,1)[:,:,None]
wet=noise(153,1392)*.2+.55
for u,color in [(235,[1,31,57]),(493,[17,93,108]),(1797,[12,40,63]),(1994,[153,53,7]),(2162,[79,26,4])]:
    night+=glow(u,1475,98,173)[:,:,None]*wet[:,:,None]*color
canvas=raster(night)
del base,night
bulbs=Image.new('RGB',(W,H));d=ImageDraw.Draw(bulbs)
for i in range(113):
    u=ri(0,W);v=ri(1052,1290);p=pick(['#ffae5a','#ffcfa3','#6ec7f2','#94b7dd'])
    for j in range(ri(2,8)):
        for k in range(ri(2,13)):
            if r(0,1)>.56:d.rectangle((u+j*8,v+k*10,u+j*8+4,v+k*10+3),p)
for u,v in lights:
    d.ellipse((u-3,v-3,u+3,v+3),pick(['#ff732c','#e63d21','#bceaff']))
for blur,gain in [(16,1.46),(4,.68),(1.2,.43)]:
    canvas=raster(np.array(canvas,dtype='float32')+gain*np.asarray(bulbs.filter(ImageFilter.GaussianBlur(blur))))
canvas=raster(np.array(canvas,dtype='float32')+rng.normal(0,1.9,(H,W,1)))
canvas.save(Path('components/crimson-typhoon/storm.webp'),quality=91)
