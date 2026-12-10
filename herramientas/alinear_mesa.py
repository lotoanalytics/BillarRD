# Mide y monta una mesa hecha por otra IA sobre la MESA BASE (mesa_base/clasica_pro_base_720x1280.png).
# Es el método con el que se hicieron todas las mesas del 10 dic 2026 (ver docs/MESAS.md).
#
# 1) Busca los 6 huecos pintados en la imagen y dice cuántos píxeles está corrido cada uno de los del juego.
# 2) Calcula un agrandado PAREJO (una escala a lo ancho y otra a lo alto) que pone los 6 huecos en su sitio.
#    No estira por partes ni borra nada: el diseño queda igual, solo un poquito más grande (casi siempre 1 a 3 %).
# 3) Vuelve a medir y, si se pide, guarda la mesa lista para el juego (703 x 1280, sin las franjas negras de 8 px)
#    y sus imágenes de la Tienda (vista acostada 480 x 270 y miniatura 120 x 218).
#
# Uso:
#   python3 herramientas/alinear_mesa.py imagen.jpg N [umbral] [guardar]
#     N       = número de la mesa (tema) en el juego
#     umbral  = qué tan oscuro tiene que ser el hueco para encontrarlo: 22 normal; 8 si el paño es oscuro
#               (negro, gris, azul marino); 50 si los huecos vienen pintados de color oscuro y no negros (Hielo)
#     guardar = escribir «si» para guardar web/jugar/img/mesa_tN_grok.jpg, vista_mesa_tN_grok.jpg y mini_mesa_tN_grok.jpg
#
# Cómo leer el resultado: «antes» es lo que venía corrido cada hueco (x, y en píxeles). Si después de alinear
# algún hueco queda a más de 4 px, o si «antes» pasa de 25 px, la imagen NO respetó la base: no se monta y se
# le pide otra a la otra IA (el Dragón del 10 dic venía corrido 23 a 70 px porque metió cabezas en las esquinas).
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

# Centro de los 6 huecos del juego en la base de 720 x 1280 (esquinas arriba, medios, esquinas abajo)
BASE = [(53.7, 45.7), (665.2, 45.6), (39.6, 639.8), (679.1, 639.9), (53.6, 1234.2), (665.2, 1234.1)]


def huecos(a, umbral):
    res = []
    for cx, cy in BASE:
        cx, cy = int(cx), int(cy)
        x0, y0 = max(cx - 60, 9), max(cy - 60, 0)
        w = a[y0:cy + 60, x0:min(cx + 60, 711)]
        lab, n = ndimage.label(w.max(2) < umbral)
        cand = []
        for i in range(1, n + 1):
            ys, xs = np.where(lab == i)
            if len(ys) > 300:
                cand.append((np.hypot(xs.mean() + x0 - cx, ys.mean() + y0 - cy), i))
        if not cand:
            return None
        ys, xs = np.where(ndimage.binary_fill_holes(lab == min(cand)[1]))
        res.append((xs.mean() + x0, ys.mean() + y0, np.sqrt(len(ys) / np.pi)))
    return res


def main():
    img, n = sys.argv[1], int(sys.argv[2])
    umbral = int(sys.argv[3]) if len(sys.argv) > 3 else 22
    guardar = len(sys.argv) > 4 and sys.argv[4] == 'si'
    im = Image.open(img).convert('RGB').resize((720, 1280), Image.LANCZOS)
    h = huecos(np.asarray(im).astype(int), umbral)
    if h is None:
        sys.exit('No se encontraron los 6 huecos con umbral %d: probar 8 o 50.' % umbral)
    peor = 0
    for (bx, by), (x, y, r) in zip(BASE, h):
        print('antes  corrido x %5.1f  y %5.1f   radio %4.1f' % (x - bx, y - by, r))
        peor = max(peor, abs(x - bx), abs(y - by))
    if peor > 25:
        print('OJO: viene corrida más de 25 px: no respetó la base. No se monta.')
    bx = np.array([b[0] for b in BASE]); by = np.array([b[1] for b in BASE])
    gx = np.array([p[0] for p in h]); gy = np.array([p[1] for p in h])
    ax, cx = np.polyfit(bx, gx, 1)
    ay, cy = np.polyfit(by, gy, 1)
    print('agrandado parejo: %.2f %% de ancho, %.2f %% de alto' % ((1 / ax - 1) * 100, (1 / ay - 1) * 100))
    out = im.transform((720, 1280), Image.AFFINE, (ax, 0, cx, 0, ay, cy), resample=Image.BICUBIC)
    o = np.asarray(out).astype(int)
    h2 = huecos(o, umbral)
    for (bx_, by_), (x, y, r) in zip(BASE, h2):
        print('después corrido x %5.1f  y %5.1f' % (x - bx_, y - by_))
    print('color de la banda de la imagen', o[400, 54:68].mean(0).astype(int), ' paño', o[400, 90:100].mean(0).astype(int))
    if guardar:
        c = out.crop((8, 0, 711, 1280))
        d = 'web/jugar/img/'
        c.save(d + 'mesa_t%d_grok.jpg' % n, quality=90, optimize=True)
        c.rotate(90, expand=True).resize((480, 270), Image.LANCZOS).save(d + 'vista_mesa_t%d_grok.jpg' % n, quality=84, optimize=True)
        c.resize((120, 218), Image.LANCZOS).save(d + 'mini_mesa_t%d_grok.jpg' % n, quality=84, optimize=True)
        print('guardada: mesa_t%d_grok.jpg (y su vista y miniatura)' % n)


if __name__ == '__main__':
    main()
