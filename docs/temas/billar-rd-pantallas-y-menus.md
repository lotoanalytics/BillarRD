# Billar RD — Pantallas, menús, ventanas y navegación

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- Pantallas por `id`: `#home` inicio · `#menu` · `#mapa` Mapa de Reyes · `#pperf` perfil · `#pdiv` divisiones · `#papu` apuesta · `#over` fin de partida · `#prev` vista previa · pantallas de Clanes, Amigos, Tienda, Colección, Torneo.
- **Inicio:** tarjeta del perfil, carrusel de modos (Jugar con la máquina, Buscar partida, Mapa de Reyes, Torneo de Clanes), menú en la tuerquita ⚙️ al lado del logo.
- Las ventanas se muestran solo cuando están listas (v233/v234) y sin desenfoque (v. 13 dic) para evitar parpadeos.
- Celular parado → «Gira tu celular» (a propósito).
- **Solo en la app** (`body.enapp`): con el menú cerrado, el contenido de la sección (`#mpanel`) no se pinta, para no gastar la memoria de video del visor de Android (v308).
- **Nunca** pedir pantalla completa dentro de la app de Android (causa parpadeo).
- Coordinación (regla del dueño): si cambia cómo se ve algo (liga, corona, escudo, nombre, nivel), revisar Inicio, perfiles, mapa, Clasificación, Divisiones, búsqueda de rival, Amigos, Clanes y fin de partida.
- **Redibujar sin parpadeo:** las listas que se rellenan con datos del servidor usan `ponerHTML(el,h)`: si no cambió nada, no se redibuja (los efectos de los escudos no arrancan de cero). Usarlo en pantallas nuevas que se actualicen solas.
- `herramientas/revisar_juego.py` está viejo (15 avisos de botones que ya cambiaron): pendiente actualizarlo.
- Panel del dueño en la página (`web/index.html`): tocar 5 veces el logo, clave `ADMIN_CLAVE`.

## Cambios (los más nuevos arriba)

- v308 · 21 dic 2026 — En la app de Play (calidad alta) el inicio parpadeaba al volver de Clanes, Tienda o Colección → el menú cerrado ya no pinta el contenido de la sección, solo en la app (`body.enapp`)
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
