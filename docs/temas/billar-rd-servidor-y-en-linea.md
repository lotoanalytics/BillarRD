# Billar RD — Servidor y partidas en línea

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Servidor:** Hetzner `2.31.75.80`, carpeta `/opt/billar/codigo/servidor` (Node + Postgres en Docker). Ahí también vive el robot de LotoAnalytics: **nada de lo que se haga puede afectarlo**. Nunca reiniciar Docker ni la máquina, nunca `docker system prune`, nunca tocar `/opt/robot` ni `/opt/beisbol`.
- **API:** `https://billarapi.guaninstudio.com`. Cuentas con Google; correo del dueño solo en el `.env` (`DUENOS=`), nunca en GitHub. `ADMIN_CLAVE` solo en el `.env`.
- **Subir cambios del servidor (un paso a la vez, con el dueño):** 1) `cd /opt/billar/codigo && git pull` · 2) `cd /opt/billar/codigo/servidor && docker compose up -d --build servidor` · 3) `docker compose logs --tail 5 servidor` → debe decir «Google listo» y «Base de datos lista».
- Lo que obligatoriamente va al servidor se anota en `docs/GUIA.md` sección **9.0** («Pendientes ahora») y se sube todo junto cuando el dueño tenga la PC.
- **En línea:** cada celular manda solo el tiro (ángulo, fuerza, efecto) y el otro lo repite con la misma física (`physTick`). El servidor (`relevar`) revisa cada tiro antes de pasarlo (`vigilancia.js`, `tiroMalo`); si falla la revisión, deja pasar el tiro (no corta partidas legales). 45 s para volver si se corta la conexión.
- **Vigilancia contra trampas** (`servidor/vigilancia.js`): techos al progreso (nivel, liga, coronas), tope de monedas por día, partida mínima de 30 s, tacos/mesas de corona solo para reyes. `POST /api/partida/empieza` antes de cada partida.
- **Compras:** Google Play (cuenta de servicio, clave en `/opt/billar/secreto/play.json`, nunca en GitHub). Cofre Misterioso US$4.99 (`cofre_misterioso`).
- **Buzón:** tabla `buzon` (jugador null = mensaje del sistema para todos; `amigo` = te agregó de amigo) y `jugadores.buzon_visto`. `GET /api/buzon` (mensajes de 60 días + invitaciones a clanes), `POST /api/buzon/visto`, `POST /api/buzon/borrar`. El panel del dueño (`POST /api/admin` con `accion: 'mensaje'` o `'borrar-mensaje'`) manda a todos y avisa a los conectados (`{t:'buzon'}`).
- **Solicitudes de amistad:** tabla `amigo_solicitudes(de, para, creado)`. `POST /api/amigos/agregar` manda la solicitud (o hace amigos si el otro ya había mandado una); `POST /api/amigos/responder {de, acepta}`; `GET /api/amigos` y `GET /api/buzon` traen `sols`. Lo de más de 30 días (solicitudes e invitaciones a clanes) lo borra `vencerSolicitudes` (una vez por hora como mucho).
- Firewall de Hetzner `protecsion-robot`: SSH (22) solo desde la IP de la casa del dueño; 80 y 443 abiertos.

## Cambios (los más nuevos arriba)

- v338 · 23 dic 2026 — Fotos en la cuenta: columnas `foto_propia` (bytea), `foto_google`, `foto_v`; `POST /api/foto` ({img}|{icono}|{quitar}, máx. 30 al día) y `GET /api/foto?id=`; al entrar con Google solo se cambia `foto` si el jugador no tiene una suya. `URL_PUBLICA` (por defecto https://billarapi.guaninstudio.com)
- v323 · 22 dic 2026 — `POST /api/apuesta/cancelar {apuesta}`: saca de la cola y devuelve la apuesta abierta (estado `devuelta`); si ya está en partida responde 409
- v321 · 21 dic 2026 — `clanes.fondo_color`; `POST /api/clan/fondo {color}` (líder o admin); imagen de fondo solo para el clan del dueño (`clanDelDueno`)
- v318 · 21 dic 2026 — Bienvenida automática: `GET /api/buzon` mete una vez el mensaje (`tipo='bienvenida'`, índice único por jugador)
- v315 · 21 dic 2026 — Solicitudes de amistad (`amigo_solicitudes`, `POST /api/amigos/responder`) e invitaciones a clanes que vencen a los 30 días
- v313 · 21 dic 2026 — Buzón (tabla `buzon`), mensajes del sistema desde el panel del dueño, invitar al clan a cualquiera y presencia también a los del clan
- v299 · 19 dic 2026 — URGENTE: en línea no se veía la jugada del otro
- v291 · 19 dic 2026 — Página con nuestro dominio y Google Play, panel del dueño y versión de prueba
- v288 · 19 dic 2026 — Protección contra trampas (vigilancia en el servidor)
- v287 · 19 dic 2026 — El Cofre Misterioso cuesta US$4.99 (Google Play)
- v283 · 19 dic 2026 — «Buscando rival…» ya no deja ver la mesa vieja
- v281 · 19 dic 2026 — El nivel del amigo sale igual en todas partes y «en línea» al momento
- v262 · 15 dic 2026 — todos ven los torneos, se puede mirar una partida (espectador) y hay un torneo de muestra
- v247 · 14 dic 2026 — en línea ya no se pierde la partida por un corte corto de conexión
- v219 · 14 dic 2026 — La máquina de «Buscar partida» según tu división
- v213 · 14 dic 2026 — Pantalla de carga, mesa lista antes de jugar y rival que se cae
- v209 · 13 dic 2026 — App solo por Google Play; en la web no se compra nada
- v207 · 13 dic 2026 — Compras con dinero (Google Play) y entrar con Google dentro de la app
- v206 · 13 dic 2026 — «Buscar partida» del Mapa de Reyes solo contra personas, y «Buscar partida» del inicio desde el nivel 1
- 8 dic 2026 — Partidas normales y emparejamiento por nivel
- 8 dic 2026 — Medidor escondido y 10 niveles de máquina en Buscar partida
- 8 dic 2026 — Los rivales con nombre de persona apuntan como gente
- 8 dic 2026 — Apuesta en Buscar partida (inicio)
- 8 dic 2026 — Servidor del juego (empieza)
- 8 dic 2026 — Servidor del juego instalado y encendido
- 8 dic 2026 — Cuentas con Google, monedas y tienda en el servidor
- 8 dic 2026 — Google Cloud configurado
- 9 dic 2026 — Buscar partida: primero personas reales, después la máquina
- 9 dic 2026 — El marco comprado y la coronita en las listas
- 10 dic 2026 — Se quitó la Clásica vieja; la Clásica Pro ahora se llama «Clásica»
- 10 dic 2026 — Cuenta del dueño con todo abierto
- 10 dic 2026 — La mira del rival en línea se ve suave
- 10 dic 2026 — En línea: cada uno ve el taco del otro y los dos juegan en la misma mesa
- 10 dic 2026 — Foto del rival en línea y rango en el marcador
- 11 dic 2026 — Jugar con la máquina: Fácil nuevo y nombres Fácil · Difícil · Élite
- 12 dic 2026 — Buscar partida más moderno, búsqueda que cuenta hacia arriba y pantalla «VS»
- 12 dic 2026 — Clanes de verdad en el servidor
- 13 dic 2026 — Decisión del servidor
- 13 dic 2026 — El juego queda normal
- 8 dic 2026 — Regla del dueño: coordinación
- 14 dic 2026 — Script para crear los productos de Play
