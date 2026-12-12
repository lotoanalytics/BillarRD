#!/usr/bin/env python3
"""Efectos del borde del escudo del clan: llamas de luz cuadro por cuadro (como el fuego del taco del Rey I).

Uso: python3 herramientas/clan/escudo_llamas.py [efecto ...]   (sin nada: los cinco)
Escribe en web/jugar/img/:
  clan_fx_<efecto>.webp        tira de N cuadros (va DETRÁS del escudo)
  clan_fx_<efecto>_borde.webp  filo de luz pegado a la orilla del escudo (va ENCIMA)
Medidas: el escudo es img/clan_escudo.webp (504 × 426); cada cuadro tiene margen M_IZQ/M_ARR/M_ABA alrededor
(ver el CSS de .cfx y .cbr en el juego, que usa los mismos porcentajes).
"""
import sys, math, numpy as np, cv2
from PIL import Image
D = '/home/claude/billarrd/web/jugar/img/'
W0, H0 = 504, 426
M_IZQ, M_ARR, M_ABA = 70, 140, 45           # margen alrededor del escudo (px del escudo)
ESC = 0.62                                  # tamaño de los cuadros de llamas
N = 24                                      # cuadros (100 ms cada uno: 2.4 s por vuelta)

# ---------- silueta del escudo (solo el escudo) ----------
def silueta():
    cx = 252
    # borde de arriba: medido a mano en la imagen (de la esquina al pico)
    top = np.array([(114, 120), (130, 116), (150, 110.5), (170, 105.5), (190, 100), (210, 92.5), (230, 81.5), (245, 68.5), (252, 61.5)])
    # lados: ancho medio por fila (medido en el latón y ajustado a una curva pareja)
    lado = {120: 138.5, 140: 139, 160: 139.5, 180: 139.5, 200: 139, 220: 136.5, 240: 132.5, 260: 127, 280: 120,
            300: 111.5, 320: 100.5, 340: 87.5, 360: 72, 380: 54, 395: 37, 405: 19, 410: 6}
    ys = np.array(sorted(lado)); hw = np.array([lado[y] for y in ys])
    m = np.zeros((H0 * 4, W0 * 4), np.uint8)
    pts = []
    for x, y in top: pts.append((x, y))
    for x, y in top[::-1][1:]: pts.append((2 * cx - x, y))
    for y, h in zip(ys, hw): pts.append((cx + h, y))
    for y, h in zip(ys[::-1], hw[::-1]): pts.append((cx - h, y))
    # orden: pico→derecha arriba→lado derecho→punta→lado izquierdo→esquina izq→pico
    der_arr = [(2 * cx - x, y) for x, y in top[::-1]]          # pico → esquina derecha
    izq_arr = [(x, y) for x, y in top]                         # esquina izquierda → pico
    lado_der = [(cx + h, y) for y, h in zip(ys, hw)]
    lado_izq = [(cx - h, y) for y, h in zip(ys[::-1], hw[::-1])]
    poly = np.array(der_arr + lado_der + lado_izq + izq_arr, np.float32) * 4
    cv2.fillPoly(m, [poly.astype(np.int32)], 1, lineType=cv2.LINE_AA)
    m = cv2.resize(m.astype(np.float32), (W0, H0), interpolation=cv2.INTER_AREA)
    return m

PAL = {   # centro, medio, orilla (RGB 0-255), largo de las lenguas, brasas
    'plata':    dict(c=(255, 255, 255), m=(222, 228, 236), o=(135, 145, 162), L=44, br=70, chispa=(255, 255, 255)),
    'oro':      dict(c=(255, 248, 205), m=(255, 196, 45), o=(235, 110, 0), L=50, br=110, chispa=(255, 220, 120)),
    'platino':  dict(c=(245, 250, 255), m=(165, 200, 255), o=(60, 105, 235), L=46, br=80, chispa=(225, 240, 255)),
    'diamante': dict(c=(255, 255, 255), m=(160, 240, 255), o=(170, 110, 255), L=46, br=50, chispa=(255, 255, 255), prisma=1),
    'fuego':    dict(c=(255, 246, 190), m=(255, 125, 0), o=(205, 20, 0), L=80, br=200, chispa=(255, 190, 60), humo=1),
}

def ruido_tile(w, h, gx, gy, rng):
    """ruido suave que se repite exacto a lo ancho y a lo alto (se pega 3×3 y se toma el centro)"""
    g = rng.random((gy, gx)).astype(np.float32)
    big = cv2.resize(np.tile(g, (3, 3)), (3 * w, 3 * h), interpolation=cv2.INTER_CUBIC)
    return big[h:2 * h, w:2 * w]

def generar(nombre):
    p = PAL[nombre]; rng = np.random.default_rng(abs(hash(nombre)) % 2**32)
    sil = silueta()
    Wf, Hf = W0 + 2 * M_IZQ, H0 + M_ARR + M_ABA
    S = np.zeros((Hf, Wf), np.float32); S[M_ARR:M_ARR + H0, M_IZQ:M_IZQ + W0] = sil
    # a la escala de los cuadros
    w, h = int(round(Wf * ESC)), int(round(Hf * ESC))
    s = cv2.resize(S, (w, h), interpolation=cv2.INTER_AREA); b = (s > .5).astype(np.uint8)
    Dout = cv2.distanceTransform(1 - b, cv2.DIST_L2, 5)        # distancia por fuera del escudo
    # distancia "hacia arriba es más barato": las llamas suben
    dup = Dout.copy()
    for k in range(2, int(130 * ESC), 2):
        sh = np.full_like(Dout, 1e4); sh[:h - k] = Dout[k:]
        dup = np.minimum(dup, sh + 0.6 * k)
    L = p['L'] * ESC * 1.0
    # debajo del escudo las llamas casi no salen (el fuego sube, no gotea)
    cols = np.where(b.any(0), (h - 1 - np.argmax(b[::-1], 0)), -1).astype(np.float32)
    cols = cv2.GaussianBlur(cols.reshape(1, -1), (0, 0), 6).ravel()
    debajo = np.clip((np.arange(h)[:, None] - cols[None, :]) / (14 * ESC), 0, 1) * (cols[None, :] > 0)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # ---- lenguas que siguen la orilla del escudo ----
    cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    P = max(cs, key=len)[:, 0, :].astype(np.float32)           # puntos de la orilla, en orden
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([P, P[:1]]), axis=0).T))][:len(P)]
    i0 = int(np.argmax(P[:, 1]))                                # la punta de abajo
    per = seg[-1] + np.hypot(*(P[0] - P[-1]))
    arc = (seg - seg[i0]) % per
    u_pt = np.minimum(arc, per - arc)                           # de la punta hacia arriba, por los dos lados
    lado_pt = np.where(arc < per / 2, 1.0, 0.0)
    # normal hacia afuera de cada punto
    cxs = P[:, 0].mean(); cys = P[:, 1].mean()
    tg = np.roll(P, -3, 0) - np.roll(P, 3, 0); nrm = np.stack([tg[:, 1], -tg[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-6
    sgn = np.sign(((P - [cxs, cys]) * nrm).sum(1)); nrm *= sgn[:, None]
    arriba_pt = np.clip(-nrm[:, 1], 0, 1)                       # 1 = la orilla mira hacia arriba
    # el punto de la orilla más cercano a cada píxel
    m = np.ones((h, w), np.uint8); m[P[:, 1].astype(int), P[:, 0].astype(int)] = 0
    _, lab = cv2.distanceTransformWithLabels(m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    zy, zx = np.where(m == 0); orden = np.full(lab.max() + 1, 0, np.int64)
    idxpt = {(int(x), int(y)): i for i, (x, y) in enumerate(P.astype(int))}
    for li, (y, x) in enumerate(zip(zy, zx)): orden[lab[y, x]] = idxpt.get((int(x), int(y)), 0)
    near = orden[lab]
    U = u_pt[near]; LADO = lado_pt[near]; ARR = arriba_pt[near]
    ABA = cv2.GaussianBlur(np.clip(nrm[:, 1], 0, 1)[near].astype(np.float32), (0, 0), 6)   # la orilla mira hacia abajo
    LADO = cv2.GaussianBlur(LADO.astype(np.float32), (0, 0), 14)
    umax = u_pt.max()
    L = p['L'] * ESC
    PY = h
    n1 = ruido_tile(w, PY, 18, 3, rng); n2 = ruido_tile(w, PY, 34, 6, rng); n3 = ruido_tile(w, PY, 60, 12, rng)
    dup = Dout.copy()
    for k in range(2, int(130 * ESC), 2):
        sh = np.full_like(Dout, 1e4); sh[:h - k] = Dout[k:]
        dup = np.minimum(dup, sh + 0.6 * k)
    # zona de las llamas altas: encima del borde de arriba del escudo (no a los lados)
    tieneb = b.any(0); topy = np.where(tieneb, np.argmax(b, 0), h).astype(np.float32)
    colw = cv2.GaussianBlur(tieneb.astype(np.float32).reshape(1, -1), (0, 0), 8).ravel()
    ARRb = np.clip((topy[None, :] + 6 * ESC - np.arange(h)[:, None]) / (10 * ESC), 0, 1) * np.clip(colw * 1.4 - .2, 0, 1)[None, :]
    KT = 16                                                      # lenguas por cada lado (de la punta al pico)
    def ruido1d(seed):
        r = np.random.default_rng(seed).random(KT * 2 + 1); r[-1] = r[0]; return r
    nA, nB, nC, nD = ruido1d(1 + len(nombre)), ruido1d(7 + len(nombre)), ruido1d(13), ruido1d(19)
    def leer(r, x):                                             # ruido periódico (periodo 2·umax), suave
        k = len(r) - 1; t_ = (x / (2 * umax) * k) % k; i = np.floor(t_).astype(int); f_ = t_ - i; f_ = f_ * f_ * (3 - 2 * f_)
        return r[i] * (1 - f_) + r[(i + 1) % (k + 1)] * f_
    # brasas / chispas
    by, bx = np.where((Dout > 0) & (Dout < 2.5))
    peso = 1 + 2.5 * (by < (M_ARR * ESC + 200 * ESC))            # más arriba
    idx = rng.choice(len(bx), p['br'], p=peso / peso.sum())
    bras = [(bx[i], by[i], rng.uniform(0, 1), rng.uniform(.6, 1.3), rng.uniform(-.4, .4), rng.uniform(.8, 1.8)) for i in idx]
    C = np.array(p['c'], np.float32); Mc = np.array(p['m'], np.float32); O = np.array(p['o'], np.float32)
    tira = np.zeros((h, w * N, 4), np.float32)
    for f in range(N):
        t = f / N
        corre = t * 2 * umax
        uu = U - Dout * 0.9 + corre                              # lados: lenguas a lo largo de la orilla, inclinadas hacia arriba
        tur = (leer(nA, uu) * .65 + leer(nC, uu * 2.3 + 5) * .35) * LADO + (leer(nB, uu) * .65 + leer(nD, uu * 2.3 + 9) * .35) * (1 - LADO)
        Ls = L * .8 * (0.15 + 1.5 * np.clip((tur - .15) / .7, 0, 1) ** 1.7) * (1 - .7 * ABA)
        Is = np.clip(1 - Dout / np.maximum(Ls, 1e-3), 0, 1) ** 1.15
        Is = cv2.GaussianBlur(Is.astype(np.float32), (0, 0), 1.8)
        def adv(n, vel): return np.roll(n, int(round(vel * PY * t)) % PY, axis=0)
        tt = .55 * adv(n1, -1) + .3 * adv(n2, -2) + .15 * adv(n3, -3)     # arriba: lenguas altas que suben
        Lt = L * (0.12 + 1.9 * np.clip((tt - .2) / .6, 0, 1) ** 1.8) * (1 - .75 * debajo)
        It = np.clip(1 - dup / np.maximum(Lt, 1e-3), 0, 1) ** 1.2
        I = np.maximum(It * ARRb, Is * (1 - .6 * ARRb)) * (1 - b)
        # resplandor parejo cerca del borde
        halo = np.exp(-Dout / (9 * ESC)) * (0.85 + .15 * math.sin(2 * math.pi * t * 2))
        brillo = np.clip(np.maximum(I, halo * .55), 0, 1)
        borde_arr = np.clip(yy / (25 * ESC), 0, 1)[...]   # nada pegado a la orilla de arriba del cuadro
        col = np.where(brillo[..., None] > .55, Mc + (C - Mc) * ((brillo[..., None] - .55) / .45), O + (Mc - O) * (brillo[..., None] / .55))
        if p.get('prisma'):     # diamante: el color de la orilla cambia como un arcoíris que corre
            hue = ((xx / w * 1.6 + yy / h * 0.8 + t) % 1) * 180
            hsv = np.dstack([hue, np.full_like(hue, 120), np.full_like(hue, 255)]).astype(np.uint8)
            arco = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB).astype(np.float32)
            k = np.clip(1 - brillo, 0, 1)[..., None] * .8
            col = col * (1 - k) + arco * k
        al = np.clip(brillo * 1.5, 0, 1) * np.clip(I * 2.2 + halo * .8, 0, 1) * borde_arr
        if p.get('humo'):       # fuego infernal: una base roja oscura más ancha detrás de las llamas
            base = np.maximum(np.clip(1 - dup / (L * 1.25), 0, 1) ** 2 * ARRb, np.clip(1 - Dout / (L * .7), 0, 1) ** 2 * (1 - .6 * ABA)) * (0.6 + .4 * tur) * (1 - b)
            col = col * al[..., None] + np.array([120, 8, 0], np.float32) * (1 - al[..., None])
            al = np.maximum(al, base * .7)
        fr = np.dstack([col, al])
        # brasas que suben y se apagan
        capa = np.zeros((h, w), np.float32)
        for (x0, y0, ph, vel, dx, tam) in bras:
            u = (t * vel + ph) % 1
            x = x0 + dx * u * 40 * ESC + math.sin(u * 9 + ph * 6) * 3; y = y0 - u * (L * 2.2 + 30 * ESC)
            a = math.sin(math.pi * u) ** 1.5
            r = tam * ESC * (1.3 if p.get('prisma') else 1)
            x0i, y0i = int(x), int(y)
            if 3 <= x0i < w - 3 and 3 <= y0i < h - 3:
                ys_, xs_ = np.mgrid[y0i - 3:y0i + 4, x0i - 3:x0i + 4]
                g = np.exp(-((xs_ - x) ** 2 + (ys_ - y) ** 2) / (2 * r * r)) * a
                capa[y0i - 3:y0i + 4, x0i - 3:x0i + 4] = np.maximum(capa[y0i - 3:y0i + 4, x0i - 3:x0i + 4], g)
                if p.get('prisma') and a > .6:   # destellos de 4 puntas
                    for dd in range(1, 7):
                        for (ax, ay) in ((dd, 0), (-dd, 0), (0, dd), (0, -dd)):
                            xi, yi = x0i + ax, y0i + ay
                            if 0 <= xi < w and 0 <= yi < h: capa[yi, xi] = max(capa[yi, xi], a * (1 - dd / 7) * .9)
        ch = np.array(p['chispa'], np.float32)
        ca = np.clip(capa * 1.4, 0, 1)[..., None]
        fr[..., :3] = fr[..., :3] * (1 - ca) + ch * ca
        fr[..., 3] = np.maximum(fr[..., 3], ca[..., 0])
        tira[:, f * w:(f + 1) * w] = fr
    img = np.clip(tira, 0, 255); img[..., 3] = np.clip(tira[..., 3] * 255, 0, 255)
    Image.fromarray(img.astype(np.uint8), 'RGBA').save(D + f'clan_fx_{nombre}.webp', quality=82, method=6)
    # filo de luz encima, a tamaño completo
    Sb = (S > .5).astype(np.uint8)
    E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    ex = cv2.dilate(Sb, E(5)); er = cv2.erode(Sb, E(7))
    rim = cv2.GaussianBlur((ex - er).astype(np.float32), (0, 0), 1.2)
    glow = cv2.GaussianBlur(cv2.dilate(Sb, E(3)).astype(np.float32) - cv2.erode(Sb, E(3)).astype(np.float32), (0, 0), 4) * 1.2
    a = np.clip(np.maximum(rim, glow), 0, 1)
    colr = np.zeros(a.shape + (3,), np.float32); colr[:] = np.array(p['c']) * .5 + np.array(p['m']) * .5
    colr[rim > .5] = p['c']
    Image.fromarray(np.dstack([colr, a * 255]).astype(np.uint8), 'RGBA').save(D + f'clan_fx_{nombre}_borde.webp', quality=88, method=6)
    return w, h

if __name__ == '__main__':
    for n in (sys.argv[1:] or list(PAL)):
        print(n, generar(n))
    # vista de la silueta para revisar
    sil = silueta(); im = Image.open(D + 'clan_escudo.webp').convert('RGBA')
    v = np.array(im).astype(np.float32); e = cv2.Canny((sil > .5).astype(np.uint8) * 255, 50, 150) > 0
    v[e] = (255, 0, 255, 255); Image.fromarray(v.astype(np.uint8)).save('/home/claude/trabajo/clan/sil_borde.png')
