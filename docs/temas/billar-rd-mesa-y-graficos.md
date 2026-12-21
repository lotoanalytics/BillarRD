# Billar RD — Mesa, 3D, vistas, brillo y calidad

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- WebGL en un solo archivo (`web/jugar/index.html`). `buildTable` arma la mesa: imagen de la mesa cortada en 9 partes (`TSLICE`), bandas y bocas 3D (`THEMES[n]`: `top`, `face`, `jaw`), faldón, troneras.
- **Vistas:** 3D detrás de la blanca y Arriba (botón «Vista»).
- **Calidad** (⚙️ Ajustes › Calidad; `CAL.modo`: auto/alta/liviana, guardado en `billar_opt`): en liviano baja el detalle y quita efectos y fondos borrosos en celulares flojos.
- Resolución: `dpr` hasta 2 (`resize`).
- Parpadeo de esquinas en 3D arreglado con plano cercano 25 y `polygonOffset` en las capas encimadas (`sobre()`).
- Si Android quita la tarjeta de video al ir a segundo plano, `glRehacer` rehace todo (texturas guardadas en `TEXREG`).
- Fondos detrás de la mesa: según el Guardián/establecimiento (`fondoGuardian`) o el fondo normal.
- Mesas nuevas se agregan **al final** de `THEMES`. Medidas y método: `billar-rd-mesas-metodo`, `billar-rd-tienda-mesas`, `billar-rd-imagenes-como-se-pegan`.

## Cambios (los más nuevos arriba)

- v300 · 19 dic 2026 — Trono Dorado con diseño nuevo
- v297 · 19 dic 2026 — Las esquinas de las bandas en 3D: la causa de verdad
- v296 · 19 dic 2026 — En 3D las esquinas de las bandas ya no parpadean
- v273 · 16 dic 2026 — La mesa ya no se traba mientras la máquina piensa
- v265 · 16 dic 2026 — sin el cuadro de otro color detrás de la mesa
- v264 · 16 dic 2026 — el juego más claro
- v246 · 14 dic 2026 — se quitó la vista «Sala»
- v245 · 14 dic 2026 — nueva vista «Sala» (mesa vista de pie, con patas)
- v244 · 14 dic 2026 — Fondo de La Vega
- v243 · 14 dic 2026 — Fondo de La Altagracia
- v242 · 14 dic 2026 — Distrito Nacional, segunda versión del fondo
- v241 · 14 dic 2026 — Fondo del Distrito Nacional
- v240 · 14 dic 2026 — Fondo de Santo Domingo
- v232 · 14 dic 2026 — Parpadeo al abrir ventanas: la causa y el arreglo para todo el juego
- v225 · 14 dic 2026 — Mesas más nítidas en vez de capa de luz
- v224 · 14 dic 2026 — Brillo en las orillas de todas las mesas
- v223 · 14 dic 2026 — Galaxia: culebritas de luz en los grabados y galaxias que se mueven
- v222 · 14 dic 2026 — Luces en los grabados de la mesa Galaxia
- v218 · 14 dic 2026 — Fondo nuevo detrás de la mesa y el VS sin brinco
- v80 · 10 dic 2026 — Bocas claras, sin parpadeo y paño sin granito fino
- v74 · 10 dic 2026 — Mesa con las medidas de 8 Ball Pool y vista de arriba plana
- 10 dic 2026 — Pulido de una mesa primero: el Trono Dorado
- 10 dic 2026 — Bocas parejas y paño limpio en todas las mesas
- 10 dic 2026 — Trono Dorado con imagen hecha a la medida de la mesa
- 10 dic 2026 — Trono Dorado con el acabado del modelo de Grok
- 10 dic 2026 — Método documentado y mesa base guardada
- 11 dic 2026 — La mesa en blanco con una carita triste al volver de segundo plano
- 11 dic 2026 — Los tres modos del inicio en un carrusel 3D que da la vuelta
- 11 dic 2026 — Fondo fijo del inicio con movimiento: el salón de billar de Navidad
- 11 dic 2026 — Mesa «Cadenas de Fuego» (38) con la lava encendida que se mueve
- 11 dic 2026 — Mesa «Cadenas de Fuego» (38) quitada del juego
- 13 dic 2026 — Calidad y fluidez
- 13 dic 2026 — Liviana con la misma calidad
- 13 dic 2026 — La 8 solo en las esquinas
- 7 dic 2026 — Juego liviano (imágenes aparte)
