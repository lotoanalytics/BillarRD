#!/usr/bin/env python3
"""Efectos de llamas del escudo del clan (13 dic 2026), hechos como el de «Relámpagos» (que al dueño le gustó):
las llamas BROTAN en golpes, más o menos uno por segundo, con pausas; por detrás del escudo y por delante.
Cada brote sube rápido, se mece, baja y se apaga en humo y brasas. Entre brotes queda la orilla encendida y alguna lengüita.

Uso: python3 herramientas/clan/escudo_brotes.py [plata|diamante|platino|fuego ...]
  plata    = Llama plateada
  diamante = Llama morada      (el nombre de archivo sigue siendo «diamante» para no tocar el servidor)
  platino  = Llama azul        (igual: archivo «platino»)
  fuego    = Fuego infernal (rojo, naranja y amarillo)
Escribe en web/jugar/img/: clan_fx_<e>.webp (detrás), clan_fx_<e>_frente.webp (delante) y clan_fx_<e>_borde.webp (filo).
Mismo cuadro, margen y ritmo que escudo_rayos.py: 40 cuadros de 120 ms (4.8 s), 5 golpes.
"""
import math, sys, os, numpy as np, cv2
from PIL import Image
import importlib.util
spec = importlib.util.spec_from_file_location('ll', os.path.join(os.path.dirname(__file__), 'escudo_llamas.py'))
ll = importlib.util.module_from_spec(spec); spec.loader.exec_module(ll)
D, W0, H0, MI, MA, MB, ESC = ll.D, ll.W0, ll.H0, ll.M_IZQ, ll.M_ARR, ll.M_ABA, ll.ESC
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
SS = 2
N = 40
GOLPES = [0, 8, 17, 24, 33]
VIDA = [.75, 1.0, .95, .85, .7, .52, .36, .22, .12, .05]      # brillo de un brote en cada cuadro (120 ms): sube, se sostiene y se apaga
LARGO = [.55, .95, 1.05, 1.08, 1.05, .98, .88, .75, .6, .45]   # el brote crece rápido y se va encogiendo
ESCALA = ESC / .62

# colores: (resplandor, cuerpo, centro, punta) RGB 0-255 y fuerza del humo
PALETA = {
    'plata':    dict(glow=(120, 140, 175), body=(205, 218, 236), core=(255, 255, 255), tip=(150, 165, 195), brasa=(230, 238, 255)),
    'diamante': dict(glow=(110, 30, 190),  body=(190, 90, 255),  core=(255, 225, 255), tip=(120, 40, 200), brasa=(240, 170, 255)),
    'platino':  dict(glow=(20, 70, 220),   body=(60, 170, 255),  core=(225, 248, 255), tip=(30, 80, 210),  brasa=(150, 220, 255)),
    'fuego':    dict(glow=(175, 12, 0),    body=(255, 96, 0),    core=(255, 214, 70),  tip=(210, 30, 0),   brasa=(255, 190, 60)),
}

def ruido(seed, n=64, oct_=4):
    """ruido suave que se repite (para la textura dentro de las llamas)"""
    r = np.random.default_rng(seed); acc = np.zeros((n * 8, n * 8), np.float32); amp = 1; tot = 0
    for o in range(oct_):
        k = 4 * 2 ** o; g = r.random((k, k)).astype(np.float32)
        g = np.tile(g, (3, 3)); g = cv2.resize(g, (n * 8 * 3, n * 8 * 3), interpolation=cv2.INTER_CUBIC)[n * 8:n * 16, n * 8:n * 16]
        acc += g * amp; tot += amp; amp *= .55
    acc /= tot; return (acc - acc.min()) / (acc.max() - acc.min() + 1e-6)

def lengua(p, n, L, W, fase, t_vida, rng_f):
    """polígono de una lengua de fuego que sale de p hacia afuera (n) y se dobla hacia arriba, meciéndose"""
    pts = [np.array(p, np.float32)]; d = np.array(n, np.float32); up = np.array([0, -1], np.float32)
    M = 22; izq = []; der = []
    for k in range(M + 1):
        t = k / M
        dd = d * (1 - .85 * t) + up * (1.35 * t + .25)       # el fuego sube
        dd /= np.linalg.norm(dd) + 1e-6
        if k: pts.append(pts[-1] + dd * (L / M))
        q = pts[-1]
        perp = np.array([-dd[1], dd[0]])
        sway = math.sin(t * 5.2 + fase + t_vida * 2.1) * 9 * ESCALA * t ** 1.3 + math.sin(t * 11 + fase * 1.7 + t_vida * 3.3) * 3 * ESCALA * t
        ancho = W * (1 - t) ** .75 * (1 + .18 * math.sin(t * 9 + fase * 2.3 + t_vida * 4))
        c = q + perp * sway
        izq.append(c + perp * ancho); der.append(c - perp * ancho)
    return np.array(izq + der[::-1], np.float32)

def poner(capa, poly, val):
    tmp = np.zeros_like(capa); cv2.fillPoly(tmp, [(poly * SS).astype(np.int32)], float(val), cv2.LINE_AA)
    np.maximum(capa, tmp, out=capa)

def hacer(nombre):
    pal = PALETA[nombre]; rng = np.random.default_rng({'plata': 11, 'diamante': 22, 'platino': 33, 'fuego': 44}[nombre])
    infernal = nombre == 'fuego'
    NZ = ruido(7 + len(nombre)); nzh, nzw = NZ.shape
    # ---- los brotes: en cada golpe, un racimo de lenguas que salen de la orilla (más por arriba y por los lados)
    def punto(arriba=False):
        while True:
            i = int(rng.integers(len(P)))
            if nrm[i][1] < .7 and (not arriba or nrm[i][1] < -.15 or rng.random() < .45): return i
    atras = []; frente = []
    for gi, f0 in enumerate(GOLPES):
        for _ in range(int(rng.integers(3, 5))):                      # 3 o 4 racimos por golpe
            i = punto(True); base = P[i]; n = nrm[i]
            Lr = rng.uniform(95, 165) * ESCALA * (1.25 if infernal else 1)
            for j in range(int(rng.integers(5, 9))):                   # cada racimo: varias lenguas finas juntas, una más alta
                k = (i + int(rng.integers(-10, 11))) % len(P)
                atras.append(dict(f0=f0, p=P[k], n=nrm[k], L=Lr * (1 if j == 0 else rng.uniform(.35, .85)),
                                  W=rng.uniform(6, 10) * ESCALA * (1 if j == 0 else rng.uniform(.55, .85)), fase=rng.uniform(0, 6.28)))
        if gi % 2 == 0 or gi == 3:                                     # en 3 de 5 golpes, lenguas que suben por delante del escudo
            for _ in range(int(rng.integers(2, 4))):
                i = punto(); base = P[i]
                # desde la orilla de abajo/lados hacia arriba, por encima de la cara del escudo
                n_in = -nrm[i] * .5 + np.array([0, -1]) * .9; n_in /= np.linalg.norm(n_in)
                frente.append(dict(f0=f0, p=base, n=n_in, L=rng.uniform(70, 120) * ESCALA, W=rng.uniform(7, 11) * ESCALA, fase=rng.uniform(0, 6.28)))
    brasas = []                                                        # brasas que salen de cada golpe y suben
    for f0 in GOLPES:
        for _ in range(int(rng.integers(14, 22) * (1.6 if infernal else 1))):
            i = punto(True); brasas.append((f0 + int(rng.integers(0, 4)), P[i] + nrm[i] * rng.uniform(4, 20) * ESCALA, rng.uniform(-14, 14), rng.uniform(25, 45) * ESCALA, rng.uniform(.6, 1.4)))
    licks = [(f, int(rng.integers(len(P))), rng.uniform(0, 6.28)) for f in range(N) for _ in range(2) if rng.random() < .55]   # lengüitas entre golpes
    vida_f = np.zeros(N)
    for f0 in GOLPES:
        for d_, v in enumerate(VIDA): vida_f[(f0 + d_) % N] = max(vida_f[(f0 + d_) % N], v)

    def color(capa, f, atras_):
        g = cv2.resize(cv2.GaussianBlur(capa[0], (0, 0), 7 * SS), (w, h), interpolation=cv2.INTER_AREA)
        m = cv2.resize(cv2.GaussianBlur(capa[1], (0, 0), 1.6 * SS), (w, h), interpolation=cv2.INTER_AREA)
        c = cv2.resize(cv2.GaussianBlur(capa[2], (0, 0), 1.2 * SS), (w, h), interpolation=cv2.INTER_AREA)
        # textura que sube dentro de la llama (vetas que corren hacia arriba)
        tex = np.tile(NZ, (int(np.ceil(h / nzh)) + 1, int(np.ceil(w / nzw)) + 1))
        tex = np.roll(tex, -int(f * nzh / N * 2), 0)[:h, :w]
        veta = .6 + .6 * tex
        sm = lambda x, a, b_: np.clip((x - a) / (b_ - a), 0, 1) ** 1.2
        glow = np.clip(g * 1.9, 0, 1); mid = sm(m * veta, .12, .62); core = sm(c * (.65 + .6 * tex), .18, .75)   # bordes recortados por la textura: puntas sueltas
        if atras_:   # la orilla siempre encendida, más fuerte con cada brote
            halo = np.exp(-Dout / (7 * ESCALA)) * (.22 + .65 * vida_f[f]) * (1 - b)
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
            for e in eventos:
                k = (f - e['f0']) % N
                if k >= len(VIDA): continue
                v = VIDA[k]; L = e['L'] * LARGO[k]
                pol = lengua(e['p'], e['n'], L, e['W'], e['fase'], k, rng)
                poner(capa[0], lengua(e['p'], e['n'], L * 1.08, e['W'] * 1.9, e['fase'], k, rng), v)
                poner(capa[1], pol, v)
                poner(capa[2], lengua(e['p'], e['n'], L * .5, e['W'] * .45, e['fase'], k, rng), v * (1 if k < 7 else .5))
            if atras_:
                for (fl, i, fa) in licks:
                    if fl == f:
                        L = rng.uniform(16, 34) * ESCALA; v = .55 + .4 * vida_f[f]
                        poner(capa[0], lengua(P[i], nrm[i], L * 1.1, 7 * ESCALA, fa, 0, rng), v * .8)
                        poner(capa[1], lengua(P[i], nrm[i], L, 4.5 * ESCALA, fa, 0, rng), v)
                        poner(capa[2], lengua(P[i], nrm[i], L * .45, 2 * ESCALA, fa, 0, rng), v * .7)
            rgb, al = color(capa, f, atras_)
            if atras_:   # brasas
                for (fb, p0, dx, vy, sz) in brasas:
                    k = (f - fb) % N
                    if k > 9: continue
                    x = p0[0] + dx * k * .35 * ESCALA + math.sin(k * 1.3 + dx) * 3; y = p0[1] - vy * k * .32
                    if not (2 <= x < w - 2 and 2 <= y < h - 2): continue
                    a = max(0, 1 - k / 10) * .95
                    cv2.circle(al_tmp := np.zeros((h, w), np.float32), (int(x), int(y)), max(1, int(round(sz * 1.3 * ESCALA))), a, -1, cv2.LINE_AA)
                    al_tmp = cv2.GaussianBlur(al_tmp, (0, 0), .8)
                    rgb = rgb * (1 - al_tmp[..., None]) + np.array(pal['brasa'], np.float32)[None, None] * al_tmp[..., None]
                    al = np.maximum(al, al_tmp)
            else:        # el escudo se ilumina del color del fuego con cada brote
                luz = .16 * vida_f[f] * cv2.GaussianBlur(b.astype(np.float32), (0, 0), 3)
                rgb = np.where(al[..., None] > 1e-3, rgb, 0) * al[..., None] + np.array(pal['body'], np.float32)[None, None] * luz[..., None] * (1 - al[..., None])
                al = np.clip(al + luz * (1 - al), 0, 1)
                rgb = np.where(al[..., None] > 1e-3, rgb / np.maximum(al[..., None], 1e-3), 0)
            T[:, f * w:(f + 1) * w, :3] = rgb; T[:, f * w:(f + 1) * w, 3] = al * 255
        return T

    for sufijo, ev, atras_ in (('', atras, True), ('_frente', frente, False)):
        T = tira(ev, atras_)
        yy_, xx_ = np.mgrid[0:h, 0:w]; orilla = np.clip(np.minimum.reduce([yy_, h - 1 - yy_, xx_, w - 1 - xx_]) / 14, 0, 1)
        T[..., 3] *= np.tile(orilla, (1, N))
        if not atras_:   # delante: solo sobre el escudo y un poco de su orilla
            msk = cv2.dilate(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))).astype(np.float32)
            T[..., 3] *= np.tile(cv2.GaussianBlur(msk, (0, 0), 3), (1, N)) * .85
        out = D + f'clan_fx_{nombre}{sufijo}.webp'
        Image.fromarray(np.clip(T, 0, 255).astype(np.uint8), 'RGBA').save(out, quality=82, method=6)
        print(out, os.path.getsize(out) // 1024, 'KB')
    # filo de luz en la orilla
    Sb = (S > .5).astype(np.uint8); E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    rim = cv2.GaussianBlur((cv2.dilate(Sb, E(5)) - cv2.erode(Sb, E(7))).astype(np.float32), (0, 0), 1.2)
    glow = cv2.GaussianBlur((cv2.dilate(Sb, E(3)) - cv2.erode(Sb, E(3))).astype(np.float32), (0, 0), 4) * 1.2
    a = np.clip(np.maximum(rim, glow), 0, 1); col = np.zeros(a.shape + (3,), np.float32); col[:] = pal['body']; col[rim > .5] = pal['core']
    Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), 'RGBA').save(D + f'clan_fx_{nombre}_borde.webp', quality=88, method=6)

if __name__ == '__main__':
    for nm in (sys.argv[1:] or ['plata', 'diamante', 'platino', 'fuego']): hacer(nm)
