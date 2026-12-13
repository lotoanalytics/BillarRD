#!/usr/bin/env python3
"""Guardián (13 dic 2026): de la imagen del dueño saca la imagen base y la tiza azul aparte, para mover la tiza en el juego
(como si la estuviera frotando en la punta del taco).
Uso: python3 herramientas/guardian/guardian_piezas.py
Escribe en web/jugar/img/: guardian_santo_domingo.webp (base, con el hueco de la tiza rellenado) y guardian_santo_domingo_tiza.webp (la tiza sola).
La tiza va en el cuadro TX0,TY0 (px de la imagen de 756 × 1344); ver .pgtiza en el juego."""
import os, numpy as np, cv2
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(A, '..', '..', 'web', 'jugar', 'img')
im = cv2.imread(os.path.join(A, 'guardian_santo_domingo_original.jpg'))
TX0, TY0, TX1, TY1 = 224, 452, 266, 490          # cuadro alrededor de la tiza
sub = im[TY0:TY1, TX0:TX1]
hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV)
azul = ((hsv[..., 0] > 95) & (hsv[..., 0] < 130) & (hsv[..., 1] > 70) & (hsv[..., 2] > 50)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(azul)
k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); azul = (lab == k).astype(np.uint8)
azul = cv2.morphologyEx(azul, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
cv2.floodFill(h := azul.copy(), None, (0, 0), 1); azul = azul | (1 - h)          # tapar huecos
tiza = cv2.dilate(azul, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))     # con su raya negra de borde
al = cv2.GaussianBlur(tiza.astype(np.float32), (0, 0), .7)
rgba = np.dstack([cv2.cvtColor(sub, cv2.COLOR_BGR2RGB), (np.clip(al * 1.15, 0, 1) * 255).astype(np.uint8)])
Image.fromarray(rgba, 'RGBA').resize(((TX1 - TX0) * 2, (TY1 - TY0) * 2), Image.LANCZOS).save(os.path.join(D, 'guardian_santo_domingo_tiza.webp'), quality=92)
m = np.zeros(im.shape[:2], np.uint8); m[TY0:TY1, TX0:TX1] = cv2.dilate(tiza, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
base = cv2.inpaint(im, m, 4, cv2.INPAINT_TELEA)
Image.fromarray(cv2.cvtColor(base, cv2.COLOR_BGR2RGB)).save(os.path.join(D, 'guardian_santo_domingo.webp'), quality=88, method=6)
ys, xs = np.nonzero(azul); print('tiza en', TX0 + xs.min(), TY0 + ys.min(), TX0 + xs.max(), TY0 + ys.max())
