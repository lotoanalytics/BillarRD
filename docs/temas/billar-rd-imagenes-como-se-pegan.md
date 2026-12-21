# Billar RD — Cómo se pegan las imágenes (mesas, tacos, marcos)

Parte de la guía dividida por tema. Copia de las secciones 6 y 7 de `docs/GUIA.md`. Método detallado de mesas en `billar-rd-mesas-metodo` y `docs/MESAS.md`.

## Cómo se pegan las imágenes (procedimiento exacto)

### 6.1 Lo que se le pide a la otra IA

**Mesa:** vista totalmente desde arriba, plana, **vertical (el doble de alta que de ancha)**, la mesa llena toda la imagen sin margen, bandas iguales en los 4 lados, 6 troneras (4 esquinas + 2 en el centro de los lados largos), paño liso con solo un emblema pequeño y suave, sin bolas, sin taco, sin letras.

**Taco:** **completo**, recto, vertical, punta arriba con casquillo blanco, mango abajo, fondo negro puro, sin brillos, destellos, rayos, sombras ni letras.

Prompts completos para copiar:

```
Imagen de una mesa de billar vista totalmente desde arriba, plana, sin perspectiva ni inclinación. Formato VERTICAL: el doble de alta que de ancha (ejemplo 1080 x 2160). La mesa llena toda la imagen, sin fondo ni margen alrededor. Bandas de madera iguales en los 4 lados, de unos 80 px de grueso. 6 troneras negras redondas: 4 en las esquinas y 2 en el centro de los lados largos. El paño liso y parejo, sin escudo ni dibujo grande; solo líneas finas decorativas cerca de las bandas y un emblema pequeño y suave en el centro. Sin bolas, sin taco, sin sombras raras, sin letras.
Colores y estilo: [LÍNEA DEL NIVEL]
```

```
Imagen de un taco de billar COMPLETO, recto y vertical, con la punta arriba y el mango abajo, centrado. Formato vertical alto y estrecho (ejemplo 512 x 2048). El taco ocupa casi todo el alto. Es largo y delgado como un taco real: punta fina con casquillo blanco arriba, y se va engrosando poco a poco hasta el mango abajo. Fondo negro puro y liso. Sin brillos, sin destellos, sin rayos, sin sombra, sin reflejo en el piso, sin letras.
Colores y estilo: [LÍNEA DEL NIVEL]
```

Líneas de nivel:
- NIVEL 1: madera oscura con adornos de oro brillante, hojas de laurel doradas, rubíes rojos; paño verde esmeralda oscuro.
- NIVEL 2: plata pulida con azul eléctrico brillante, zafiros azules; paño azul marino profundo.
- NIVEL 3: morado intenso con plata, gemas verdes esmeralda; paño morado oscuro.
- NIVEL 4: oro antiguo con gemas rojas y verdes alternadas; paño verde botella.
- NIVEL 5: plata pulida con zafiros azules pequeños, estilo sobrio; paño gris azulado oscuro.

(Los prompts de las mesas de diseño de la Tienda están en `billar-rd-tienda-mesas.md`; los de marcos y fondos en `billar-rd-marcos-perfil.md`.)

### 6.2 Cómo se pega la mesa

- Se amplía cada esquina ×3 con cuadrícula cada 20 px y se miden 4 líneas por eje:
  `ox = [borde exterior izq, borde del paño izq, borde del paño der, borde exterior der]`, igual `oy` arriba/abajo.
- **El "borde del paño" es donde rebota la bola** (la nariz de la banda). Si la imagen trae la goma de la banda dibujada, se mide hasta la nariz, no hasta el metal.
- Esos números van en `TSLICE[n]`. El juego corta la imagen en 9 partes y estira solo el centro, así las esquinas y bandas no se deforman.
- La imagen se guarda como `img/mesa_tN.jpg` y su miniatura `img/mini_mesa_tN.jpg`; la ruta va en `TSRC[N]`.
- Se ajustan al color de la mesa nueva:
  - las gomas 3D (`top`, `face`, `jaw` en `THEMES[n]`) al color del paño/goma de la imagen;
  - el faldón (`sk0`, `sk1`) y las líneas decorativas del faldón al metal o madera de la mesa;
  - los aros de las troneras (`ring`, `rim` en `TSLICE[n]`), y se quita el brillo `glow` si la mesa no es de neón;
  - el fondo de la pantalla detrás de la mesa (CSS `body.<tema>`), para que no choque con los colores;
  - el nombre de la mesa (`THEMES[n].n`) si ya no corresponde a los colores.

### 6.3 Cómo se pega el taco

- Recorte **por forma**, no por color: por cada fila se encuentra el borde izquierdo y derecho del taco, se suavizan esos bordes a lo largo (filtro mediana 25 + promedio 9) y se traza el borde recto con 1 px suave.
  - **Por qué:** recortar por color se comía las partes oscuras del taco (se veía "desgastado"). Con el borde suavizado queda recto y limpio.
  - Si el taco tiene adornos que sobresalen (como la garra del Dragón), esa parte se recorta pixel por pixel para que no quede fondo negro entre las puntas.
- Se gira para que la **punta quede a la izquierda** y se pone en una tira de **2048 × 256** (medida de potencia de 2).
  - **Por qué:** así el celular puede usar versiones reducidas del taco (mipmaps) más filtro anisotrópico y se ve nítido de cerca y de lejos.
- Se guarda como `img/taco_tN.webp`; la ruta va en `CSRC[N]`.
- El grosor se ajusta en `CUE_HW` (medio ancho en la mesa) y `CUE_BW` (ancho en la barra JALA) según cuánto ocupe el taco dentro de la tira. Regla: `HW ≈ 4.5 × 256 / alto_del_taco_en_la_tira` y `BW ≈ 13 × 256 / alto_del_taco_en_la_tira` (el nivel 1 es un poco más grueso a propósito).
- El taco se dibuja **encima de todo** (sin prueba de profundidad) para que no se meta debajo de la banda, y **sin sombra**.
- La herramienta de recorte guarda una vista previa sobre fondo fucsia para revisar los bordes antes de pegarlo.

### 6.4 Estado de las imágenes (Reyes)

| Nivel | Mesa (`TSLICE`) | Taco | Estado |
|---|---|---|---|
| 1 Trono Dorado | `ox [6,81,639,714] oy [10,83,1179,1262]` | alto 167 en la tira, HW 8, BW 24 | Puesto (7 dic 2026) |
| 2 Platino Real | `ox [4,67,652,714] oy [5,65,1207,1270]` | alto 126, HW 9.2, BW 26 | Puesto (7 dic 2026) |
| 3 Amatista Real (morado) | `ox [4,64,653,715] oy [5,65,1202,1262]` | alto 69, HW 16.7, BW 48 | Puesto (7 dic 2026) |
| 4 Oro Esmeralda | `ox [5,63,655,713] oy [5,67,1207,1267]` | alto 109, HW 10.6, BW 30 | Puesto (7 dic 2026) |
| 5 Guardián (plata) | `ox [2,63,656,717] oy [2,65,1207,1267]` | alto 90, HW 12.8, BW 37 | Puesto (7 dic 2026) |

Mesas de todos y de la Tienda: Clásica (tema 0), Futurista (tema 1), Dragón Rojo (tema 7), Quisqueya (tema 8), Carnaval (tema 9), Cocodrilo (tema 10), Águila Real (tema 11), Tiburón (tema 12), Volcán (tema 13), Hielo (tema 14); taco León (tema 15, la mesa pendiente), Cobra (tema 16), Neón Urbano (tema 17), Playa Caribe (tema 18), Diamante (tema 19), Pirata (tema 20), Jaguar (tema 21) — medidas en `billar-rd-tienda-mesas.md`.

---

## Marcos de perfil (corona del puesto)

- 5 marcos/coronas alrededor de la foto, creados por la otra IA, normalizados para que el hueco de la foto quede en el mismo sitio (centro 160,195, radio 100, lienzo 320×375).
  - **Por qué:** antes la corona tapaba la cara y se veía desalineado.
- Orden por nivel (decidido por el dueño): #1 laurel dorado, #2–3 azul, #4–8 morado, #9–16 dorado con gemas, #17–32 plata.
- El mismo marco sale en todas partes: inicio, marcador de la partida, mapa, tabla y perfil de amigos.
- Aparte están los **marcos de la Tienda**, que cambian toda la tarjeta del perfil y el fondo (`billar-rd-marcos-perfil.md`).


## Más reglas de imágenes

- Imágenes siempre como archivos aparte en `img/`, nunca dentro del código.
- Imagen cambiada → nombre de archivo nuevo (mejor) o subir `CACHE` en `sw.js`.
- Revisar siempre la imagen ampliada (esquinas, bordes, troneras) antes de publicar.
- Íconos de provincia: recorte en círculo ajustado al borde dorado, 320 × 320, fondo transparente.
- Fondos de Guardián: 1280 × 720 webp, `img/guardian_<prov>_fondo.webp`.
- Tarjetas del inicio: 540 × 960 webp (`img/modo_*.webp`).
