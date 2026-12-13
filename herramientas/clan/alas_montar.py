import cv2,numpy as np,sys
from PIL import Image
D='/home/claude/billarrd/web/jugar/img/'
im=cv2.cvtColor(cv2.imread(__import__('os').path.join(__import__('os').path.dirname(__file__),'alas_original.jpg')),cv2.COLOR_BGR2RGB).astype(np.float32);a=np.load('alfa.npy')
H,W=a.shape
m2=np.array(Image.open(D+'clan_escudo_mascara2.webp').convert('RGB'));esc=(m2[...,0]>100)
ys,xs=np.where(esc);print('escudo x',xs.min(),xs.max(),'y',ys.min(),ys.max())
CW,CH=680,426;OFF=88
sep=int(sys.argv[1]) if len(sys.argv)>1 else 40; s=float(sys.argv[2]) if len(sys.argv)>2 else .74; top=int(sys.argv[3]) if len(sys.argv)>3 else 6
mid=313
out=np.zeros((CH,CW,4),np.float32)
for lado,(x0,x1,dx) in enumerate([(0,mid,-sep),(mid,W,sep)]):
    rgb=im[:,x0:x1];al=a[:,x0:x1]
    nw,nh=int((x1-x0)*s),int(H*s)
    rgb=cv2.resize(rgb,(nw,nh),interpolation=cv2.INTER_AREA);al=cv2.resize(al,(nw,nh),interpolation=cv2.INTER_AREA)
    cx=CW//2+dx+(-nw if lado==0 else 0)
    oy=top-int(40*s)
    for y in range(nh):
        yy=y+oy
        if not 0<=yy<CH:continue
        xa,xb=max(0,cx),min(CW,cx+nw)
        if xa>=xb:continue
        o=out[yy,xa:xb];r=rgb[y,xa-cx:xb-cx];l=al[y,xa-cx:xb-cx][:,None]
        o[:,:3]=o[:,:3]*(1-l)+r*l;o[:,3:]=np.maximum(o[:,3:],l)
al=out[...,3];rgb=out[...,:3]
# máscaras: R = pluma (se pinta del color), G = dorado (se queda dorado), B = sombra
lab=cv2.cvtColor(np.clip(rgb,0,255).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32)
oro=np.clip((lab[...,2]-140)/14,0,1)*np.clip((lab[...,1]-120)/6+.5,0,1)
oro=cv2.GaussianBlur(oro,(0,0),.8)
lum=rgb.mean(-1);sh=np.clip(lum/215*128,0,255)
mk=np.dstack([np.clip((1-oro)*al*255,0,255),np.clip(oro*al*255,0,255),sh]).astype(np.uint8)
Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).astype(np.uint8),'RGBA').save(D+'clan_alas.webp',quality=90,method=6)
Image.fromarray(mk,'RGB').save(D+'clan_alas_mascara.webp',lossless=True)
# vista: alas + escudo
e=Image.open(D+'clan_escudo.webp').convert('RGBA');bg=Image.new('RGBA',(CW,CH),(18,32,60,255))
bg.alpha_composite(Image.open(D+'clan_alas.webp'));bg.alpha_composite(e,(OFF,0));bg.save('vista_escudo_%s.png'%('_'.join(sys.argv[1:])))
