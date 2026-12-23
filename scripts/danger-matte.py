"""Prepare a layered, overcast coastal matte for the Mark III viewport."""
from pathlib import Path
import random
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

random.seed(427)
rng = np.random.default_rng(2009)
W,H = 2560,1740
y,x = np.ogrid[0:H,0:W]
r,ri = random.uniform, random.randint

def image(a):
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))

def blend(a,b,t):
    return np.asarray(a,dtype=np.float32)+(np.asarray(b,dtype=np.float32)-a)*np.clip(t,0,1).astype('float32')[:,:,None]

def glow(cx,cy,w,h):
    return np.exp(-((x-cx)/w)**2-((y-cy)/h)**2).astype('float32')

def noise(w,h):
    src=Image.fromarray(rng.standard_normal((h,w),dtype=np.float32))
    return np.asarray(src.resize((W,H),Image.Resampling.BICUBIC))

def turbulence(w,h,count=8):
    return sum(noise(w<<i,h<<i)*.585**i for i in range(count))

def cloudbank(a,mask,clr):
    # Keep the sun-facing edges brighter than cloud interiors.
    rim=(np.roll(mask,(-10,15),axis=(0,1))-mask).clip(0,1)
    a=blend(a,clr,mask)
    return blend(a,[234,242,231],rim*.32)

cloud=turbulence(6,5,9)
sky=blend([49,86,114],[183,211,217],y/1030+cloud*.139)
sky=blend(sky,[234,245,241],glow(1680,420,915,690)*1.28)
swirl=turbulence(4,4,9)
sky=cloudbank(sky,glow(240,182,858,1080)*(.79+cloud*.21+swirl*.15),[28,59,79])
sky=cloudbank(sky,glow(2444,101,606,685)*(.47+swirl*.201),[65,102,125])
sky=cloudbank(sky,glow(2068,840,569,303)*(.56+cloud*.256),[82,118,144])
sky=blend(sky,[241,251,244],glow(1518,476,610,629)*(.55+cloud*.186))
sky=blend(sky,[69,98,119],(y-904)/591+swirl*.043)
canvas=image(sky);del sky

# Distant towers: mechanical floors, cranes, and staggered haze planes.
for depth in range(3):
    ink=Image.new('RGBA',(W,H));d=ImageDraw.Draw(ink)
    for j in range(68-13*depth):
        xx=ri(-60,W)
        w=ri(15,66)+depth*11
        h=int(r(58,241)+max(0,(abs(xx-W/2)-470))*.42)-depth*66
        top=1284-h
        if j<3:top=ri(540,826)+depth*97;xx=[2041,367,2286][j]
        colour=(ri(26,42),ri(50,67),ri(68,92),255)
        d.rectangle((xx,top,xx+w,1486),colour)
        d.rectangle((xx+w*.74,top,xx+w,1486),(66,91,110))
        if j%3:
            d.rectangle((xx+w*.1,top-17,xx+w*.79,top+1),colour)
            d.line([(xx+w*.38,top),(xx+w*.38,top-ri(19,82))],colour,width=2)
        for yy in range(top+5,1280,10):
            d.line([(xx,yy),(xx+w*.67,yy)],(45,72,92),width=2)
            if r(0,1)<.3:d.line([(xx+4,yy),(xx+9,yy)],(178,143,108),width=2)
    ink=ink.filter(ImageFilter.GaussianBlur([9,4.2,2.1][depth]))
    canvas=Image.blend(canvas,Image.alpha_composite(canvas.convert('RGBA'),ink).convert('RGB'),[.27,.35,.42][depth])

def transport(px,py,k,angle,opacity,blur):
    layer=Image.new('RGBA',(W,H));d=ImageDraw.Draw(layer)
    def p(a,b):return (px+k*(math.cos(angle)*a-math.sin(angle)*b),py+k*(math.sin(angle)*a+math.cos(angle)*b))
    def line(pts,colour,width=1):d.line([p(a,b) for a,b in pts],colour,max(1,round(width*k)))
    def poly(pts,colour):d.polygon([p(a,b) for a,b in pts],colour)
    hull='#101d27';side='#24333c'
    poly([(-44,2),(-38,-7),(-29,-10),(-29,-19),(-21,-18),(-15,-9),(23,-10),(30,-27),(37,-27),(39,-7),(41,0),(28,11),(-34,11),(-43,6)],hull)
    poly([(-35,5),(-26,-6),(24,-6),(31,3),(26,8),(-31,8)],side)
    poly([(-42,1),(-35,-7),(-28,-7),(-28,0)],'#577079')
    for j in range(-22,26,8):poly([(j,-4),(j+4,-4),(j+4,0),(j,0)],'#080f14')
    for a,b in [(-26,-20),(33,-28)]:
        line([(a,b+4),(a,b-4)],hull,2)
        for i in range(3):
            t=i*2*math.pi/3+.117
            poly([(a,b-4),(a+42*math.cos(t),b-4+5*math.sin(t)),(a+43*math.cos(t+.022),b-2+5*math.sin(t))],side)
        line([(a,8),(a,15)],hull,2);line([(a-2,15),(a+2,15)],hull,4)
    line([(-41,4),(-39,4)],'#fff2c9',2)
    if blur:layer=layer.filter(ImageFilter.GaussianBlur(blur))
    return Image.blend(canvas,Image.alpha_composite(canvas.convert('RGBA'),layer).convert('RGB'),opacity)

for args in [(1831,216,1.31,-.17,.89,.6),(677,476,.69,.052,.59,1.1),(384,375,.47,-.24,.4,1.1),(1977,391,.451,.025,.42,1.3),(812,105,.33,-.172,.43,.8),(2191,646,.66,.083,.73,.6),(637,897,.28,-.043,.38,.6)]:
    canvas=transport(*args)

sky=np.array(canvas,dtype='float32')
fog=turbulence(7,13)
sky=blend(sky,[145,175,191],glow(1234,1068,2111,232)*(.69+fog*.111))
sky=blend(sky,[25,54,74],glow(823,1336,2232,202)*(.78+.136*fog))
sky=cloudbank(sky,glow(2264,1038,322,390)*(.74+.24*swirl),[45,58,67])
sky=cloudbank(sky,glow(529,1129,351,247)*(.72+fog*.27),[35,54,67])
for u,v,w,h in [(640,1280,216,61),(2071,1233,173,79),(277,1326,69,38),(1863,1329,159,39)]:
    sky=blend(sky,[247,109,29],glow(u,v,w*1.6,h*2)*(.52+.18*swirl))
    sky=blend(sky,[255,179,62],glow(u,v,w,h)*(.85+.39*fog))
    sky=blend(sky,[255,237,184],glow(u,v+19,w*.59,h*.418)*(.74+.64*cloud))
water=turbulence(11,93,5)
wet=blend([49,83,110],[9,23,35],(y-1365)/353+water*.086)
for cx,cy,col in [(685,1394,[230,126,43]),(1987,1440,[242,105,39]),(1198,1450,[97,159,188])]:
    wet=blend(wet,col,glow(cx,cy,223,196)*(.58+.26*water))
sky=blend(sky,wet,(y-1319+water*8)/103)
sky=blend(sky,[149,178,184],glow(1047,1436,1020,82)*(.282+fog*.118))
sky=blend(sky,[6,18,26],(y-1497)/272)
canvas=image(sky+rng.normal(0,2.155,(H,W,1)))
canvas.save(Path('components/crimson-typhoon/breakwater.webp'),quality=91)
