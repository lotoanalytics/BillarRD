#!/usr/bin/env python3
"""Efecto «Relámpagos» del escudo del clan: rayos por detrás y por delante del escudo.

Uso: python3 herramientas/clan/escudo_rayos.py
Escribe en web/jugar/img/:
  clan_fx_rayo.webp         tira de N cuadros DETRÁS del escudo (rayos que salen de la orilla + chispazo eléctrico)
  clan_fx_rayo_frente.webp  tira de N cuadros DELANTE del escudo (rayos que lo cruzan de orilla a orilla)
  clan_fx_rayo_borde.webp   filo de luz eléctrica en la orilla
Mismo margen y tamaño que escudo_llamas.py (70/140/45, ESC 0.62), pero 40 cuadros de 120 ms (4.8 s): un relámpago cada segundo más o menos.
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
N = 40                                                        # relámpagos: 40 cuadros de 120 ms = 4.8 s por vuelta (más lento que las llamas)

def rayo(a, bb, rough, it=7):
    """puntos de un rayo de a a bb (desplazamiento del punto medio)"""
    pts = [np.array(a, np.float32), np.array(bb, np.float32)]
    d = rough
    for _ in range(it):
        nuevo = [pts[0]]
        for p0, p1 in zip(pts, pts[1:]):
            m = (p0 + p1) / 2; v = p1 - p0; n = np.array([-v[1], v[0]]) / (np.linalg.norm(v) + 1e-6)
            nuevo += [m + n * rng.normal(0, d), p1]
        pts = nuevo; d *= .52
    return np.array(pts)

def arbol(a, bb, rough, nivel=0):
    """rayo con ramas, y ramas de las ramas; devuelve [(puntos, grosor, brillo)]"""
    pts = rayo(a, bb, rough); out = [(pts, [1.0, .55, .35][nivel], [1.0, .7, .45][nivel])]
    if nivel < 2:
        L = np.linalg.norm(np.array(bb) - np.array(a))
        for _ in range(rng.integers(2, 5) if nivel == 0 else rng.integers(0, 3)):
            i = rng.integers(len(pts) // 6, len(pts) * 5 // 6); p = pts[i]
            v = pts[min(i + 4, len(pts) - 1)] - pts[max(i - 4, 0)]
            ang = math.atan2(v[1], v[0]) + rng.choice([-1, 1]) * rng.uniform(.35, .85)
            Lr = L * rng.uniform(.25, .55); q = p + np.array([math.cos(ang), math.sin(ang)]) * Lr
            out += arbol(p, q, Lr * .2, nivel + 1)
    return out

def dibujar(capa, ramas_, inten):
    for pts, gros, br in ramas_:
        q = (pts * SS).astype(np.int32).reshape(-1, 1, 2); a = inten * br
        cv2.polylines(capa[0], [q], False, a, max(1, int(16 * SS * gros)), cv2.LINE_AA)
        cv2.polylines(capa[1], [q], False, a, max(1, int(4.2 * SS * gros)), cv2.LINE_AA)
        cv2.polylines(capa[2], [q], False, a, max(1, int(1.7 * SS * gros)), cv2.LINE_AA)

def color(capa, halo=None, luz_escudo=0):
    g = cv2.resize(cv2.GaussianBlur(capa[0], (0, 0), 9 * SS), (w, h), interpolation=cv2.INTER_AREA)
    m = cv2.resize(cv2.GaussianBlur(capa[1], (0, 0), 1.4 * SS), (w, h), interpolation=cv2.INTER_AREA)
    c = cv2.resize(capa[2], (w, h), interpolation=cv2.INTER_AREA)
    glow = np.clip(g * 2.3, 0, 1); mid = np.clip(m * 1.4, 0, 1); core = np.clip(c * 1.8, 0, 1)
    if halo is not None: glow = np.maximum(glow, halo)
    # resplandor violeta-azul ancho, cuerpo blanco azulado, centro blanco puro
    rgb = np.array([95, 105, 255])[None, None] * glow[..., None] * (1 - mid[..., None]) + np.array([200, 222, 255])[None, None] * mid[..., None]
    rgb = rgb * (1 - core[..., None]) + np.array([255, 255, 255])[None, None] * core[..., None]
    al = np.clip(np.maximum.reduce([glow * .7, mid, core]), 0, 1)
    if luz_escudo:            # el escudo se ilumina con el destello
        al2 = luz_escudo * cv2.GaussianBlur(b.astype(np.float32), (0, 0), 3)
        rgb = rgb * al[..., None] + np.array([225, 235, 255])[None, None] * al2[..., None] * (1 - al[..., None]); al = np.clip(al + al2 * (1 - al), 0, 1)
    rgbn = np.where(al[..., None] > 1e-3, np.clip(rgb / np.maximum(al[..., None], 1e-3), 0, 255), 0)
    return np.dstack([rgbn, al * 255])

# ---- ritmo: un relámpago más o menos cada segundo, con pausas; cada uno destella, baja, vuelve a destellar y se apaga ----
DESTELLO = [1.0, .35, .9, .45, .18, .06]            # brillo de cada cuadro de un relámpago (120 ms cada uno)
golpes = [0, 8, 17, 24, 33]                          # cuadros donde cae un relámpago (4.8 s / 5 ≈ uno por segundo, irregular)
def punto_orilla(arriba=False):
    while True:
        i = rng.integers(len(P))
        if not arriba or nrm[i][1] < -.2 or rng.random() < .25: return i
atras = []; frente = []; destello_f = np.zeros(N)
for k, f0 in enumerate(golpes):
    for _ in range(rng.integers(3, 5)):                          # 3 o 4 rayos grandes que salen de la orilla
        i = punto_orilla(True); p = P[i]; n = nrm[i]
        ang = math.atan2(n[1], n[0]) + rng.uniform(-.5, .5); L = rng.uniform(110, 190) * ESC
        atras.append((f0, arbol(p, p + np.array([math.cos(ang), math.sin(ang)]) * L, L * .2)))
    if k % 2 == 0 or k == 3:                                     # en 3 de los 5 golpes, uno cruza el escudo por delante
        i = punto_orilla(); j = (i + rng.integers(len(P) // 3, len(P) * 2 // 3)) % len(P)
        frente.append((f0, arbol(P[i], P[j], 20)))
    for d_, v in enumerate(DESTELLO): destello_f[(f0 + d_) % N] = max(destello_f[(f0 + d_) % N], v)
chispas = [(f, rng.integers(len(P))) for f in range(N) if rng.random() < .35]   # chisporroteo chiquito en la orilla entre golpes

def tira(eventos, atras_):
    T = np.zeros((h, w * N, 4), np.float32)
    for f in range(N):
        capa = [np.zeros((h * SS, w * SS), np.float32) for _ in range(3)]
        for (f0, ramas_) in eventos:
            k = (f - f0) % N
            if k < len(DESTELLO): dibujar(capa, ramas_, DESTELLO[k])
        hl = None; luz = 0
        if atras_:
            for (fc, i) in chispas:
                if fc == f:
                    p = P[i]; n = nrm[i]; L = rng.uniform(10, 22) * ESC / .62
                    dibujar(capa, [(rayo(p, p + n * L + rng.normal(0, 4, 2), L * .25, 4), .45, .55)], .7)
            hl = np.exp(-Dout / (8 * ESC / .62)) * (.18 + .7 * destello_f[f]) * (1 - b)
        else:
            luz = .12 * destello_f[f]
        T[:, f * w:(f + 1) * w] = color(capa, hl, luz)
    return T

for nombre, ev, atras_ in (('clan_fx_rayo.webp', atras, True), ('clan_fx_rayo_frente.webp', frente, False)):
    T = tira(ev, atras_)
    yy_, xx_ = np.mgrid[0:h, 0:w]; orilla = np.clip(np.minimum.reduce([yy_, h - 1 - yy_, xx_, w - 1 - xx_]) / 14, 0, 1)   # nada cortado en la orilla del cuadro
    T[..., 3] *= np.tile(orilla, (1, N))
    if nombre.endswith('frente.webp'):     # delante: solo sobre el escudo y su orilla
        msk = cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))).astype(np.float32)
        T[..., 3] *= np.tile(cv2.GaussianBlur(msk, (0, 0), 2), (1, N))
    Image.fromarray(np.clip(T, 0, 255).astype(np.uint8), 'RGBA').save(D + nombre, quality=85, method=6)
    print(nombre, os.path.getsize(D + nombre) // 1024, 'KB', T.shape)
# filo de luz eléctrica
Sb = (S > .5).astype(np.uint8); E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
rim = cv2.GaussianBlur((cv2.dilate(Sb, E(5)) - cv2.erode(Sb, E(7))).astype(np.float32), (0, 0), 1.2)
glow = cv2.GaussianBlur((cv2.dilate(Sb, E(3)) - cv2.erode(Sb, E(3))).astype(np.float32), (0, 0), 4) * 1.2
a = np.clip(np.maximum(rim, glow), 0, 1); col = np.zeros(a.shape + (3,), np.float32); col[:] = (120, 190, 255); col[rim > .5] = (235, 245, 255)
Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA').save(D + 'clan_fx_rayo_borde.webp', quality=88, method=6)
