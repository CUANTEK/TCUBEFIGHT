import json,glob,os,sys
import numpy as np
from PIL import Image,ImageFilter,ImageEnhance
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); FR=168; meta={}
def finish(im):  # contorno de tinta + color vivo
    big=Image.new('RGBA',(340,340),(0,0,0,0)); big.paste(im,(10,10))
    r,g,b,a=big.split()
    rgb=ImageEnhance.Color(Image.merge('RGB',(r,g,b))).enhance(1.28); rgb=ImageEnhance.Contrast(rgb).enhance(1.06); rgb=ImageEnhance.Brightness(rgb).enhance(1.1)
    col=rgb.convert('RGBA'); col.putalpha(a)
    ol=a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.4)).point(lambda v:min(255,int(v*1.5)))
    base=Image.new('RGBA',big.size,(26,20,46,0)); base.putalpha(ol)
    base.alpha_composite(col); return base.resize((FR,FR),Image.LANCZOS)
for f in sorted(glob.glob('raw/*.png')):
    k=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA'); n=im.width//320
    sheet=Image.new('RGBA',(FR*n,FR),(0,0,0,0)); hs=[];cx=[];bt=[]
    for i in range(n):
        q=finish(im.crop((i*320,0,i*320+320,320))); sheet.paste(q,(i*FR,0))
        if i<8:
            A=np.array(q)[:,:,3]>60; ys=np.where(A.any(1))[0]; hs.append(ys[-1]-ys[0]+1); bt.append(ys[-1]); xs=np.where(A.any(0))[0]; cx.append((xs[0]+xs[-1])/2)
    meta[k]={'h':round(float(np.mean(hs))/FR,3),'cx':round(float(np.mean(cx))/FR,3),'by':round((max(bt)+1)/FR,3)}
    sheet.save(f'{OUT}/{k}.webp',quality=86,method=6,alpha_quality=90)
json.dump(meta,open(f'{OUT}/units.json','w'))
print(sum(os.path.getsize(p) for p in glob.glob(OUT+'/*.webp'))//1024,'KB')
