# Mesa base — la Clásica Pro

Esta carpeta guarda **la mesa base** del juego: la **Clásica Pro**, la mesa dibujada por código a la medida exacta de las troneras, bandas y madera del juego (función `drawTablePro` en `web/jugar/index.html`). El 10 de diciembre de 2026 la Clásica del juego pasó a usar la imagen del dueño (`mesa_t22_grok.jpg`), pero **esta forma es la medida de todas las mesas** y se guarda aquí para cuando se necesite (regla del dueño).

## Archivos

| Archivo | Qué es | Para qué sirve |
|---|---|---|
| `clasica_pro_base_720x1280.png` | La Clásica Pro exportada a 720 × 1280 con franjas negras de 8 px a los lados (es la medida que entrega la otra IA). | **La que se le manda a la otra IA** para que haga una mesa nueva encima, cambiando solo el diseño. |
| `clasica_pro_sin_franjas_703x1280.png` | La misma sin las franjas (703 × 1280), tal como se monta en el juego. | Para comparar o volver a ponerla como mesa. |
| `clasica_pro_en_el_juego.jpg` | Captura del dueño de la Clásica Pro en la vista previa del juego (desde arriba). | Referencia de cómo se ve montada. |

Copia de la misma base: `herramientas/mesa_base_grok_720x1280.png` (la usa la guía vieja).

## Medidas (píxeles de la imagen de 720 × 1280)

- Centro de los 6 huecos: esquinas (53.7, 45.7) · (665.2, 45.6) · (53.6, 1234.2) · (665.2, 1234.1); medios (39.6, 639.8) · (679.1, 639.9).
- Madera: 8 a 49 px a los lados, 0 a 41 px arriba y abajo. Bandas: hasta 72 px a los lados y 64 px arriba. Paño: de 72 a 648 px de ancho y de 64 a 1216 px de alto.
- En el juego (unidades de la mesa): paño 500 × 1000, madera `M=55`, banda `CB=19`, tronera de esquina centro (−15, −15) radio 32, tronera del medio centro −27 radio 25.

## Cómo volver a usarla en el juego

La Clásica Pro sigue en el código: si `TSRC[22]` se quita (o la imagen no ha llegado), el juego dibuja la Clásica Pro con `drawTablePro`. Para hacer una mesa nueva con esta base, ver `docs/MESAS.md`.
