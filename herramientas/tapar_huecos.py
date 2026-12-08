# Tapa con paño (copiado del centro de la mesa) la parte de los huecos de la imagen que cae sobre el paño.
# Uso: python3 tapar_huecos.py entrada.jpg salida.jpg X0 X1 Y0 Y1 [umbral] [crecer]
#   X0 X1 Y0 Y1 = nariz de las gomas (lo mismo que ox[1],ox[2],oy[1],oy[2] de TSLICE)
import sys,cv2,numpy as np
from scipy.ndimage import binary_dilation,label,binary_fill_holes
src,dst=sys.argv[1],sys.argv[2];X0,X1,Y0,Y1=map(int,sys.argv[3:7])
T=int(sys.argv[7]) if len(sys.argv)>7 else 30;G=int(sys.argv[8]) if len(sys.argv)>8 else 7
A=cv2.imread(src).astype(np.float32);L=cv2.cvtColor(A.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(int)
H,W=L.shape;yy,xx=np.mgrid[0:H,0:W]
felt=(xx>X0)&(xx<X1)&(yy>Y0)&(yy<Y1)
hole=np.zeros((H,W),bool)
for x0,x1,y0,y1 in [(0,170,0,170),(W-170,W,0,170),(0,170,H-170,H),(W-170,W,H-170,H),(0,130,H//2-90,H//2+90),(W-130,W,H//2-90,H//2+90)]:
    sub=L[y0:y1,x0:x1]<T;lab,n=label(sub)
    if not n:continue
    sizes=[(lab==i).sum() for i in range(1,n+1)];k=int(np.argmax(sizes))+1
    hole[y0:y1,x0:x1]|=binary_fill_holes(lab==k)
mask=(binary_dilation(hole,iterations=G)&felt).astype(np.float32)
cy,cx=H//2,W//2;patch=A[cy-100:cy+100,cx-150:cx+150]
tile=np.tile(patch,(H//200+1,W//300+1,1))[:H,:W]
soft=cv2.GaussianBlur(mask,(0,0),2.0)*felt
B=A*(1-soft[...,None])+tile*soft[...,None]
cv2.imwrite(dst,B.clip(0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,95])
print('pixeles tapados',int(mask.sum()))
