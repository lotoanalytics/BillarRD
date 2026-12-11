# Lava encendida en la madera de una mesa (11 dic 2026, mesa de las cadenas): saca de la imagen de la mesa las grietas
# de lava (naranja y amarillo) y hace CUADROS capas de luz que el juego suma encima de la madera, una tras otra:
#  - las grietas brillan y la luz CORRE por ellas (manchas de calor que avanzan), con un resplandor alrededor;
#  - el brillo de toda la lava late suave, como brasa;
#  - chispas que salen de las grietas, suben un poco y se apagan.
# La capa va a la mitad de tamaño (es luz, no hace falta más) para no gastar memoria en el celular.
# Uso: python3 herramientas/mesa_lava.py web/jugar/img/mesa_tN_grok.jpg N [vista.png]
# Salida: web/jugar/img/mesa_tN_lava_f0..f7.webp
import sys, math
import numpy as np
from PIL import Image
from scipy import ndimage

CUADROS = 8


def main(src, n, vista=None):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    H, W = a.shape[:2]
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    # lava: naranja o amarillo claro (el paño rojo tiene muy poco verde y no entra)
    lava = np.clip((R - 140) / 80, 0, 1) * np.clip((G - 45) / 70, 0, 1) * (R > B + 60)
    lava = ndimage.gaussian_filter(lava, 0.6)
    calor = np.clip((G - 120) / 100, 0, 1) * lava            # lo amarillo es lo más caliente
    h2, w2 = H // 2, W // 2
    def mitad(x):
        return np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).resize((w2, h2), Image.LANCZOS)).astype(np.float32) / 255
    L, Cc = mitad(lava), mitad(calor)
    Y, X = np.mgrid[0:h2, 0:w2].astype(np.float32)
    rng = np.random.default_rng(38)
    ys, xs = np.where(L > 0.5)
    pick = rng.integers(0, len(ys), 90)
    ch = [(xs[i], ys[i], rng.uniform(0, 1), rng.uniform(6, 16), rng.uniform(-1, 1)) for i in pick]
    paths = []
    for k in range(CUADROS):
        f = 2 * math.pi * k / CUADROS
        # manchas de calor que avanzan por las grietas (en dos direcciones), todas dan la vuelta completa
        flujo = np.clip(0.6 + 0.75 * (0.6 * np.sin(X / 9 + Y / 13 - f) + 0.4 * np.sin(-X / 6 + Y / 19 - 2 * f + 1.7)), 0.12, 1.35)
        late = 0.8 + 0.2 * math.sin(f)
        nucleo = L * flujo * late
        halo = ndimage.gaussian_filter(nucleo, 3) * 1.6 + ndimage.gaussian_filter(nucleo, 9) * 1.2
        caliente = Cc * flujo
        sp = np.zeros((h2, w2), np.float32)
        for (x, y, f0, alto, lado) in ch:
            u = (f0 + k / CUADROS) % 1
            px, py = x + lado * u * 6, y - u * alto
            ix, iy = int(round(px)), int(round(py))
            if 0 <= ix < w2 and 0 <= iy < h2:
                sp[iy, ix] += (1 - u) ** 1.4 * min(1, u * 5)
        sp = np.clip(ndimage.gaussian_filter(sp, 0.8) * 6, 0, 1)
        # color: rojo naranja en el halo, naranja en la grieta, amarillo claro en lo más caliente y en las chispas
        al = np.clip(np.maximum.reduce([halo * 0.7, nucleo * 1.1, sp]), 0, 1)
        r = np.full_like(al, 255)
        g = np.clip(90 + 110 * np.clip(nucleo + caliente * 0.8, 0, 1) + 140 * sp, 0, 255)
        b = np.clip(20 + 120 * np.clip(caliente - 0.4, 0, 1) + 120 * sp, 0, 255)
        img = Image.fromarray(np.dstack([r, g, b, al * 255]).astype(np.uint8), 'RGBA')
        p = 'web/jugar/img/mesa_t%d_lava_f%d.webp' % (n, k)
        img.save(p, quality=88, method=6); paths.append(p)
    print('grietas de lava', int((lava > 0.5).sum()), 'px; cuadros', CUADROS)
    if vista:
        base = Image.open(src).convert('RGBA').resize((w2, h2))
        tiles = []
        for p in paths[:4]:
            o = np.asarray(base).astype(np.float32); l = np.asarray(Image.open(p)).astype(np.float32)
            o[..., :3] = np.clip(o[..., :3] + l[..., :3] * l[..., 3:] / 255, 0, 255)
            tiles.append(Image.fromarray(o.astype(np.uint8)))
        out = Image.new('RGBA', (w2 * 4, h2)); [out.paste(t, (i * w2, 0)) for i, t in enumerate(tiles)]
        out.convert('RGB').save(vista)


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else None)
