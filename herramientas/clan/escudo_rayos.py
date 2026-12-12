#!/usr/bin/env python3
"""Efecto «Relámpagos» del escudo del clan: rayos por detrás y por delante del escudo.

Uso: python3 herramientas/clan/escudo_rayos.py
Escribe en web/jugar/img/:
  clan_fx_rayo.webp         tira de N cuadros DETRÁS del escudo (rayos que salen de la orilla + chispazo eléctrico)
  clan_fx_rayo_frente.webp  tira de N cuadros DELANTE del escudo (rayos que lo cruzan de orilla a orilla)
  clan_fx_rayo_borde.webp   filo de luz eléctrica en la orilla
Mismos cuadros que escudo_llamas.py (margen 70/140/45, ESC 0.62, 24 cuadros de 100 ms).
"""
import math, numpy as np, cv2
from PIL import Image
import importlib.util, os
spec = importlib.util.spec_from_file_location('ll', os.path.join(os.path.dirname(__file__), 'escudo_llamas.py'))
ll = importlib.util.module_from_spec(spec); spec.loader.exec_module(ll)
D, W0, H0, MI, MA, MB, ESC, N = ll.D, ll.W0, ll.H0, ll.M_IZQ, ll.M_ARR, ll.M_ABA, ll.ESC, ll.N
rng = np.random.default_rng(42)
Wf, Hf = W0 + 2 * MI, H0 + MA + MB
w, h = int(round(Wf * ESC)), int(round(Hf * ESC))
S = np.zeros((Hf, Wf), np.float32); S[MA:MA + H0, MI:MI + W0] = ll.silueta()
s = cv2.resize(S, (w, h), interpolation=cv2.INTER_AREA); b = (s > .5).astype(np.uint8)
Dout = cv2.distanceTransform(1 - b, cv2.DIST_L2, 5)
cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
P = max(cs, key=len)[:, 0, :].astype(np.float32)
cx, cy = P[:, 0].mean(), P[:, 1].mean()
tg = np.roll(P, -4, 0) - np.roll(P, 4, 0); nrm = np.stack([tg[:, 1], -tg[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-6
nrm *= np.sign(((P - [cx, cy]) * nrm).sum(1))[:, None]
SS = 3                                                        # se dibuja 3 veces más grande y se achica (rayos finos y suaves)

def rayo(a, bb, rough, prof=0):
    """puntos de un rayo de a a bb (desplazamiento del punto medio)"""
    pts = [np.array(a, np.float32), np.array(bb, np.float32)]
    d = rough
    for _ in range(6):
        nuevo = [pts[0]]
        for p0, p1 in zip(pts, pts[1:]):
            m = (p0 + p1) / 2; v = p1 - p0; n = np.array([-v[1], v[0]]) / (np.linalg.norm(v) + 1e-6)
            nuevo += [m + n * rng.normal(0, d), p1]
        pts = nuevo; d *= .55
    return np.array(pts)

def ramas(pts, n, largo):
    out = []
    for _ in range(n):
        i = rng.integers(len(pts) // 5, len(pts) * 4 // 5); p = pts[i]; v = pts[min(i + 3, len(pts) - 1)] - pts[max(i - 3, 0)]
        ang = math.atan2(v[1], v[0]) + rng.choice([-1, 1]) * rng.uniform(.4, .9)
        L = largo * rng.uniform(.3, .6); q = p + np.array([math.cos(ang), math.sin(ang)]) * L
        out.append(rayo(p, q, L * .18))
    return out

def dibujar(capa, lineas, inten):
    """capa: (glow, medio, núcleo) a tamaño SS"""
    for pts in lineas:
        q = (pts * SS).astype(np.int32).reshape(-1, 1, 2)
        cv2.polylines(capa[0], [q], False, inten, int(10 * SS), cv2.LINE_AA)
        cv2.polylines(capa[1], [q], False, inten, int(3.2 * SS), cv2.LINE_AA)
        cv2.polylines(capa[2], [q], False, inten, max(1, int(1.0 * SS)), cv2.LINE_AA)

def color(capa, intensidad_halo=None):
    g = cv2.resize(cv2.GaussianBlur(capa[0], (0, 0), 6 * SS), (w, h), interpolation=cv2.INTER_AREA)
    m = cv2.resize(cv2.GaussianBlur(capa[1], (0, 0), 1.2 * SS), (w, h), interpolation=cv2.INTER_AREA)
    c = cv2.resize(capa[2], (w, h), interpolation=cv2.INTER_AREA)
    glow = np.clip(g * 2.0, 0, 1); mid = np.clip(m * 1.3, 0, 1); core = np.clip(c * 1.5, 0, 1)
    if intensidad_halo is not None: glow = np.maximum(glow, intensidad_halo)
    rgb = (np.array([40, 110, 255])[None, None] * glow[..., None] + np.array([130, 200, 255])[None, None] * mid[..., None])
    rgb = rgb * (1 - core[..., None]) + np.array([245, 250, 255])[None, None] * core[..., None]
    al = np.clip(np.maximum.reduce([glow * .75, mid, core]), 0, 1)
    rgbn = np.where(al[..., None] > 1e-3, np.clip(rgb / np.maximum(al[..., None], 1e-3), 0, 255), 0)
    return np.dstack([rgbn, al * 255])

# ---- eventos: cada rayo aparece en un cuadro y se apaga en 2-3 ----
atras = []; frente = []
for f0 in range(N):
    for _ in range(rng.integers(2, 5)):                          # 2 a 4 rayos detrás por cuadro
        i = rng.integers(len(P)); p = P[i]; n = nrm[i]
        if n[1] > .5 and rng.random() < .5: continue              # pocos por abajo
        ang = math.atan2(n[1], n[0]) + rng.uniform(-.6, .6); L = rng.uniform(55, 130) * ESC
        q = p + np.array([math.cos(ang), math.sin(ang)]) * L
        atras.append((f0, rng.integers(2, 4), rayo(p, q, L * .22), rng.uniform(.7, 1)))
for f0 in rng.choice(N, 15, replace=False):                      # 15 rayos que cruzan por delante en la vuelta
    i = rng.integers(len(P)); j = (i + rng.integers(len(P) // 4, len(P) * 3 // 4)) % len(P)
    frente.append((int(f0), rng.integers(2, 4), rayo(P[i], P[j], 22), 1.0))
gran = set(int(x) for x in rng.choice(N, 4, replace=False))     # cuadros con un gran chispazo

def tira(eventos, halo):
    T = np.zeros((h, w * N, 4), np.float32)
    for f in range(N):
        capa = [np.zeros((h * SS, w * SS), np.float32) for _ in range(3)]
        for (f0, dur, pts, inten) in eventos:
            k = (f - f0) % N
            if k < dur:
                a = inten * [1, .55, .25][k]
                dibujar(capa, [pts] + (ramas(pts, 2, np.linalg.norm(pts[-1] - pts[0])) if k == 0 else []), a)
        hl = None
        if halo:
            fl = .45 + .3 * rng.random() + (.5 if f in gran else 0)
            hl = np.exp(-Dout / (7 * ESC / .62)) * fl * (1 - b)
        T[:, f * w:(f + 1) * w] = color(capa, hl)
    return T

for nombre, ev, halo in (('clan_fx_rayo.webp', atras, True), ('clan_fx_rayo_frente.webp', frente, False)):
    T = tira(ev, halo)
    yy_, xx_ = np.mgrid[0:h, 0:w]; orilla = np.clip(np.minimum.reduce([yy_, h - 1 - yy_, xx_, w - 1 - xx_]) / 14, 0, 1)   # nada cortado en la orilla del cuadro
    T[..., 3] *= np.tile(orilla, (1, N))
    if nombre.endswith('frente.webp'):     # delante: solo sobre el escudo y su orilla
        msk = cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))).astype(np.float32)
        T[..., 3] *= np.tile(cv2.GaussianBlur(msk, (0, 0), 2), (1, N))
    Image.fromarray(np.clip(T, 0, 255).astype(np.uint8), 'RGBA').save(D + nombre, quality=85, method=6)
    print(nombre, os.path.getsize(D + nombre) // 1024, 'KB')
# filo de luz eléctrica
Sb = (S > .5).astype(np.uint8); E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
rim = cv2.GaussianBlur((cv2.dilate(Sb, E(5)) - cv2.erode(Sb, E(7))).astype(np.float32), (0, 0), 1.2)
glow = cv2.GaussianBlur((cv2.dilate(Sb, E(3)) - cv2.erode(Sb, E(3))).astype(np.float32), (0, 0), 4) * 1.2
a = np.clip(np.maximum(rim, glow), 0, 1); col = np.zeros(a.shape + (3,), np.float32); col[:] = (120, 190, 255); col[rim > .5] = (235, 245, 255)
Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA').save(D + 'clan_fx_rayo_borde.webp', quality=88, method=6)
