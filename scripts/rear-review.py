"""Compare the pre-revision back with the new rear assembly at matching height."""
from pathlib import Path
from PIL import Image

before=Path('.workshop/figure-before/三视图.jpg')
path=Path('shots')
old=Image.open(before).convert('RGB')
new=Image.open(path/'三视图.jpg').convert('RGB')
def rear(image):
    middle=image.width*5//6
    return image.crop((middle-322,0,middle+322,830))

out=Image.new('RGB',(1296,1298),'#15212a')
out.paste(rear(old),(0,0))
out.paste(rear(new),(652,0))
for x,name in [(0,'喷气背包'),(652,'膝后')]:
    im=Image.open(path/(name+'.png')).convert('RGB')
    out.paste(im.resize((644,460),Image.Resampling.LANCZOS),(x,838))
out.save(path/'背部改造对比.jpg',quality=95)
