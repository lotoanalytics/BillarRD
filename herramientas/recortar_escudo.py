import sys
from PIL import Image, ImageFilter
import numpy as np
from collections import deque
src,dst=sys.argv[1],sys.argv[2]
im=Image.open(src).convert('RGB');a=np.asarray(im).astype(np.int32)
h,w,_=a.shape;mx=a.max(axis=2)
T=int(sys.argv[3]) if len(sys.argv)>3 else 26
bg=np.zeros((h,w),bool);q=deque()
for x in range(w):
    for y in (0,h-1):
        if mx[y,x]<T and not bg[y,x]:bg[y,x]=True;q.append((y,x))
for y in range(h):
    for x in (0,w-1):
        if mx[y,x]<T and not bg[y,x]:bg[y,x]=True;q.append((y,x))
while q:
    y,x=q.popleft()
    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
        ny,nx=y+dy,x+dx
        if 0<=ny<h and 0<=nx<w and not bg[ny,nx] and mx[ny,nx]<T:bg[ny,nx]=True;q.append((ny,nx))
# alfa: fondo 0; en el borde, suave según el brillo (resplandor)
alpha=np.where(bg,0,255).astype(np.float32)
m=Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
alpha=np.asarray(m).astype(np.float32)
# resplandor: zonas oscuras fuera del objeto quedan semitransparentes según brillo
G0=int(sys.argv[4]) if len(sys.argv)>4 else 8
glow=np.clip((mx-G0)/70,0,1)**1.3*255
alpha=np.where(bg,np.minimum(glow,alpha+glow),alpha)
rgba=np.dstack([a.astype(np.uint8),alpha.clip(0,255).astype(np.uint8)])
out=Image.fromarray(rgba,'RGBA')
bb=out.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
out=out.crop(bb);s=max(out.size)+20
sq=Image.new('RGBA',(s,s),(0,0,0,0));sq.paste(out,((s-out.width)//2,(s-out.height)//2))
sq=sq.resize((320,320),Image.LANCZOS);sq.save(dst,'WEBP',quality=88)
prev=Image.new('RGBA',(320,320),(255,0,200,255));prev.alpha_composite(sq);prev.convert('RGB').save(dst+'.png')
