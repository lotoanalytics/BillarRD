"""Limpia los bordes de los escudos de liga (pedido del dueño: que no se vean mal recortados).
Uso: python3 limpiar_escudo.py <entrada.webp> <salida.webp> [normal|retador]
- normal: se queda solo con la figura (las partes opacas y lo que está pegado a ellas), quita manchas,
  chispas sueltas y halos oscuros alrededor, y deja el borde suave (sin serrucho).
- retador: además arregla el ala derecha (copia la izquierda en espejo donde le faltaba), suaviza
  el borde del humo oscuro para que se desvanezca y le pone detrás un resplandor de fuego."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

ent, sal = sys.argv[1], sys.argv[2]; modo = sys.argv[3] if len(sys.argv) > 3 else 'normal'
im = Image.open(ent).convert('RGBA'); E = 3                      # se trabaja al triple para bordes finos
im = im.resize((im.width * E, im.height * E), Image.LANCZOS)
a = np.array(im).astype(np.float32); H, W = a.shape[:2]
rgb, al = a[..., :3], a[..., 3] / 255

def suave(m, r): return np.array(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

if modo == 'retador':
    # 1) ala derecha: donde falta, se copia la izquierda en espejo (el escudo es simétrico)
    eje = 161.5 * E; xs = np.arange(W); espejo = np.clip((2 * eje - xs).round().astype(int), 0, W - 1)
    zona = np.zeros((H, W), bool); zona[int(60*E):int(215*E), int(238*E):] = True
    am = al[:, espejo]; rgbm = rgb[:, espejo]
    usar = zona & (am > al)
    peso = suave(usar.astype(np.float32), 2 * E) * zona
    rgb = rgb * (1 - peso[..., None]) + rgbm * peso[..., None]; al = np.maximum(al, am * peso)
    # 2) borde del humo: se desvanece suave en vez de cortarse en serrucho
    base = suave((al > .5).astype(np.float32), 10 * E)
    lum = rgb.mean(axis=2)
    brillo = np.clip((lum - 60) / 90, 0, 1)          # el fuego (claro) se queda; el humo (oscuro) se desvanece en la orilla
    al = np.minimum(al, np.clip(base * 1.6 - .25, 0, 1) * (1 - brillo) + brillo * al)
    al = suave(al, .8 * E)
    # 3) resplandor de fuego detrás, con lenguas suaves
    yy, xx = np.mgrid[0:H, 0:W]; cx, cy = 161 * E, 158 * E
    r = np.hypot(xx - cx, yy - cy) / (160 * E); th = np.arctan2(yy - cy, xx - cx)
    rng = np.random.default_rng(7); lengua = np.zeros_like(r)
    for k, amp in [(7, .10), (13, .07), (23, .05)]:
        lengua += amp * np.sin(k * th + rng.uniform(0, 6.3)) 
    borde = .93 + lengua - .12 * np.clip((yy - cy) / (160 * E), 0, 1)   # las llamas suben más que bajan
    g = np.clip((borde - r) / .42, 0, 1) ** 1.3
    fuego = np.zeros((H, W, 4), np.float32)
    col = np.stack([255 * np.ones_like(r), 70 + 120 * g, 20 + 30 * g], -1)
    fuego[..., :3] = col; fuego[..., 3] = g * .8
    orilla = np.minimum.reduce([xx, W - 1 - xx, yy, H - 1 - yy]) / (22 * E)   # que el resplandor no choque con el borde de la imagen
    fuego[..., 3] = suave(fuego[..., 3] * np.clip(orilla, 0, 1) ** 1.5, 5 * E)
    # juntar: imagen encima del fuego
    A = al; F = fuego[..., 3]
    outA = A + F * (1 - A)
    out = (rgb * A[..., None] + fuego[..., :3] * F[..., None] * (1 - A[..., None])) / np.maximum(outA[..., None], 1e-4)
    res = np.dstack([out, outA * 255])
else:
    nucleo = al > .9
    lab, n = nd.label(nucleo); tam = nd.sum(nucleo, lab, range(1, n + 1))
    grande = np.isin(lab, 1 + np.where(tam > tam.max() * .02)[0])   # solo las piezas grandes (fuera chispas y manchas)
    grande = nd.binary_closing(grande, iterations=2 * E); grande = nd.binary_fill_holes(grande)
    lum = rgb.mean(axis=2)
    # alrededor de la figura: se queda solo lo claro (brillo) y pegado a ella; lo oscuro (halo sucio) se va
    cerca = suave(nd.binary_dilation(grande, iterations=2 * E).astype(np.float32), 1.2 * E)
    claro = np.clip((lum - 90) / 80, 0, 1)
    fuera = al * cerca * claro * .8
    dentro = suave(grande.astype(np.float32), .9 * E)
    al = np.maximum(np.minimum(al, dentro) , fuera)
    al = np.where(dentro > .98, np.maximum(al, 1.0), al)          # rellena huequitos dentro de la figura
    res = np.dstack([rgb, al * 255])
out = Image.fromarray(np.clip(res, 0, 255).astype(np.uint8), 'RGBA').resize((W // E, H // E), Image.LANCZOS)
out.save(sal, 'WEBP', quality=92, method=6)
print('listo', sal)
