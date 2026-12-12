# Billar RD — Cómo se hacen las mesas y los tacos (método que funcionó)

Mesas: resultado final del 10 de diciembre de 2026. Tacos (sección 2.2 y 2.3): hechos el 10 dic, **esperando que el dueño confirme** cómo se ven en su celular; si pide ajustes, se cambian aquí. Aquí está **cómo se trabajó** para que las mesas y los tacos quedaran bien, para repetirlo igual cada vez. El historial con fechas está en `docs/GUIA.md` (sección 8).

> **Regla del dueño:** cada vez que el dueño confirma que algo quedó bien, se documenta el resultado final y **cómo se trabajó** para llegar a él: en este archivo (o en la guía) y en la guía del proyecto de Claude.

---

## 1. Mesas

### 1.1 La idea

Todas las mesas tienen **la misma forma**: la de la **mesa base**, la Clásica Pro (carpeta `mesa_base/`). La otra IA (Grok u otra plataforma) **solo cambia el diseño** encima de la base: colores, madera, adornos y el dibujo del paño. Los huecos, las tapas de las esquinas, la madera y las bandas quedan en el mismo sitio. Así la imagen cae justo donde el juego pone sus huecos y bandas, y no salen huecos dobles ni manchas.

**Lo que NO funcionó (no repetir):**
- Pedirle a una IA medidas exactas en píxeles o con plantillas de medidas: siempre acomoda las cosas a su gusto (huecos 35–45 px corridos).
- Montar imágenes que no respetan la base y borrar o tapar sus huecos pintados: quedan manchas, puntas y huecos dobles.
- Estirar una imagen por partes cuando viene mal hecha: deforma el diseño.
- Una imagen con adornos grandes en las esquinas (el primer Dragón traía cabezas de dragón ahí): empuja los huecos 23 a 70 px y no tiene arreglo.

### 1.2 Lo que se le manda a la otra IA

1. La base: `mesa_base/clasica_pro_base_720x1280.png`.
2. El texto (cambiar solo la línea del diseño):

```
Usa la imagen base que te envío como plantilla exacta. No muevas, no agrandes y no achiques nada: los 6 huecos negros, las 4 tapas de las esquinas, el ancho de la madera y las bandas deben quedar en el mismo lugar y del mismo tamaño. Solo cambia los colores y la decoración: [DISEÑO]. Los adornos grandes van en el paño o en la madera entre los huecos, nunca en las esquinas. Misma medida que la base: 720 × 1280.
```

### 1.3 Revisar antes de montar (siempre)

```
python3 herramientas/alinear_mesa.py imagen.jpg N [umbral]
```

- Mide los 6 huecos de la imagen contra los del juego y dice cuánto está corrido cada uno.
- **Umbral:** 22 normal; **8** si el paño es oscuro (negro, gris, azul marino: si no, el paño se confunde con el hueco); **50** si los huecos vienen pintados de color oscuro y no negros (pasó con el Hielo).
- **Cómo decidir:**
  - Corridos 0 a 1 px → viene **exacta** (Cocodrilo, Quisqueya). Se monta tal cual.
  - Corridos 4 a 10 px, todos hacia el centro y parejos → la IA la hizo **un poquito más chica** (lo normal: casi todas). Se arregla con un agrandado parejo de 1 a 3 %; no se borra nada.
  - Más de 25 px, o las esquinas corridas distinto que los medios → **no respetó la base**. No se monta: se le dice al dueño qué está mal y se pide otra.
- Después de alinear, los 6 huecos tienen que quedar a **menos de 3 px**.

### 1.4 Montarla

1. `python3 herramientas/alinear_mesa.py imagen.jpg N umbral si` → guarda `web/jugar/img/mesa_tN_grok.jpg` (703 × 1280, sin las franjas de 8 px), `vista_mesa_tN_grok.jpg` (Tienda, 480 × 270) y `mini_mesa_tN_grok.jpg` (120 × 218).
2. En `web/jugar/index.html`:
   - `TSRC[N]='img/mesa_tN_grok.jpg'`;
   - `completa:1` en `TSLICE[N]` (el juego monta la imagen entera y pone encima sus huecos, bandas y biseles);
   - bandas (`top`, `face`, `jaw` en `THEMES[N]`) al color de las bandas que pintó la imagen (la herramienta lo dice); `face` y `jaw` un poco más oscuros que `top`;
   - agregar `k===N` a la lista de `_grok` en `thumbOf` y `mesa3D` (imágenes de la Tienda);
   - si la mesa no tenía imagen antes (dibujada por código, como la Futurista o la Clásica): agregar `TIMG[N]` con su `onload` y, en `drawTable`, usar `drawTableForma(c,N)` cuando la imagen llegó;
   - **mesa nueva** (no reemplaza a otra): va **al final** de `THEMES` (su posición es su número), subir el `%N` de la mesa guardada, ponerla en `STORE`, su fondo `body.xxx` y su precio en `servidor/catalogo.js` (pendiente de pasar al servidor).
3. Subir `CACHE` en `web/jugar/sw.js`.
4. **Probar** (servidor local y navegador de prueba a 915 × 412): vista previa de la mesa desde arriba y en 3D, **ampliar las 4 esquinas y los 2 huecos del medio** (un solo hueco redondo y centrado en su tapa, sin manchas ni rayas), Tienda y Colección, y `herramientas/revisar_juego.py` sin errores.
5. Anotar en `docs/GUIA.md` (sección 8) y en la guía del proyecto de Claude.

### 1.5 Estado (10 dic 2026)

Todas las mesas están hechas así: Clásica (22), Futurista (1), las 5 de corona (Trono Dorado 2, Platino Real 3, Amatista Real 4, Oro Esmeralda 5, Guardián 6), Dragón Rojo 7, Quisqueya 8, Carnaval 9, Cocodrilo 10, Águila Real 11, Tiburón 12, Volcán 13, Hielo 14, Cobra 16, Neón Urbano 17, Playa Caribe 18, Diamante 19, Pirata 20, Jaguar 21 y Galaxia 23 (nueva). La Clásica vieja (0) se quitó: el juego pasa a la 22 a quien la tuviera. La mesa del León (15) todavía no existe (solo su taco).

---

### 1.x Mesa con lava que se mueve (11 dic 2026)

- La única mesa con lava (38, Cadenas de Fuego) se quitó el mismo día porque al dueño no le gustó; el código de la lava también se quitó del juego. Si otra mesa la necesita, la herramienta sigue y hay que volver a poner la capa (ver el historial de git, v153).

- Si `alinear_mesa.py` dice que no encaja, **medir los 6 huecos a mano** antes de rechazarla (manchas negras rellenas grandes): a veces confunde un hueco con lo oscuro del dibujo (cadenas). Si los 6 caen con un agrandado parejo (aunque sea 7–8 %), sirve.
- Lava: `python3 herramientas/mesa_lava.py web/jugar/img/mesa_tN_grok.jpg N vista.png` y en el juego `lava:8` en `TSLICE[N]`. Revisar en la vista que la luz salga solo en las grietas (no en el paño).
- Si la imagen no tiene la forma de la base (otro tamaño y otra proporción entre largo y ancho), no se monta: se pide otra sobre la base.

## 2. Tacos

### 2.1 Recorte (cuando llega un taco nuevo)

Como dice la guía (sección 6.3): recorte por forma (no por color), punta a la izquierda, tira de 2048 × 256, umbral 6 para tacos oscuros, revisar sobre fondo fucsia.

### 2.2 Que se vea redondo y real (10 dic 2026)

```
python3 herramientas/taco_redondo.py web/jugar/img/taco_tN.webp web/jugar/img/taco_tN_r.webp vista.png
```

- Columna por columna busca la orilla de arriba y de abajo del taco y le pone **la luz de un cilindro**: centro más claro, orillas más oscuras (deja de verse plano).
- **Brillo fino a lo largo**, como el barniz bajo la lámpara.
- **Orilla oscura fina** por fuera (1.5 px) para que se despegue del paño.
- No cambia el dibujo ni el largo. La `vista.png` muestra arriba el taco de antes y abajo el nuevo sobre paño verde: revisarla ampliada (punta, adornos que sobresalen, mango).
- En `CSRC[N]` va el `_r`. La barra JALA y la vista previa usan la misma imagen.

### 2.3 Cómo se dibuja en la mesa (`drawStick0`)

- Grosor: `CUE_HW[N]` × **1.5 desde arriba** (si no, se pierde) y × **1.1 en 3D**.
- **Sombra suave** del taco sobre el paño, corrida un poquito (+3, +4) como si la lámpara estuviera arriba, en dos pasadas (una ancha y clarita y otra justa) para que la orilla sea suave.
- El taco se dibuja encima de todo (sin prueba de profundidad), como siempre.

### 2.4 Tacos con efecto (llamas que se mueven) — 10 dic 2026

- Herramienta: `python3 herramientas/taco_fuego.py imagen.jpg N` (imagen vertical, punta arriba, fondo negro).
- Recorte: palo por forma (recta en cada orilla, quitando lo que se sale); cola (calavera, cadena) por forma (lo claro + lo encerrado opaco); llamas sueltas por brillo (quitar el negro). Se revisa sobre verde y fucsia.
- Efecto: 8 cuadros `taco_tN_f0..f7.webp`; se mueve solo lo que es fuego (ondas que suben hacia la punta, brillo que late, chispas que suben). Cuadro fijo `taco_tN_r.webp` para la barra JALA y la Tienda.
- Juego: agregar `N` a `TACO_ANIM` (cuadros y velocidad); `texTaco` escoge el cuadro por la hora.
- Grosor: `CUE_HW × grosor del mango en la tira ≈ 970` (así queda igual que los demás tacos); `CUE_BW ≈ 2.9 × CUE_HW`.
- Vista previa: el taco grande cambia sus cuadros (`pvAnimar`) y lleva detrás `taco_tN_brillo.webp` (solo el fuego, difuminado) con brillo que late, para que se vea prendido.
- Tacos con brillos (no fuego): `python3 herramientas/taco_brillo.py imagen.jpg N` — destellos que titilan, brillo que corre por lo dorado y estrellitas. Si el taco trae brillo pegado al palo, las orillas se buscan con umbral 80 por tramos (ya lo hace la herramienta). Rastro de la blanca: poner el taco en `FUEGO_TACOS` con su estilo (`'fuego'` o `'amor'`).

### 2.5 Tacos de los Regalos de la temporada — 11 dic 2026

- **Tacos de metal con luces alrededor (Oro, Platino, Diamante):** el dueño pidió quitar las luces y dejar solo el taco. Las orillas se buscan fila por fila (el tramo brillante alrededor del centro) y se ajusta una recta a cada lado descartando lo que se sale (las luces pegadas); si el taco no es una sola recta, se ajustan dos tramos. Lo que sobresale (el escudo «S1» con laurel del Diamante) se recorta por su forma con un abierto de 5 px para quitar rayos finos de estrellas. **Siempre revisar ampliado** el escudo y las orillas: las estrellas que caen encima del taco se tapan copiando en espejo el otro lado (solo la franja de la orilla, no el centro, porque el «1» no es igual de los dos lados) o copiando el mismo lado unos píxeles más arriba.
- **Regla del dueño desde el taco del Retador:** «de aquí en adelante se quedan tal y como están»: las llamas, cadenas y adornos de alrededor **no se quitan**, solo el fondo negro; el fuego tiene que moverse y verse lo mejor posible; y **estos tacos no dejan rastro en la blanca** (no van en `FUEGO_TACOS`).
- Herramienta: `python3 herramientas/taco_llamas.py imagen.jpg N vista.png`. Busca las orillas del palo solo donde a la orilla le toca fondo negro (no llama), recorta la punta y el final por su forma (en el final pide más brillo porque el resplandor es casi igual de oscuro que la tapa), saca llamas y cadenas del negro, deja el humo suave, anima el fuego (la lava del palo solo late, la cadena casi quieta) y saca el resplandor de la vista previa. Después: `TACO_ANIM[N]={n:8,ms:85,…}` y agregarlo a `TEMPORADA.regalos`.
- **Taco con cinta y destellos (Corona V):** `python3 herramientas/taco_llamas.py imagen.jpg N vista.png brillo 240` (modo `brillo`; `240` = filas del final recortadas por su forma cuando el mango lleva una corona que sobresale). La cinta sólida solo en su cuerpo, lo suelto como luz (no como gris), titilan solo los puntitos y una luz corre por la cinta. Revisar sobre verde que no queden manchas grises alrededor de las estrellas. Si el fondo alrededor del taco es bruma de color (no negro), agregar `salto` (orilla por el salto de brillo, con el molde de los tacos de temporada); si el polvo de brillo es tan tupido que sale sólido y turbio, agregar `1.1` (todo lo de afuera como luz): `… brillo 120 salto 1.1` (Corona III). Para que se note más, el **aura** de fuego de color alrededor: `… brillo 120 salto 1.1 morado` (colores en `AURAS`; lenguas inclinadas hacia la punta, orillas que se desvanecen, sin oscurecer).


### Humo que rodea el taco (Cupido, 11 dic 2026)

- `python3 herramientas/taco_gas.py web/jugar/img/taco_tN_r.webp 16 web/jugar/img/taco_tN_f vista.png` y en el juego `TACO_ANIM[N]={n:16,ms:90}`.
- Parte de la tira quieta (sin parpadeo). Espiral de humo con la parte de atrás debajo del taco y la de adelante encima; corazones en la espiral. Colores y número de corazones arriba en el archivo (`C_ORI`, `C_CUE`, `C_CEN`, `NCOR`).
- Revisar en la vista previa grande que no salga cortado arriba o abajo.
