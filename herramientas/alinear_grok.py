"""Alinea una mesa hecha por Grok sobre la base (720 x 1280) con los huecos del juego.

Uso:  python3 alinear_grok.py imagen_de_grok.jpg N
  - Mide dónde pintó Grok cada uno de los 6 huecos.
  - Si alguno está corrido más de 25 px, avisa que la imagen no sirve.
  - Estira la imagen un poquito (a lo ancho una sola escala; a lo alto por tramos: arriba, medio, abajo)
    para que los huecos caigan exactos, vuelve a medir y guarda:
      web/jugar/img/mesa_tN_grok.jpg (sin las franjas negras), vista_mesa_tN_grok.jpg y mini_mesa_tN_grok.jpg
Después: poner TSRC[N]='img/mesa_tN_grok.jpg', completa:1 en TSLICE[N], el sufijo de la Tienda y los colores de las bandas.
"""
import sys
import numpy as np
from PIL import Image

BASE = [(54, 46, 37), (665, 46, 37), (40, 640, 29), (679, 640, 29), (54, 1234, 37), (665, 1234, 37)]


def medir(gris, buscar=30):
    yy, xx = np.mgrid[0:1280, 0:720]
    out = []
    for bx, by, r in BASE:
        mejor = None
        for cy in range(by - buscar, by + buscar + 1, 1):
            for cx in range(bx - buscar, bx + buscar + 1, 1):
                x0, x1, y0, y1 = max(0, cx - r), min(720, cx + r), max(0, cy - r), min(1280, cy + r)
                m = ((xx[y0:y1, x0:x1] - cx) ** 2 + (yy[y0:y1, x0:x1] - cy) ** 2) < (r * .85) ** 2
                v = gris[y0:y1, x0:x1][m].mean()
                if mejor is None or v < mejor[0]:
                    mejor = (v, cx, cy)
        out.append((mejor[1], mejor[2]))
    return out


def main():
    ruta, n = sys.argv[1], int(sys.argv[2])
    im = Image.open(ruta).convert('RGB').resize((720, 1280), Image.LANCZOS)
    g = np.asarray(im).astype(np.float32)
    hu = medir(np.asarray(im.convert('L')).astype(float))
    for (bx, by, _), (x, y) in zip(BASE, hu):
        print('hueco', (bx, by), 'pintado en', (x, y), 'corrido', (x - bx, y - by))
        if abs(x - bx) > 25 or abs(y - by) > 25:
            sys.exit('NO SIRVE: un hueco está corrido más de 25 px; Grok movió el acomodo.')
    bx = np.array([p[0] for p in BASE], float)
    ix = np.array([p[0] for p in hu], float)
    a, b = np.linalg.lstsq(np.c_[ix, np.ones(6)], bx, rcond=None)[0]   # base = a*img + b
    fila = lambda i, j: (BASE[i][1], (hu[i][1] + hu[j][1]) / 2)
    pts = [fila(0, 1), fila(2, 3), fila(4, 5)]   # (y base, y imagen) arriba, medio, abajo

    def y_origen(yb):
        (b0, i0), (b1, i1) = (pts[0], pts[1]) if yb <= pts[1][0] else (pts[1], pts[2])
        return i0 + (yb - b0) * (i1 - i0) / (b1 - b0)
    ys = np.array([y_origen(y) for y in range(1280)])
    xs = (np.arange(720) - b) / a
    yy = np.clip(ys, 0, 1278.999)[:, None] * np.ones((1, 720))
    xx = np.ones((1280, 1)) * np.clip(xs, 0, 718.999)[None, :]
    y0, x0 = np.floor(yy).astype(int), np.floor(xx).astype(int)
    fy, fx = (yy - y0)[..., None], (xx - x0)[..., None]
    out = g[y0, x0] * (1 - fx) * (1 - fy) + g[y0, x0 + 1] * fx * (1 - fy) + g[y0 + 1, x0] * (1 - fx) * fy + g[y0 + 1, x0 + 1] * fx * fy
    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    for (bx_, by_, _), (x, y) in zip(BASE, medir(np.asarray(res.convert('L')).astype(float), 12)):
        print('después:', (bx_, by_), '->', (x, y))
    c = res.crop((8, 0, 711, 1280))
    d = 'web/jugar/img/'
    c.save(d + 'mesa_t%d_grok.jpg' % n, quality=93)
    c.rotate(90, expand=True).resize((480, 270), Image.LANCZOS).save(d + 'vista_mesa_t%d_grok.jpg' % n, quality=86, optimize=True)
    c.resize((120, 218), Image.LANCZOS).save(d + 'mini_mesa_t%d_grok.jpg' % n, quality=86, optimize=True)
    print('listo')


if __name__ == '__main__':
    main()
