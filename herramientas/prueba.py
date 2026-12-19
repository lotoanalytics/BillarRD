#!/usr/bin/env python3
"""19 dic 2026 — Versión de prueba de Billar RD (web/prueba/).
   python3 herramientas/prueba.py copiar   → copia el juego (web/jugar/index.html) a la prueba (web/prueba/index.html)
   python3 herramientas/prueba.py pasar    → pasa lo probado (web/prueba/index.html) al juego (web/jugar/index.html)
La prueba es el MISMO archivo con dos cambios: <base href="/jugar/"> (usa las mismas imágenes) y su propio manifest.
El juego sabe que es la prueba por la dirección (/prueba/) y pone el letrero «PRUEBA» y el botón de instalar."""
import sys, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / 'web'
JUEGO, PRUEBA = R / 'jugar' / 'index.html', R / 'prueba' / 'index.html'
BASE = '<base href="/jugar/">'
MAN_J = '<link rel="manifest" href="manifest.webmanifest">'
MAN_P = '<link rel="manifest" href="/prueba/manifest.webmanifest">'
def a_prueba(s):
    assert MAN_J in s, 'no encontré el manifest del juego'
    return s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + BASE, 1).replace(MAN_J, MAN_P, 1)
def a_juego(s):
    assert BASE in s and MAN_P in s, 'esto no parece la versión de prueba'
    return s.replace('\n' + BASE, '', 1).replace(MAN_P, MAN_J, 1)
modo = sys.argv[1] if len(sys.argv) > 1 else ''
if modo == 'copiar': PRUEBA.write_text(a_prueba(JUEGO.read_text())); print('Listo: el juego se copió a la prueba')
elif modo == 'pasar':
    JUEGO.write_text(a_juego(PRUEBA.read_text())); print('Listo: la prueba pasó al juego (acuérdate de subir CACHE en web/jugar/sw.js)')
else: print(__doc__)
