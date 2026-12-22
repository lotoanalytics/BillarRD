# Billar RD — Taco, fuerza, poderes y gemas

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Barra JALA** (izquierda): se jala el taco para dar fuerza. `jalarPoder` suma fuerza según el poder Fuerza del taco; `fuerzaX` multiplica la velocidad (al romper hasta +50 %).
- Curva de fuerza: `(0.15 + 7.85 × p^1.8) m/s`, máximo 8 m/s.
- **Poderes de cada taco:** Fuerza, Puntería (largo de las rayas), Giro (efecto), Tiempo. **Gemas** (3 niveles) suben los poderes; salen del Cofre Misterioso.
- **EFECTO** (círculo de la derecha): dónde se le pega a la blanca; el corrido y el retroceso salen de la física.
- Botón **TACO** en la partida para cambiar de taco. La máquina usa tacos de la tienda.
- Dibujo: tira de 2048 × 256, punta a la izquierda, encima de todo y sin sombra (`CSRC[N]`, grosor `CUE_HW`/`CUE_BW`). Tacos especiales con efectos (fuego, relámpago, láser, corazones).
- Cómo se recorta y pega un taco nuevo: ver `billar-rd-imagenes-como-se-pegan`.

## Cambios (los más nuevos arriba)

- v322 · 21 dic 2026 — Taco Cupido: gas rosado con corazones pegado a las dos orillas, todo el largo (antes una espiral, «la culebrilla»); sin restos de cintas y ramas en la barra y la vista previa (`herramientas/taco_gas_orilla.py`, cuadros `taco_t25_g0..15`)
- v289 · 19 dic 2026 — Alas + relámpagos: el mismo relámpago de siempre
- v277 · 16 dic 2026 — La gema Grande ya no se sale del borde del botón
- v276 · 16 dic 2026 — Imágenes nuevas de las gemas
- v274 · 16 dic 2026 — Imágenes de las gemas y sin poderes en las tarjetas
- v272 · 16 dic 2026 — Cada rotura sale distinta y la fuerza pesa más al romper
- v271 · 16 dic 2026 — Poderes de los tacos, gemas y reloj del turno
- v231 · 14 dic 2026 — Taco Relámpago: núcleo que quiere reventar, rayitos que brotan y relámpago al golpear
- v230 · 14 dic 2026 — Relámpago de verdad: de repente, sin centro prendido
- v229 · 14 dic 2026 — Relámpagos vivos en la mesa Relámpago
- 8 dic 2026 — Se quitó el Taco Futurista
- 10 dic 2026 — Tacos redondos y más visibles
- 10 dic 2026 — Taco nuevo «Calavera de Fuego» con llamas que se mueven
- 10 dic 2026 — Rastro de fuego de la blanca con el taco Calavera de Fuego
- 10 dic 2026 — Taco nuevo «Cupido» (25) con brillos que se mueven y rastro de corazones
- 10 dic 2026 — Tacos más grandes y con brillo en la mesa
- 11 dic 2026 — Golpe del taco y bolas como en un video real
- 11 dic 2026 — Taco del Rey I (36), Corona I, el mejor del juego
- 11 dic 2026 — Taco «Láser» (39): dispara un láser en vez de golpear
- 11 dic 2026 — Taco Cupido: se le quitaron las cintas y ramas que traía alrededor
- 12 dic 2026 — Efectos del escudo rehechos: llamas de luz de verdad
- 12 dic 2026 — Llamas más lentas y color del escudo y de los tacos
- 12 dic 2026 — Efecto «Relámpagos» y siglas de color
- 12 dic 2026 — Relámpagos con pausas y más realistas
- 13 dic 2026 — Las llamas pasan a las alas
- 13 dic 2026 — Fuego fijo en las alas
- 13 dic 2026 — Esquinas encendidas, mesa abierta y blanca sin taco
- 13 dic 2026 — Escudos sin alas alineados
- 7 dic 2026 — Taco encima de la banda
- 7 dic 2026 — Taco sin sombra y bien recortado
- 7 dic 2026 — Mesas y tacos de los niveles 2, 3, 4 y 5
