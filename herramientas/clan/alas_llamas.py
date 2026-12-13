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
M_IZQ, M_ARR, M_ABA = 40, 70, 30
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

def lengua2(p, n, L, W, fase, ang, k1, k2):
    """lengua que se mece en una vuelta cerrada (ang = 2π·cuadro/N): el último cuadro empalma con el primero"""
    pts = [np.array(p, np.float32)]; d = np.array(n, np.float32); up = np.array([0, -1], np.float32)
    M = 18; izq = []; der = []
    for k in range(M + 1):
        t = k / M
        dd = d * (1 - .8 * t) + up * (1.3 * t + .3); dd /= np.linalg.norm(dd) + 1e-6
        if k: pts.append(pts[-1] + dd * (L / M))
        q = pts[-1]; perp = np.array([-dd[1], dd[0]])
        sway = (math.sin(t * 4.5 + fase + ang * k1) * 4 * t ** 1.3 + math.sin(t * 9 + fase * 1.7 + ang * k2) * 1.5 * t) * ESCALA
        ancho = W * (1 - t) ** .8 * (1 + .12 * math.sin(t * 8 + fase * 2.3 + ang * k2))
        c = q + perp * sway; izq.append(c + perp * ancho); der.append(c - perp * ancho)
    return np.array(izq + der[::-1], np.float32)

def poner(capa, poly, val):
    tmp = np.zeros_like(capa); cv2.fillPoly(tmp, [(poly * SS).astype(np.int32)], float(val), cv2.LINE_AA)
    np.maximum(capa, tmp, out=capa)

def hacer(nombre):
    """fuego encendido fijo (13 dic 2026, 2.ª versión): sin golpes ni parpadeo; lenguas cortas y parejas por toda la orilla
    de afuera de las alas y llamitas por encima de las plumas, todas meciéndose en una vuelta de 40 cuadros que empalma"""
    pintar_alas(nombre)
    pal = PAL[nombre]; rng = np.random.default_rng({'plata': 11, 'diamante': 22, 'platino': 33, 'fuego': 44}[nombre])
    NZ = ruido(7 + len(nombre)); nzh, nzw = NZ.shape
    # orilla: una lengua cada tantos px, parejas (solo donde la orilla mira hacia afuera o arriba)
    paso = max(3, int(9 * ESC / .52))
    orilla = [i for i in range(0, len(P), paso) if nrm[i][1] < .55]
    def largo(i):   # más cortas arriba (para que no se salgan del cuadro), un poco más largas por los lados
        y = P[i][1] / h; return (24 + 14 * min(1, max(0, (y - .25) / .4))) * ESCALA
    borde = [dict(p=P[i], n=nrm[i], L=largo(i) * rng.uniform(.8, 1.15), W=rng.uniform(4.2, 5.6) * ESCALA, fase=rng.uniform(0, 6.28),
                  k1=int(rng.integers(1, 3)), k2=int(rng.integers(2, 4)), a=rng.uniform(.25, .4)) for i in orilla]
    # encima de las plumas: llamitas repartidas parejo (una malla con un poco de movimiento)
    sel = []; ocup = np.zeros((h, w), bool); r = int(14 * ESC / .52)
    for q in PIN[rng.permutation(len(PIN))]:
        x, y = int(q[0]), int(q[1])
        if not ocup[y, x]:
            sel.append(q); ocup[max(0, y - r):y + r, max(0, x - r):x + r] = True
    encima = [dict(p=q, n=np.array([0, -1.]), L=rng.uniform(14, 22) * ESCALA, W=rng.uniform(3.5, 5) * ESCALA, fase=rng.uniform(0, 6.28),
                   k1=int(rng.integers(1, 3)), k2=int(rng.integers(2, 4)), a=rng.uniform(.2, .35)) for q in sel]
    chispas = [(int(rng.integers(len(orilla))), rng.uniform(0, 1), rng.uniform(-8, 8), rng.uniform(.7, 1.2)) for _ in range(14)]

    def color(capa, f, atras_):
        g = cv2.resize(cv2.GaussianBlur(capa[0], (0, 0), 5 * SS), (w, h), interpolation=cv2.INTER_AREA)
        m = cv2.resize(cv2.GaussianBlur(capa[1], (0, 0), 1.3 * SS), (w, h), interpolation=cv2.INTER_AREA)
        c = cv2.resize(cv2.GaussianBlur(capa[2], (0, 0), 1.0 * SS), (w, h), interpolation=cv2.INTER_AREA)
        tex = np.tile(NZ, (int(np.ceil(h / nzh)) + 1, int(np.ceil(w / nzw)) + 1))
        tex = np.roll(tex, -int(f * nzh / N * 3), 0)[:h, :w]
        sm = lambda x, a, b_: np.clip((x - a) / (b_ - a), 0, 1) ** 1.1
        glow = np.clip(g * 1.6, 0, 1); mid = sm(m * (.7 + .5 * tex), .12, .6); core = sm(c * (.7 + .5 * tex), .16, .7)
        if atras_:   # resplandor fijo pegado a la orilla
            glow = np.maximum(glow, np.exp(-Dout / (5 * ESCALA)) * .55 * (1 - b))
        G_, B_, C_ = (np.array(pal[k], np.float32)[None, None] for k in ('glow', 'body', 'core'))
        rgb = G_ * glow[..., None] * (1 - mid[..., None]) + B_ * mid[..., None]
        rgb = rgb * (1 - core[..., None]) + C_ * core[..., None]
        al = np.clip(np.maximum.reduce([glow * .75, mid, core]), 0, 1)
        return np.where(al[..., None] > 1e-3, np.clip(rgb / np.maximum(al[..., None], 1e-3), 0, 255), 0), al

    def tira(eventos, atras_):
        T = np.zeros((h, w * N, 4), np.float32)
        for f in range(N):
            ang = 2 * math.pi * f / N
            capa = [np.zeros((h * SS, w * SS), np.float32) for _ in range(3)]
            for ev in eventos:
                L = ev['L'] * (1 + ev['a'] * math.sin(ang * ev['k1'] + ev['fase']))   # la llama crece y baja suave, nunca se apaga
                arg = (ev['p'], ev['n'])
                poner(capa[0], lengua2(*arg, L * 1.1, ev['W'] * 1.8, ev['fase'], ang, ev['k1'], ev['k2']), .8 if atras_ else .4)
                poner(capa[1], lengua2(*arg, L, ev['W'], ev['fase'], ang, ev['k1'], ev['k2']), 1 if atras_ else .7)
                poner(capa[2], lengua2(*arg, L * .5, ev['W'] * .45, ev['fase'], ang, ev['k1'], ev['k2']), .9 if atras_ else .6)
            rgb, al = color(capa, f, atras_)
            if atras_:   # unas pocas chispas que suben despacio, en vuelta
                for (i, t0, dx, sz) in chispas:
                    t = (f / N + t0) % 1; p0 = P[orilla[i]]
                    x = p0[0] + dx * t * ESCALA + math.sin(t * 9 + dx) * 2; y = p0[1] - (8 + 45 * t) * ESCALA
                    if not (2 <= x < w - 2 and 2 <= y < h - 2): continue
                    a = math.sin(math.pi * t) * .85
                    tmp = np.zeros((h, w), np.float32); cv2.circle(tmp, (int(x), int(y)), max(1, int(round(sz * 1.2 * ESCALA))), a, -1, cv2.LINE_AA)
                    tmp = cv2.GaussianBlur(tmp, (0, 0), .7)
                    rgb = rgb * (1 - tmp[..., None]) + np.array(pal['brasa'], np.float32)[None, None] * tmp[..., None]; al = np.maximum(al, tmp)
            else:        # las plumas con un brillo fijo del color del fuego
                luz = .09 * cv2.GaussianBlur(b.astype(np.float32), (0, 0), 3)
                rgb = np.where(al[..., None] > 1e-3, rgb, 0) * al[..., None] + np.array(pal['body'], np.float32)[None, None] * luz[..., None] * (1 - al[..., None])
                al = np.clip(al + luz * (1 - al), 0, 1)
                rgb = np.where(al[..., None] > 1e-3, rgb / np.maximum(al[..., None], 1e-3), 0)
            T[:, f * w:(f + 1) * w, :3] = rgb; T[:, f * w:(f + 1) * w, 3] = al * 255
        return T

    for sufijo, ev, atras_ in (('_alas', borde, True), ('_alas_frente', encima, False)):
        T = tira(ev, atras_)
        yy_, xx_ = np.mgrid[0:h, 0:w]; orl = np.clip(np.minimum.reduce([yy_, h - 1 - yy_, xx_, w - 1 - xx_]) / 10, 0, 1)
        T[..., 3] *= np.tile(orl, (1, N))
        if not atras_:   # delante: solo sobre las alas, nunca sobre el escudo, las banderas ni los tacos
            msk = cv2.GaussianBlur(cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 2)
            msk *= 1 - np.clip(cv2.GaussianBlur(cv2.dilate((e_ > .3).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 2) * 1.3, 0, 1)
            T[..., 3] *= np.tile(msk, (1, N)) * .85
        out = D + f'clan_fx_{nombre}{sufijo}.webp'
        Image.fromarray(np.clip(T, 0, 255).astype(np.uint8), 'RGBA').save(out, quality=82, method=6)
        print(out, os.path.getsize(out) // 1024, 'KB')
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
