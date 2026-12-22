# Billar RD — Clanes y Torneo de Clanes

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Copas/trofeos (regla del dueño):** un clan solo tiene lo que gana en el Torneo de Clanes (🏆 trofeos, 1 por cruce ganado). Ya no se muestran las «copas» que sumaban las partidas ganadas de los miembros (lista de clanes, vista del clan y tarjeta del clan). El servidor todavía manda `copas` pero el juego no lo usa.
- Clanes de verdad en el servidor: escudo con efectos (llamas, relámpagos, alas), siglas de color, invitar amigos al clan (`clan_invitaciones`).
- **Torneo de Clanes** los domingos: mínimo 15 miembros, grupos de 32, «CLAN VS CLAN» con reloj, espectador. Pantalla propia; tarjeta del inicio `img/modo_torneo2.webp`.
- Trofeos del torneo en las alas del escudo.
- **Fondo del cuadro del clan (v321, regla del dueño):** mientras no haya revisión automática de imágenes, **solo el clan del dueño** (Moderadores) muestra y puede subir imagen (el servidor lo impide a los demás y no manda las imágenes viejas, que no se borran). Los demás llevan un fondo dibujado en el juego (`fondoBolas`): fondo oscuro del color escogido, 15 bolas sin repetir a los lados y el nombre del clan grande y plateado a los dos lados. El color lo cambian el líder y los administradores con «🎨 Color» (10 colores, `clanes.fondo_color`, `fcol`).
- **Invitar al clan:** cualquiera del clan invita a cualquier jugador desde su perfil (botón azul «🛡️ Invitar al clan»; el primer toque pregunta, el segundo invita). Si ya tiene clan sale apagado. Tope: 30 invitaciones por día. Las invitaciones llegan al **Buzón** (Entrar / ✕), además de Clanes › Mi clan.
- **Punto verde:** los miembros conectados salen en verde en el cuadro del clan del inicio y en Mi clan; el servidor avisa al momento a los del clan cuando alguien se conecta o se va.
- Efectos de 40 cuadros (relámpagos y alas): cada dibujo es una **cuadrícula de 8 × 5** (`img/clan_fx_*_g.webp`) y se cambia de cuadro moviendo el fondo (`cfxx` columnas, `cfxy` filas). **Nunca** volver a tiras gigantes: la app de Play se ahoga (v309). Las capas de los efectos van **sin mezcla de brillo** (`mix-blend-mode`): los dibujos ya traen su transparencia (v310).
- Clanes de prueba visibles pero vacíos.
- «Mi clan» y «Buscar clanes» se dibujan con `ponerHTML`: al llegar los datos del servidor solo se redibuja si algo cambió (antes los escudos con efectos parpadeaban).
- Detalle completo: `billar-rd-clanes`.

## Cambios (los más nuevos arriba)

- v330 · 22 dic 2026 — Los clanes salían con copas sin jugar torneos (eran las partidas ganadas de los miembros) → solo se muestran los trofeos del torneo
- v321 · 21 dic 2026 — Fondo del clan con bolas de billar del color que escojan (🎨 Color) y su nombre a los lados; imagen propia solo el clan del dueño hasta que haya revisión de imágenes
- v313 · 21 dic 2026 — «Invitar al clan» desde el perfil de cualquier jugador (con confirmación), invitaciones en el Buzón y punto verde de en línea en los miembros del clan
- v310 · 21 dic 2026 — En la app de Play el inicio daba brincos en calidad alta → las capas de los efectos del escudo ya no usan mezcla de brillo (`mix-blend-mode:screen`); se ven igual
- v309 · 21 dic 2026 — En la app de Play el escudo se movía a saltos y el inicio parpadeaba al volver de una sección → los efectos de 40 cuadros (relámpagos y alas) pasan de tira de 16,000 px a cuadrícula 8 × 5 (`*_g.webp`)
- v307 · 21 dic 2026 — Parpadeo al abrir Clanes en calidad alta → solo se redibuja si cambió algo (`ponerHTML`)
- v304 · 19 dic 2026 — Imagen nueva de la tarjeta «TORNEO DE CLANES»
- v294 · 19 dic 2026 — El escudo ya no parpadea al tocar «Invitar amigos»
- v285 · 19 dic 2026 — Pantalla propia del Torneo de Clanes y Clanes › Torneo solo con la lista
- v284 · 19 dic 2026 — Alas del escudo con trofeos del torneo, relámpagos con alas y nombres únicos
- v282 · 19 dic 2026 — Torneo de Clanes los domingos, desde el inicio
- v263 · 16 dic 2026 — escudos con alas bien hechos en el torneo
- v261 · 15 dic 2026 — el torneo se ve como lista «CLAN VS CLAN» con reloj
- v260 · 15 dic 2026 — torneo con mínimo de 15 miembros, grupos de 32 y jugadores por méritos
- v259 · 15 dic 2026 — Torneo de Clanes
- v217 · 14 dic 2026 — Lista de clanes fluida
- 8 dic 2026 — Amigos y Clanes en el inicio
- 8 dic 2026 — Perfil más futurista y con el clan
- 9 dic 2026 — Inicio: tu división en el perfil, logo en una línea y cuadro Amigos/Clan
- 12 dic 2026 — Escudo del clan con las siglas y banderas de colores
- 12 dic 2026 — Efecto en el borde del escudo del clan
- 12 dic 2026 — Fondo del cuadro de «Mi clan» con la imagen que quiera el clan
- 12 dic 2026 — Clanes por dentro: «Ver», «Solicitar unirse», líder y administradores
- 13 dic 2026 — Cuadro de «Mi clan» más limpio: botón Opciones, «Tu lugar» y Expulsar
- 13 dic 2026 — Efectos de llama del escudo del clan rehechos como el de Relámpagos
- 13 dic 2026 — Alas en el escudo del clan
