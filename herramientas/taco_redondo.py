# Le da volumen a un taco (pedido del dueño, 10 dic 2026): que se vea redondo y real, y que resalte en la mesa.
# Toma la tira del taco (2048 x 256, punta a la izquierda, fondo transparente) y, columna por columna, busca
# el borde de arriba y el de abajo del taco. Con eso le pone la luz de un cilindro:
#   - el centro un poco más claro y las orillas más oscuras (se ve redondo, no plano);
#   - un brillo fino a lo largo, como el barniz de un taco de verdad bajo la lámpara;
#   - una orilla oscura fina por fuera (1.5 px, medio transparente) para que se despegue del paño.
# No cambia el dibujo ni el largo del taco. Guarda el resultado con nombre nuevo (_r) para que los celulares lo bajen.
# Uso: python3 herramientas/taco_redondo.py web/jugar/img/taco_t4.webp web/jugar/img/taco_t4_r.webp [vista.png]
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def redondear(src, dst, vista=None):
    im = Image.open(src).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3] / 255.0
    H, W = al.shape
    dentro = al > 0.45
    # bordes de cada columna, suavizados a lo largo para que la luz no salte en los adornos chiquitos
    top = np.full(W, np.nan)
    bot = np.full(W, np.nan)
    for x in range(W):
        ys = np.where(dentro[:, x])[0]
        if len(ys) >= 3:
            top[x], bot[x] = ys.min(), ys.max()
    ok = ~np.isnan(top)
    xs = np.arange(W)
    top = np.interp(xs, xs[ok], top[ok])
    bot = np.interp(xs, xs[ok], bot[ok])
    top = ndimage.median_filter(top, 9)
    bot = ndimage.median_filter(bot, 9)
    c = (top + bot) / 2
    r = np.maximum((bot - top) / 2 + 0.5, 1.0)
    yy = np.arange(H)[:, None].astype(np.float32)
    t = np.clip((yy - c[None, :]) / r[None, :], -1, 1)          # -1 arriba, 0 centro, +1 abajo
    nz = np.sqrt(np.clip(1 - t * t, 0, 1))
    # luz de lámpara casi encima, un poquito de lado
    L = np.array([-0.22, 0.975])
    L = L / np.linalg.norm(L)
    dif = np.clip(t * L[0] + nz * L[1], 0, 1)
    luz = 0.50 + 0.58 * dif                                        # orillas ~0.55, centro ~1.08
    Hh = L + np.array([0, 1.0])
    Hh = Hh / np.linalg.norm(Hh)
    nh = np.clip(t * Hh[0] + nz * Hh[1], 0, 1)
    brillo = 0.42 * nh ** 60 + 0.10 * nh ** 8                      # brillo fino + brillo suave
    out = rgb * luz[..., None] + 255 * brillo[..., None]
    out = np.clip(out, 0, 255)
    # orilla oscura por fuera, para que el taco se despegue del paño
    lejos = ndimage.distance_transform_edt(al < 0.5)
    orilla = np.clip(1.6 - lejos, 0, 1) * 0.55
    orilla[al >= 0.5] = 0
    a_fin = np.maximum(al, orilla)
    # donde solo hay orilla, el color es negro; donde hay taco, el taco
    mezcla = np.where(a_fin > 0, al / np.maximum(a_fin, 1e-6), 0)[..., None]
    col = out * mezcla
    res = np.dstack([col, a_fin * 255]).round().clip(0, 255).astype(np.uint8)
    Image.fromarray(res, 'RGBA').save(dst, lossless=False, quality=92, method=6)
    if vista:
        f = Image.new('RGBA', (W, H), (40, 110, 60, 255))
        f.alpha_composite(Image.fromarray(res, 'RGBA'))
        g = Image.new('RGBA', (W, H), (40, 110, 60, 255))
        g.alpha_composite(im)
        y0, y1 = int(max(0, top.min() - 12)), int(min(H, bot.max() + 12))
        both = Image.new('RGB', (W, 2 * (y1 - y0) + 6), (0, 0, 0))
        both.paste(g.crop((0, y0, W, y1)).convert('RGB'), (0, 0))
        both.paste(f.crop((0, y0, W, y1)).convert('RGB'), (0, y1 - y0 + 6))
        both.save(vista)


if __name__ == '__main__':
    redondear(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
