# Billar RD — Guía del proyecto

Guía viva del juego **Billar RD**: qué es, cómo está hecho, cada arreglo con su **por qué**, y las reglas de trabajo para seguir con la misma precisión. Se actualiza cada vez que se cambia algo.

- **Código del juego:** repositorio de GitHub **`lotoanalytics/BillarRD`** (esta guía vive también aquí, en `docs/GUIA.md`, y en el proyecto de Claude como `billar-rd-guia.md`).
- **Dónde se publica:** Cloudflare (proyecto `billarrd`), conectado a este repositorio. Cada cambio que se sube al repositorio se publica solo.
- **Link del juego:** https://billarrd.baseballanalytics.workers.dev (página del juego) · `/jugar/` (el juego) · `/descargas/BillarRD.apk` (app de Android).
- Copia de prueba en Claude (privada del dueño): https://claude.ai/artifact/ChyepqzvabjhQnPYYNgPRv
- Guías complementarias (en el proyecto de Claude): `billar-rd-tienda-mesas.md`, `billar-rd-marcos-perfil.md`, `billar-rd-niveles.md`, `billar-rd-monedas.md`, `billar-rd-amigos.md`, `billar-rd-clanes.md`, `billar-rd-ligas.md`, `billar-rd-musica.md`.

---

## 00. Repositorio y permisos — REGLA DEL DUEÑO

- Claude tiene **acceso total al repositorio `lotoanalytics/BillarRD`** para subir todo lo del juego.
- **No se toca ningún otro repositorio** de la cuenta. Solo este.
- Estructura (desde el 7 dic 2026):
  - `web/index.html` — **la página del juego** (portada, modos, cómo se juega, Mapa de Reyes, mesas, novedades y botón de descargar).
  - `web/jugar/` — **el juego**: `index.html` (todo el código), `img/` (cada imagen en su archivo), `manifest.webmanifest`, `sw.js`, íconos.
  - `web/descargas/BillarRD.apk` — la app de Android; la pone GitHub sola cuando la arma.
  - `android/` — la app de Android hecha con **Capacitor** (igual que la app de LotoAnalytics): una cáscara que por dentro abre el juego publicado (`sitio.txt` + `/jugar/`), así cada cambio del juego llega solo sin sacar otra versión. `armar.sh` la arma; `assets/` tiene el ícono y la pantalla de arranque.
  - `.github/workflows/armar-app.yml` — cuando cambia algo en `android/`, GitHub arma el APK y lo pone en `web/descargas/`.
  - `wrangler.jsonc` — le dice a Cloudflare que publique la carpeta `web`.
  - `docs/GUIA.md` — esta guía.
- **Cloudflare:** proyecto `billarrd` (Workers y Pages), conectado a este repositorio, comando de publicación `npx wrangler deploy`. Cada cambio en `main` se publica solo.
- **Para observar** (solo leer, sin cambiar nada) el dueño permitió mirar los repositorios `lotoanalytics` y `lotoanalytics-android`, de donde se copió la forma de armar la app.
- Cada cambio se sube con un mensaje claro en español de qué se hizo.

---

## 0. Cómo está armado (para que cargue rápido) — MUY IMPORTANTE

**Regla:** las imágenes **nunca** se meten dentro del código. Cada imagen va como archivo aparte en `img/`.

- Antes todo iba en un solo archivo de **3 MB** (las imágenes convertidas a texto base64). El celular tenía que bajar y leer los 3 MB completos antes de mostrar nada; por eso el inicio se quedaba "frisado" sin marco ni nombre y al rato cargaba todo. Con cada mesa nueva de la tienda iba a ser peor.
- Ahora el código pesa unos **130 KB** y abre al instante. Las imágenes se bajan aparte, al mismo tiempo, y el navegador las guarda para la próxima vez.
- **Mesas y tacos se bajan solo cuando se usan** (función `needImgs`): al abrir solo se baja la mesa que tienes puesta. Las rutas están en `TSRC[k]` (mesa) y `CSRC[k]` (taco). Si la imagen todavía no ha llegado, se dibuja una mesa lisa con sus colores y se cambia sola cuando llega.
- La Tienda usa **miniaturas** pequeñas (`img/mini_mesa_tN.jpg`, 120 px) en vez de la mesa completa.
- Nombres de archivo: `mesa_tN.jpg`, `taco_tN.webp`, `mini_mesa_tN.jpg` (N = número de tema), `marco0-4.webp`, `corona0-4.webp`, `modo_*.webp`, `mapa_h.jpg`, `fondo_futurista.jpg`, `pmarco_<id>.jpg`, `mini_pmarco_<id>.jpg`, `fondo_pm_<id>.jpg`.
- Para probar en la computadora se necesita un servidor local (con `file://` el WebGL no deja usar las imágenes).

### App instalable (PWA)
- `manifest.webmanifest`: nombre "Billar RD", pantalla completa, vertical, colores e íconos.
- `sw.js`: guarda el juego en el celular para que abra rápido y **funcione sin internet** después de la primera vez.
  - `index.html` se busca primero en internet (así llegan las actualizaciones); si no hay internet, usa la copia guardada.
  - Las imágenes se toman del celular si ya están guardadas.
  - **IMPORTANTE:** si se cambia una imagen que ya existía, hay que **ponerle un nombre nuevo** al archivo (por ejemplo `mesa_t2b.jpg`) **o** subir el número de `CACHE` en `sw.js` (`billar-rd-v1` → `billar-rd-v2`). Si no, los celulares siguen viendo la imagen vieja.
  - El `sw.js` solo se activa cuando el juego está montado en su página (https), no en la copia de prueba de Claude.
- Ícono provisional: bola 8 con la corona dorada (se puede cambiar por uno hecho por la otra IA).
- Para instalar: abrir el link en Chrome → 3 puntitos → "Instalar app" / "Agregar a pantalla principal".
- Para la Play Store después: herramienta PWABuilder con el link → paquete de Android (APK para probar y AAB para la tienda).

---

## 1. Reglas de trabajo (las más importantes)

1. **Todo en español.** Mensajes, botones, avisos, errores. Cero inglés.
2. **Primero entender, luego aplicar.** Cuando el dueño dice "déjame saber si me entendiste", se confirma con un resumen corto y después se aplica.
3. **Las imágenes las crea otra IA**; aquí se recortan, se miden y se pegan. Nunca se publica una imagen sin revisarla ampliada (esquinas, bordes, troneras).
4. **Probar antes de publicar:** revisar el código, abrir el juego en un navegador de prueba con tamaño de celular, sacar captura en vista 3D y desde arriba y mirarla, y que no salga ningún error de página.
5. **Las imágenes de ejemplo** que manda el dueño "para explicar" no se usan en el juego, salvo que diga que son las definitivas.
6. **Cada cambio se anota aquí** (sección 8) con fecha, qué se hizo y por qué.
7. **Imágenes siempre como archivos aparte** (sección 0), nunca dentro del código.
8. **Solo el repositorio `lotoanalytics/BillarRD`** (sección 00).

---

## 2. Qué es el juego

Billar bola 8 para celular, pensado para jugadores de República Dominicana. Por ahora se juega contra la máquina; lo online (otros jugadores) queda para más adelante con un servidor.

**Pantalla de inicio**
- Tarjeta del perfil: foto dentro de la corona de su puesto, nombre editable, nivel con barra de experiencia, "Rey #N · provincia", partidas ganadas y **monedas**. La tarjeta puede llevar un **marco de la Tienda** con su **fondo de pantalla** (ver `billar-rd-marcos-perfil.md`).
- Tres tarjetas juntas al centro, en este orden: **Jugar con la máquina** (al tocarla pide Fácil / Normal / Difícil), **Buscar partida** (se abre en nivel 10, próximamente online) y **Mapa de Reyes** (élite, nivel 20). Se toca la tarjeta para entrar (ya no hay botón JUGAR). Por ahora todo abierto (ver `billar-rd-niveles.md`).
- Menú de 3 rayitas: **Tienda** (Mesas y Marcos funcionando), **Mi provincia**, **Amigos** (buscar jugadores y ver perfiles; de prueba hasta que haya servidor), **Colección** (tus mesas, tus tacos y tus marcos; el taco se escoge aparte de la mesa), **Cómo se juega**, **Ajustes** (sonido, volumen de efectos, música, volumen de música, vibración).
- **Música de fondo** inventada estilo jazz de salón (ver `billar-rd-musica.md`).
- **Monedas** del juego: se ganan contra la máquina y los Guardianes (ver `billar-rd-monedas.md`).

**Mesa de juego**
- Vista 3D detrás de la blanca (estilo 8 Ball Pool) y vista desde arriba.
- Barra **JALA** a la izquierda: se jala el taco de la mesa actual para dar fuerza.
- Rueda fina de puntería a la derecha.
- Círculo **EFECTO** para escoger dónde pegarle a la blanca.
- Bola 8: la tronera que te toca **parpadea**.
- Señal roja de **prohibido** si la primera bola que vas a tocar no es tuya; no deja tirar.

---

## 3. Mapa de Reyes (cómo funciona)

- **Guardianes = máquinas. Reyes = personas.**
- El jugador escoge su provincia. Si le gana al **Guardián de su provincia**, se vuelve **Rey de esa provincia** con la Corona #32.
- En **"Ver tabla"** se sube del #32 al #1 desafiando cada puesto.
- En el mapa solo salen escudos simples, **menos tu provincia**, que muestra tu foto con tu marco.
- Hay un botón de prueba "Ponerme en este puesto" para probar cualquier nivel.

**Los 5 niveles (corona, marco, mesa y taco)**

| Puestos | Nombre de mesa (tema interno) | Marco | Colores |
|---|---|---|---|
| #1 | Trono Dorado (tema 2) | Oro con laurel | Madera oscura, oro, rubíes, paño verde esmeralda |
| #2–3 | Platino Real (tema 3) | Azul eléctrico | Plata pulida, azul eléctrico, zafiros, paño azul marino |
| #4–8 | Amatista Real (tema 4) | Morado | Morado, plata, gemas verdes, paño morado |
| #9–16 | Oro Esmeralda (tema 5) | Oro con gemas | Oro antiguo, gemas rojas y verdes, paño verde botella |
| #17–32 | Guardián (tema 6) | Plata | Plata, zafiros pequeños, madera, paño gris azulado |

- La mesa y el taco de cada nivel **son exclusivos** de quien tenga ese nivel. El botón de mesa solo deja escoger la Clásica, las de la Tienda y la de tu nivel. Si pierdes el nivel, al abrir de nuevo vuelve a la Clásica.
- En un reto de la tabla se juega en la mesa de **la corona que se disputa**.

---

## 4. Los Guardianes (máquina experta)

**Decisión del dueño:** Fácil/Normal/Difícil son solo para "Jugar con la máquina". **Todos los Guardianes** (provincia y tabla) tienen la **misma dificultad de experto**, tan difícil que a una persona le cueste ganar. Solo pueden fallar en tiros difíciles e incómodos.

**Cómo piensa** (función `guardianTurn` / `guardianPlan`):
1. Busca tiros posibles: cada bola suya × cada tronera, con camino libre (bola fantasma).
2. Cada tiro lo **simula con la misma física del juego** (función `simShot` sobre `physTick`) con 6 fuerzas × 5 efectos (corrido y retroceso).
3. También prueba **tiros de seguridad** (trancar) siempre.
4. Puntaje: meter bola legal + dónde queda la blanca (mejor tiro siguiente + 35% del segundo, para correr la mesa). Penaliza fuerte meter la blanca, tocar primero bola ajena, meter la 8 antes o en tronera equivocada. La 8 legal en su tronera = gana.
5. **Prueba de riesgo:** los 10 mejores se repiten con el error real de puntería que puede tener (±1 y ±2 veces) y con ±6% de fuerza. Gana el de mejor promedio; si un tiro es arriesgado, prefiere seguridad.
6. Error de puntería al tirar: muy pequeño; solo crece en cortes finos y distancias largas.
7. Bola en mano: prueba 500 sitios y se queda con el que deja dos tiros buenos.
8. Mientras piensa dice "Guardián pensando…". Calcula por partes para no congelar la pantalla.

**El modo Guardián no se pierde**: dura hasta salir al Inicio o al mapa (jugar otra vez y "Nueva" siguen contra el mismo Guardián). Arriba dice "Guardián de [provincia]" o "Guardián #N", y todos los mensajes dicen Guardián.

**Prueba registrada:** en el reto de la Corona #5 limpió la mesa y metió la 8 en su tronera sin fallar.

---

## 5. Física (números reales)

- 1 unidad del juego = 2.54 mm. Mesa: 500 × 1000 unidades de paño (mesa de 9 pies aprox.), bola R = 13.
- Gravedad real, fricción de deslizamiento 0.2 (`MUS`), de rodamiento 0.01, choque entre bolas 0.94.
- La bola desliza y luego rueda; el corrido y el retroceso salen de la física, no de trucos.
- Banda: pierde más fuerza mientras más duro llega (0.9 a 0.6) y sale casi sin giro.
- Fuerza: curva `(0.15 + 11.85 × p^2.2) m/s`. Verificado: al 20% la bola recorre 0.66 m (teoría 0.67 m).
- 12 pasos de cálculo por cuadro (1/60 s) para que no se atraviesen.
- **Importante:** la física está en una sola función `physTick` que usan **tanto el juego como el Guardián**. Así el Guardián calcula exactamente lo que va a pasar. Si se cambia la física, cambia para los dos.
- Esta misma física servirá para el online: cada celular manda solo el tiro (ángulo, fuerza, efecto) y el otro lo repite igual.

**Sonidos:** generados como golpes reales (pulso cortísimo + eco de salón), no grabaciones. Se quitó el sonido de "cristal" porque el choque real de bolas dura menos de 1 milésima de segundo.

---

## 6. Cómo se pegan las imágenes (procedimiento exacto)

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

## 7. Marcos de perfil (corona del puesto)

- 5 marcos/coronas alrededor de la foto, creados por la otra IA, normalizados para que el hueco de la foto quede en el mismo sitio (centro 160,195, radio 100, lienzo 320×375).
  - **Por qué:** antes la corona tapaba la cara y se veía desalineado.
- Orden por nivel (decidido por el dueño): #1 laurel dorado, #2–3 azul, #4–8 morado, #9–16 dorado con gemas, #17–32 plata.
- El mismo marco sale en todas partes: inicio, marcador de la partida, mapa, tabla y perfil de amigos.
- Aparte están los **marcos de la Tienda**, que cambian toda la tarjeta del perfil y el fondo (`billar-rd-marcos-perfil.md`).

---

## 8. Historial de cambios (con el porqué)

### 8 de diciembre de 2026
- **Menú a pantalla completa.** Antes se abría como una franja estrecha a la derecha y con el celular de lado se veía pequeño. Ahora ocupa toda la pantalla: las opciones salen en cuadrícula (3 por fila de lado) y la Tienda y Mis cosas muestran 5 mesas por fila, más grandes. *Por qué:* el dueño quiere ver todas las opciones de una vez y las mesas grandes.
- **Vista previa de las mesas.** En la Tienda (y en Mis cosas → Mesas) tocar una mesa ya no la pone de una vez: abre la mesa de verdad en el juego (`verMesa(k)`), con las bolas, el taco y su tema, sin el marcador ni la barra. Botones: «Volver a la tienda», «Ver desde arriba / Ver en 3D» y «Usar esta mesa». Al volver se restaura la mesa que usabas y la vista que tenías. *Por qué:* el dueño quiere ver cómo se ve la mesa en el juego antes de escogerla; cuando haya precios, esto será «probar antes de comprar».
- `sw.js`: `CACHE` subido a `billar-rd-v7`.
- **Mesas y tacos por separado; «Mis cosas» ahora se llama «Colección».** Antes cada mesa traía su taco pegado. Ahora la Tienda tiene la pestaña **Tacos** con sus propios tacos (lista `STORE_T`) y la pestaña **Mesas** con las mesas (`STORE`). Comprar una mesa no trae su taco: cada cosa se compra aparte. En **Colección** se escoge la mesa y, aparte, el taco, y se puede usar cualquier taco con cualquier mesa. El taco escogido se guarda en `billar_taco` (`tacoSel`); el juego y la barra JALA dibujan siempre ese taco. Los tacos de corona siguen siendo solo de quien tenga esa corona (`allowedTacos`). Tocar un taco abre la vista previa en la mesa que estás usando, con «Usar este taco». Cuando el dueño mande una mesa con su taco, la mesa va a `STORE` y el taco a `STORE_T`. *Por qué:* el dueño quiere que la gente compre mesa y taco aparte y los combine como quiera.
- `sw.js`: `CACHE` subido a `billar-rd-v8`.
- **Se quitó el Taco Futurista.** La mesa Futurista se queda en la Tienda, pero su taco (el dibujado) ya no sale en Tacos. En Tacos de la Tienda solo está el Taco Dragón Rojo, y de ahora en adelante solo se ponen los tacos que mande el dueño. Si alguien tenía puesto el Taco Futurista, al abrir el juego vuelve al Taco Clásico. *Por qué:* decisión del dueño. `CACHE` subido a `billar-rd-v9`.
- **Menú más cómodo de lado.** Dentro de cada sección (Tienda, Colección, Ajustes…) «‹ Volver», el título y la ✕ van en una sola línea arriba y se quitó la palabra MENÚ (clase `enp` en `.mdraw`); las monedas y las pestañas son más bajitas. Así lo de abajo (mesas, tacos, marcos) ocupa casi toda la pantalla. En la lista principal las 6 opciones llenan la pantalla en 2 filas de 3, con letras e íconos más grandes. *Por qué:* con el celular de lado el encabezado se comía media pantalla y las mesas salían cortadas. `CACHE` subido a `billar-rd-v10`.
- **Mesa y taco Quisqueya (tema 8)** con las imágenes del dueño: la mesa va en Tienda → Mesas y el taco en Tienda → Tacos, cada uno aparte. Mesa: `TSLICE[8]` `ox [6,68,650,714] oy [6,71,1201,1269]` (medido hasta la nariz de la banda roja), gomas 3D rojas, faldón azul con línea blanca arriba y roja abajo, aros de troneras plateados, fondo azul (`body.quis`). Se le borró a la imagen una crucecita blanca que traía en el centro del paño. Taco: alto 86 en la tira, `CUE_HW 13.4`, `CUE_BW 38`. Ahora los temas van de 0 a 8 (`%9`). `CACHE` subido a `billar-rd-v11`.
- **Mesa y taco Carnaval (tema 9)**, cada uno aparte en la Tienda. La imagen de la mesa venía con las troneras mal puestas (una en el medio arriba y otra abajo, y ninguna en las esquinas, donde están las máscaras). Se borraron las dos de arriba y abajo (rellenas con la madera y la goma de al lado) y el juego dibuja las 4 de las esquinas encima de las máscaras; las máscaras se ven a medias. Mesa: `TSLICE[9]` `ox [6,79,641,714] oy [12,99,1165,1252]`, gomas moradas, faldón naranja con línea dorada y morada, aros dorados, fondo morado (`body.carn`). Taco: alto 97, `CUE_HW 11.9`, `CUE_BW 34` (recortado con umbral 6 porque el palo es negro). Temas 0 a 9 (`%10`). `CACHE` → `billar-rd-v12`. **Recordar a la otra IA:** troneras en las 4 esquinas y en el medio de los lados largos, nunca en los lados cortos.
- **Inicio nuevo de lado.** La tarjeta del perfil quedó pequeña en la esquina de arriba a la izquierda (`zoom .68`) y el logo BILLAR RD pequeño arriba a la derecha. Las tres tarjetas (Jugar con la máquina, Buscar partida, Mapa de Reyes) salen juntas y centradas, todas encendidas, sin carrusel. Se quitaron el botón grande JUGAR, la fila Fácil/Normal/Difícil y los puntitos (quedan escondidos en el código). Ahora **se toca la tarjeta** para entrar: Buscar partida y Mapa de Reyes entran directo; Jugar con la máquina abre primero una ventanita (`#pdif`) para escoger **Fácil, Normal o Difícil** y ahí empieza la partida. *Por qué:* el dueño quiere el perfil en la esquina y los modos al centro, y que la dificultad se pida al tocar la máquina. `CACHE` → `billar-rd-v13`.
- **Troneras bien hechas en todas las mesas.** *Problema:* el círculo de las troneras se veía mal cortado, con el hueco de la madera corrido y una raya oscura atravesándolo. *Por qué pasaba:* la madera de la banda es una tapa levantada en 3D (altura 20) que usa la misma imagen que el paño; su hueco estaba solo pintado de negro, así que con perspectiva no coincidía con el hueco de abajo. Además, la pared interior de la banda (`wall`) pasaba de punta a punta por delante de las troneras, y la imagen de cada mesa trae su propio hueco del medio en otro sitio. *Arreglo:* (1) la tapa de madera usa su propia textura `railTex` con las troneras recortadas de verdad (transparentes); (2) se dibuja un tubo negro en cada tronera, de la madera hasta el paño; (3) las paredes se cortan donde están las troneras; (4) el aro de metal se pinta solo en la madera, no en el paño (así no salen dos aros corridos); (5) el hueco que trae la imagen en las troneras del medio se tapa copiando la banda de al lado; (6) el sombreado de la zona de saque ya no pasa por encima de las troneras de las esquinas. Sirve para todas las mesas con imagen. `CACHE` → `billar-rd-v14`.
- **Amigos y Clanes en el inicio.** De lado, la pantalla de inicio tiene una columna a la derecha (debajo del logo) con dos cuadros: **Amigos** (muestra las iniciales de tus amigos y cuántos tienes; abre la sección Amigos) y **Clanes** (muestra las siglas de tu clan o «Crea o únete a un clan»; abre la sección Clanes). Sección **Clanes** nueva (`PANELS.clanes`, función `clanesView`): crear un clan con nombre (3 a 22 letras) y siglas (2 a 4 letras), buscar clanes por nombre, siglas o provincia, unirse, ver «Mi clan» con sus miembros (tú y tus amigos) y salir del clan. Sin servidor todavía: hay 5 clanes de prueba (`CLANES_PRUEBA`) que te aceptan solos, y tu clan se guarda en `billar_clan`. Ver `billar-rd-clanes.md`. *Por qué:* el dueño quiere llegar a Amigos y Clanes directo desde el inicio. `CACHE` → `billar-rd-v15`.
- **Ligas del Mapa de Reyes (primera parte).** En el panel del mapa, «Desafiar al rey» pasó a ser **Buscar partida**, con una tarjeta de tu liga encima. Debajo de los 32 Reyes hay 4 ligas: **Bronce, Plata, Platino y Diamante**, cada una con ★, ★★ y ★★★. Las primeras **10 partidas son de clasificación**: 0-3 ganadas → Bronce ★, 4-5 → Plata ★, 6-7 → Platino ★, 8-10 → Diamante ★. Después: +25 puntos si ganas, −10 si pierdes (no baja de 0); al llegar a **100 puntos** se juega una **serie de 3** y hay que ganar **2** para subir una estrella (de ★★★ se pasa a la liga de arriba). Si pierdes la serie vuelves a 70 puntos. Por ahora no se baja de estrella ni de liga. El Ranking 1-32 muestra las ligas debajo de los Reyes con «Tú» en la tuya. Sin servidor, el rival es la máquina con nombre de jugador (Bronce fácil, Plata normal, Platino difícil, Diamante el Guardián experto) y paga monedas como la máquina. Se guarda en `billar_liga` (`LIGA`); funciones `buscarLiga`, `ligaOver`, `ligaCard`. Desafiar a un Rey sigue tocando su puesto en el Ranking. Ver `billar-rd-ligas.md`. *Por qué:* así lo pidió el dueño; lo que pasa de Diamante a Reyes lo va a explicar después. `CACHE` → `billar-rd-v16`.
- **Reyes y Retadores por puntos.** Desde Diamante ★★★ con 100 puntos se juega una serie de 3 contra el **Guardián de tu provincia** (botón «Jugar contra el Guardián»); hay que ganar 2. Si la provincia no tiene Rey quedas **Rey con 20 puntos**; si ya tiene, quedas de **Retador con 20 puntos**; si pierdes la serie vuelves a 70 en Diamante ★★★. Retadores y Reyes: **+10 si ganan, −15 si pierden** y solo juegan contra Retadores y Reyes. Si el Retador pasa los puntos del Rey de su provincia se queda con la corona y el Rey pasa a Retador (y al revés). Estrellas del Rey: 100 ★, 200 ★★, 300 ★★★, 400 ★★★★, 500 ★★★★★. El **Ranking 1-32 va por puntos** (el que más tiene es el #1); `myRank()` ahora sale de ahí, así que el marco, la mesa y el taco de corona siguen el puesto por puntos. El mapa muestra el círculo pequeño de cada Rey (tocarlo abre su perfil) y el Ranking muestra Reyes, Retadores y Ligas. Ya **no** se gana la corona retando una por una ni ganándole una sola vez al Guardián (eso queda como práctica). Sin servidor: 16 Reyes de prueba (`REYES_INI`, por ejemplo La Romana con Papi Banda 105 puntos), guardados en `billar_reino`. Botón «Prueba: saltar a Diamante ★★★ con 90 puntos» en la tarjeta mientras `BLOQUEOS=false`. Ver `billar-rd-ligas.md`. `CACHE` → `billar-rd-v17`.
- **Partidas normales y emparejamiento por nivel.** *Buscar partida del inicio* ahora juega **partidas normales**: no cambian tu liga ni tu puesto en el mapa; te toca gente de tu nivel de experiencia (±1) y con racha de 3+ ganadas alguien 2 a 4 niveles más arriba (`buscarCasual`, racha en `billar_casual`). *Mapa de Reyes:* cada jugador tiene un escalón (Bronce ★ = 0 … Diamante ★★★ = 11, Retador 12, Rey 13); te toca gente de tu escalón y a veces uno arriba o abajo (por ejemplo Bronce juega con Bronce y Plata). Con **racha de 3+ ganadas** te pone con alguien **un escalón más arriba** (con 5+, dos) y con 3+ perdidas uno más abajo. Puntos según el rival: ganarle a alguien más fuerte da +5 por cada escalón de diferencia (25 → 30, 35…); perder con alguien más bajo quita 3 más por escalón. Retadores y Reyes: con racha te toca un Rey con más puntos que tú y si le ganas son +13 en vez de +10. La dificultad de la máquina sigue al escalón del rival. La tarjeta muestra «🔥 Racha de N ganadas». `CACHE` → `billar-rd-v18`.
- **Jugadores de relleno con nombre de persona.** «Buscar partida» es para jugar contra personas; mientras llegan jugadores de verdad hay **72 jugadores de relleno** con nombre y apellido dominicanos (algunos con apodo, como «El Zurdo»), provincia, nivel, récord, color de foto, algunos con marco Dragón y clan. Se crean siempre iguales (semilla fija) y se suman a la lista de Amigos (`JUGADORES_PRUEBA`, ids `b0`…`b71`). El emparejamiento escoge al jugador más cercano a tu nivel (partidas normales) o a tu escalón (Mapa de Reyes) con `escogerJugador`. Su récord va sumando lo que juegan contigo (`billar_recj`). En la partida ya no dice «Máquina»: sale su nombre y su inicial con su color; **tocarlo abre su perfil** (con «Clan XXX» en los títulos) y le puedes mandar solicitud de amistad. Piensan su tiro con pausas distintas (de 0.9 a 3.3 segundos) como una persona. Se quitó del perfil la nota «Jugador de prueba». Con servidor: primero se buscan personas reales y estos solo rellenan. *Por qué:* el dueño quiere que al lanzar el juego la gente tenga con quién jugar. `CACHE` → `billar-rd-v19`.
- **Íconos de provincia (primeros 5) y «Tu foto».** Llegaron Azua (tomate), Bahoruco (uvas), Barahona (larimar), Dajabón (puente) y Distrito Nacional (Alcázar). Se recortaron en círculo con el borde dorado, fondo transparente, 320×320, en `img/prov_<nombre>.webp`, y van en `ICONOS` (provincia → archivo). Al tocar tu foto en el inicio sale «Tu foto»: poner una foto del celular, escoger uno de los íconos o quitar la foto (`elegirFoto`; se guarda en `billar_foto` como la ruta del ícono). Los jugadores de relleno y los Reyes de prueba llevan el ícono de su provincia; si su provincia todavía no tiene ícono, uno de los que hay (siempre el mismo para cada uno, `iconoDe`). Cuando lleguen más íconos, basta con recortarlos igual y añadirlos a `ICONOS`: todos los que sean de esa provincia lo toman solos. Ver `billar-rd-iconos-provincias.md`. `CACHE` → `billar-rd-v20`.
- **Mapa solo con Guardianes (sin Reyes inventados).** Por decisión del dueño se quitaron los 16 Reyes de prueba (`REYES_INI` vacío). Cada provincia la defiende su **Guardián** con el **ícono de su provincia** en el mapa (si todavía no hay ícono, el escudo). Una provincia solo tiene Rey cuando una persona de verdad llega ahí. El Ranking muestra «Sin Rey todavía» en las coronas libres. Al abrir, el reino guardado se limpia (versión 2) y solo se conserva tu corona si la tenías. *Por qué:* no aparentar que hay personas en el mapa antes de que las haya. `CACHE` → `billar-rd-v21`.
- **8 íconos más:** Duarte (cacao), Elías Piña (estrella con sable), El Seibo (toro), Espaillat (Muñeca sin Rostro), Hato Mayor (naranjas), Hermanas Mirabal (mariposas), Independencia (iguana) y La Altagracia (iglesia con palmera). Van 13 de 32. Mismo recorte que los primeros. `CACHE` → `billar-rd-v22`.
- **7 íconos más:** La Romana (caña), La Vega (careta de Diablo Cojuelo), María Trinidad Sánchez (cocos), Monseñor Nouel (hortensias), Monte Cristi (El Morro), Monte Plata (salto de agua) y Pedernales (playa con roca). Van 20 de 32; los textos de los 12 que faltan están listos en `billar-rd-iconos-provincias.md`. `CACHE` → `billar-rd-v23`.
- **Medidor escondido y 10 niveles de máquina en Buscar partida.** Cada jugador tiene un medidor de 0 a 100 que nadie ve (`MED` en `billar_medidor`): sale de si ganó, cuántas bolas suyas metió, cuántas por tiro y cuántas faltas hizo (se cuentan en `endShot`, `G.mst`), comparado con el nivel de la máquina que tenía enfrente. Las máquinas de Buscar partida (inicio y Mapa de Reyes) tienen **10 niveles**: 1 a 9 con puntería cada vez más fina (`RUIDO_NIVEL`) y **10 juega igual que los Guardianes** (mismo cerebro) pero sale con nombre de persona, no como Guardián. Regla del dueño: te pone tu nivel; **2 perdidas seguidas te bajan uno; 2 ganadas seguidas te suben uno**; y si el medidor dice que estás a 3 niveles o más, te acerca uno. Empieza en nivel 3. Los mensajes de la partida ya no dicen «la máquina»: dicen el nombre del rival. La serie contra el Guardián de tu provincia sigue siendo el Guardián de verdad. `CACHE` → `billar-rd-v24`.
- **Guardianes mucho más fuertes («Guardián maestro») y nuevos niveles de Jugar con la máquina.** El dueño pidió que el Guardián sea casi imposible de ganar. El maestro (`planMaestro`) además de los tiros directos calcula **tiros por banda** (refleja la tronera en cada banda como un espejo, `bandaCands`) y **la blanca por banda** para llegar a una bola tapada (`blancaBanda`); prueba más tiros y después **afina la puntería** probando el tiro en pasos de medio milésimo con la misma física y apunta al centro de la zona donde la bola entra. Su error de puntería es casi cero (`maestroNoise`). Prefiere el tiro directo y usa la banda solo cuando vale la pena. Prueba con 20 mesas al azar: el Guardián de antes metió 157 de 200 tiros, el maestro 193 de 200, pensando como 1 segundo y medio. **Quién juega cómo:** Guardianes de verdad (mapa, desafíos, serie de Diamante) = maestro. Máquina nivel 10 de Buscar partida = Guardián de antes (sin cambio). **Jugar con la máquina:** Fácil = el Difícil de antes; Normal = el Guardián de antes; Difícil = el maestro. `CACHE` → `billar-rd-v25`.
- **Revisión de ortografía de todo el juego y de la página.** Se revisaron todos los textos que se ven: la ortografía y los acentos estaban bien. Se arregló: «online» → «en línea» y «Ranking 1-32» → «Clasificación» (regla de cero inglés); «guardianes» → «Guardianes» y «rey» → «Rey» cuando es el puesto, para que siempre se escriba igual. La ayuda «Cómo se juega» y la página web todavía explicaban el sistema viejo de 32 coronas; ahora explican las ligas, el Guardián de tu provincia, el Retador y el Rey. `CACHE` → `billar-rd-v26`.
- **Coronas de la Clasificación en el orden del dueño.** *Problema:* en la lista de la Clasificación las coronas salían en el orden de los archivos (#2–3 plateada, #4–8 dorada con piedras, #9–16 azul, #17–32 morada), y no en el orden que decidió el dueño (sección 7). *Arreglo:* la lista ahora usa el mismo orden que los marcos (`FRAME_OF`): **#1 dorada con laurel, #2–3 azul, #4–8 morada, #9–16 dorada con piedras, #17–32 plateada**. Los colores por puesto (`tier`) también siguen ese orden. **Regla:** cualquier cosa nueva que vaya por puesto tiene que pasar por `FRAME_OF`. `CACHE` → `billar-rd-v27`.
- **Liga Oro.** El dueño vio que faltaba Oro. Ahora son **5 ligas: Bronce, Plata, Oro, Platino y Diamante**, cada una con ★ a ★★★. Clasificación (de 10): 0–2 ganadas Bronce, 3–4 Plata, 5–6 Oro, 7–8 Platino, 9–10 Diamante. Escalones: Bronce ★ = 0 … Diamante ★★★ = 14, Retador = 15, Rey = 16 (`ESC_TOPE`, `ESC_RET`, `ESC_REY`, `LIGA_ULT`; ya no hay números fijos, si se agrega otra liga basta con ponerla en `LIGAS`). Al que ya tenía liga guardada en Platino o Diamante se le corre un puesto para que siga en la misma (`LIGA.v=2`). Se cambiaron también la ayuda y la página web. `CACHE` → `billar-rd-v28`.
- **Escudos de Bronce, Plata y Platino (hechos por la otra IA).** Recortados a 320×320 con fondo transparente (`img/liga_bronce.webp`, `liga_plata.webp`, `liga_platino.webp`). El negro del fondo se quita solo donde toca los bordes de la imagen, para no hacerle un hueco a la bola 8, que también es negra; el brillo del de Platino se deja medio transparente. Salen en: la lista de ligas de la Clasificación, la tarjeta de tu liga, la pantalla «¡Rival encontrado!» y el **perfil de cada jugador** (los jugadores de relleno muestran su liga con su escudo, pedido del dueño; tú también si ya tienes liga). Oro, Diamante y Retador siguen con la letra hasta que lleguen sus imágenes (`ESCUDO`, `escudoHTML`, `ligaDePerfil`). `CACHE` → `billar-rd-v29`.
- **Escudos de Oro, Diamante y Retador (hechos en otra plataforma).** Ya están los 6. Estos traían un resplandor oscuro alrededor en vez de negro puro, y con el recorte normal quedaba una mancha negra; se recortaron quitando más del fondo (umbral 60 a 75) y dejando el brillo medio transparente. Al Retador se le dejó un umbral más bajo (35) porque sus alas son de metal oscuro y si no se las comía. El del **Retador** sale en la sección RETADORES de la Clasificación, en la tarjeta del Retador y en su perfil (`ESCUDO_RET`). Herramienta: `herramientas/recortar_escudo.py <entrada> <salida> <umbral> <brillo>`. `CACHE` → `billar-rd-v30`.
- **Mesa y taco Cocodrilo (tema 10)**, cada uno aparte en la Tienda (Mesas y Tacos). La imagen vino bien hecha: 6 troneras en su sitio (4 esquinas y 2 en el medio de los lados largos). Mesa: `TSLICE[10]` `ox [3,83,636,716] oy [3,83,1183,1265]` (medido hasta la nariz de la goma), gomas verde oliva, faldón café con línea de bronce arriba y verde abajo, aros de bronce envejecido, fondo verde pantano (`body.coco`). Taco: alto 100 en la tira, `CUE_HW 11.5`, `CUE_BW 33`. Temas 0 a 10 (`%11`). `CACHE` → `billar-rd-v31`. **Ojo al agregar un tema:** va **al final** de `THEMES`, porque su posición es su número.
- **Mesa y taco Águila Real (tema 11)**, cada uno aparte en la Tienda. *Problema:* la imagen traía los huecos de las 4 esquinas corridos hacia adentro, sobre el paño, y en el juego se veían dos huecos encimados en cada esquina. *Arreglo:* se tapó con paño la parte de cada hueco que caía sobre el paño, solo el negro puro (`cv2.inpaint`), para que no quedaran bordes cuadrados (el paño junto a la banda es oscuro y se confundía con el hueco). El emblema suave del águila en el paño se dejó. Mesa: `TSLICE[11]` `ox [3,77,642,717] oy [5,83,1187,1270]`, gomas café, faldón café con líneas doradas, aros dorados, fondo café (`body.agui`). Taco negro con plumas doradas, recortado con umbral 6 (`cue6.py`) porque es negro: alto 99, `CUE_HW 11.6`, `CUE_BW 34`. Temas 0 a 11 (`%12`). `CACHE` → `billar-rd-v32`.
- **Jugadores de prueba sin puesto de Rey.** El dueño vio que en Amigos todavía salían jugadores de máquina como «Rey #2», «Rey #5», etc. (los 8 de prueba viejos, `p1`–`p8`). Regla del dueño: **solo una persona de verdad puede ser Rey**. Se les quitó el puesto (`r:0`) y a cada uno se le dio una liga (`esc`): El Tigre Diamante ★★, La Bruja 8 Diamante ★, Yeyo Billar Platino ★★, Chico Efecto Oro ★★★, Mami Taco Oro ★, Reina del Paño Plata ★★★, Junior RD Plata ★, Papi Banda Bronce ★★. En la lista de Amigos ahora sale la liga de cada uno en vez de «Rey #N». `CACHE` → `billar-rd-v33`.
- **Mesa y taco Tiburón (tema 12)**, cada uno aparte en la Tienda. La imagen traía los huecos de las 4 esquinas metidos hacia el paño y los del medio corridos, y salían junto a las troneras del juego. *Arreglo:* la parte del hueco que caía en el paño se tapó con **paño copiado del centro de la mesa** (con el mismo brillo y bordes suaves; el relleno automático dejaba una mancha negra), y lo que quedaba de los 6 huecos en la banda se borró (`cv2.inpaint`), porque el juego dibuja sus propias troneras encima. Mesa: `TSLICE[12]` `ox [5,59,658,715] oy [8,65,1205,1268]`, gomas azules, faldón gris acero con línea azul arriba y gris abajo, aros plateados, fondo azul marino (`body.tibu`). Taco gris acero y azul con dientes de tiburón: alto 109, `CUE_HW 10.6`, `CUE_BW 31`. Temas 0 a 12 (`%13`). `CACHE` → `billar-rd-v34`.
- **Volcán (tema 13), Hielo (tema 14) y el taco León (tema 15).** Volcán: la imagen vino bien hecha; `TSLICE[13]` `ox [3,75,644,716] oy [3,77,1199,1277]`, gomas gris carbón, faldón café con línea naranja lava, aros cobrizos, fondo rojo oscuro (`body.volc`); taco negro con grietas de lava (`cue6.py`): alto 108, HW 10.7, BW 31. Hielo: los huecos de las esquinas venían un poco metidos hacia el paño y se asomaba un pedacito oscuro; se tapó con paño copiado del centro, solo en el paño. `TSLICE[14]` `ox [2,70,650,718] oy [2,72,1201,1278]`, gomas blancas, faldón café con línea blanca y celeste, aros plateados celestes, fondo azul hielo (`body.hiel`); taco blanco escarchado: alto 126, HW 9.1, BW 26. **Línea de apuntar de color por mesa:** en el Hielo la línea y el aro blancos casi no se veían sobre el paño celeste, así que cada mesa puede tener su color (`THEMES[k].guia`); el Hielo la tiene azul oscuro. León: por pedido del dueño **solo el taco por ahora** (alto 113, HW 10.2, BW 29, `cue6.py`); su número **15 queda reservado** para cuando llegue la mesa (`THEMES[15]` ya existe con el nombre, pero no está en `STORE`, así que no sale como mesa). Temas 0 a 15 (`%16`). `CACHE` → `billar-rd-v35`.
- **Vista previa del taco más visible.** El dueño dijo que en la vista previa del taco casi no se veía el taco. Ahora: (1) sale **el taco grande atravesado** de lado a lado encima de la mesa (`#pvcue`, la misma imagen de la tira del taco); (2) sale **la barra JALA de la izquierda con el taco puesto**, como en la partida (`body.prevon.prevtaco #pbar`); (3) el título y los botones (Volver, Ver desde arriba / en 3D, Usar) **pasaron arriba**, en una fila, para que abajo se vea el taco pegándole a la blanca. Esto último también en la vista previa de las mesas. El taco grande deja espacio a los lados para no taparse con la barra. `CACHE` → `billar-rd-v37`.
- **Cobra (tema 16), Neón Urbano (tema 17) y Playa Caribe (tema 18)**, cada mesa y cada taco aparte en la Tienda. Cobra: `TSLICE[16]` `ox [3,90,629,717] oy [5,99,1176,1274]`, gomas verde oscuro, faldón con línea verde y gris, aros plateado verdoso, fondo verde oscuro (`body.cobr`); taco de escamas con cabeza de cobra en el mango (`cue6.py`; alto 152 con la cabeza, el grosor se mide por el palo como el del Dragón: HW 12.1, BW 35). Neón Urbano: `TSLICE[17]` `ox [2,66,654,718] oy [3,66,1206,1270]`, gomas negras, faldón con línea rosada y azul, aros plateados, fondo morado oscuro (`body.neou`); taco negro con anillos rosados y azules (`cue6.py`; alto 96, HW 12, BW 35). Playa Caribe: `TSLICE[18]` `ox [1,81,640,719] oy [1,85,1189,1279]`, gomas turquesa, faldón de madera clara con línea turquesa y arena, aros color arena, fondo turquesa (`body.play`), **línea de apuntar azul oscuro** (la blanca se perdía en el turquesa); taco de madera clara con conchas (alto 87, HW 13.2, BW 38). En la Cobra y la Playa se asomaba un pedazo del hueco de la imagen en el paño de las esquinas; se tapó con la herramienta nueva `herramientas/tapar_huecos.py` (copia paño del centro de la mesa solo en la parte del paño). Temas 0 a 18 (`%19`). `CACHE` → `billar-rd-v38`.
- **Diamante (tema 19), Pirata (tema 20) y Jaguar (tema 21)**, cada mesa y cada taco aparte en la Tienda. Ya están todas las de la lista de ideas menos la mesa del León. Diamante: `TSLICE[19]` `ox [2,63,655,717] oy [3,64,1201,1265]`, gomas negras, faldón con línea blanca y plateada, aros plateados, fondo gris oscuro (`body.diam`); taco negro con rombos blancos y mango plateado (`cue6.py`; alto 92, HW 12.5, BW 36). Pirata: `TSLICE[20]` `ox [4,90,622,714] oy [11,100,1174,1258]` (la banda derecha se midió primero en 633 y salía una raya de sombra en el paño; la nariz de verdad está en 622), gomas azul marino, faldón con línea color soga y azul, aros color soga, fondo azul con café (`body.pira`); taco de madera vieja con soga y pomo (`cue6.py`; alto 138 porque es grueso, HW 8.3, BW 24). Jaguar: `TSLICE[21]` `ox [1,72,646,718] oy [1,77,1194,1278]`, gomas verde selva, faldón dorado con línea verde y dorada, aros dorados, fondo verde (`body.jagu`); taco de madera clara con piel de jaguar (alto 76, HW 15.2, BW 44). En Pirata y Jaguar se taparon los huecos de las esquinas que se metían en el paño (`tapar_huecos.py`). Temas 0 a 21 (`%22`). `CACHE` → `billar-rd-v39`.
- **Los rivales con nombre de persona apuntan como gente.** El dueño vio (video) que en Buscar partida la máquina tiraba apenas le tocaba. Ahora, en Buscar partida (inicio y Mapa de Reyes), el rival: piensa un momento; a veces **mira una o dos bolas** (gira la flecha hacia ellas y la deja); va al tiro **pasándose un poquito y regresa**; **afina con 2 a 4 toquecitos** cada vez más chiquitos, como con la rueda; y **jala el taco despacio** (3 de cada 10 veces lo jala a medias, lo suelta y lo vuelve a jalar). Tarda unos 4 a 7 segundos en total. **La puntería no cambia**: el tiro final es el mismo que decidió su nivel escondido. Los Guardianes y Jugar con la máquina siguen igual. En código: `esHumano`, `planHumano`, `animHumano`. `CACHE` → `billar-rd-v40`.
- **Ventana de «Jugar con la máquina» nueva y con premio.** Pedido del dueño: más bonita y moderna, y que pague **50 Fácil, 200 Normal, 1000 Difícil**. Ahora es una tarjeta con fondo degradado y borroso detrás, cada dificultad con su color (verde, azul, rojo), barritas de dificultad (1, 2 o 3), la descripción y una pastilla con la moneda y lo que paga al ganar; la escogida brilla con su color. Cancelar pasó a una X arriba (también se cierra tocando afuera). Pago en código: `PAGO_MAQUINA=[50,200,1000]` solo para Jugar con la máquina; **Buscar partida sigue con su tabla aparte** (`PAGO_LIGA=[50,100,200]`) para que no pague 1000 por partida. Probado: ganar en Difícil sube de 500 a 1500 monedas. `CACHE` → `billar-rd-v41`.
- **Apuesta en Buscar partida (inicio).** Pedido del dueño: al tocar Buscar partida sale una ventana parecida a la de Jugar con la máquina donde **escribes cuántas monedas apuestas** (o tocas 50, 100, 500, 1000 o Todo) y después «Buscar partida». Reglas (las propuso Claude y el dueño las puede cambiar): el rival pone lo mismo; la apuesta se descuenta al empezar; **si ganas te llevas las dos** (ganas lo que apostaste), **si pierdes la pierdes**; no se puede apostar más de lo que tienes; con **0** juegas sin apuesta y cobras lo normal. La ventana dice «Si ganas: +X · Si pierdes: −X» y recuerda tu última apuesta (`billar_apuesta`). Al terminar sale «Ganaste la apuesta: +X monedas» o «Perdiste la apuesta: −X monedas». Si te sales de la partida a la mitad, la apuesta se pierde. En código: `APUESTA`, `abrirApuesta`, `apuestaRes`, `G.liga.apuesta`. Las partidas de Buscar partida del Mapa de Reyes no llevan apuesta. Probado: 500 → apuesta 200 y gana → 700; apuesta 100 y pierde → 600. `CACHE` → `billar-rd-v43`.
- **Perfil de jugador nuevo, más moderno.** Pedido del dueño. Fondo con degradado y el resto de la pantalla borroso detrás, X para cerrar arriba. **Cuadro de RANGO** con imagen grande: si es Rey, **su corona** (en el orden del dueño, por `FRAME_OF`) con «Rey #N · Rey de provincia»; si es Retador, el escudo de Retador; si tiene liga, **el escudo de su liga** con las estrellas; si no, «Sin liga». Reemplaza el cuadrito «Corona» que salía con «—». Estadísticas: Ganadas (verde), Perdidas (rojo) y Efectividad (dorado con barrita). **Título Élite:** ya no sale por llegar al nivel 20; **solo se gana venciendo a un Guardián por primera vez** (se guarda en `STATS.elite` y `STATS.guardW`; sale el aviso «🏅 ¡Ahora eres Élite! Le ganaste a un Guardián»). Va de primero, dorado, con un brillo que pasa. Los jugadores de relleno de Diamante ★★ en adelante salen como Élite (como si ya le hubieran ganado a uno). «Jugador en línea» sigue desde el nivel 10. De lado: la tarjeta y el rango a la izquierda; títulos, números y botones a la derecha. En código: `rangoDePerfil`, `titulos`, `verPerfil`. `CACHE` → `billar-rd-v44`.
- **Perfil más futurista y con el clan.** Pedido del dueño (marcó con X el espacio vacío debajo del rango y tachó «100 victorias»). Cuadros con **esquinas cortadas**, rejilla suave de fondo, **línea de luz** arriba del color de cada uno y números que brillan. Debajo del rango va el **cuadro del CLAN**: siglas en un hexágono morado, nombre, lema, miembros, copas y provincia; si no tiene, «Sin clan» (`clanDePerfil`). Se quitaron los títulos «10 victorias» y «100 victorias», y la pastilla «Clan X» (ahora tiene su cuadro). A 5 de los 8 jugadores de prueba se les puso clan. `CACHE` → `billar-rd-v45`.
- **Clasificación: los 10 mejores de tu liga y ventana de Divisiones.** Pedido del dueño. Donde estaba la lista de las 5 ligas ahora salen **los 10 mejores de tu liga** (por estrellas y puntos; los de ★★★ con 80 o más dicen «¡por subir!»), cada uno con su foto o ícono, estrellas, puntos y barrita; **tocarlo abre su perfil**. Si no estás entre los 10, sales abajo con tu puesto. Sin liga, o si eres Retador o Rey, se ve el top de Diamante («los que vienen subiendo»). Los jugadores de relleno tienen puntos fijos por jugador (`ptsBot`). Botón **«Ver divisiones»**: ventana con todo en orden de arriba hacia abajo: las 5 coronas de Reyes con su imagen (#1, #2–3, #4–8, #9–16, #17–32), las estrellas de Rey por puntos, Retador, la serie contra el Guardián, las 5 ligas con su escudo y la Clasificación; marca dónde estás tú. **Coordinación:** tocar el cuadro de RANGO del perfil también abre las Divisiones. En código: `topLiga`, `topLigaHTML`, `verDivisiones`. `CACHE` → `billar-rd-v46`.
- **Estrellas y puntos más claros (en todo el juego).** Regla del dueño: en las ligas hay **solo 1, 2 o 3 estrellas** y ya; salían estrellas vacías (★★☆) que parecían más, y una «a» («★ a ★★★»). Ahora `estrellas()` pone solo las que tienes (★, ★★ o ★★★), y eso cambia a la vez en la Clasificación, la tarjeta de liga, el perfil, la búsqueda de rival y las Divisiones (en las Divisiones cada liga muestra tres pastillitas ★ · ★★ · ★★★). **Puntos solos:** «98 pts» en vez de «98 de 100 puntos» (top 10, tarjeta de liga y mensaje al terminar). En el **top 10**, donde estaba el número (#1, #2…) ahora va el **título**: el escudo de su liga con sus estrellas debajo. `CACHE` → `billar-rd-v47`.
- **Mapa: ya no se juega con el Guardián tocando una provincia.** Decisión del dueño: **la única forma de jugar contra el Guardián es la serie de Diamante ★★★** (clasificando). Se quitó la ventana que salía al tocar una provincia, con «Jugar contra el Guardián» (práctica) y «Esta es mi provincia» (la provincia se escoge en Menú → Mi provincia). Esa ventana además tenía un error: el escudo de tu liga se veía encima del texto. Ahora: **tocar a un Rey abre su perfil**, tocar tu círculo abre tu perfil, y tocar una provincia sin Rey solo cambia el cuadrito de información de arriba del mapa. Se borró `provCard`. `CACHE` → `billar-rd-v48`.
- **Revisión completa del juego (fallos que vio el dueño).**
  - *El parpadeo del menú y la mesa que aparecía al tocar (por ejemplo al tocar La Altagracia en el mapa).* Causa: cada vez que se tocaba la pantalla y el juego no estaba en pantalla completa, volvía a pedir «pantalla completa». En la app de Android eso nunca se cumple, así que **cada toque** hacía que el celular rehiciera la vista: por un instante se veía la mesa de fondo (el lienzo del juego) y después entraba la pantalla. Arreglo: dentro de la app (`window.Capacitor`, variable `enApp`) **nunca** se pide pantalla completa, porque la app ya la pone sola (modo inmersivo en `MainActivity`). En el navegador del celular se pide **una sola vez** con el primer toque, y otra vez solo si la persona sale y vuelve a entrar al juego (`visibilitychange`).
  - Se quitó un aviso de «cambio de tamaño» del mapa que estaba repetido (hacía el trabajo dos veces).
  - Plurales: ya no dice «1 ganadas» ni «1 jugadas». Nueva función `plural(n,'ganada','ganadas')`, usada en Inicio, en la tarjeta de liga y en los mensajes de Clasificación.
  - Mapa en celular chico (740×360): el cuadro de la derecha (Clasificación, Buscar partida…) ya no se corta arriba; si no cabe, se desliza. El escudo de liga ahí es más pequeño en pantallas bajitas.
  - Pruebas hechas: recorrido de todas las pantallas a 915×412 y 740×360 (0 errores, todas las imágenes cargan), clanes (crear, salir, buscar, unirse), Tienda y Colección (usar mesa, taco y marco), partidas seguidas contra la máquina fácil, difícil, Buscar partida y Guardián sin trabarse. Las herramientas quedaron en `herramientas/` (ver sección 10).
  - `CACHE` → `billar-rd-v49`.
- **Ventana de fin de partida nueva, con monedas que vuelan.** Pedido del dueño: más moderna, con sonido de moneda y las monedas yendo a tu dinero. Ahora es una tarjeta como la de la dificultad (fondo borroso, degradado, entra con un rebote): arriba un ícono (🏆 si ganas, 👑 si le ganas a un Guardián o una corona, 🎱 si pierdes), «¡VICTORIA!» o «FIN DE LA PARTIDA», el título y el porqué. El premio sale en **pastillas**: monedas (dorada), XP (azul) y «⬆ Nivel N» (verde) si subiste; si perdiste una apuesta, la pastilla roja «−X apuesta». Debajo está **tu dinero** («tus monedas»): empieza con lo que tenías y, medio segundo después de abrirse, **salen monedas de la pastilla dorada y vuelan a tu dinero** (de 6 a 14 según el premio); cada una que llega suena **«tin»** de moneda (sonido hecho por código, `sMoneda`, respeta el botón de Sonido) y el número va subiendo hasta el total. Si perdiste la apuesta, el número baja sin monedas. Sirve para todas las partidas (máquina, Buscar partida, Mapa de Reyes y Guardián), porque todas usan la misma ventana `#over`. En código: `G.ovMon` (antes, ganado, después) y `monedasVuelan`. `CACHE` → `billar-rd-v50`.
- **Música y sonido de monedas nuevos.** El dueño dijo que la música sonaba infantil. Se investigó qué usan los juegos de billar (8 Ball Pool y parecidos): música de fondo **lounge jazz / lo-fi**, suave y para concentrarse. La música sigue hecha por código (sin archivos ni música de nadie), pero ahora es estilo **lounge lo-fi**: piano eléctrico tipo Rhodes cálido (`rhodes`, síntesis FM), acordes de jazz con novenas y trecenas (Dm9 G13 Cmaj9 A7b13 · Fmaj9 Em9 Dm9 G7sus), bajo profundo (`bajo`), batería lo-fi suave con swing (`bombo`, `caja`, `plato`), ruidito de disco de vinilo (`discoRuido`), un filtro que quita lo chillón y una sala con eco corto (`musCadena`). Se quitaron las campanitas agudas que tocaban notas al azar (eso era lo infantil). Inicio: 82 golpes por minuto, con batería y una frase de piano cada 4 compases. Jugando: 72, solo acordes y bajo, más bajito y más apagado. El bajo se mezcló para que se oiga en bocina de celular (que no suena por debajo de 150 Hz). **Moneda:** antes era un «tin» de campanita; ahora es como en los juegos: golpe metálico corto + resonancia de metal con tonos no armónicos (como moneda real) + un segundo «clinc» al caer en el montón; cada moneda un poquito más aguda (`sMoneda`). Al llegar la última, suena el montón de monedas y un «cha-ching» de premio (`sMonedaFin`). `CACHE` → `billar-rd-v51`.
- **Tienda, Colección y Provincia arriba en el inicio.** Pedido del dueño (marcó con rojo el espacio vacío de arriba). Entre la tarjeta del perfil y el logo hay tres botones futuristas (`#htop`): **TIENDA** (dorado), **COLECCIÓN** (azul) y **PROVINCIA** (verde, dice tu provincia), con esquinas cortadas, línea de luz arriba, ícono con brillo y un reflejo que pasa cada pocos segundos. En celulares de lado solo sale la palabra con su ícono; en celulares muy pequeños, solo la palabra. Abren la sección directo y «‹ Volver» regresa al inicio. **Se sacaron del menú de 3 rayitas**, que ahora tiene Amigos, Cómo se juega y Ajustes (los botones quedan escondidos en `#mlist` porque `abrirSeccion` los usa). Arreglo de paso: los botones escondidos del menú se seguían viendo (`.mi` les ganaba a `hidden`), por eso salía «Clanes» en el menú aunque estaba escondido; ahora `#mlist .mi[hidden]{display:none}`. La herramienta `revisar_juego.py` ya toca los botones de arriba.
- **Sonido que se oía «pocho» (como bocina dañada).** Causas: el ruidito de disco de vinilo, el bombo y el bajo muy graves (la bocina del celular no puede dar menos de unos 150 Hz y vibra), y efectos y música sumándose sin límite. Arreglo: se quitó el ruido de disco; el bombo va de 150 a 70 Hz; el bajo es más claro; y **todo el sonido sale por una salida general** (`master`) con filtro que quita los graves de menos de 110 Hz y un **limitador** que nunca deja pasar del máximo.
- **Efectos de sonido al tocar, uno distinto para cada cosa** (estilo juego profesional, hechos por código en `sUI`): clic suave en botones normales; *whoosh* hacia arriba al abrir (menú, Tienda, Colección, Provincia, Amigos, Clanes, perfil, Divisiones); *whoosh* hacia abajo al cerrar o volver; tic-tic en pestañas; interruptor en Ajustes; *pop* al tocar una mesa, taco o marco; campanita de tres notas al «Usar»; arranque con golpe grave y acorde al escoger un modo o una dificultad; barrido hacia arriba en «Buscar partida» y «Jugar otra vez»; *bip* de sonar al tocar un pin del mapa; ficha en las apuestas; y zumbido de «no se puede». La lista de qué sonido lleva cada botón está en `UI_SON`; para un botón nuevo basta con agregar su selector ahí. Respetan el botón Sonido y el volumen de efectos. `CACHE` → `billar-rd-v52`.
- **La música todavía sonaba sucia («crachi»).** Causa de fondo: la música se tocaba **nota por nota en vivo** (decenas de osciladores, filtros y un eco pesado) mientras el celular también mueve la mesa 3D; cuando el celular no da abasto, el audio se queda sin datos un instante y sale un cortecito. Muchos cortecitos seguidos suenan como bocina dañada. Arreglo: **la música ahora se graba por dentro una sola vez** (al primer toque, con `OfflineAudioContext`, función `musGrabar`): 16 compases de la del inicio y 16 de la de jugar, en mono a 22 050 Hz (unos 4 MB cada una), con la cola del eco devuelta al principio para que el **bucle no tenga costura**; después solo se repiten (`musPoner`, dos `AudioBufferSource` en bucle y se pasa de una a otra subiendo y bajando el volumen). Eso casi no gasta y suena limpio. La del inicio se graba primero (unos segundos) y empieza; la de jugar se graba después. Además: el audio se abre con búfer más grande (`latencyHint:'playback'`, menos cortes), el limitador general es más suave (el rápido ensuciaba los graves), la batería entra con 2–3 ms de subida (sin clic), el platillo y la caja van más bajitos, y las notas del piano se apagan del todo antes de cortarse. `CACHE` → `billar-rd-v53`.
- **Troneras organizadas (como manda la regla) y física de troneras de verdad.** El dueño mandó una mesa de referencia: esquinas con la goma cortada a 45° que lleva directo al hueco, un solo hueco redondo y limpio, y las bolas entrando como se debe. *Problemas que había:* (1) en la vista de arriba se veía **el hueco doble** (el de la madera y el del paño corridos), porque la cámara de arriba tenía perspectiva y la madera está más alta que el paño; (2) la física no tenía quijadas: en la zona de la tronera simplemente no había banda y la bola caía al cruzar la línea, sin poder rebotar en las puntas; (3) las medidas del dibujo y de la física no eran las mismas. *Arreglo:* una sola geometría para todo (al principio del código: `PC`, `PS`, `CB`, `PV`, `CUSH`, `SEG`, `HOYO`). **Esquinas:** la goma termina a 36 de la esquina (boca de casi 2 bolas) y la quijada baja a 45° hasta el hueco (centro −4.25,−4.25, radio 28). **Medio:** la goma termina a 27 del centro (boca de 2 bolas) y la quijada se cierra un poco hacia el hueco (centro −14, radio 20). **Física:** cada goma es un tramo con su nariz y sus dos quijadas (`SEG`); la bola rebota en el tramo más cercano con el mismo rebote real de antes (función nueva `bounceN`, que sirve para cualquier ángulo) y **puede pegar en la punta de la quijada y rebotar** como en una mesa de verdad; cae cuando su centro pasa por encima del borde del hueco (`HOYO`). Fuera de la orilla no se revisa nada (rápido). Pruebas: tiros por la diagonal a la esquina, pegados a la banda hacia la esquina, rectos y cerrados al medio, todos entran; 2000 tiros al azar sin que ninguna bola se salga de la mesa; los Guardianes siguen corriendo la mesa. **Vista de arriba casi plana** (ángulo de cámara 12° en vez de 34°, desde más lejos), así el hueco del paño y el de la madera coinciden. El aro de metal ya no se sale por la esquina redonda de la mesa.
- **Más fluidez.** (1) Mientras la mesa está tapada (Inicio, Mapa de Reyes o menú) **ya no se dibuja**: antes se dibujaba la mesa 3D 60 veces por segundo detrás del inicio, gastando el celular y haciendo que los menús se sintieran pesados. (2) La nitidez máxima bajó de 3× a **2×** píxeles por punto: en celulares de pantalla muy fina eso era más del doble de trabajo para la tarjeta de video sin que se note la diferencia. (3) La música ya no se toca en vivo (ver arriba). `CACHE` → `billar-rd-v54`.
- **Regla del dueño: coordinación.** Cada cambio se revisa en **todos los lugares donde sale lo mismo** (por ejemplo, ligas y coronas salen en la Clasificación, el perfil, la tarjeta de liga, la búsqueda de rival y las Divisiones), para que se vea igual en todo el juego.

### 7 de diciembre de 2026
- **Guardián experto.** Antes la máquina de los retos solo tenía "ruido" de puntería. Ahora simula cada tiro con la física real y escoge bola, fuerza, efecto y posición, o tranca. *Por qué:* el dueño pidió que fuera casi imposible de ganar y que solo fallara en tiros difíciles.
- **Física separada en `physTick`.** *Por qué:* para que el Guardián pueda probar tiros por dentro con exactamente la misma física, sin sonidos ni dibujos.
- **Mesa y taco del Rey #1** con las imágenes nuevas. Bandas 3D en verde y faldón oscuro. *Por qué:* las gomas eran azules de la mesa vieja y no pegaban.
- **Bloqueo de mesas por nivel.** *Por qué:* la mesa y taco de cada corona son exclusivos de quien la tenga.
- **Taco encima de la banda** (se dibuja sin profundidad). *Por qué:* en la vista 3D el taco se metía debajo de la mesa.
- **Línea azul del faldón** de la mesa del Rey cambiada a dorado. *Por qué:* sobraba de la mesa anterior.
- **Guardián más fuerte** (16 tiros × 6 fuerzas × 5 efectos, seguridad siempre, prueba de riesgo con el error real, mira dos tiros adelante, puntería 3 veces más precisa). *Por qué:* el dueño todavía le ganaba.
- **Nombre del Guardián y modo que no se pierde.** *Por qué:* el dueño jugaba creyendo que era el Guardián y era la máquina normal.
- **Pantalla nítida:** el juego dibuja con la resolución completa del celular (hasta 3×). *Por qué:* el taco y la mesa se veían borrosos.
- **Taco sin sombra y bien recortado.** *Por qué:* el taco se veía comido por la orilla y la sombra molestaba.
- **Mesas y tacos de los niveles 2, 3, 4 y 5** con las imágenes nuevas, cada uno con sus gomas, faldón, aros y fondo de pantalla. Nombres nuevos: Amatista Real y Oro Esmeralda.
- **Clásica nueva, Tienda de mesas, Futurista a la Tienda y Dragón Rojo** (ver `billar-rd-tienda-mesas.md`).
- **Juego liviano (imágenes aparte).** El código bajó de 3 MB a unos 120 KB; mesas y tacos se bajan solo cuando se usan. *Por qué:* el inicio se quedaba "frisado" al abrir.
- **Orden de modos y niveles por experiencia** (ver `billar-rd-niveles.md`).
- **Marcos de la Tienda con fondo de pantalla**, primero el Dragón (ver `billar-rd-marcos-perfil.md`).
- **Monedas del juego** (ver `billar-rd-monedas.md`).
- **Amigos y perfiles públicos** (de prueba) (ver `billar-rd-amigos.md`).
- **Música de fondo y volumen** (ver `billar-rd-musica.md`).
- **Coronas del mapa más pequeñas y perfil del Rey.** El círculo con foto y corona del Rey en el mapa bajó de tamaño (radio 24 en vez de 34) para que quepan los Reyes de todas las provincias cuando haya personas; los escudos también suben un poco para no tapar los nombres. Tocar el círculo de un Rey abre su **perfil** (tarjeta con su marco, nivel, provincia, **títulos** y récord); tocar un escudo abre la tarjeta de la provincia. Títulos por ahora (función `titulos`): Rey de Reyes (#1), Corona #N, Rey de [provincia], Élite (nivel 20+), Jugador en línea (nivel 10+), 10 / 100 victorias, Novato. El dueño irá diciendo más títulos. De lado, el perfil sale en dos columnas.
- **Mapa horizontal nuevo** (`img/mapa_h.jpg`, 1280×720, hecho por la otra IA). Se corrigieron en la imagen tres letras mal escritas ("OCOS"→"OCOA", "ALTGRACIA"→"ALTAGRACIA", "MÁRIA"→"MARÍA"). Los 32 escudos se colocaron de nuevo en `POS` (píxeles de la imagen nueva; `IMW=1280, IMY0=0, IMH=720`); Espaillat, Bahoruco y Barahona no traen nombre en la imagen y se ponen con `XLBL`. Ahora de lado el mapa llena casi toda la pantalla.
- **Mapa de Reyes acomodado de lado.** El mapa entero cabe en su espacio sin tener que moverlo, con una inclinación 3D suave y brillo azul. Se quitaron "Ver reyes / Ver tabla", la barra azul de progreso y "Tu foto" (la foto se cambia tocándola en el inicio). Arriba: logo a la izquierda, MAPA DE REYES centrado, Inicio a la derecha. De lado: mapa a la izquierda y panel a la derecha con **Desafiar al rey** y **Ranking 1-32** (que cambia a "Ver el mapa"); al tocar una provincia su tarjeta sale en ese panel. Limitación: la imagen del mapa es vertical (756×930), por eso de lado se ve más pequeño; se pidió a la otra IA un mapa horizontal (al cambiarlo hay que volver a colocar los escudos de cada provincia en `POS`). *Por qué:* de lado había que estar moviendo el mapa para arriba y para abajo.
- **Pantalla completa y barra de arriba nueva.** La app de Android esconde la barra del teléfono (hora, batería) y la de abajo (flechita y botones); salen un momento si deslizas desde la orilla y se esconden solas (`MainActivity` en `armar.sh`). En el navegador del celular se pide pantalla completa al primer toque. Arriba solo quedan **Inicio** (izquierda) y **Vista 3D** (derecha), y en el medio los dos jugadores más grandes con su foto y su marco: tú con tu corona, y el rival con la foto del robot (la Máquina sin marco; el Guardián con el marco de la corona que defiende, #32 el de provincia). Se quitaron de la partida la dificultad (se escoge en el inicio), el botón de mesa (se escoge en Mis cosas) y "Nueva". *Por qué:* el dueño quiere que la pantalla sea el juego completo y que la dificultad y la mesa no se puedan cambiar en medio de la partida.
- **Juego en horizontal (de lado).** La app de Android queda fija de lado (`sensorLandscape`), la app instalada desde el navegador pide horizontal (`manifest` y `screen.orientation.lock`), y si alguien tiene el celular de pie sale un aviso "Gira tu celular". El juego ya se acomodaba de lado (mesa acostada en la vista de arriba, cámara detrás de la blanca en 3D, botones arriba a la derecha). `CACHE` subió a `billar-rd-v2`. *Por qué:* el dueño quiere jugarlo de lado porque hay más espacio y se ve mejor.
- **Primera app de Android armada (7 dic 2026, 8.8 MB)** y link `workers.dev` prendido (`workers_dev: true` en `wrangler.jsonc`; estaba apagado en Cloudflare). Arreglo del armado: limpiar los archivos que cambia el armado antes de guardar el APK.
- **Página del juego y app de Android.** El juego pasó a `/jugar/`; en `/` hay una página del juego con diseños, cómo se juega, novedades y botón de descargar. Se agregó la app de Android con Capacitor y su armado automático en GitHub. *Por qué:* el dueño quiere una página del juego con su descarga, como su app de lotería.
- **App instalable y repositorio.** Se agregaron ícono, `manifest.webmanifest` y `sw.js` (funciona sin internet). El juego se subió al repositorio de GitHub `lotoanalytics/BillarRD`, que se conecta a Cloudflare Pages para publicarse solo. *Por qué:* el dueño quiere usarlo como app instalada y que cada cambio (mesas nuevas, arreglos) se publique sin tener que subir nada a mano. Regla del dueño: solo se toca ese repositorio.

### Antes del 7 de diciembre (resumen)
- Paso de Three.js (se veía feo y lento) a WebGL propio, rápido y fluido.
- Física con números reales investigados; sonidos reales sin "cristal".
- Círculo de efecto, regla de la tronera de la 8 con parpadeo, señal de prohibido.
- Pantalla de inicio con tarjetas, perfil con marco, menú de 3 rayitas.
- Mapa de Reyes con provincias, tabla #1–#32, Guardianes y Reyes.
- Barra JALA mostrando solo el taco (sin el brillo que se veía "como foto").

---

## 9. Pendiente

- Ícono y nombre propio (dominio) si el dueño compra uno, por ejemplo billarrd.com.
- Servidor online (Cloudflare Workers + Durable Objects + base de datos, o Supabase): cuentas, monedas seguras, amigos reales, Mapa de Reyes real, Buscar partida con apuestas.
- Definir cómo se gana de verdad el #1 cuando haya jugadores reales.
- Precios de la Tienda en monedas; pestaña Tacos.
- Ícono definitivo de la app.
- Play Store (PWABuilder).

---

## 10. Mantenimiento (guía rápida para arreglar o agregar cosas)

### 10.1 Dónde está cada cosa
- Todo el juego está en **un solo archivo**: `web/jugar/index.html` (estilos, pantallas y código). Imágenes en `web/jugar/img/`.
- Pantallas (por su `id`): `#home` inicio · `#menu` menú (Tienda, Colección, Mi provincia, Amigos, Clanes, Ajustes, Cómo se juega) · `#mapa` Mapa de Reyes · `#pperf` perfil · `#pdiv` divisiones · `#papu` apuesta · ventana de dificultad · `#over` fin de partida · `#prev` vista previa de mesa/taco.
- Funciones clave: `homePlay` (jugar con la máquina), `buscarCasual` (Buscar partida), `buscarLiga` (clasificación/liga), `verPerfil` / `yo()` (perfiles), `topLiga` (top 10), `verDivisiones`, `verMesa` (vista previa), `buildTable` (dibujar la mesa), `guardianTurn` / `planMaestro` / `planHumano` (la máquina).
- Datos guardados en el celular (`localStorage`): `billar_liga`, `billar_mesa`, `billar_taco`, `billar_pmarco`, `billar_clan`, `billar_prov`, `billar_apuesta`, `billar_medidor`, estadísticas.

### 10.2 Cómo probar antes de subir
1. Recorrido de todas las pantallas: `python3 herramientas/revisar_juego.py 8900 915 412 lado` y otra vez con `740 360 chico`. Debe decir 0 errores. Mirar las capturas de `/tmp/qa/<nombre>/`.
2. Aguante: copiar `web/` a `/tmp/pvweb`, agregarle los ganchos `__st` y `__yoTiro` justo antes de `function aimAndShoot(` y correr `python3 herramientas/partidas_seguidas.py 8950 facil 220` (también `dificil`, `casual`, `guardian`). No debe salir «TRABADO» ni errores.
3. Con el celular **parado** el juego muestra «Gira tu celular»: eso es a propósito, no es error.

### 10.3 Lista de coordinación (regla del dueño)
Si se cambia cómo se ve una liga, corona, escudo, estrellas, nombre o nivel, revisar que se vea igual en: Inicio, perfil propio, perfil de otros, tarjeta de liga del mapa, top 10 de Clasificación, Divisiones, búsqueda de rival, Amigos, Clanes y fin de partida.

### 10.4 Trampas conocidas
- Las mesas nuevas se agregan **al final** de `THEMES` (el número de la mesa es su posición). Subir el `%N` de la mesa y el taco guardados.
- Cada imagen nueva o cambiada: nombre nuevo o subir `CACHE` en `web/jugar/sw.js`, si no el celular sigue mostrando la vieja.
- Tacos oscuros: recortar con umbral 6 (`cue6`). Mesas con huecos de tronera mal puestos: `herramientas/tapar_huecos.py`. Escudos: `herramientas/recortar_escudo.py`.
- Paños claros (Hielo, Playa) necesitan `guia:[r,g,b]` para que la línea de apuntar se vea.
- **Nunca** pedir pantalla completa dentro de la app de Android (causa parpadeo, ver historial del 8 de diciembre).
- León (mesa 15): por ahora solo tiene taco; la mesa falta.
