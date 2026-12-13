#!/usr/bin/env python3
"""Carita de cada Guardián para el marcador de la partida (13 dic 2026).
Corta un cuadrado alrededor de la cara (centro x, y y lado, en px de la imagen de 756 × 1344) y lo guarda en 256 × 256.
Uso: python3 herramientas/guardian/guardian_caras.py      → web/jugar/img/guardian_<provincia>_cara.webp
Al agregar un Guardián nuevo: poner aquí el centro de su cara."""
import os
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(A, '..', '..', 'web', 'jugar', 'img')
CARA = {'santo_domingo': (378, 290, 230), 'la_altagracia': (378, 305, 230), 'distrito_nacional': (345, 410, 230),
        'santiago': (376, 270, 240), 'la_vega': (376, 290, 230), 'puerto_plata': (376, 290, 230), 'san_juan': (376, 275, 240),
        'duarte': (388, 200, 230), 'san_pedro_de_macoris': (376, 265, 240)}
for k, (x, y, s) in CARA.items():
    im = Image.open(os.path.join(A, f'guardian_{k}_original.jpg')).convert('RGB')
    im.crop((x - s // 2, y - s // 2, x + s // 2, y + s // 2)).resize((256, 256), Image.LANCZOS).save(os.path.join(D, f'guardian_{k}_cara.webp'), quality=88)
    print(k)
