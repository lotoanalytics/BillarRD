#!/usr/bin/env python3
"""Gas rosado con corazones pegado a las DOS ORILLAS del taco (arriba y abajo), corriendo del mango a la punta.

Uso: python3 herramientas/taco_gas_orilla.py base.webp N salida_prefijo [vista.png]
  base.webp  la tira quieta del taco (2048 x 256, punta a la izquierda), por ejemplo herramientas/taco_t25_limpio.webp
  N          cuántos cuadros (16)
  salida     prefijo: escribe <prefijo>0.webp … <prefijo>(N-1).webp

Hecho el 21 dic 2026 (pedido del dueño, Taco Cupido): en vez del humo en espiral («la culebrilla que da vueltas»),
el mismo gas con corazones rodeando el taco por las dos orillas, cerca del palo, todo el largo.
- Las orillas salen de la silueta del taco (transparencia de la base), suavizadas; en el mango (alas del adorno)
  se sigue la línea del palo para que el gas no se abra.
- El gas va DETRÁS del taco: solo se ve por fuera de la orilla, pegado a ella.
- La textura del gas y los corazones corren hacia la punta y empalman sin salto en los N cuadros.
"""
import sys, math
import numpy as np, cv2
from PIL import Image

base = np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32) / 255
N = int(sys.argv[2]) if len(sys.argv) > 2 else 16
pref = sys.argv[3] if len(sys.argv) > 3 else '/tmp/orilla_f'
vista = sys.argv[4] if len(sys.argv) > 4 else None
H, W = base.shape[:2]
xs = np.arange(W, dtype=np.float32)
ys = np.arange(H, dtype=np.float32)[:, None]
def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# --- orillas del palo (de la silueta) ---
al = base[..., 3]
cols = [x for x in range(W) if (al[:, x] > .5).any()]
X0, X1 = min(cols), max(cols)
top = np.full(W, np.nan, np.float32); bot = np.full(W, np.nan, np.float32)
for x in cols:
    c = np.where(al[:, x] > .5)[0]; top[x], bot[x] = c.min(), c.max()
# recta del palo (sin el adorno del mango) para no abrir el gas en las alas
XA, XB = X0 + 40, X1 - 230
idx = np.arange(XA, XB)
ft = np.polyfit(idx, top[idx], 1); fb = np.polyfit(idx, bot[idx], 1)
lt = np.polyval(ft, xs); lb = np.polyval(fb, xs)
top = np.where(np.isnan(top), lt, top); bot = np.where(np.isnan(bot), lb, bot)
m = xs > XB                      # en el mango: la línea del palo
top = np.where(m, lt, top); bot = np.where(m, lb, bot)
k = 31
top = cv2.blur(top[None, :], (k, 1))[0]; bot = cv2.blur(bot[None, :], (k, 1))[0]
taper = ss(X0 + 10, X0 + 140, xs) * ss(X1 + 20, X1 - 120, xs)

C_ORI = np.array([0.95, 0.15, 0.58]); C_CUE = np.array([1.00, 0.36, 0.75]); C_CEN = np.array([1.00, 0.86, 0.95])

def corazon(t):
    s = 4; n = t * s
    u = (np.arange(n) + .5) / n * 2.6 - 1.3
    X, Y = np.meshgrid(u, -u + 0.15)
    f = (X ** 2 + Y ** 2 - 1) ** 3 - X ** 2 * Y ** 3
    mk = cv2.resize((f <= 0).astype(np.float32), (t, t), interpolation=cv2.INTER_AREA)
    yy, xx = np.mgrid[0:t, 0:t] / t
    luz = np.clip(1 - np.hypot(xx - .33, yy - .3) * 2.2, 0, 1)
    col = np.stack([0.80 + .2 * luz, 0.02 + .55 * luz ** 2, 0.10 + .5 * luz ** 2], -1)
    col = col * (1 - np.clip((yy - .45) * 1.2, 0, .45)[..., None])
    return np.dstack([col, mk])
HEART = {}
def heart(t):
    t = max(8, int(round(t)))
    if t not in HEART: HEART[t] = corazon(t)
    return HEART[t]
def pegar(capa, spr, cx, cy, a=1.0):
    t = spr.shape[0]; x0 = int(round(cx - t / 2)); y0 = int(round(cy - t / 2))
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + t), min(H, y0 + t)
    if xa >= xb or ya >= yb: return
    s = spr[ya - y0:yb - y0, xa - x0:xb - x0]; a2 = s[..., 3:4] * a
    d = capa[ya:yb, xa:xb]
    d[..., :3] = s[..., :3] * a2 + d[..., :3] * (1 - a2)
    d[..., 3:4] = a2 + d[..., 3:4] * (1 - a2)
def over(t, b):
    a = t[..., 3:4]; o = b.copy()
    o[..., :3] = t[..., :3] * a + b[..., :3] * b[..., 3:4] * (1 - a)
    o[..., 3:4] = a + b[..., 3:4] * (1 - a)
    o[..., :3] = np.where(o[..., 3:4] > 1e-4, o[..., :3] / np.maximum(o[..., 3:4], 1e-4), 0)
    return o

L = float(X1 - X0)
rng = np.random.default_rng(11)
ONDAS = [(int(a), rng.uniform(0, 6.28), rng.uniform(.3, 1.0)) for a in rng.integers(5, 16, 6)]
SP = 120.0                                   # distancia entre corazones en cada orilla
MOV = 2 * SP                                 # lo que corren en los N cuadros (múltiplo de SP: empalma)
for f in range(N):
    ph = f / N
    out = base.copy()
    gasT = np.zeros((H, W, 4), np.float32)
    for lado, edge, sg in ((0, top, -1), (1, bot, 1)):
        # el ruido corre hacia la punta (izquierda): fase entera por vuelta → empalma
        n1 = sum(w * np.sin(2 * math.pi * (a * (xs - X0) / L + 2 * ph) + p + lado) for a, p, w in ONDAS) / sum(w for *_, w in ONDAS)
        n2 = sum(w * np.sin(2 * math.pi * ((a + 4) * (xs - X0) / L + 3 * ph) + p * 1.3) for a, p, w in ONDAS[:3]) / 2.0
        ancho = 9.0 * (1 + .35 * n1)
        yc = edge + sg * (5 + 3 * n2)               # pegado a la orilla, por fuera
        d = ys - yc
        dens = np.exp(-(d / ancho) ** 2) * taper * (0.70 + .30 * n1)
        bruma = np.exp(-(d / (ancho * 2.6)) ** 2) * taper * .45
        D = np.clip(dens + bruma * (1 - dens), 0, 1)
        t1 = np.clip(dens * 1.25, 0, 1)[..., None]
        col = C_ORI * (1 - t1) + C_CUE * t1
        t2 = (np.clip((dens - .55) / .45, 0, 1)[..., None]) ** 1.5
        col = col * (1 - t2) + C_CEN * t2
        gasT = over(np.dstack([col, np.clip(D * 1.1, 0, 1)]), gasT)
    gl = cv2.GaussianBlur(gasT[..., 3], (0, 0), 9) * .8
    gasT = over(gasT, np.dstack([np.broadcast_to(C_CUE, (H, W, 3)), gl]))
    gasT[..., 3:4] *= (ss(2, 30, ys) * ss(H - 2, H - 30, ys))[..., None]
    out = over(out, gasT)                       # el gas detrás del taco: solo se ve por fuera de la orilla
    # un brillo suave encima de la orilla (para que se vea que lo abraza)
    capF = np.zeros((H, W, 4), np.float32)
    for lado, edge, sg in ((0, top, -1), (1, bot, 1)):
        M = int(math.ceil((L + SP) / SP)) + 1
        for j in range(M):
            x = X0 + ((j * SP + (SP / 2) * lado - MOV * ph) % (M * SP)) - SP / 2
            if x < X0 + 60 or x > X1 - 40: continue
            xi = int(min(W - 1, max(0, x)))
            bob = 2.5 * math.sin(2 * math.pi * (ph * 2 + j * .37))
            y = float(edge[xi]) + sg * (9 + bob)
            tam = 15 + 4 * math.sin(j * 1.7 + lado)
            tp = float(ss(X0 + 60, X0 + 200, np.float32(x)) * ss(X1 - 40, X1 - 160, np.float32(x)))
            pegar(capF, heart(tam), x, y, tp)
    out = over(capF, out)
    img = (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(f'{pref}{f}.webp', quality=92, method=4)
    if vista and f == 0:
        bg = np.zeros((H, W, 3), np.float32); bg[:] = (0.06, 0.30, 0.16)
        v = img[..., :3] / 255 * (img[..., 3:4] / 255) + bg * (1 - img[..., 3:4] / 255)
        Image.fromarray((v * 255).astype(np.uint8)).save(vista)
print('listo', N, 'cuadros', 'orillas', X0, X1)
