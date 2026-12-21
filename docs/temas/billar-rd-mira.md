# Billar RD — La mira (línea de apuntar)

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- `drawGuide` dibuja la línea; `castRay` y `rayoParedes` calculan hasta dónde llega usando **las mismas gomas (`SEG`) y huecos (`HOYO`) de la física**: la línea llega a donde la bola de verdad toca la banda y, si va por la boca de una tronera, entra hasta el hueco. `hastaBanda` (líneas después del choque) usa lo mismo.
- Con la blanca pegada a una banda, esa banda solo cuenta si se apunta claramente hacia ella (más de ~3,5°): así la línea no se borra al apuntar por la orilla. **Solo para la línea de la blanca:** las rayas de después del choque no usan esa regla (`rayoParedes(...,sinToque)`), así no saltan de larga a corta (v316).
- Círculo del choque (bola fantasma) + dos rayas después del choque: la de la bola tocada y la de la blanca. Su largo depende de la Puntería del taco.
- **Estilo 8 Ball Pool (v314):** centro blanco liso con borde negro a cada lado (`PERFIL_GUIA`, `GUIA_TEX`), punta redonda al final de las rayas de después del choque (`GUIA_PUNTA`, `puntaTex`) y el círculo del choque blanco con borde negro (`ringTex`).
- **Hasta la banda (v314):** `rayoParedes` da dónde para el CENTRO de la bola; `hastaBanda` alarga la raya hasta la goma misma (lo que se ve), como mucho 2,5 radios, sin salir de la mesa. Si la frena la puntería o la boca de una tronera, queda igual.
- Textura suave con mipmaps (`GUIA_TEX`), sin serrucho. Paños claros usan `guia:[r,g,b]` del tema.
- **Movimiento:** vista de arriba: tocar y soltar apunta a ese punto; arrastrar empuja la mira de lado (70 % del movimiento del dedo, más suave cerca de la blanca: `miraArrastre`, `MIRA_GANA`, `MIRA_MINDIST`). Vista 3D: arrastrar de lado gira. La mira se desliza suave (`aimMeta`) y la rueda de la derecha afina.

## Cambios (los más nuevos arriba)

- v316 · 21 dic 2026 — Con la bola tocada pegada a una banda, su raya saltaba de larga a corta → la regla de «blanca pegada» ya no se usa en las rayas de después del choque
- v314 · 21 dic 2026 — La raya de la bola tocada se cortaba antes de la banda → llega hasta la goma (`hastaBanda`); raya y círculo del choque como 8 Ball Pool: blanca con borde negro y punta redonda
- v305 · 20 dic 2026 — La mira, arreglada
- v293 · 19 dic 2026 — La raya no traspasa la mesa y la fuerza del taco se nota
- v290 · 19 dic 2026 — La línea de apuntar sin serrucho e invitar amigos al clan
- v278 · 16 dic 2026 — La mira se desliza suave, como en 8 Ball Pool
- v269 · 16 dic 2026 — volvió el círculo del choque en la línea de apuntar
- v268 · 16 dic 2026 — la franja de las rayadas sin serrucho
- v248 · 15 dic 2026 — línea de apuntar más gruesa y con textura
