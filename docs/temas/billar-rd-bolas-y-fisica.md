# Billar RD — Bolas, física, bandas y troneras

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- 1 unidad = 2.54 mm. Mesa 500 × 1000 unidades de paño; bola R = 15.
- Una sola física para todo: `physTick` (juego, Guardián y en línea). Si se cambia, cambia para todos.
- Fricción de deslizamiento 0.2 (`MUS`), rodamiento 0.01 (`MUR`), choque entre bolas 0.94. La bola desliza y luego rueda. 12 pasos por cuadro.
- **Bandas y troneras de verdad:** gomas como segmentos (`SEG`, con las bocas en ángulo) y huecos (`HOYO`, cae si el centro entra a `r-1`). Banda pierde más fuerza mientras más duro llega (0.9 a 0.6).
- Cada rotura sale distinta.
- **Número de la bola (v314):** la orilla del círculo blanco se suaviza unos 2 píxeles según lo grande que se ve la bola (`kq`), y sobre el círculo el brillo de la luz baja un 85 % y no se pasa de blanco (`nm`): el número siempre se lee.
- **Dibujo de la bola** (sombreado `PBall`): color, franja de las rayadas con orilla suave, número en un círculo blanco (`.56` de radio) con imagen de 256 (`DS`, `hacerDigitos`) y `texture2D(...,-.6)` para nitidez. Tamaño en pantalla `BOLA_VISTA=1`.
- **OJO:** nunca poner comentarios `//` dentro de los textos de los sombreados (se come el código que sigue y el juego no arranca).

## Cambios (los más nuevos arriba)

- v314 · 21 dic 2026 — El círculo del número se veía como un serrucho y el brillo tapaba el número → orilla suavizada según el tamaño en pantalla (`kq`) y sobre el círculo el brillo casi no se pinta (`nm`)
- v306 · 20 dic 2026 — Números de las bolas más nítidos
- v270 · 16 dic 2026 — bolas al tamaño de antes y menos trabajo cuando la mesa está quieta
- v267 · 16 dic 2026 — números de las bolas más grandes y nítidos
- v266 · 16 dic 2026 — las bolas se ven más grandes (como en 8 Ball Pool)
- 8 dic 2026 — Troneras bien hechas en todas las mesas
- 8 dic 2026 — Troneras organizadas (como manda la regla) y física de troneras de verdad
- 10 dic 2026 — Troneras de verdad y mesa más realista
- 10 dic 2026 — Troneras y bandas como en 8 Ball Pool
- 10 dic 2026 — El Trono Dorado con la forma de la Clásica Pro
- 10 dic 2026 — Corte de las bandas visible y Clásica Pro más realista
- 10 dic 2026 — Trono Dorado dibujado por código
- 10 dic 2026 — Trono Dorado con la imagen de Grok que sí cayó en su sitio
- 10 dic 2026 — La franja gris de la izquierda
- 10 dic 2026 — Bolas más grandes y movimiento más suave, medido con un video de 8 Ball Pool
- 13 dic 2026 — La máquina no le tira a tu bola
- 13 dic 2026 — Bolas con punto negro y parpadeo al cambiar de sección
- 7 dic 2026 — Física separada en `physTick`
