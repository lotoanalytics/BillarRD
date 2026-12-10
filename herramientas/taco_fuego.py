# Taco con llamas que se mueven (10 dic 2026): recorta el taco de fuego que manda el dueño (vertical, punta arriba,
# fondo negro) y saca varios cuadros de animación para que en el juego las llamas tiemblen, suban y suelten chispas.
#
# Cómo recorta (sin defectos):
#  - El palo se recorta POR FORMA: se buscan las dos orillas del palo fila por fila y se ajusta una recta a cada una
#    (el palo es recto y se va engrosando parejo), así las llamas pegadas no deforman la orilla. Dentro del palo, opaco.
#  - Lo que está fuera del palo (llamas, cadena, calavera, chispas) se saca del fondo negro con «quitar el negro»:
#    la transparencia sale del brillo y el color se aclara en la misma medida, así las llamas quedan como luz y no
#    con borde negro. Lo que no sea fuego ni metal y quede suelto lejos del palo se borra.
# Cómo anima:
#  - Se separa lo que es fuego (naranja y amarillo) en una capa aparte.
#  - En cada cuadro esa capa se deforma con ondas que suben hacia la punta (como llama de verdad), con brillo que
#    late distinto en cada parte, y se le suman chispas que suben y se apagan. Los cuadros dan la vuelta sin saltos.
#  - Al palo se le pone el mismo volumen que a los demás tacos (centro más claro, orillas oscuras y brillo de barniz).
# Salida: web/jugar/img/taco_tN_r.webp (cuadro 0, el que usan la barra JALA, la Tienda y la vista previa)
#         y web/jugar/img/taco_tN_fK.webp (K = 0..CUADROS-1) para la animación.
# Uso: python3 herramientas/taco_fuego.py imagen.jpg N [vista.png]
import sys
import math
import numpy as np
from PIL import Image
from scipy import ndimage

CUADROS = 8


def main(src, n, vista=None):
    im = Image.open(src).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    H, W = a.shape[:2]
    mx = a.max(2)
    algo = mx > 9

    # --- orillas del palo: fila por fila, el tramo continuo más ancho alrededor del centro ---
    cx0 = int(np.median(np.where(algo)[1]))
    filas, izq, der = [], [], []
    for y in range(H):
        f = algo[y]
        if not f[cx0]:
            continue
        l = cx0
        while l > 0 and f[l - 1]:
            l -= 1
        r = cx0
        while r < W - 1 and f[r + 1]:
            r += 1
        filas.append(y); izq.append(l); der.append(r)
    filas, izq, der = np.array(filas), np.array(izq, float), np.array(der, float)
    y0, y1 = filas.min(), filas.max()
    # recta para cada orilla, quitando lo que se sale (llamas pegadas): 4 pasadas
    def recta(v):
        ok = np.ones(len(v), bool)
        for _ in range(4):
            p = np.polyfit(filas[ok], v[ok], 1)
            res = v - np.polyval(p, filas)
            lim = max(1.5, 2.5 * np.median(np.abs(res[ok])))
            ok = np.abs(res) < lim
        return p
    # solo el palo (sin la calavera del final ni el casquillo de la punta) para la recta
    zona = (filas > y0 + 30) & (filas < y1 - 140)
    fz = filas[zona]
    def recta_z(v):
        global_f = filas
        ok = np.ones(zona.sum(), bool)
        vv = v[zona]
        for _ in range(5):
            p = np.polyfit(fz[ok], vv[ok], 1)
            res = vv - np.polyval(p, fz)
            lim = max(1.2, 2.5 * np.median(np.abs(res[ok])))
            ok = np.abs(res) < lim
        return p
    pl, pr = recta_z(izq), recta_z(der)
    yy = np.arange(H)
    L = np.polyval(pl, yy)
    R = np.polyval(pr, yy)
    # en la punta y en la calavera, la orilla de verdad (suavizada)
    def suave(v):
        return ndimage.uniform_filter1d(ndimage.median_filter(v, 9), 5)
    li = np.interp(yy, filas, suave(izq)); ri = np.interp(yy, filas, suave(der))
    punta = yy < y0 + 30
    cola = yy > y1 - 140
    L = np.where(punta, li, L); R = np.where(punta, ri, R)

    X = np.arange(W)[None, :].astype(np.float32)
    dentro_palo = (X >= L[:, None] - 0.5) & (X <= R[:, None] + 0.5) & (yy[:, None] >= y0) & (yy[:, None] <= y1)
    # borde suave de 1 px en las orillas del palo
    borde = np.clip(np.minimum(X - (L[:, None] - 1.0), (R[:, None] + 1.0) - X), 0, 1)
    borde[(yy < y0) | (yy > y1)] = 0
    a_palo = np.where(dentro_palo, 1.0, borde) * (algo | dentro_palo)
    # cola (casquillo con cadena y calavera): no es un cilindro, se recorta por su forma: lo claro y lo que queda
    # encerrado por lo claro (ojos, dientes) va opaco; los huecos negros abiertos entre llamas quedan transparentes
    zc = (yy > y1 - 140)[:, None]
    solido = ndimage.binary_closing(mx > 40, np.ones((3, 3)), iterations=2)
    solido = ndimage.binary_fill_holes(solido)
    solido = ndimage.binary_opening(solido, np.ones((3, 3)))
    solido = ndimage.gaussian_filter(solido.astype(np.float32), 0.7)
    a_palo = np.where(zc, solido * (yy[:, None] <= y1 + 2), a_palo)
    dentro_palo = dentro_palo & ~zc

    # --- fuera del palo: quitar el negro ---
    lum = mx / 255.0
    a_fuera = np.clip((mx - 8) / 70.0, 0, 1)
    # metal y calavera (poco color, claros) bien opacos
    sat = (a.max(2) - a.min(2)) / np.maximum(a.max(2), 1)
    metal = (sat < 0.25) & (mx > 45)
    a_fuera = np.where(metal, np.clip((mx - 20) / 40.0, 0, 1), a_fuera)
    # quitar lo suelto lejos del palo (polvo del fondo)
    lejos = ndimage.distance_transform_edt(~dentro_palo)
    a_fuera[lejos > 46] = 0
    alpha = np.maximum(a_palo, a_fuera)
    # color: dentro del palo tal cual; fuera, aclarado en la medida de su transparencia (sin borde negro)
    col = np.where((alpha > 0.02)[..., None], a / np.maximum(alpha, 0.02)[..., None], 0)
    col = np.where(dentro_palo[..., None], a, np.clip(col, 0, 255))

    # --- volumen del palo (como taco_redondo.py) ---
    c = (L + R) / 2
    r = np.maximum((R - L) / 2 + 0.5, 1)
    t = np.clip((X - c[:, None]) / r[:, None], -1, 1)
    nz = np.sqrt(np.clip(1 - t * t, 0, 1))
    Lz = np.array([-0.22, 0.975]); Lz /= np.linalg.norm(Lz)
    dif = np.clip(t * Lz[0] + nz * Lz[1], 0, 1)
    luz = 0.55 + 0.52 * dif
    Hh = Lz + np.array([0, 1.0]); Hh /= np.linalg.norm(Hh)
    nh = np.clip(t * Hh[0] + nz * Hh[1], 0, 1)
    brillo = 0.40 * nh ** 60 + 0.08 * nh ** 8
    fuego0 = (a[..., 0] > 110) & (a[..., 0] > a[..., 1] * 1.12) & (a[..., 1] >= a[..., 2])
    en_palo = dentro_palo & ~fuego0          # el fuego pintado en el palo no se oscurece: es luz
    col = np.where(en_palo[..., None], np.clip(col * luz[..., None] + 255 * brillo[..., None], 0, 255), col)

    # --- capa de fuego ---
    calor = np.clip((a[..., 0] - 90) / 140.0, 0, 1) * np.clip((a[..., 0] - a[..., 2]) / 120.0, 0, 1)
    calor *= (a[..., 0] >= a[..., 1] * 1.02)
    calor = ndimage.gaussian_filter(calor, 0.7)
    fuego_rgb = a * calor[..., None]
    # cuánto se mueve cada punto: solo el fuego (suavizado para que no se rompa), más en las llamas sueltas de afuera
    mueve = ndimage.gaussian_filter(np.clip(calor * 1.6, 0, 1), 2.0)
    mueve *= np.where(dentro_palo, 0.55, 1.0)
    pre = np.dstack([col * alpha[..., None], alpha])          # color ya multiplicado por la transparencia
    # chispas: salen de donde hay fuego cerca de la orilla y suben (hacia la punta) apagándose
    rng = np.random.default_rng(7)
    ys_f, xs_f = np.where((calor > 0.35) & ~dentro_palo)
    if len(ys_f) == 0:
        ys_f, xs_f = np.where(calor > 0.35)
    nch = 70
    pick = rng.integers(0, len(ys_f), nch)
    ch = [(xs_f[i] + rng.uniform(-6, 6), ys_f[i], rng.uniform(0, 1), rng.uniform(18, 46), rng.uniform(0.6, 1.4)) for i in pick]

    frames = []
    Y, Xg = np.mgrid[0:H, 0:W].astype(np.float32)
    for k in range(CUADROS):
        fase = 2 * math.pi * k / CUADROS
        # ondas que suben hacia la punta (como llama de verdad) y tiemblan de lado; todas dan la vuelta completa
        dy = 2.6 * np.sin(Y / 13.0 + fase) + 1.4 * np.sin(Y / 6.0 + Xg / 5.0 + 2 * fase)
        dx = 1.8 * np.sin(Y / 9.0 + Xg / 7.0 + fase) + 0.9 * np.sin(Y / 4.5 - 2 * fase)
        cy, cx = Y + dy * mueve, Xg + dx * mueve
        w = np.stack([ndimage.map_coordinates(pre[..., i], [cy, cx], order=1, mode='constant') for i in range(4)], -1)
        # brillo que late distinto en cada parte
        late = 1 + 0.22 * np.sin(Y / 41.0 + fase) * np.sin(Y / 17.0 - fase + 1.3) * mueve
        w[..., :3] *= late[..., None]
        # chispas
        sp = np.zeros((H, W), np.float32)
        for (x, y, f0, alto, tam) in ch:
            u = (f0 + k / CUADROS) % 1.0
            py = y - u * alto
            px = x + 3 * math.sin(u * 6 + f0 * 9)
            ix, iy = int(round(px)), int(round(py))
            if 1 <= ix < W - 1 and 1 <= iy < H - 1:
                sp[iy, ix] += (1 - u) ** 1.5
        sp = np.clip(ndimage.gaussian_filter(sp, 0.9) * 9, 0, 1)
        chispa = np.stack([sp * 255, sp * 190, sp * 70], -1)
        out = np.clip(w[..., :3] + chispa * (1 - w[..., 3:4] * 0.5), 0, 255)
        aout = np.clip(np.maximum(w[..., 3], sp), 0, 1)
        outc = np.where((aout > 0.01)[..., None], out / np.maximum(aout, 0.01)[..., None], 0)
        frames.append((np.clip(outc, 0, 255), aout))

    # --- pasar a la tira del juego: punta a la izquierda, 2048 x 256 ---
    bx0 = int(max(0, np.floor(L[y0:y1].min() - 48))); bx1 = int(min(W, np.ceil(R[y0:y1].max() + 48)))
    out_paths = []
    for k, (c3, al) in enumerate(frames):
        rgba = np.dstack([c3, al * 255]).astype(np.uint8)
        img = Image.fromarray(rgba, 'RGBA').crop((bx0, max(0, y0 - 8), bx1, min(H, y1 + 8)))
        img = img.rotate(90, expand=True)                          # punta arriba -> punta a la izquierda
        s = min(2040 / img.width, 250 / img.height)
        img = img.resize((int(img.width * s), int(img.height * s)), Image.LANCZOS)
        tira = Image.new('RGBA', (2048, 256), (0, 0, 0, 0))
        tira.paste(img, ((2048 - img.width) // 2, (256 - img.height) // 2), img)
        p = 'web/jugar/img/taco_t%d_f%d.webp' % (n, k)
        tira.save(p, quality=90, method=6)
        out_paths.append(p)
        if k == 0:
            tira.save('web/jugar/img/taco_t%d_r.webp' % n, quality=90, method=6)
    palo_alto = float((R[y1 - 160] - L[y1 - 160]) * s)
    print('escala', round(s, 3), 'grueso del palo en la tira (cerca del mango):', round(palo_alto, 1), 'px')
    print('CUE_HW sugerido', round(4.5 * 256 / palo_alto, 1), ' CUE_BW sugerido', round(13 * 256 / palo_alto, 1))
    if vista:
        fondo = Image.new('RGBA', (2048, 256 * CUADROS), (32, 100, 58, 255))
        for k, p in enumerate(out_paths):
            fondo.alpha_composite(Image.open(p).convert('RGBA'), (0, 256 * k))
        fondo.convert('RGB').save(vista)


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else None)
