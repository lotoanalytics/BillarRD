# Taco con llamas y cadenas ALREDEDOR que se dejan tal como vienen, y fuego que se mueve (11 dic 2026, taco del Retador).
# Regla del dueño desde este taco: «de aquí en adelante se quedan tal y como están» (no se le quitan las llamas ni las
# cadenas, solo el fondo negro) y el fuego tiene que moverse y verse lo mejor posible. NO deja rastro en la blanca.
#
# Por qué no sirve taco_fuego.py con este taco: el fondo no es negro puro (humo y resplandor), y esa herramienta toma
# como «palo» todo lo que no es negro, así que agarraba media imagen.
#
# Cómo recorta:
#  - Las orillas del palo se buscan solo en las filas donde a la orilla le toca fondo negro (no llama): el último pixel
#    negro antes de 4 pixeles de piedra, cerca de donde debería estar. Con esos puntos se ajusta una recta a cada lado
#    (descartando lo que se sale más de 1.5 px). Dentro de las rectas, opaco.
#  - La punta (casquillo y virola) y el final del mango (bola 8 y tapa) se recortan por su forma.
#  - Todo lo de afuera (llamas, cadenas, chispas) sale del negro con «quitar el negro»: la transparencia sale del brillo
#    y el color se aclara en la misma medida (sin borde negro). El humo gris se deja más suave (35 %) para que en la
#    mesa no se vea como mancha. Lo que queda a más de LEJOS px del palo se borra.
# Cómo anima (CUADROS cuadros que dan la vuelta sin salto):
#  - Capa de fuego = lo naranja y amarillo. Esa capa se ondula hacia la punta (como llama de verdad) y late; dentro del
#    palo las grietas de lava casi no se mueven (solo laten), para no deformar la piedra.
#  - Chispas que salen del fuego, suben y se apagan.
#  - Se guarda también el resplandor para la vista previa (taco_tN_brillo.webp).
# Uso: python3 herramientas/taco_llamas.py imagen.jpg N [vista.png] [modo] [fin] [orilla] [lleno] [aura] [bruma]
#   modo = fuego (llamas que se mueven, taco del Retador) o brillo (cinta y destellos de plata que brillan, taco de
#          la Corona V): los destellos titilan cada uno a su ritmo, una luz corre por la cinta de la cola a la punta y
#          aparecen estrellitas de 4 puntas alrededor.
#   orilla = negro (normal) o salto (cuando el fondo alrededor del taco no es negro sino bruma de color, Corona III)
#   aura = (opcional, 8.º) color del fuego radiante que rodea el taco: morado (Corona III, pedido del dueño: «un fuego
#          morado radiante que lo rodea que se note más»)
#   fin  = cuántas filas del final se recortan por su forma (70 normal; 150 si el mango lleva una corona que sobresale)
import sys
import math
import numpy as np
from PIL import Image
from scipy import ndimage

CUADROS = 8   # (12 para el Rey I: más suave)
LLENO = 0.8   # qué tan llena de brillo tiene que estar una pieza para ser cinta sólida (1.1 = ninguna)
BRUMA = 28   # desde qué brillo se guarda lo suelto de afuera (más bajo = se conserva más el efecto de alrededor)
AURA = None   # color del fuego radiante alrededor del taco (por ejemplo 'morado'); None = sin aura
ORILLA = 'negro'   # 'negro': la orilla es donde termina el fondo negro; 'salto': el salto de brillo (fondo con bruma)
RAYO = False   # modo «rayo» (Taco Relámpago, 14 dic 2026): como neon, pero sin luces que giran; núcleo que quiere reventar y rayitos que brotan
LEJOS = 95   # (con aura el recorte de la tira se agranda solo)


def main(src, n, vista=None, modo='fuego', FIN=70):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    H, W = a.shape[:2]
    mx = a.max(2); mn = a.min(2)
    negro = mx < 14
    yy = np.arange(H)

    # --- dónde está el taco: punta arriba y final abajo ---
    filas = np.where((mx[:, W // 2 - 4:W // 2 + 4] > 30).any(1))[0]
    ytop = filas.min()
    # el palo empieza donde la virola se ensancha (primer ancho >= 22 px alrededor del centro)
    def ancho(y):
        f = mx[y] > 30; c = W // 2
        if not f[c]:
            return 0
        l = c
        while l > 0 and f[l - 1]:
            l -= 1
        r = c
        while r < W - 1 and f[r + 1]:
            r += 1
        return r - l
    ypalo = next(y for y in range(ytop, ytop + 200) if ancho(y) >= 22 and ancho(y + 4) >= 22) + 30
    ybot = max(y for y in range(H) if (mx[y, W // 2 - 30:W // 2 + 30] > 30).sum() > 10)

    # --- orillas del palo con rectas (solo filas donde la orilla da al negro) ---
    Lp, Rp = [], []
    # primera guía: el ancho en la parte de arriba del palo, ensanchando ~1 px cada 100 filas
    w0 = ancho(ypalo); c0 = W / 2
    for y in range(ypalo, ybot - 60):
        gl = c0 - w0 / 2 - (y - ypalo) / 110.0
        gr = c0 + w0 / 2 + (y - ypalo) / 110.0
        xl = None
        for x in range(int(gl) - 12, int(gl) + 10):
            if negro[y, x] and not negro[y, x + 1:x + 5].any():
                xl = x + 1
        xr = None
        for x in range(int(gr) + 12, int(gr) - 10, -1):
            if negro[y, x] and not negro[y, x - 4:x].any():
                xr = x - 1
        if xl is not None:
            Lp.append((y, xl))
        if xr is not None:
            Rp.append((y, xr))

    def recta(p):
        p = np.array(p, float); ok = np.ones(len(p), bool)
        for _ in range(10):
            c = np.polyfit(p[ok, 0], p[ok, 1], 1)
            ok = np.abs(p[:, 1] - np.polyval(c, p[:, 0])) < 1.5
        print('  recta', np.round(c, 4), 'puntos buenos', int(ok.sum()), 'de', len(p))
        return c
    if ORILLA == 'salto':
        # fondo con bruma (no negro): la orilla es el salto de brillo más fuerte cerca de donde la pone el molde de los
        # tacos de temporada (imagen de 512 de ancho: izquierda 242.3 − 0.0102·y, derecha 268.4 + 0.0102·y)
        sm = ndimage.gaussian_filter1d(mx, 1.0, axis=1); gx = np.gradient(sm, axis=1)
        Lp, Rp = [], []
        for y in range(ypalo, ybot - 60):
            k = W / 512.0
            gl, gr = (242.3 - 0.0102 * y) * k, (268.4 + 0.0102 * y) * k
            xs = np.arange(int(gl) - 6, int(gl) + 7); i = int(np.argmax(gx[y, xs]))
            if gx[y, xs[i]] > 8:
                Lp.append((y, xs[i]))
            xs = np.arange(int(gr) - 6, int(gr) + 7); i = int(np.argmin(gx[y, xs]))
            if gx[y, xs[i]] < -8:
                Rp.append((y, xs[i]))
    cl, cr = recta(Lp), recta(Rp)
    L = np.polyval(cl, yy); R = np.polyval(cr, yy)

    X = np.arange(W)[None, :].astype(np.float32)
    borde = np.clip(np.minimum(X - (L[:, None] - 1.0), (R[:, None] + 1.0) - X), 0, 1)
    palo = (yy >= ypalo)[:, None] & (yy <= ybot - FIN)[:, None]
    a_palo = np.where(palo, borde, 0.0)
    dentro = palo & (borde >= 1)

    # punta y final por su forma (lo que no es negro, cerrado y relleno), dentro de una franja cerca del palo
    solido = ndimage.binary_fill_holes(ndimage.binary_closing(mx > 30, np.ones((3, 3)), iterations=2))
    solido = ndimage.binary_opening(solido, np.ones((3, 3)))
    franja_p = (yy < ypalo)[:, None] & (np.abs(X - c0) < w0 / 2 + 4)
    # el final (bola 8 y tapa) está sobre un resplandor casi igual de oscuro (30–38): ahí se pide más brillo (44)
    # y la tapa redondeada se recorta por su forma, sin cortes rectos a los lados
    solido_fin = ndimage.binary_fill_holes(ndimage.binary_closing(mx > 44, np.ones((3, 3)), iterations=2))
    solido_fin = ndimage.binary_opening(solido_fin, np.ones((5, 5)))
    # en cada fila del final, lo permitido es el palo (+2) y solo se ensancha donde algo sobresale por LOS DOS lados
    # (una corona, una tapa); si solo sobresale de un lado es polvo o una chispa pegada y no entra
    Lf, Rf = L - 2, R + 2
    for y in range(max(0, ybot - FIN), min(H, ybot + 3)):
        f = mx[y] > 60; cc = int(round((L[y] + R[y]) / 2))
        if not f[cc]:
            continue
        l = cc
        while l > 0 and f[l - 1]:
            l -= 1
        r = cc
        while r < W - 1 and f[r + 1]:
            r += 1
        if l < L[y] - 2 and r > R[y] + 2:
            Lf[y], Rf[y] = min(l, L[y] - 2) - 1, max(r, R[y] + 2) + 1
    if FIN <= 70:
        Lf, Rf = L - 6, R + 6
    fin = (yy > ybot - FIN)[:, None] & (X >= Lf[:, None]) & (X <= Rf[:, None])
    lab, nl = ndimage.label(solido_fin & fin)
    if nl:
        tam = ndimage.sum(np.ones_like(lab), lab, range(1, nl + 1))
        solido_fin = lab == (int(np.argmax(tam)) + 1)        # solo la pieza grande (bola y tapa)
    forma = ndimage.gaussian_filter(((solido & franja_p) | solido_fin).astype(np.float32), 0.8)
    a_palo = np.maximum(a_palo, forma)
    dentro = dentro | (solido & franja_p) | solido_fin

    # --- afuera: quitar el negro ---
    sat = (mx - mn) / np.maximum(mx, 1)
    a_fuera = np.clip((mx - 10) / 70.0, 0, 1)
    metal = (sat < 0.25) & (mx > 60)                    # cadena: bien opaca
    a_fuera = np.where(metal, np.clip((mx - 25) / 45.0, 0, 1), a_fuera)
    humo = (sat < 0.25) & (mx <= 60)                    # humo gris: suave
    a_fuera = np.where(humo, a_fuera * 0.35, a_fuera)
    cinta_cuerpo = np.zeros((H, W), bool)
    if modo in ('brillo', 'neon'):
        # la cinta de plata es metal: las piezas grandes de afuera van sólidas (rellenas, con orilla suave)
        # la cinta es una banda continua; el polvo de brillo son puntitos sueltos: primero se quitan los puntitos
        # (abierto 3x3) y después se cierran los huecos chicos entre piedras. Sin rellenar, para que una nube de
        # polvo no se vuelva una mancha.
        cinta = ndimage.binary_closing(ndimage.binary_opening(mx > 75, np.ones((3, 3))), np.ones((3, 3)), iterations=2) & ~(a_palo > 0.5)
        lab_c, nc = ndimage.label(cinta)
        if nc:
            tam = ndimage.sum(np.ones_like(lab_c), lab_c, range(1, nc + 1))
            # cinta de verdad: casi toda brillante; una nube de polvo tupida tiene muchos huecos oscuros entre puntitos
            lleno = ndimage.mean((mx > 75).astype(np.float32), lab_c, range(1, nc + 1))
            # y además clara (metal): una banda de brillo de color oscuro (azul marino) es luz, no metal
            claro = ndimage.mean(mx.astype(np.float32), lab_c, range(1, nc + 1))
            lleno = np.where(claro > 120, lleno, 0)
            grande = np.isin(lab_c, np.where((tam > 1500) & (lleno > LLENO))[0] + 1)
            print('  cintas', int(((tam > 1500) & (lleno > LLENO)).sum()), ' nubes de polvo (quedan como luz)', int(((tam > 1500) & (lleno <= LLENO)).sum()))
            grande = ndimage.binary_opening(grande, np.ones((3, 3)))
            # solo el cuerpo de la cinta (sin los rayos finos de las estrellas pegadas, que son luz) va sólido
            grande = ndimage.binary_dilation(ndimage.binary_erosion(grande, iterations=3), iterations=2)
            cinta_cuerpo = grande
            a_cinta = ndimage.gaussian_filter(grande.astype(np.float32), 0.8)
            # lo suelto (destellos, polvo de brillo) es LUZ: transparencia según el brillo y color aclarado, así sobre
            # la mesa se ve como brillo blanco y no como mancha gris
            # (la bruma muy tenue del fondo, brillo < 28, no se guarda: sobre el verde de la mesa se veía como mancha)
            a_fuera = np.maximum(np.clip((mx - BRUMA) / 160.0, 0, 1), a_cinta)
    lejos = ndimage.distance_transform_edt(~(a_palo > 0.5))
    a_fuera *= np.clip((LEJOS - lejos) / 10.0, 0, 1)
    alpha = np.maximum(a_palo, a_fuera)
    col = np.where((alpha > 0.02)[..., None], a / np.maximum(alpha, 0.02)[..., None], 0)
    col = np.where(dentro[..., None], a, np.clip(col, 0, 255))

    # volumen suave en la piedra del palo (no en la lava)
    c = (L + R) / 2; r = np.maximum((R - L) / 2 + 0.5, 1)
    t = np.clip((X - c[:, None]) / r[:, None], -1, 1)
    nz = np.sqrt(np.clip(1 - t * t, 0, 1))
    luz = 0.72 + 0.36 * np.clip(-0.2 * t + 0.98 * nz, 0, 1)
    lava = (a[..., 0] > 110) & (a[..., 0] > a[..., 1] * 1.15)
    piedra = dentro & palo & ~lava
    col = np.where(piedra[..., None], np.clip(col * luz[..., None], 0, 255), col)

    # --- capa de fuego y movimiento ---
    calor = np.clip((a[..., 0] - 90) / 140.0, 0, 1) * np.clip((a[..., 0] - a[..., 2]) / 120.0, 0, 1)
    calor *= (a[..., 0] >= a[..., 1] * 1.02)
    calor = ndimage.gaussian_filter(calor, 0.7)
    mueve = ndimage.gaussian_filter(np.clip(calor * 1.6, 0, 1), 2.0)
    mueve *= np.where(dentro, 0.12, 1.0)
    mueve *= np.where(metal, 0.35, 1.0)                 # la cadena casi quieta
    pre = np.dstack([col * alpha[..., None], alpha])

    rng = np.random.default_rng(31)
    ys_f, xs_f = np.where((calor > 0.4) & ~dentro)
    ch = []
    if modo == 'fuego' and len(ys_f):
        pick = rng.integers(0, len(ys_f), 110)
        ch = [(xs_f[i] + rng.uniform(-5, 5), ys_f[i], rng.uniform(0, 1), rng.uniform(20, 55)) for i in pick]

    Y, Xg = np.mgrid[0:H, 0:W].astype(np.float32)
    frames = []
    if modo == 'neon':
        frames = animar_neon(a, col, alpha, dentro, yy, ytop, ybot, H, W)
    elif modo == 'brillo':
        frames = animar_brillo(a, mx, sat, col, alpha, dentro, lejos, yy, ytop, ybot, H, W, cinta_cuerpo)
    for k in (range(CUADROS) if modo == 'fuego' else []):   # (brillo y neon ya hicieron sus cuadros)
        fase = 2 * math.pi * k / CUADROS
        dy = 3.2 * np.sin(Y / 13.0 + fase) + 1.6 * np.sin(Y / 6.0 + Xg / 5.0 + 2 * fase)
        dx = 2.2 * np.sin(Y / 9.0 + Xg / 7.0 + fase) + 1.0 * np.sin(Y / 4.5 - 2 * fase)
        cy, cx = Y + dy * mueve, Xg + dx * mueve
        w = np.stack([ndimage.map_coordinates(pre[..., i], [cy, cx], order=1, mode='constant') for i in range(4)], -1)
        # late: afuera la llama sube y baja de brillo; adentro las grietas de lava respiran como brasa
        late = 1 + 0.24 * np.sin(Y / 41.0 + fase) * np.sin(Y / 17.0 - fase + 1.3) * np.clip(mueve * 3, 0, 1)
        brasa = 1 + 0.18 * np.sin(fase + Y / 60.0) * (lava & dentro)
        w[..., :3] *= (late * brasa)[..., None]
        sp = np.zeros((H, W), np.float32)
        for (x, y, f0, alto) in ch:
            u = (f0 + k / CUADROS) % 1.0
            px, py = x + 3 * math.sin(u * 6 + f0 * 9), y - u * alto
            ix, iy = int(round(px)), int(round(py))
            if 1 <= ix < W - 1 and 1 <= iy < H - 1:
                sp[iy, ix] += (1 - u) ** 1.5
        sp = np.clip(ndimage.gaussian_filter(sp, 0.9) * 9, 0, 1)
        chispa = np.stack([sp * 255, sp * 185, sp * 70], -1)
        out = np.clip(w[..., :3] + chispa * (1 - w[..., 3:4] * 0.5), 0, 255)
        aout = np.clip(np.maximum(w[..., 3], sp), 0, 1)
        outc = np.where((aout > 0.01)[..., None], out / np.maximum(aout, 0.01)[..., None], 0)
        frames.append((np.clip(outc, 0, 255), aout))

    if AURA:
        frames = poner_aura(frames, dentro, yy, ytop, ybot, H, W, AURA)

    # --- a la tira del juego: punta a la izquierda, 2048 x 256 ---
    bx0 = int(max(0, np.floor(L[ypalo:ybot].min() - LEJOS))); bx1 = int(min(W, np.ceil(R[ypalo:ybot].max() + LEJOS)))
    caja = (bx0, max(0, ytop - 10), bx1, min(H, ybot + 10))
    paths = []
    for k, (c3, al) in enumerate(frames):
        img = Image.fromarray(np.dstack([c3, al * 255]).astype(np.uint8), 'RGBA').crop(caja).rotate(90, expand=True)
        s = min(2040 / img.width, 252 / img.height)
        img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
        tira = Image.new('RGBA', (2048, 256), (0, 0, 0, 0))
        tira.paste(img, ((2048 - img.width) // 2, (256 - img.height) // 2), img)
        p = 'web/jugar/img/taco_t%d_f%d.webp' % (n, k)
        tira.save(p, quality=90, method=6); paths.append(p)
        if k == 0:
            tira.save('web/jugar/img/taco_t%d_r.webp' % n, quality=90, method=6)
            # resplandor para la vista previa: solo lo naranja, difuminado cerca y lejos
            arr = np.asarray(tira).astype(np.float32)
            fu = ((arr[..., 2] > 170) & (arr[..., 2] > arr[..., 0] + 50) & (arr[..., 3] > 60)) if modo == 'neon' else ((arr[..., 0] > 120) & (arr[..., 0] > arr[..., 1] * 1.2) & (arr[..., 3] > 40)) if modo == 'fuego' else ((arr[..., :3].min(2) > 175) & (arr[..., 3] > 60))
            if AURA:   # el resplandor de la vista previa también lleva el color del aura
                fu = fu | ((arr[..., 3] > 50) & (arr[..., 2] > arr[..., 1] + 40) & (arr[..., 0] > arr[..., 1] + 20))
            g = np.zeros_like(arr); g[fu] = arr[fu]; g[..., 3] = fu * 255.0
            cerca = ndimage.gaussian_filter(g, (6, 6, 0)); lejos2 = ndimage.gaussian_filter(g, (22, 22, 0))
            b = np.clip(cerca * 0.9 + lejos2 * 1.6, 0, 255)
            b[..., :3] = np.where(b[..., 3:] > 1, np.clip(b[..., :3] / np.maximum(b[..., 3:] / 255, .01), 0, 255), 0)
            Image.fromarray(b.astype(np.uint8), 'RGBA').save('web/jugar/img/taco_t%d_brillo.webp' % n, quality=85, method=6)
    grueso = (R[ybot - 120] - L[ybot - 120]) * s
    print('escala', round(s, 3), 'grueso del palo cerca del mango en la tira', round(grueso, 1), 'px')
    print('CUE_HW sugerido', round(970 / grueso, 1), ' CUE_BW sugerido', round(970 / grueso * 2.93, 1))
    if vista:
        fondo = Image.new('RGBA', (2048, 256 * CUADROS), (32, 100, 58, 255))
        for k, p in enumerate(paths):
            fondo.alpha_composite(Image.open(p).convert('RGBA'), (0, 256 * k))
        fondo.convert('RGB').save(vista)


AURAS = {   # núcleo (pegado al taco), medio y orilla de afuera
    'morado': ((232, 170, 255), (165, 60, 255), (86, 12, 175)),
    'azul': ((150, 205, 255), (40, 120, 255), (10, 35, 175)),
    'dorado': ((255, 238, 180), (255, 165, 25), (225, 80, 0)),
}


_r = np.random.default_rng(5)
ONDAS = [(_r.uniform(4.5, 12), _r.choice([-1, 1]) * _r.uniform(10, 40), int(_r.integers(1, 4)), _r.uniform(0, 6.3), _r.uniform(0.5, 1.0)) for _ in range(5)] + \
        [(_r.uniform(18, 30), _r.choice([-1, 1]) * _r.uniform(20, 40), 1, _r.uniform(0, 6.3), 0.8)]


def poner_aura(frames, dentro, yy, ytop, ybot, H, W, color):
    # Fuego radiante alrededor del taco, DETRÁS de él: lenguas que suben hacia la punta, laten y dan la vuelta sin salto.
    nucleo, medio, fuera = [np.array(c, np.float32) for c in AURAS[color]]
    cuerpo = ndimage.binary_closing(dentro, np.ones((5, 5)))
    d = ndimage.distance_transform_edt(~cuerpo).astype(np.float32)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    lejos_y = np.clip(np.minimum(yy - ytop, ybot - yy) / 40.0, 0, 1)[:, None]   # se apaga en la punta y en el final
    out = []
    for k, (c3, al) in enumerate(frames):
        f = 2 * math.pi * k / len(frames)
        # largo de las lenguas: cambia a lo largo del taco y con el tiempo (suben hacia la punta = y menor)
        # la lengua se inclina hacia la punta: el ruido se lee más arriba mientras más lejos del taco (Y + 1.2·d)
        Ys = Y + 1.2 * d
        # suma de ondas con largos distintos (no se repite parejo como serrucho); en el tiempo, múltiplos enteros de la
        # vuelta, así el último cuadro empalma con el primero
        n = np.zeros_like(Y)
        for (ly, lx, m, ph, w) in ONDAS:
            n += w * np.sin(Ys / ly + X / lx + m * f + ph)
        n = 0.5 + 0.5 * n / sum(o[4] for o in ONDAS)
        largo = 8 + 72 * np.clip(n, 0, 1) ** 2.2
        t = np.clip(1 - d / np.maximum(largo, 1), 0, 1)               # 1 pegado al taco, 0 en la punta de la lengua
        t = ndimage.gaussian_filter(t, 1.3)                            # orillas suaves
        glow = np.exp(-d / 26.0) * 0.5                                 # resplandor parejo cerca del taco
        inten = np.clip(t ** 1.3 + glow * (0.8 + 0.2 * np.sin(f)), 0, 1) * lejos_y
        inten[cuerpo] = 1.0
        # color: blanco lila en el centro, morado vivo, morado oscuro en la orilla
        u = np.clip(inten, 0, 1)[..., None]
        # el color va del morado de afuera al núcleo claro; afuera NO se oscurece: se desvanece (transparencia)
        colr = np.where(u > 0.7, medio + (nucleo - medio) * ((u - 0.7) / 0.3), fuera * 0.35 + medio * 0.65 + (medio - (fuera * 0.35 + medio * 0.65)) * (u / 0.7))
        aa = np.clip(inten * 1.3, 0, 1) ** 1.25 * 0.95
        aa[cuerpo] = 0.92
        # el taco (lo que ya había) encima del aura
        a1 = al[..., None]; a2 = aa[..., None]
        ao = a1 + a2 * (1 - a1)
        co = np.where(ao > 0.01, (c3 * a1 + colr * a2 * (1 - a1)) / np.maximum(ao, 0.01), 0)
        res = (np.clip(co, 0, 255), ao[..., 0])
        if color == 'dorado':
            res = brasas_y_halo(res, frames[k], cuerpo, d, yy, ytop, ybot, H, W, k, len(frames))
        out.append(res)
    return out


_rb = np.random.default_rng(36)
BRASAS = [(_rb.uniform(0, 1), _rb.uniform(-1, 1), _rb.uniform(0, 1), _rb.uniform(25, 75), _rb.uniform(0.7, 1.6)) for _ in range(170)]


def brasas_y_halo(res, orig, cuerpo, d, yy, ytop, ybot, H, W, k, n):
    # Rey I: (1) halo: la luz de las estelas brilla alrededor como luz de verdad (resplandor suave);
    # (2) orilla: una línea de luz dorada pegada a la silueta del taco que late;
    # (3) brasas doradas que salen de la orilla, suben hacia la punta y se apagan.
    c3, al = res
    oc, oa = orig
    f = 2 * math.pi * k / n
    luz = (oc.max(2) > 150) & (oa > 0.25) & ~cuerpo
    halo = ndimage.gaussian_filter(luz.astype(np.float32), 5) * 1.6 + ndimage.gaussian_filter(luz.astype(np.float32), 14) * 1.4
    halo = np.clip(halo, 0, 1) * (0.85 + 0.15 * np.sin(f + yy[:, None] / 90.0))
    orilla = np.exp(-((d - 1.5) / 2.2) ** 2) * (d > 0) * (0.75 + 0.25 * np.sin(2 * f + yy[:, None] / 40.0))
    lejos_y = np.clip(np.minimum(yy - ytop, ybot - yy) / 40.0, 0, 1)[:, None]
    orilla = orilla * lejos_y
    # brasas: nacen en la orilla (arriba o abajo del taco), suben hacia la punta y se alejan un poco
    sp = np.zeros((H, W), np.float32)
    filas = np.where(cuerpo.any(1))[0]
    y0b, y1b = filas.min() + 30, filas.max() - 30
    for (p0, lado, f0, alto, tam) in BRASAS:
        u = (f0 + k / n) % 1.0
        y = y0b + p0 * (y1b - y0b)
        fila = cuerpo[int(y)]
        xs = np.where(fila)[0]
        if len(xs) == 0:
            continue
        x = (xs.max() + 2) if lado > 0 else (xs.min() - 2)
        px = x + np.sign(lado) * (4 + u * 26 * abs(lado)) + 3 * math.sin(u * 9 + f0 * 7)
        py = y - u * alto
        ix, iy = int(round(px)), int(round(py))
        if 2 <= ix < W - 2 and 2 <= iy < H - 2:
            sp[iy, ix] += tam * (1 - u) ** 1.3 * min(1, u * 6)
    sp = np.clip(ndimage.gaussian_filter(sp, 1.4) * 9, 0, 1)
    sp_g = np.clip(ndimage.gaussian_filter(sp, 4.0) * 3.5, 0, 1)        # brillito alrededor de cada brasa
    oro = np.array([255, 170, 40], np.float32); claro = np.array([255, 240, 190], np.float32)
    capas = [(halo * 0.55, oro), (orilla * 0.9, claro), (sp_g * 0.6, oro), (sp, claro)]
    for (aa, colr) in capas:
        a2 = aa[..., None]; a1 = al[..., None]
        # se suma como luz: encima de lo que hay
        ao = a1 + a2 * (1 - a1)
        c3 = np.where(ao > 0.01, (c3 * a1 * (1 - a2 * 0.6) + colr * a2) / np.maximum(ao, 0.01), 0)
        al = ao[..., 0]
    return (np.clip(c3, 0, 255), al)


def animar_neon(a, col, alpha, dentro, yy, ytop, ybot, H, W):
    # Taco Láser (11 dic 2026): todo lo azul es luz de neón. (1) Una onda de luz corre por las líneas azules del mango
    # a la punta y todo el azul late; (2) resplandor azul alrededor (dos difuminados) que sale del taco; (3) el núcleo del
    # círculo de atrás late fuerte y tres luces con estela GIRAN por su anillo (se ve que el círculo se mueve).
    R_, G_, B_ = a[..., 0], a[..., 1], a[..., 2]
    azul = np.clip((B_ - 130) / 100, 0, 1) * np.clip((B_ - R_ - 40) / 60, 0, 1) * (alpha > 0.2)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    # núcleo del círculo de atrás: la mancha azul más clara en el último 18 % del taco
    # (el punto donde se junta más luz azul y blanca en un círculo de ~12 px; las rayas de la tapa del final son finas)
    blanco = azul * np.clip((a.min(2) - 150) / 80, 0, 1)
    junta = ndimage.gaussian_filter(blanco, 10) * (yy[:, None] > ybot - (ybot - ytop) * 0.18)
    cy, cx = [float(v) for v in np.unravel_index(int(np.argmax(junta)), junta.shape)]
    anillo = (azul > 0.3) & (np.abs(Y - cy) < 60) & ~dentro
    xs = np.where(anillo)[1]
    rx = (float(np.percentile(np.abs(xs - cx), 98)) if len(xs) > 50 else 55.0) - 5
    ry = 21.0
    print('  círculo de atrás en', round(cx), round(cy), 'anillo', round(rx), 'x', ry)
    pre = np.dstack([col * alpha[..., None], alpha])
    frames = []
    n = CUADROS
    for k in range(n):
        f = 2 * math.pi * k / n
        # onda que corre del mango (abajo) a la punta (arriba): sube con el tiempo
        onda = 0.5 + 0.5 * np.sin((Y - ybot) / 70.0 + f * 2)
        late = 0.75 + 0.25 * math.sin(f)
        luz = azul * (0.35 + 0.9 * onda) * late
        out = pre[..., :3] + luz[..., None] * np.array([90, 200, 255], np.float32) * 0.9 * alpha[..., None]
        al = pre[..., 3].copy()
        # resplandor alrededor
        halo = np.clip(ndimage.gaussian_filter(luz, 4) * 1.4 + ndimage.gaussian_filter(luz, 13) * 1.6, 0, 1) * 0.85
        # núcleo del círculo: late fuerte
        d2 = ((X - cx) / 16) ** 2 + ((Y - cy) / 16) ** 2
        nucleo = np.exp(-d2) * (0.55 + 0.45 * math.sin(2 * f)) * 1.2
        if RAYO:
            capa, colc = rayo_cuadro(k, n, halo, cx, cy, azul, dentro, alpha, yy, ytop, ybot, H, W)
            ao = al + capa * (1 - al)
            out = out + colc * capa[..., None]
            outc = np.where((ao > 0.01)[..., None], out / np.maximum(ao, 0.01)[..., None], 0)
            frames.append((np.clip(outc, 0, 255), np.clip(ao, 0, 1)))
            continue
        # tres luces con estela que giran por el anillo
        orb = np.zeros((H, W), np.float32)
        for j in range(3):
            for c in range(16):   # estela
                ang = f + j * 2 * math.pi / 3 - c * 0.07
                px, py = cx + rx * math.cos(ang), cy + ry * math.sin(ang)
                ix, iy = int(round(px)), int(round(py))
                if 0 <= ix < W and 0 <= iy < H:
                    orb[iy, ix] += (1 - c / 16) ** 1.3 * (1.0 if math.sin(ang) > -0.2 else 0.6)
        orb = np.clip(ndimage.gaussian_filter(orb, 4.0) * 40, 0, 1)
        orbg = np.clip(ndimage.gaussian_filter(orb, 9) * 3, 0, 1)
        # el anillo por donde giran, encendido suave
        el = np.abs(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 - 1)
        traza = np.exp(-(el / 0.12) ** 2) * 0.35
        capa = np.clip(np.maximum.reduce([halo, nucleo, orb, orbg * 0.9, traza]), 0, 1)
        colc = np.where((orb + nucleo > 0.5)[..., None], np.array([225, 248, 255], np.float32), np.array([60, 170, 255], np.float32))
        # se suma como luz encima
        ao = al + capa * (1 - al)
        out = (out + colc * capa[..., None]) 
        outc = np.where((ao > 0.01)[..., None], out / np.maximum(ao, 0.01)[..., None], 0)
        frames.append((np.clip(outc, 0, 255), np.clip(ao, 0, 1)))
    return frames


# ---------- Taco Relámpago (14 dic 2026, pedido del dueño) ----------
# El círculo de atrás NO da vueltas: está encendido «como queriendo reventar» (late fuerte y desparejo, con chispazos que
# le salen alrededor). Y como el efecto «Relámpagos» del escudo del clan, del relámpago del taco BROTAN rayitos cortos
# (zigzag con ramitas) que salen de las líneas de luz de la orilla, destellan y se apagan; no se alejan mucho del taco.
_RR = np.random.default_rng(40)
_EVENTOS = None
DEST_RAYITO = [1.0, .45, .85, .25]   # brillo de cada cuadro de un rayito (golpe, baja, otro destello, se apaga)

def _rayo_pts(a, b, rough, it=5):
    pts = [np.array(a, np.float32), np.array(b, np.float32)]; d = rough
    for _ in range(it):
        nuevo = [pts[0]]
        for p0, p1 in zip(pts, pts[1:]):
            m = (p0 + p1) / 2; v = p1 - p0; nn = np.array([-v[1], v[0]]) / (np.linalg.norm(v) + 1e-6)
            nuevo += [m + nn * _RR.normal(0, d), p1]
        pts = nuevo; d *= .55
    return np.array(pts)

def _arbol(a, b, rough, nivel=0):
    pts = _rayo_pts(a, b, rough); out = [(pts, [1.0, .55][nivel])]
    if nivel == 0:
        L = np.linalg.norm(np.array(b) - np.array(a))
        for _ in range(_RR.integers(1, 3)):
            i = _RR.integers(len(pts) // 4, len(pts) * 3 // 4); p = pts[i]
            v = pts[min(i + 3, len(pts) - 1)] - pts[max(i - 3, 0)]
            ang = math.atan2(v[1], v[0]) + _RR.choice([-1, 1]) * _RR.uniform(.4, .9)
            Lr = L * _RR.uniform(.3, .55); q = p + np.array([math.cos(ang), math.sin(ang)]) * Lr
            out += _arbol(p, q, Lr * .22, 1)
    return out

def rayo_cuadro(k, n, halo, cx, cy, azul, dentro, alpha, yy, ytop, ybot, H, W):
    global _EVENTOS
    import cv2
    if _EVENTOS is None:
        # dónde brotan: puntos del relámpago del taco pegados a la orilla del palo
        borde = dentro & ~ndimage.binary_erosion(dentro, iterations=3)
        cerca = ndimage.binary_dilation(borde, iterations=4) & (azul > 0.35)
        largo = ybot - ytop
        ys, xs = np.where(cerca & (yy[:, None] > ytop + largo * .12) & (yy[:, None] < ybot - largo * .04))
        cxs = {}
        _EVENTOS = []
        for j in range(16):                         # 16 rayitos por vuelta, cada uno empieza en un cuadro
            i = _RR.integers(0, len(ys)); y0, x0 = float(ys[i]), float(xs[i])
            fila = np.where(dentro[int(y0)])[0]; mid = (fila.min() + fila.max()) / 2 if len(fila) else W / 2
            lado = 1 if x0 >= mid else -1
            ang = _RR.uniform(-1.05, 1.05)           # hacia afuera, inclinado para arriba o para abajo
            L = _RR.uniform(16, 40)
            b = (x0 + lado * math.cos(ang) * L, y0 + math.sin(ang) * L)
            _EVENTOS.append((int(_RR.integers(0, n)), _arbol((x0, y0), b, L * .25)))
        # chispazos que le salen al núcleo de atrás
        for j in range(8):
            ang = _RR.uniform(0, 2 * math.pi); r0 = 8; L = _RR.uniform(18, 34)
            a0 = (cx + math.cos(ang) * r0, cy + math.sin(ang) * r0); b = (cx + math.cos(ang) * (r0 + L), cy + math.sin(ang) * (r0 + L))
            _EVENTOS.append((int(_RR.integers(0, n)), _arbol(a0, b, L * .3)))
    S = 3
    gl_ = np.zeros((H * S // 2, W * S // 2), np.float32); md = gl_.copy(); co = gl_.copy()   # se dibuja a 1.5x y se achica
    sc = S / 2
    for (k0, ramas) in _EVENTOS:
        e = (k - k0) % n
        if e >= len(DEST_RAYITO):
            continue
        br = DEST_RAYITO[e]
        for pts, gros in ramas:
            q = (pts * sc).astype(np.int32).reshape(-1, 1, 2)
            cv2.polylines(gl_, [q], False, br, max(1, int(9 * sc * gros)), cv2.LINE_AA)
            cv2.polylines(md, [q], False, br, max(1, int(2.6 * sc * gros)), cv2.LINE_AA)
            cv2.polylines(co, [q], False, br, max(1, int(1.1 * sc * gros)), cv2.LINE_AA)
    g = cv2.resize(cv2.GaussianBlur(gl_, (0, 0), 5 * sc), (W, H), interpolation=cv2.INTER_AREA)
    m = cv2.resize(cv2.GaussianBlur(md, (0, 0), .8 * sc), (W, H), interpolation=cv2.INTER_AREA)
    c = cv2.resize(co, (W, H), interpolation=cv2.INTER_AREA)
    glow = np.clip(g * 2.2, 0, 1) * .8; mid = np.clip(m * 1.5, 0, 1); core = np.clip(c * 1.8, 0, 1)
    # núcleo de atrás: encendido, late fuerte y desparejo, como queriendo reventar (nunca gira)
    golpe = [1.0, .8, 1.15, .7, .95, 1.3, .75, 1.05, .85, 1.2, .7, 1.1][k % 12]
    rad = 15 + 4 * (golpe - .9)
    d2 = ((np.arange(W)[None, :] - cx) / rad) ** 2 + ((np.arange(H)[:, None] - cy) / rad) ** 2
    nucleo = np.clip(np.exp(-d2) * 1.25 * golpe, 0, 1)
    nglow = np.clip(np.exp(-d2 / 5.0) * .55 * golpe, 0, 1)
    capa = np.clip(np.maximum.reduce([halo, nucleo, nglow, glow, mid, core]), 0, 1)
    blanco = np.clip(np.maximum(core, nucleo * 1.1), 0, 1)[..., None]
    celeste = np.clip(mid, 0, 1)[..., None]
    colc = np.array([70, 150, 255], np.float32) * (1 - celeste) + np.array([205, 228, 255], np.float32) * celeste
    colc = colc * (1 - blanco) + np.array([255, 255, 255], np.float32) * blanco
    return capa, colc


def animar_brillo(a, mx, sat, col, alpha, dentro, lejos, yy, ytop, ybot, H, W, cinta_cuerpo):
    # destellos (puntitos que brillan más que lo de alrededor): cada uno late a su ritmo
    lumi = mx.astype(np.float32)
    tope = lumi - ndimage.grey_opening(lumi, size=(9, 9))
    tope = np.clip((tope - 35) / 120.0, 0, 1) * (alpha > 0.05)
    lab, nb = ndimage.label(tope > 0.05)
    # solo titilan los puntitos (no los reflejos largos del palo, que se veían como bloques)
    tam = ndimage.sum(np.ones_like(lab), lab, range(1, nb + 1))
    chico = np.concatenate([[False], tam <= 70])
    lab = np.where(chico[lab], lab, 0); tope = tope * (lab > 0)
    rng = np.random.default_rng(32)
    fase = rng.uniform(0, 2 * math.pi, nb + 1)
    vel = rng.choice([1, 2], nb + 1)
    # la cinta y los adornos de plata de afuera: por ahí corre la luz
    # (plata, oro o con piedras: la luz sigue el cuerpo de la cinta)
    plata = ((sat < 0.22) & (mx > 120) & ~dentro) | cinta_cuerpo | ((mx > 140) & ~dentro & (alpha > 0.3))
    capa_luz = ndimage.gaussian_filter(plata.astype(np.float32), 1.0)
    cand_y, cand_x = np.where((lejos > 8) & (lejos < 70) & (yy[:, None] > ytop + 60) & (yy[:, None] < ybot - 40))
    pick = rng.integers(0, len(cand_y), 70)
    estrellas = [(cand_x[i], cand_y[i], rng.uniform(0, 1), rng.uniform(3, 7)) for i in pick]

    def estrella(img, x, y, tam, fuerza):
        r = int(tam * 3) + 2
        ys0, ys1, xs0, xs1 = max(0, y - r), min(H, y + r + 1), max(0, x - r), min(W, x + r + 1)
        yy2, xx2 = np.mgrid[ys0:ys1, xs0:xs1]
        dx, dy = np.abs(xx2 - x) + 0.5, np.abs(yy2 - y) + 0.5
        v = np.exp(-(dx * dy) / (tam * 0.6)) * np.exp(-(dx + dy) / (tam * 2.2)) + np.exp(-(dx ** 2 + dy ** 2) / (tam * 0.9))
        img[ys0:ys1, xs0:xs1] = np.maximum(img[ys0:ys1, xs0:xs1], np.clip(v, 0, 1) * fuerza)
    pre = np.dstack([col * alpha[..., None], alpha])
    frames = []
    largo = (ybot - ytop) + 400
    for k in range(CUADROS):
        t = k / CUADROS
        f = 0.5 + 0.5 * np.sin(fase + vel * 2 * math.pi * t)
        late = (0.15 + 1.35 * f ** 2)[lab] * (lab > 0)
        out = pre[..., :3].copy()
        sube = np.maximum(late - 1, 0) + np.minimum(late - 1, 0) * dentro   # afuera solo sube; si baja, baja la transparencia
        out += sube[..., None] * (tope[..., None] * pre[..., :3]) * (lab > 0)[..., None]
        py = ybot + 200 - t * largo                     # la luz corre por la cinta de la cola a la punta
        ola = np.exp(-((yy - py) / 80.0) ** 2)[:, None]
        out += capa_luz[..., None] * ola[..., None] * np.array([255, 250, 255]) * 0.55
        st = np.zeros((H, W), np.float32)
        for (x, y, f0, tam) in estrellas:
            u = (f0 + t) % 1.0
            if u < 0.45:
                estrella(st, int(x), int(y), tam, math.sin(u / 0.45 * math.pi))
        out += np.stack([st * 245, st * 245, st * 255], -1)
        a_k = pre[..., 3] * np.clip(1 + np.minimum(late - 1, 0) * tope * (~dentro), 0, 1)
        aout = np.clip(np.maximum(a_k, st), 0, 1)
        out = np.clip(out, 0, 255)
        outc = np.where((aout > 0.01)[..., None], out / np.maximum(aout, 0.01)[..., None], 0)
        frames.append((np.clip(outc, 0, 255), aout))
    return frames


if __name__ == '__main__':
    if len(sys.argv) > 4 and sys.argv[4] == 'rayo':
        RAYO = True; sys.argv[4] = 'neon'
    if len(sys.argv) > 6:
        ORILLA = sys.argv[6]
    if len(sys.argv) > 7:
        LLENO = float(sys.argv[7])
    if len(sys.argv) > 8 and sys.argv[8] != '-':
        AURA = sys.argv[8]
    if len(sys.argv) > 9:
        BRUMA = float(sys.argv[9])
    if len(sys.argv) > 10:
        CUADROS = int(sys.argv[10])
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else None,
         sys.argv[4] if len(sys.argv) > 4 else 'fuego', int(sys.argv[5]) if len(sys.argv) > 5 else 70)
