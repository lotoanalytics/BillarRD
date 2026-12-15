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
        'duarte': (388, 200, 230), 'san_pedro_de_macoris': (376, 265, 240),
        # 14 dic 2026: los 16 nuevos
        'san_cristobal': (385, 395, 240),
        'monsenor_nouel': (445, 275, 240),
        'la_romana': (400, 275, 240),
        'espaillat': (372, 290, 240),
        'azua': (405, 360, 240),
        'barahona': (355, 290, 240),
        'valverde': (405, 360, 240),
        'monte_plata': (482, 600, 240),
        'peravia': (330, 300, 240),
        'hermanas_mirabal': (364, 250, 240),
        'samana': (455, 335, 240),
        'maria_trinidad_sanchez': (410, 320, 240),
        'monte_cristi': (385, 350, 240),
        'sanchez_ramirez': (362, 445, 240),
        'hato_mayor': (410, 340, 240),
        'el_seibo': (412, 360, 240),
        # 15 dic 2026
        'dajabon': (395, 285, 240),
        'san_jose_de_ocoa': (385, 320, 240),
        'santiago_rodriguez': (385, 335, 240),
        'bahoruco': (390, 345, 240),
        'independencia': (365, 630, 240),
        'pedernales': (400, 370, 240),
        'elias_pina': (385, 375, 240)}
for k, (x, y, s) in CARA.items():
    im = Image.open(os.path.join(A, f'guardian_{k}_original.jpg')).convert('RGB')
    im.crop((x - s // 2, y - s // 2, x + s // 2, y + s // 2)).resize((256, 256), Image.LANCZOS).save(os.path.join(D, f'guardian_{k}_cara.webp'), quality=88)
    print(k)
