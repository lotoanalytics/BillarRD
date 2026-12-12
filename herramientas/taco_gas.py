#!/usr/bin/env python3
"""Humo (gas) que le da la vuelta a un taco, con corazones, que corre del mango a la punta.

Uso: python3 herramientas/taco_gas.py base.webp N salida_prefijo [cuadros] [vista.png]
  base.webp  la tira quieta del taco (2048 x 256, punta a la izquierda), por ejemplo img/taco_t25_r.webp
  N          cuántos cuadros (16 por defecto)
  salida     prefijo de los cuadros: escribe <prefijo>0.webp … <prefijo>(N-1).webp

Cómo funciona (11 dic 2026, Taco Cupido):
- El taco queda quieto (sin parpadeo): el movimiento lo pone solo el humo.
- El humo es una espiral que da la vuelta al palo: y = centro + A·sen(k·x + fase), con la profundidad
  z = cos(k·x + fase). La parte de atrás (z < 0) se pinta DEBAJO del taco y la de adelante ENCIMA,
  así se ve que lo rodea. La fase avanza una vuelta entera en los N cuadros, así la espiral corre
  hacia la punta (izquierda) y los cuadros empalman sin salto.
- La textura del humo (más gordo o más fino, más o menos espeso) viaja con la espiral (ruido hecho
  con senos de vueltas enteras, para que también empalme).
- Corazones rojos montados en la espiral; van más grandes y claros adelante, chicos y oscuros atrás.
"""
import sys, math
import numpy as np, cv2
from PIL import Image

base = np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32) / 255
N = int(sys.argv[2]) if len(sys.argv) > 2 else 16
pref = sys.argv[3] if len(sys.argv) > 3 else '/tmp/gas_f'
vista = sys.argv[4] if len(sys.argv) > 4 else None
H, W = base.shape[:2]
CY = 127.0                     # centro del palo en la tira
X0, X1 = 150, 1880             # punta y final del taco
VUELTAS = 3.5
k = 2 * math.pi * VUELTAS / (X1 - X0)
lam = 2 * math.pi / k

xs = np.arange(W, dtype=np.float32)
ys = np.arange(H, dtype=np.float32)[:, None]
def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
taper = ss(X0 + 60, X0 + 260, xs) * ss(X1 + 10, X1 - 170, xs)        # se apaga en la punta y en el mango
A = 38 + 12 * (xs - X0) / (X1 - X0)                                  # la vuelta es más ancha hacia el mango

# colores del humo (rosado puro): orilla, cuerpo, centro
C_ORI = np.array([0.95, 0.15, 0.58]); C_CUE = np.array([1.00, 0.35, 0.74]); C_CEN = np.array([1.00, 0.86, 0.95])

def corazon(t):
    """corazón rojo con brillo, de t x t, RGBA float"""
    s = 4; n = t * s
    u = (np.arange(n) + .5) / n * 2.6 - 1.3
    X, Y = np.meshgrid(u, -u * 1.0 + 0.15)
    f = (X ** 2 + Y ** 2 - 1) ** 3 - X ** 2 * Y ** 3
    m = (f <= 0).astype(np.float32)
    m = cv2.resize(m, (t, t), interpolation=cv2.INTER_AREA)
    yy, xx = np.mgrid[0:t, 0:t] / t
    luz = np.clip(1 - np.hypot(xx - .33, yy - .3) * 2.2, 0, 1)
    col = np.stack([0.80 + .2 * luz, 0.02 + .55 * luz ** 2, 0.10 + .5 * luz ** 2], -1)
    sombra = np.clip((yy - .45) * 1.2, 0, .45)[..., None]
    col = col * (1 - sombra)
    return np.dstack([col, m])
HEART = {}
def heart(t):
    t = max(8, int(round(t)))
    if t not in HEART: HEART[t] = corazon(t)
    return HEART[t]

def pegar(capa, spr, cx, cy, a=1.0):
    t = spr.shape[0]; x0 = int(round(cx - t / 2)); y0 = int(round(cy - t / 2))
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + t), min(H, y0 + t)
    if xa >= xb or ya >= yb: return
    s = spr[ya - y0:yb - y0, xa - x0:xb - x0]; al = s[..., 3:4] * a
    d = capa[ya:yb, xa:xb]
    d[..., :3] = s[..., :3] * al + d[..., :3] * (1 - al)
    d[..., 3:4] = al + d[..., 3:4] * (1 - al)

def over(top, bot):
    a = top[..., 3:4]; o = bot.copy()
    o[..., :3] = top[..., :3] * a + bot[..., :3] * bot[..., 3:4] * (1 - a)
    o[..., 3:4] = a + bot[..., 3:4] * (1 - a)
    o[..., :3] = np.where(o[..., 3:4] > 1e-4, o[..., :3] / np.maximum(o[..., 3:4], 1e-4), 0)
    return o

rng = np.random.default_rng(7)
ONDAS = [(int(a), rng.uniform(0, 6.28), rng.uniform(.25, 1.0), rng.uniform(-.06, .06)) for a in rng.integers(2, 9, 7)]
NCOR = 5                                         # corazones por vuelta
for f in range(N):
    fase = 2 * math.pi * f / N
    s = k * xs + fase                           # ángulo de la espiral en cada columna
    yc = CY + A * np.sin(s)
    z = np.cos(s)                                # +1 adelante, −1 atrás
    # textura que viaja con la espiral
    n1 = sum(w * np.sin(a * s + p) for a, p, w, _ in ONDAS) / sum(w for *_, w, _ in ONDAS)
    n2 = sum(w * np.sin((a + 3) * s * .5 * 2 + p * 1.7) for a, p, w, _ in ONDAS[:4]) / 2.2
    ancho = 17 * (1 + .40 * n1) * (0.85 + .3 * np.abs(np.sin(s)))  # se ve más ancho cuando se pone de canto
    d = ys - (yc + 4 * n2)
    dens = np.exp(-(d / ancho) ** 2) * taper * (0.72 + .28 * n1)
    bruma = np.exp(-(d / (ancho * 2.4)) ** 2) * taper * .5             # humo suave alrededor
    hilo = np.exp(-((ys - yc - 9 * np.sin(2 * s + 1.3)) / 3.2) ** 2) * taper * .55 * (.5 + .5 * np.sin(3 * s))  # hilito que se enrosca
    D = np.clip(dens + bruma * (1 - dens) + hilo * .5, 0, 1)
    t1 = np.clip(dens * 1.25, 0, 1)[..., None]
    col = C_ORI * (1 - t1) + C_CUE * t1
    t2 = np.clip((dens - .55) / .45, 0, 1)[..., None] ** 1.5
    col = col * (1 - t2) + C_CEN * t2
    gas = np.dstack([col, np.clip(D * 1.15, 0, 1)])
    # resplandor del humo (la luz que suelta)
    gl = cv2.GaussianBlur(gas[..., 3], (0, 0), 12) * .85
    glow = np.dstack([np.broadcast_to(C_CUE, (H, W, 3)), gl])
    gas = over(gas, glow)
    borde = (ss(2, 34, ys) * ss(H - 2, H - 34, ys))[..., None]   # nada llega a la orilla de la tira (si no, sale cortado recto)
    gas[..., 3:4] *= borde
    wf = ss(-0.18, 0.18, z)[None, :, None]
    frente = gas.copy(); frente[..., 3:4] *= wf
    atras = gas.copy(); atras[..., 3:4] *= (1 - wf) * .85
    # corazones
    capF = np.zeros((H, W, 4), np.float32); capB = np.zeros((H, W, 4), np.float32)
    salto = lam / NCOR
    M = int(math.ceil((X1 - X0) / salto)) + 1
    xh = [X0 - salto + ((j * salto - lam * f / N) % (M * salto)) for j in range(M)]
    for x in xh:
        if x < X0 + 120 or x > X1 - 60: continue
        si = k * x + fase; zz = math.cos(si)
        y = CY + (38 + 12 * (x - X0) / (X1 - X0)) * math.sin(si)
        tam = 17 + 9 * (zz + 1) / 2
        luz = 0.55 + 0.45 * (zz + 1) / 2
        tp = float(ss(X0 + 120, X0 + 300, np.float32(x)) * ss(X1 - 60, X1 - 220, np.float32(x)))
        spr = heart(tam).copy(); spr[..., :3] *= luz
        pegar(capF if zz > 0 else capB, spr, x, y, tp)
    atras = over(capB, atras)
    out = over(base, atras)
    out = over(capF, over(frente, out))
    img = (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(f'{pref}{f}.webp', quality=92, method=4)
    if vista and f == 0:
        bg = np.zeros((H, W, 3), np.float32); bg[:] = (0.12, 0.42, 0.24)
        v = img[..., :3] / 255 * (img[..., 3:4] / 255) + bg * (1 - img[..., 3:4] / 255)
        Image.fromarray((v * 255).astype(np.uint8)).save(vista)
print('listo', N, 'cuadros')
