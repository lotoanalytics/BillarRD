# Billar RD — Pantallas, menús, ventanas y navegación

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- Pantallas por `id`: `#home` inicio · `#menu` · `#mapa` Mapa de Reyes · `#pperf` perfil · `#pdiv` divisiones · `#papu` apuesta · `#over` fin de partida · `#prev` vista previa · pantallas de Clanes, Amigos, Tienda, Colección, Torneo.
- **Inicio:** tarjeta del perfil, carrusel de modos (Jugar con la máquina, Buscar partida, Mapa de Reyes, Torneo de Clanes), menú en la tuerquita ⚙️ al lado del logo.
- **Nombre del jugador:** en el inicio solo se ve (`#hname` con `readonly`, sin raya ni cursor). Se cambia en **Menú › Mi nombre** (`PANELS.nombre`, icono `img/ic_nombre.svg`): campo de 18 letras y «Guardar» (o Enter); `ponerNombre(v)` lo guarda en el celular y, con cuenta, en el servidor (`/api/nombre`).
- **Botones «Volver»:** todos son un rectangulito azul con una flechita negra hacia atrás (`img/flecha_volver.svg`): `#mback` (secciones del menú), `#pvback` (vista previa de la tienda, cofre, evento, regalos), `.cvolver` (volver a los clanes) y `#ptvol` (Torneo de Clanes). El texto sigue en el botón, escondido. Si se agrega un «Volver» nuevo, usar uno de esos o agregarlo a la misma regla de estilo.
- **Pantalla de carga (`#carga`):** el logo, la barrita y «Cargando…» van en `#cargain`, que arranca invisible y aparece cuando la pantalla ya está de lado y dejó de cambiar de tamaño (3 revisiones iguales cada 60 ms, máximo 1.5 s). Así en la app de Play no se ve el logo entrar en una esquina y acomodarse.
- **Logo del juego:** imagen `img/logo_billar_rd2.webp` (BILLAR en azul, taco dorado completo detrás apuntando a la bola 8 con corona, pegada a la R, y «RD» azul en el centro). Sale en la pantalla de carga, arriba del inicio, en el Mapa de Reyes, en «Bienvenido a», en la página web (menú de arriba y portada) y en la política de privacidad (`web/privacidad.html`). Si se cambia: nombre de archivo nuevo.
- **Buscando rival (Partida normal):** botón «Cancelar» mientras busca; vuelve al inicio, se sale de la cola, no arranca la partida contra la máquina y, si había apuesta, el servidor la devuelve (`POST /api/apuesta/cancelar`). Si el servidor no responde, la apuesta queda guardada para la próxima búsqueda.
- Las ventanas se muestran solo cuando están listas (v233/v234) y sin desenfoque (v. 13 dic) para evitar parpadeos.
- Celular parado → «Gira tu celular» (a propósito).
- Con una sección abierta (`body.menuab`) **todo el inicio** queda en pausa, no solo el fondo: lo que sigue animado debajo del menú la app de Play no lo tiene listo al volver (v311). Si se agrega algo animado al inicio, ya queda incluido. **Excepción:** la cámara lenta del fondo (`.hfmov`) no se pausa nunca: al reanudarla, la app la mostraba en otro punto (v312).
- **Buzón** (menú, tarjeta `data-p="buzon"`): mensajes del sistema que manda el dueño desde su panel, «Fulano te agregó de amigo» e invitaciones a clanes con Entrar / ✕. Lo no visto pone un punto rojo en la tuerquita (`#gaviso`) y en la tarjeta (`#miaviso`); al abrirlo se marca visto (`/api/buzon/visto`). Se pide al entrar, con avisos del servidor (`buzon`, `amigo-nuevo`, `clan-invita`) y cada 3 min.
- **Nunca** pedir pantalla completa dentro de la app de Android (causa parpadeo).
- Coordinación (regla del dueño): si cambia cómo se ve algo (liga, corona, escudo, nombre, nivel), revisar Inicio, perfiles, mapa, Clasificación, Divisiones, búsqueda de rival, Amigos, Clanes y fin de partida.
- **Redibujar sin parpadeo:** las listas que se rellenan con datos del servidor usan `ponerHTML(el,h)`: si no cambió nada, no se redibuja (los efectos de los escudos no arrancan de cero). Usarlo en pantallas nuevas que se actualicen solas.
- `herramientas/revisar_juego.py` está viejo (15 avisos de botones que ya cambiaron): pendiente actualizarlo.
- Panel del dueño en la página (`web/index.html`): tocar 5 veces el logo, clave `ADMIN_CLAVE`.

## Cambios (los más nuevos arriba)

- v349 · 23 dic 2026 — Salida del «Cargando…» en dos pasos (primero se apaga el logo y queda el fondo oscuro, después aparece el inicio desde lo oscuro), al abrir y al volver; antes era un cambio de 0.15 s con el logo medio transparente encima del inicio
- v345 · 23 dic 2026 — La pantalla de «Cargando…» dura como mínimo 3 s (al abrir y al volver de otra app), con la barrita llenándose pareja; ya no sale dos veces
- v344 · 23 dic 2026 — Al volver de otra app (más de 0.4 s fuera) sale la pantalla de «Cargando…» hasta que todo está en su sitio; la partida sigue debajo
- v340 · 23 dic 2026 — «Buscar partida» sin cuenta (va directo a la máquina) ahora también trae «Cancelar»
- v336 · 23 dic 2026 — El nombre se cambia en Menú › Mi nombre; en el inicio solo se ve
- v333 · 22 dic 2026 — En la app de Play el logo de la carga entraba en una esquina y se movía al centro → aparece cuando la pantalla ya está de lado y quieta
- v328 · 22 dic 2026 — Todos los «Volver» ahora son un rectangulito azul con una flechita negra
- 22 dic 2026 — Logo nuevo también en el menú de arriba de la página web y en la política de privacidad
- v326 · 22 dic 2026 — Logo: taco completo (no cortado), bola más cerca de la R, «RD» un poco más grande y en azul (`logo_billar_rd2.webp`)
- v325 · 22 dic 2026 — Logo nuevo (dibujo del dueño) en todas partes donde salía «BILLAR RD»
- v324 · 22 dic 2026 — Al cancelar la búsqueda se quedaba en la mesa de práctica → ahora vuelve al inicio
- v323 · 22 dic 2026 — Botón «Cancelar» en «Buscando rival…» de la partida normal (devuelve la apuesta)
- v319 · 21 dic 2026 — El aviso de la tuerquita salía como una barrita amarilla (lo pisaba `.hmenu i`) → punto rojo de verdad
- v318 · 21 dic 2026 — Mensaje de bienvenida en el Buzón, una sola vez a cada jugador (🎱)
- v313 · 21 dic 2026 — Buzón en el menú (mensajes del sistema, amigos nuevos e invitaciones a clanes) con punto rojo en la tuerquita
- v312 · 21 dic 2026 — En la app de Play el fondo del inicio «brincaba» (unos cuadros más cerca y corrido) al volver de una sección → la cámara lenta del fondo (`.hfmov`) ya no se pausa nunca
- v311 · 21 dic 2026 — En la app de Play (calidad alta) el inicio volvía «por pedacitos» (primero fondo y carrusel, después barra, Eventos y Amigos/Clan) → con una sección abierta todo el inicio queda quieto (`body.menuab #home *` en pausa)
- v309 · 21 dic 2026 — En la app de Play el inicio parpadeaba (se borraba la barra de arriba un cuadro) al volver de Clanes, Tienda o Colección → la causa eran los efectos de escudo en tiras gigantes; ver `billar-rd-clanes-y-torneo`
- v307 · 21 dic 2026 — En calidad alta parpadeaba al pasar del inicio a Clanes → la lista se redibujaba entera al llegar los datos; ahora solo si cambió algo (`ponerHTML`)
- v292 · 19 dic 2026 — El panel del dueño es una pantalla aparte (computadora)
- v234 · 14 dic 2026 — Entrada al juego limpia y más espera antes de mostrar ventanas
- v233 · 14 dic 2026 — Las ventanas se muestran solo cuando están listas
- v221 · 14 dic 2026 — «Abandonar» más chiquito
- v220 · 14 dic 2026 — El «Turno de …» del medio ya no descuadra la pantalla
- v200 · 13 dic 2026 — Menú siempre pintado
- 8 dic 2026 — Menú más cómodo de lado
- 8 dic 2026 — Inicio nuevo de lado
- 8 dic 2026 — Ventana de «Jugar con la máquina» nueva y con premio
- 13 dic 2026 — Botón «Abandonar» en la partida y la máquina ya no sigue jugando sola
- 13 dic 2026 — El menú es una tuerquita al lado del logo
- 13 dic 2026 — Sin desenfoque en las ventanas
