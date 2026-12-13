import cv2,numpy as np
im=cv2.imread(__import__('os').path.join(__import__('os').path.dirname(__file__),'alas_original.jpg'));H,W=im.shape[:2]
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)
# fondo: ajuste suave con los bordes
yy,xx=np.mgrid[0:H,0:W];band=(xx<25)|(xx>W-26)|(yy<25)|(yy>H-26)
A=np.stack([np.ones_like(xx),xx,yy,xx*xx,yy*yy,xx*yy],-1).reshape(-1,6).astype(np.float64)/[1,W,H,W*W,H*H,W*H]
c,*_=np.linalg.lstsq(A[band.ravel()],g.ravel()[band.ravel()],rcond=None);bg=(A@c).reshape(H,W)
dif=np.abs(g-bg)
lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32);sat=np.hypot(lab[...,1]-128,lab[...,2]-128)
ed=cv2.Canny(cv2.GaussianBlur(im,(3,3),0),18,45)
semilla=((dif>14)|(sat>12)|(ed>0)).astype(np.uint8)
m=cv2.morphologyEx(semilla,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
# rellenar huecos
ff=m.copy()*255;msk=np.zeros((H+2,W+2),np.uint8);cv2.floodFill(ff,msk,(0,0),128);m=((ff!=128)).astype(np.uint8)
n,L,st,_=cv2.connectedComponentsWithStats(m);keep=np.zeros_like(m)
for i in range(1,n):
    if st[i,4]>3000:keep[L==i]=1
# grabcut para afinar
gc=np.where(cv2.erode(keep,np.ones((15,15)))>0,cv2.GC_FGD,np.where(keep>0,cv2.GC_PR_FGD,np.where(cv2.dilate(keep,np.ones((25,25)))>0,cv2.GC_PR_BGD,cv2.GC_BGD))).astype(np.uint8)
bgm=np.zeros((1,65),np.float64);fgm=np.zeros((1,65),np.float64)
cv2.grabCut(im,gc,None,bgm,fgm,5,cv2.GC_INIT_WITH_MASK)
fin=np.where((gc==1)|(gc==3),1,0).astype(np.uint8)
fin=cv2.morphologyEx(fin,cv2.MORPH_OPEN,np.ones((3,3)))
n,L,st,_=cv2.connectedComponentsWithStats(fin);k2=np.zeros_like(fin)
for i in range(1,n):
    if st[i,4]>3000:k2[L==i]=1
a=cv2.GaussianBlur(k2.astype(np.float32),(0,0),.8)
np.save('alfa.npy',a)
v=im.astype(np.float32)*a[...,None]+np.array([255,0,255],np.float32)*(1-a[...,None]);cv2.imwrite('vista_fucsia.png',v)
print('componentes',n-1,'px',k2.sum())
# quitar el fondo liso entre las alas y la sombra del piso: zonas grandes sin textura
gf=g.copy();mu=cv2.blur(gf,(9,9));sd=np.sqrt(np.maximum(cv2.blur(gf*gf,(9,9))-mu*mu,0))
liso=((sd<2.2)&(sat<9)).astype(np.uint8)&k2
n,L,st,_=cv2.connectedComponentsWithStats(liso);quita=np.zeros_like(k2)
for i in range(1,n):
    if st[i,4]>900:quita[L==i]=1
quita=cv2.dilate(quita,np.ones((5,5)))
k3=k2&(1-quita)
k3=cv2.morphologyEx(k3,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,L,st,_=cv2.connectedComponentsWithStats(k3);k4=np.zeros_like(k3)
for i in range(1,n):
    if st[i,4]>5000:k4[L==i]=1
# rellenar huequitos chicos dentro de las alas (no el hueco grande)
inv=(1-k4).astype(np.uint8);n,L,st,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
    x,y,w_,h_,ar=st[i]
    if ar<400 and x>0 and y>0 and x+w_<W and y+h_<H:k4[L==i]=1
a=cv2.GaussianBlur(k4.astype(np.float32),(0,0),.8);np.save('alfa.npy',a)
v=im.astype(np.float32)*a[...,None]+np.array([255,0,255],np.float32)*(1-a[...,None]);cv2.imwrite('vista_fucsia.png',v.astype(np.uint8))
print('final px',k4.sum(),'quitado',quita.sum())
# abajo y en el hueco del medio: solo lo que tiene textura de pluma (la sombra y el fondo son lisos)
zona=(yy>430)|((xx>250)&(xx<376)&(yy>290))
tex=cv2.dilate(((sd>3.2)|(sat>14)).astype(np.uint8),np.ones((3,3)))
tex=cv2.morphologyEx(tex,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
k5=np.where(zona,k4&tex,k4).astype(np.uint8)
k5=cv2.morphologyEx(k5,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,L,st,_=cv2.connectedComponentsWithStats(k5);k6=np.zeros_like(k5)
for i in range(1,n):
    if st[i,4]>5000:k6[L==i]=1
inv=(1-k6).astype(np.uint8);n,L,st,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
    x,y,w_,h_,ar=st[i]
    if ar<300 and x>0 and y>0 and x+w_<W and y+h_<H:k6[L==i]=1
a=cv2.GaussianBlur(k6.astype(np.float32),(0,0),.8);np.save('alfa.npy',a)
v=im.astype(np.float32)*a[...,None]+np.array([255,0,255],np.float32)*(1-a[...,None]);cv2.imwrite('vista_fucsia.png',v.astype(np.uint8))
print('final2',k6.sum())
sombra=(yy>520)&(g<bg-6)
hueco=np.zeros((H,W),np.uint8);cv2.fillPoly(hueco,[np.array([[258,300],[368,300],[372,420],[345,505],[300,530],[270,505],[255,420]],np.int32)],1)
fondo_medio=(hueco>0)&(dif<9)&(sat<8)
k7=(k6&~sombra&~fondo_medio).astype(np.uint8)
k7=cv2.morphologyEx(k7,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,L,st,_=cv2.connectedComponentsWithStats(k7);k8=np.zeros_like(k7)
for i in range(1,n):
    if st[i,4]>5000:k8[L==i]=1
a=cv2.GaussianBlur(k8.astype(np.float32),(0,0),.8);np.save('alfa.npy',a)
v=im.astype(np.float32)*a[...,None]+np.array([255,0,255],np.float32)*(1-a[...,None]);cv2.imwrite('vista_fucsia.png',v.astype(np.uint8))
print('final3',k8.sum())
