# Billar RD — Amigos, perfil y jugadores

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Foto del jugador (v338, regla del dueño: la cuenta es la misma en la web y en la app):** con cuenta, la foto vive en el servidor (`POST /api/foto`): foto de la galería (160×160, la ven todos, `GET /api/foto?id=&v=`), ícono del juego o «quitar» (vuelve la de Google). `jugadores.foto` guarda lo que se debe ver, así sale igual en todas partes (amigos, clan, partidas, Clasificación). Al entrar, la foto de la cuenta manda; lo que solo estaba en un celular (galería o ícono de antes) se sube solo. Sin cuenta, la foto se queda en el celular.
- Amigos por código, retos, «en línea» al momento. Amigos › Buscar: personas reales arriba (`GET /api/jugadores`: en línea primero, luego las más activas), robots de prueba debajo.
- Perfil moderno con marco, liga, nivel, medallas y clan; «Mi perfil» en Amigos; tocar el marco del rival en la partida abre su perfil.
- **Solicitudes de amistad (v315):** «Agregar» manda una solicitud (`amigo_solicitudes`). Al otro le llega al momento (`amigo-sol`), sale arriba en Amigos › Mis amigos (la pestaña abre sola y lleva el número) y en el Buzón con Aceptar / ✕; a los 30 días se borra sola. Si los dos se mandan, quedan amigos de una vez. Al aceptar, al que la mandó le llega «aceptó tu solicitud» (aviso y Buzón). En Buscar y en el perfil sale «Solicitud enviada». Tope: 50 por día.
- Perfil de una persona real: «＋ Agregar amigo» (servidor) y «🛡️ Invitar al clan», uno al lado del otro. Al agregar a alguien, a esa persona le queda «Fulano te agregó de amigo» en su Buzón.
- Íconos de provincia para quien no pone foto.
- Detalle: `billar-rd-amigos`.

## Cambios (los más nuevos arriba)

- v353 · 24 dic 2026 — Al abrir el juego sale abierta la ventana «Invita y gana» (no al volver de otra app, no sin internet; espera a que se cierre «Entrar con Google»)
- v338 · 23 dic 2026 — La foto de galería salía solo en el celular donde se puso → se guarda en la cuenta y sale igual en la web, la app y para los demás (necesita el servidor)
- v320 · 21 dic 2026 — El ícono escogido como foto volvía a la foto de Google al entrar → se guarda en la cuenta al momento y se trae de ahí al entrar
- v317 · 21 dic 2026 — Jugadores reales en Amigos/Buscar: «Nivel · división (o Sin liga) · provincia», como los de prueba; el servidor manda la provincia también de quien no tiene liga
- v315 · 21 dic 2026 — La amistad es una solicitud que se acepta: llega al momento, sale en Amigos › Mis amigos y en el Buzón 30 días
- v313 · 21 dic 2026 — Perfil de una persona real: «＋ Agregar amigo» de verdad (antes salía la solicitud de prueba) y «🛡️ Invitar al clan»; «te agregó de amigo» queda en el Buzón
- v295 · 19 dic 2026 — Las personas reales en Amigos › Buscar
- 8 dic 2026 — Jugadores de relleno con nombre de persona
- 8 dic 2026 — Perfil de jugador nuevo, más moderno
- 11 dic 2026 — Parpadeo al abrir Amigos desde el inicio
- 7 dic 2026 — Amigos y perfiles públicos
