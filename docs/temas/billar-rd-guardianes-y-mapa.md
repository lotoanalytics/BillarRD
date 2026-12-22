# Billar RD — Mapa de Reyes, Guardianes, fondos e íconos de provincia

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Guardianes = máquinas. Reyes = personas.** Ganarle al Guardián de tu provincia te hace Rey (#32); en la tabla se sube al #1.
- 5 niveles de corona: #1 Trono Dorado, #2–3 Platino Real, #4–8 Amatista Real, #9–16 Oro Esmeralda, #17–32 Guardián. Mesa y taco de cada nivel son exclusivos.
- **Cómo piensa el Guardián** (`guardianTurn`/`guardianPlan`): simula cada tiro con la física real, prueba seguridades y riesgo; error de puntería muy pequeño. Todos los Guardianes son expertos.
- Datos en `GUARDIANES` (32 provincias: foto, `fondo` del establecimiento). **Los 32 fondos y los 32 íconos ya están** (`img/guardian_<prov>_fondo.webp`, `img/prov_<nombre>.webp` en `ICONOS`, en orden alfabético en «Tu foto»).
- El fondo del Guardián se baja al abrir su ventana (`precargaFondoG`) y «Confirmar» espera a que esté listo (máx. 4 s, el botón dice «Preparando…»): la mesa sale ya con el establecimiento, sin pantalla negra antes.
- Temporada cerrada por ahora (`TEMPORADA_ABIERTA=false`: «La temporada iniciará pronto»).
- Prompts: `billar-rd-guardianes-prompts`, `billar-rd-iconos-provincias`; fondos en `docs/fondos_guardianes_prompts.md`.

## Cambios (los más nuevos arriba)

- v327 · 22 dic 2026 — Contra el Guardián salía primero negro y después el fondo → el fondo se prepara antes de armar la mesa
- v303 · 19 dic 2026 — Los 12 íconos de provincia que faltaban: ya están los 32
- v302 · 19 dic 2026 — Fondos de los últimos 7 Guardianes: ya tienen establecimiento los 32
- v301 · 19 dic 2026 — Fondos de 20 Guardianes más
- v256 · 15 dic 2026 — Guardián de Elías Piña
- v255 · 15 dic 2026 — Guardián de Pedernales
- v254 · 15 dic 2026 — Guardián de Independencia
- v253 · 15 dic 2026 — Guardián de Bahoruco
- v252 · 15 dic 2026 — Guardián de Santiago Rodríguez
- v251 · 15 dic 2026 — Guardián de San José de Ocoa
- v250 · 15 dic 2026 — Guardián de Dajabón
- v239 · 14 dic 2026 — Santiago con su establecimiento; contra el Guardián siempre la Clásica
- v238 · 14 dic 2026 — Fondo del establecimiento del Guardián detrás de la mesa
- v237 · 14 dic 2026 — Mapa de Reyes: tocar una provincia sin Rey abre su Guardián
- v236 · 14 dic 2026 — 16 Guardianes nuevos
- 8 dic 2026 — Ligas del Mapa de Reyes (primera parte)
- 8 dic 2026 — Reyes y Retadores por puntos
- 8 dic 2026 — Íconos de provincia (primeros 5) y «Tu foto»
- 8 dic 2026 — Mapa solo con Guardianes (sin Reyes inventados)
- 8 dic 2026 — Guardianes mucho más fuertes («Guardián maestro») y nuevos niveles de Jugar con la máquina
- 8 dic 2026 — Coronas de la Clasificación en el orden del dueño
- 8 dic 2026 — Jugadores de prueba sin puesto de Rey
- 8 dic 2026 — Mapa: ya no se juega con el Guardián tocando una provincia
- 8 dic 2026 — Revisión completa del juego (fallos que vio el dueño)
- 8 dic 2026 — Coronas de todo el país (regla nueva del dueño)
- 9 dic 2026 — Amigos por código y retos en vivo
- 9 dic 2026 — Escudos de liga limpios y las 5 coronas en la ceremonia
- 9 dic 2026 — Coronas en la Clasificación y números romanos
- 10 dic 2026 — Amatista Real (Rey IV–VIII) con la imagen de la otra plataforma
- 10 dic 2026 — Oro Esmeralda (Rey IX–XVI) con la imagen de la otra plataforma
- 10 dic 2026 — Guardián (Rey XVII–XXXII) con la imagen de la otra plataforma
- 10 dic 2026 — Personas reales en la Clasificación y el Mapa de Reyes, al momento
- 11 dic 2026 — Corona III con fuego morado radiante alrededor
- 13 dic 2026 — Guardianes más fáciles: modo «medio», entre Difícil y Élite
- 13 dic 2026 — Retar al Guardián
- 13 dic 2026 — Guardián abierto para probar
- 13 dic 2026 — Avatar del Guardián
- 13 dic 2026 — Guardián completo y quieto
- 13 dic 2026 — Guardianes por provincia
- 13 dic 2026 — Carita del Guardián en el marcador
- 13 dic 2026 — Limpieza de liga y coronas para todos
- 7 dic 2026 — Guardián experto
- 7 dic 2026 — Línea azul del faldón
- 7 dic 2026 — Guardián más fuerte
- 7 dic 2026 — Nombre del Guardián y modo que no se pierde
- 7 dic 2026 — Coronas del mapa más pequeñas y perfil del Rey
- 7 dic 2026 — Mapa horizontal nuevo
- 7 dic 2026 — Mapa de Reyes acomodado de lado
