"""Borra los huecos de tronera que trae pintados cada imagen de mesa. El juego dibuja sus propias troneras de verdad
(con profundidad) en el sitio exacto de la física; si el hueco pintado de la imagen se queda, se ve un SEGUNDO hueco
corrido al lado (se veía «como con huecos»).
- Lo que el hueco pintado tenía sobre el PAÑO se rellena con paño copiado de al lado, corrido a lo largo de la banda
  (así las rayitas decorativas del paño siguen derechas).
- Lo que tenía sobre la MADERA y no queda tapado por la tronera del juego se rellena suave (inpaint).
Uso: python3 limpiar_troneras.py <entrada.jpg> <salida.jpg> ox0,ox1,ox2,ox3 oy0,oy1,oy2,oy3 [vista.png]
(ox/oy = los cortes de TSLICE de esa mesa)."""
import sys, numpy as np, cv2
ent, sal = sys.argv[1], sys.argv[2]
ox = [int(v) for v in sys.argv[3].split(',')]; oy = [int(v) for v in sys.argv[4].split(',')]
im = cv2.imread(ent); H, W = im.shape[:2]
TW, TH = 500, 1000                                     # medidas de la mesa en el juego
sx = (ox[2] - ox[1]) / TW; sy = (oy[2] - oy[1]) / TH
# las troneras del juego (igual que PV en index.html: esquina centro -11 radio 27, medio centro -19 radio 20)
PV = [(-11, -11, 27), (TW + 11, -11, 27), (-19, TH / 2, 20), (TW + 19, TH / 2, 20), (-11, TH + 11, 27), (TW + 11, TH + 11, 27)]
yy, xx = np.mgrid[0:H, 0:W]
pano = (xx >= ox[1]) & (xx < ox[2]) & (yy >= oy[1]) & (yy < oy[2])
tapa = np.zeros((H, W), bool)                          # lo que tapa la tronera del juego: el hueco en el paño, hueco + aro en la madera
for x, y, r in PV:
    cx, cy = ox[1] + x * sx, oy[1] + y * sy
    e = ((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2
    tapa |= np.where(pano, e <= (r - 1) ** 2, e <= (r + 4) ** 2)
oscuro = (im.max(axis=2) < 34).astype(np.uint8)
hueco = np.zeros((H, W), np.uint8)
for x, y, r in PV:
    cx, cy = int(ox[1] + x * sx), int(oy[1] + y * sy); R = int(75 * sx)
    x0, x1, y0, y1 = max(0, cx - R), min(W, cx + R), max(0, cy - R), min(H, cy + R)
    sub = cv2.morphologyEx(oscuro[y0:y1, x0:x1], cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(sub)
    if n <= 1: continue
    # el hueco pintado: la mancha oscura que toca la tronera del juego y tiene tamaño de hueco (si el paño es oscuro no se toca)
    lcx, lcy = cx - x0, cy - y0; rp = r * sx; tope = 4 * np.pi * rp * rp
    cand = [k for k in range(1, n) if 500 <= st[k, cv2.CC_STAT_AREA] <= tope and
            ((lab == k) & (((np.mgrid[0:lab.shape[0], 0:lab.shape[1]][1] - lcx) ** 2 + (np.mgrid[0:lab.shape[0], 0:lab.shape[1]][0] - lcy) ** 2) <= (rp * 1.2) ** 2)).any()]
    if not cand: continue
    k = max(cand, key=lambda k: st[k, cv2.CC_STAT_AREA])
    hueco[y0:y1, x0:x1] |= cv2.dilate((lab == k).astype(np.uint8), np.ones((7, 7), np.uint8))
resto = (hueco > 0) & ~tapa
out = im.copy()
# paño: copiar de al lado, a lo largo de la banda más cercana
P = resto & pano
for y, x in zip(*np.nonzero(P)):
    dT, dB, dL, dR = y - oy[1], oy[2] - y, x - ox[1], ox[2] - x
    m = min(dT, dB, dL, dR); d = 90
    if m in (dT, dB): fx, fy = (x + d if x < W / 2 else x - d), y
    else: fx, fy = x, (y + d if y < H / 2 else y - d)
    out[y, x] = im[fy, fx]
# madera: rellenar suave lo que sobra
Mm = (resto & ~pano).astype(np.uint8) * 255
out = cv2.inpaint(out, Mm, 5, cv2.INPAINT_TELEA)
cv2.imwrite(sal, out, [cv2.IMWRITE_JPEG_QUALITY, 92])
if len(sys.argv) > 5:
    v = out.copy(); v[resto] = (v[resto] * .4 + np.array([255, 0, 255]) * .6).astype(np.uint8); cv2.imwrite(sys.argv[5], v)
print('listo', sal, 'paño', int(P.sum()), 'madera', int((Mm > 0).sum()))
