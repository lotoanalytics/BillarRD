#!/usr/bin/env python3
"""Alas encendidas del escudo del clan (13 dic 2026).

Pedido del dueño: los 4 efectos de llamas (plateada, morada, azul y fuego infernal) ya no van alrededor del escudo:
son las ALAS las que salen del color del efecto y las que tienen las llamas. Relámpagos se queda como estaba.

Uso: python3 herramientas/clan/alas_llamas.py [plata|diamante|platino|fuego ...]
Escribe en web/jugar/img/:
  clan_alas_<e>.webp            las alas pintadas del color del efecto (680 × 426, como clan_alas.webp)
  clan_fx_<e>_alas.webp         tira de 40 cuadros de llamas que salen de la orilla de las alas (va DETRÁS)
  clan_fx_<e>_alas_frente.webp  tira de 40 cuadros de llamas que corren por encima de las plumas (va DELANTE, nunca sobre el escudo)
  clan_fx_<e>_alas_borde.webp   filo de luz de las alas (late)
Cuadro de las llamas: las alas (680 × 426) con margen IZQ/ARR/ABA (ver el CSS de .calfx en el juego).
Mismo ritmo que los relámpagos: 40 cuadros de 120 ms (4.8 s), 5 golpes; entre golpes las alas siguen ardiendo suave.
"""
import math, sys, os, numpy as np, cv2
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'jugar', 'img') + '/'
WA, HA, OFF = 680, 426, 88
M_IZQ, M_ARR, M_ABA = 40, 150, 30
ESC = .52
Wf, Hf = WA + 2 * M_IZQ, HA + M_ARR + M_ABA
w, h = int(round(Wf * ESC)), int(round(Hf * ESC))
ESCALA = ESC / .62
SS = 2
N = 40
GOLPES = [0, 8, 17, 24, 33]
VIDA = [.75, 1.0, .95, .85, .7, .52, .36, .22, .12, .05]
LARGO = [.55, .95, 1.05, 1.08, 1.05, .98, .88, .75, .6, .45]

ALAS = np.array(Image.open(D + 'clan_alas.webp').convert('RGBA')).astype(np.float32)
MK = np.array(Image.open(D + 'clan_alas_mascara.webp').convert('RGB')).astype(np.float32) / 255
ESCU = np.array(Image.open(D + 'clan_escudo.webp').convert('RGBA'))[..., 3].astype(np.float32) / 255

# colores de las plumas: (adentro, medio, puntas) y las llamas: (resplandor, cuerpo, centro, brasa)
PAL = {
    'plata':    dict(pl=[(255, 255, 255), (196, 206, 224), (112, 124, 148)], oro='plata',
                     glow=(120, 140, 175), body=(205, 218, 236), core=(255, 255, 255), brasa=(230, 238, 255)),
    'diamante': dict(pl=[(214, 140, 255), (150, 62, 232), (62, 12, 120)], oro='oro',
                     glow=(110, 30, 190), body=(190, 90, 255), core=(255, 225, 255), brasa=(240, 170, 255)),
    'platino':  dict(pl=[(120, 205, 255), (44, 128, 240), (14, 38, 140)], oro='oro',
                     glow=(20, 70, 220), body=(60, 170, 255), core=(225, 248, 255), brasa=(150, 220, 255)),
    'fuego':    dict(pl=[(255, 190, 40), (255, 104, 8), (170, 14, 0)], oro='oro',
                     glow=(175, 12, 0), body=(255, 96, 0), core=(255, 214, 70), brasa=(255, 190, 60)),
}

def pintar_alas(nombre):
    p = PAL[nombre]; A = ALAS.copy(); rgb = A[..., :3]
    L = (rgb @ np.array([.299, .587, .114], np.float32)) / 255
    yy, xx = np.mgrid[0:HA, 0:WA].astype(np.float32)
    # qué tan lejos está cada pluma de la raíz del ala (junto al escudo, un poco arriba del medio)
    d = np.hypot((np.abs(xx - WA / 2) - 110) / 230, (yy - 200) / 260)
    u = np.clip(d, 0, 1) ** .9
    c0, c1, c2 = (np.array(c, np.float32) for c in p['pl'])
    col = np.where(u[..., None] < .5, c0 + (c1 - c0) * (u[..., None] / .5), c1 + (c2 - c1) * ((u[..., None] - .5) / .5))
    # la luz de la foto: lo claro brilla y lo oscuro hace sombra
    Ln = np.clip((L - .35) / .6, 0, 1)
    sh = .38 + .95 * Ln
    plum = col * sh[..., None]
    plum = plum + (255 - plum) * np.clip((Ln - .82) / .18, 0, 1)[..., None] * .55
    t = MK[..., 0][..., None]
    out = rgb * (1 - t) + np.clip(plum, 0, 255) * t
    if p['oro'] == 'plata':   # en la plateada lo dorado también se vuelve plata
        g = MK[..., 1][..., None]; gris = (rgb @ np.array([.3, .55, .15], np.float32))[..., None]
        plata = np.clip(gris * np.array([.98, 1.02, 1.1]) * 1.12, 0, 255)
        out = out * (1 - g) + plata * g
    A[..., :3] = out
    Image.fromarray(np.clip(A, 0, 255).astype(np.uint8), 'RGBA').save(D + f'clan_alas_{nombre}.webp', quality=90, method=6)

# ---- silueta de las alas en el cuadro de las llamas
S = np.zeros((Hf, Wf), np.float32); S[M_ARR:M_ARR + HA, M_IZQ:M_IZQ + WA] = ALAS[..., 3] / 255
E = np.zeros((Hf, Wf), np.float32); E[M_ARR:M_ARR + HA, M_IZQ + OFF:M_IZQ + OFF + 504] = ESCU
s = cv2.resize(S, (w, h), interpolation=cv2.INTER_AREA); b = (s > .5).astype(np.uint8)
b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
e_ = cv2.resize(E, (w, h), interpolation=cv2.INTER_AREA)
Dout = cv2.distanceTransform(1 - b, cv2.DIST_L2, 5)
cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cs = sorted(cs, key=len)[-2:]
PS, NS = [], []
for c in cs:
    P = c[:, 0, :].astype(np.float32); cx, cy = P[:, 0].mean(), P[:, 1].mean() + 30 * ESC
    tg = np.roll(P, -4, 0) - np.roll(P, 4, 0); n = np.stack([tg[:, 1], -tg[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-6
    n *= np.sign(((P - [cx, cy]) * n).sum(1))[:, None]
    # solo la orilla de afuera (no la que queda pegada al escudo)
    afuera = np.abs(P[:, 0] - w / 2) > np.abs(cx - w / 2) - 20 * ESC
    ok = afuera | (n[:, 1] < -.5)
    PS.append(P[ok]); NS.append(n[ok])
P = np.concatenate(PS); nrm = np.concatenate(NS)
# puntos dentro de las plumas (para las llamas de delante), lejos del escudo
dentro = cv2.erode(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) & (cv2.GaussianBlur(e_, (0, 0), 4) < .05)
PIN = np.argwhere(dentro)[:, ::-1].astype(np.float32)

def ruido(seed, n=64, oct_=4):
    r = np.random.default_rng(seed); acc = np.zeros((n * 8, n * 8), np.float32); amp = 1; tot = 0
    for o in range(oct_):
        k = 4 * 2 ** o; g = r.random((k, k)).astype(np.float32)
        g = np.tile(g, (3, 3)); g = cv2.resize(g, (n * 8 * 3, n * 8 * 3), interpolation=cv2.INTER_CUBIC)[n * 8:n * 16, n * 8:n * 16]
        acc += g * amp; tot += amp; amp *= .55
    acc /= tot; return (acc - acc.min()) / (acc.max() - acc.min() + 1e-6)

def lengua(p, n, L, W, fase, t_vida):
    pts = [np.array(p, np.float32)]; d = np.array(n, np.float32); up = np.array([0, -1], np.float32)
    M = 22; izq = []; der = []
    for k in range(M + 1):
        t = k / M
        dd = d * (1 - .85 * t) + up * (1.35 * t + .25); dd /= np.linalg.norm(dd) + 1e-6
        if k: pts.append(pts[-1] + dd * (L / M))
        q = pts[-1]; perp = np.array([-dd[1], dd[0]])
        sway = math.sin(t * 5.2 + fase + t_vida * 2.1) * 9 * ESCALA * t ** 1.3 + math.sin(t * 11 + fase * 1.7 + t_vida * 3.3) * 3 * ESCALA * t
        ancho = W * (1 - t) ** .75 * (1 + .18 * math.sin(t * 9 + fase * 2.3 + t_vida * 4))
        c = q + perp * sway; izq.append(c + perp * ancho); der.append(c - perp * ancho)
    return np.array(izq + der[::-1], np.float32)

def poner(capa, poly, val):
    tmp = np.zeros_like(capa); cv2.fillPoly(tmp, [(poly * SS).astype(np.int32)], float(val), cv2.LINE_AA)
    np.maximum(capa, tmp, out=capa)

def hacer(nombre):
    pintar_alas(nombre)
    pal = PAL[nombre]; rng = np.random.default_rng({'plata': 11, 'diamante': 22, 'platino': 33, 'fuego': 44}[nombre])
    infernal = nombre == 'fuego'
    NZ = ruido(7 + len(nombre)); nzh, nzw = NZ.shape
    def punto(arriba=False):
        while True:
            i = int(rng.integers(len(P)))
            if nrm[i][1] < .6 and (not arriba or nrm[i][1] < -.1 or rng.random() < .5): return i
    atras = []; frente = []
    for gi, f0 in enumerate(GOLPES):
        for _ in range(int(rng.integers(5, 8))):                 # racimos repartidos por las dos alas
            i = punto(True)
            Lr = rng.uniform(80, 140) * ESCALA * (1.2 if infernal else 1)
            for j in range(int(rng.integers(4, 7))):
                k = (i + int(rng.integers(-8, 9))) % len(P)
                atras.append(dict(f0=f0, p=P[k], n=nrm[k], L=Lr * (1 if j == 0 else rng.uniform(.35, .85)),
                                  W=rng.uniform(5, 9) * ESCALA * (1 if j == 0 else rng.uniform(.55, .85)), fase=rng.uniform(0, 6.28)))
        for _ in range(int(rng.integers(5, 8))):                 # llamas que corren por encima de las plumas
            q = PIN[int(rng.integers(len(PIN)))]
            frente.append(dict(f0=f0 + int(rng.integers(0, 3)), p=q, n=np.array([0, -1.]), L=rng.uniform(45, 85) * ESCALA, W=rng.uniform(6, 10) * ESCALA, fase=rng.uniform(0, 6.28)))
    brasas = []
    for f0 in GOLPES:
        for _ in range(int(rng.integers(18, 26) * (1.5 if infernal else 1))):
            i = punto(True); brasas.append((f0 + int(rng.integers(0, 4)), P[i] + nrm[i] * rng.uniform(4, 18) * ESCALA, rng.uniform(-14, 14), rng.uniform(25, 45) * ESCALA, rng.uniform(.6, 1.4)))
    # entre golpes las alas siguen ardiendo: muchas lengüitas por toda la orilla y algunas sobre las plumas
    licks = [(f, int(rng.integers(len(P))), rng.uniform(0, 6.28), rng.uniform(16, 38)) for f in range(N) for _ in range(7) if rng.random() < .8]
    licks_in = [(f, int(rng.integers(len(PIN))), rng.uniform(0, 6.28)) for f in range(N) for _ in range(4) if rng.random() < .7]
    vida_f = np.zeros(N)
    for f0 in GOLPES:
        for d_, v in enumerate(VIDA): vida_f[(f0 + d_) % N] = max(vida_f[(f0 + d_) % N], v)

    def color(capa, f, atras_):
        g = cv2.resize(cv2.GaussianBlur(capa[0], (0, 0), 6 * SS), (w, h), interpolation=cv2.INTER_AREA)
        m = cv2.resize(cv2.GaussianBlur(capa[1], (0, 0), 1.5 * SS), (w, h), interpolation=cv2.INTER_AREA)
        c = cv2.resize(cv2.GaussianBlur(capa[2], (0, 0), 1.1 * SS), (w, h), interpolation=cv2.INTER_AREA)
        tex = np.tile(NZ, (int(np.ceil(h / nzh)) + 1, int(np.ceil(w / nzw)) + 1))
        tex = np.roll(tex, -int(f * nzh / N * 2), 0)[:h, :w]
        veta = .6 + .6 * tex
        sm = lambda x, a, b_: np.clip((x - a) / (b_ - a), 0, 1) ** 1.2
        glow = np.clip(g * 1.9, 0, 1); mid = sm(m * veta, .12, .62); core = sm(c * (.65 + .6 * tex), .18, .75)
        if atras_:
            halo = np.exp(-Dout / (6 * ESCALA)) * (.35 + .55 * vida_f[f]) * (1 - b)
            glow = np.maximum(glow, halo)
        G_, B_, C_ = (np.array(pal[k], np.float32)[None, None] for k in ('glow', 'body', 'core'))
        rgb = G_ * glow[..., None] * (1 - mid[..., None]) + B_ * mid[..., None]
        rgb = rgb * (1 - core[..., None]) + C_ * core[..., None]
        al = np.clip(np.maximum.reduce([glow * .8, mid, core]), 0, 1)
        rgbn = np.where(al[..., None] > 1e-3, np.clip(rgb / np.maximum(al[..., None], 1e-3), 0, 255), 0)
        return rgbn, al

    def tira(eventos, atras_):
        T = np.zeros((h, w * N, 4), np.float32)
        for f in range(N):
            capa = [np.zeros((h * SS, w * SS), np.float32) for _ in range(3)]
            for ev in eventos:
                k = (f - ev['f0']) % N
                if k >= len(VIDA): continue
                v = VIDA[k]; L = ev['L'] * LARGO[k]
                poner(capa[0], lengua(ev['p'], ev['n'], L * 1.08, ev['W'] * 1.9, ev['fase'], k), v * (1 if atras_ else .6))
                poner(capa[1], lengua(ev['p'], ev['n'], L, ev['W'], ev['fase'], k), v)
                poner(capa[2], lengua(ev['p'], ev['n'], L * .5, ev['W'] * .45, ev['fase'], k), v * (1 if k < 7 else .5))
            if atras_:
                for (fl, i, fa, ll) in licks:
                    if fl == f:
                        L = ll * ESCALA; v = .6 + .35 * vida_f[f]
                        poner(capa[0], lengua(P[i], nrm[i], L * 1.1, 6.5 * ESCALA, fa, 0), v * .8)
                        poner(capa[1], lengua(P[i], nrm[i], L, 4.2 * ESCALA, fa, 0), v)
                        poner(capa[2], lengua(P[i], nrm[i], L * .45, 1.9 * ESCALA, fa, 0), v * .7)
            else:
                for (fl, i, fa) in licks_in:
                    if fl == f:
                        L = rng.uniform(18, 32) * ESCALA; v = .45 + .35 * vida_f[f]
                        poner(capa[1], lengua(PIN[i], (0, -1), L, 4 * ESCALA, fa, 0), v)
                        poner(capa[2], lengua(PIN[i], (0, -1), L * .45, 1.8 * ESCALA, fa, 0), v * .7)
            rgb, al = color(capa, f, atras_)
            if atras_:
                for (fb, p0, dx, vy, sz) in brasas:
                    k = (f - fb) % N
                    if k > 9: continue
                    x = p0[0] + dx * k * .35 * ESCALA + math.sin(k * 1.3 + dx) * 3; y = p0[1] - vy * k * .32
                    if not (2 <= x < w - 2 and 2 <= y < h - 2): continue
                    a = max(0, 1 - k / 10) * .95
                    al_tmp = np.zeros((h, w), np.float32)
                    cv2.circle(al_tmp, (int(x), int(y)), max(1, int(round(sz * 1.3 * ESCALA))), a, -1, cv2.LINE_AA)
                    al_tmp = cv2.GaussianBlur(al_tmp, (0, 0), .8)
                    rgb = rgb * (1 - al_tmp[..., None]) + np.array(pal['brasa'], np.float32)[None, None] * al_tmp[..., None]
                    al = np.maximum(al, al_tmp)
            else:   # las plumas se encienden del color del fuego con cada golpe
                luz = (.05 + .12 * vida_f[f]) * cv2.GaussianBlur(b.astype(np.float32), (0, 0), 3)
                rgb = np.where(al[..., None] > 1e-3, rgb, 0) * al[..., None] + np.array(pal['body'], np.float32)[None, None] * luz[..., None] * (1 - al[..., None])
                al = np.clip(al + luz * (1 - al), 0, 1)
                rgb = np.where(al[..., None] > 1e-3, rgb / np.maximum(al[..., None], 1e-3), 0)
            T[:, f * w:(f + 1) * w, :3] = rgb; T[:, f * w:(f + 1) * w, 3] = al * 255
        return T

    for sufijo, ev, atras_ in (('_alas', atras, True), ('_alas_frente', frente, False)):
        T = tira(ev, atras_)
        yy_, xx_ = np.mgrid[0:h, 0:w]; orilla = np.clip(np.minimum.reduce([yy_, h - 1 - yy_, xx_, w - 1 - xx_]) / 12, 0, 1)
        T[..., 3] *= np.tile(orilla, (1, N))
        if not atras_:   # delante: solo sobre las alas, nunca sobre el escudo, las banderas ni los tacos
            msk = cv2.GaussianBlur(cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 2)
            msk *= 1 - np.clip(cv2.GaussianBlur(cv2.dilate((e_ > .3).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 2) * 1.3, 0, 1)
            T[..., 3] *= np.tile(msk, (1, N)) * .9
        out = D + f'clan_fx_{nombre}{sufijo}.webp'
        Image.fromarray(np.clip(T, 0, 255).astype(np.uint8), 'RGBA').save(out, quality=82, method=6)
        print(out, os.path.getsize(out) // 1024, 'KB')
    # filo de luz de las alas (cuadro completo, misma medida que las tiras pero a tamaño grande)
    Sb = (S > .5).astype(np.uint8); K = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    fuera = 1 - (E > .3).astype(np.float32)
    rim = cv2.GaussianBlur((cv2.dilate(Sb, K(5)) - cv2.erode(Sb, K(5))).astype(np.float32), (0, 0), 1.2) * fuera
    glow = cv2.GaussianBlur((cv2.dilate(Sb, K(9)) - Sb).astype(np.float32), (0, 0), 6) * 1.4 * fuera
    a = np.clip(np.maximum(rim * .45, glow * .8), 0, 1); col = np.zeros(a.shape + (3,), np.float32); col[:] = pal['body']; col[rim > .5] = pal['core']
    Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA').resize((int(Wf * .75), int(Hf * .75)), Image.LANCZOS).save(D + f'clan_fx_{nombre}_alas_borde.webp', quality=88, method=6)

def respaldo(nombre):
    """imagen que sale mientras el juego pinta el escudo del clan: las alas y el escudo de siempre"""
    a = Image.open(D + f'clan_alas_{nombre}.webp').convert('RGBA'); a.alpha_composite(Image.open(D + 'clan_escudo.webp').convert('RGBA'), (OFF, 0))
    a.save(D + f'clan_escudo_alas_{nombre}.webp', quality=86, method=6)

if __name__ == '__main__':
    args = sys.argv[1:]
    solo_alas = '--solo-alas' in args; args = [a for a in args if a != '--solo-alas']
    for nm in (args or ['plata', 'diamante', 'platino', 'fuego']):
        if solo_alas: pintar_alas(nm)
        else: hacer(nm)
        respaldo(nm)
