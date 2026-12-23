# Billar RD — Tienda, Colección, mesas, tacos, marcos y Cofre

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- Tienda: Mesas, Tacos (con sección ÉPICOS) y Marcos. Precios en Google Play (37 productos) o en monedas; catálogo en `servidor/catalogo.js`.
- Colección: tus mesas, tacos y marcos (el taco se escoge aparte de la mesa). Vista previa (`verMesa`, `#prev`).
- **Cofre Misterioso** (US$4.99): el servidor escoge el premio; trae gemas. Los rayos que giran detrás son un `<canvas>` de 512×512 dibujado una vez (`rayosCofre`), no un degradado gigante: así no salen pedazos de otras ventanas en la app. Con el cofre abierto, el inicio de atrás queda quieto.
- Pase Dorado, «Invita y gana» y regalos de temporada dan mesas/tacos especiales.
- Fotos de la Tienda: `tienda_mesa_tK.webp` (excepciones en `TIENDA_IMG`), miniaturas `mini_mesa_tN.jpg`.
- Detalle por mesa/taco: `billar-rd-tienda-mesas`; marcos: `billar-rd-marcos-perfil`; monedas: `billar-rd-monedas`.

## Cambios (los más nuevos arriba)

- v342 · 23 dic 2026 — Sin internet, tocar la Tienda (arriba o en el menú) enseña el aviso «Sin conexión» y no abre
- v329 · 22 dic 2026 — Con el cofre abierto se asomaban pedazos de la ventana de Gemas → rayos más livianos e inicio quieto detrás
- v286 · 19 dic 2026 — La vista previa de mesas y tacos abre con el dibujo ya puesto
- v280 · 16 dic 2026 — Botón «TACO» en la partida y la máquina con taco de la tienda
- v279 · 16 dic 2026 — «Mi perfil» en Amigos y tocar el marco del jugador en la partida
- v275 · 16 dic 2026 — El Cofre Misterioso trae gemas
- v249 · 15 dic 2026 — el Cofre Misterioso ya tiene botón para salir
- v235 · 14 dic 2026 — Fuera el Pase Dorado; ahora es el «Cofre Misterioso»
- v228 · 14 dic 2026 — Pase Dorado con diseño de relámpago, abierto para probar y vista de premios en los eventos
- v227 · 14 dic 2026 — Mesa, taco y marco «Relámpago» (40), SOLO del Pase Dorado
- v226 · 14 dic 2026 — Evento «Pase Dorado · Ruta del Ámbar»
- v216 · 14 dic 2026 — Tienda fluida: mesitas en foto, no en 3D
- v215 · 14 dic 2026 — Tienda: mesas que salían deformes, se movía lenta y precio de Google
- 8 dic 2026 — Vista previa de las mesas
- 8 dic 2026 — Mesas y tacos por separado; «Mis cosas» ahora se llama «Colección»
- 8 dic 2026 — Mesa y taco Quisqueya (tema 8)
- 8 dic 2026 — Mesa y taco Carnaval (tema 9)
- 8 dic 2026 — Mesa y taco Cocodrilo (tema 10)
- 8 dic 2026 — Mesa y taco Águila Real (tema 11)
- 8 dic 2026 — Mesa y taco Tiburón (tema 12)
- 8 dic 2026 — Volcán (tema 13), Hielo (tema 14) y el taco León (tema 15)
- 8 dic 2026 — Vista previa del taco más visible
- 8 dic 2026 — Cobra (tema 16), Neón Urbano (tema 17) y Playa Caribe (tema 18)
- 8 dic 2026 — Diamante (tema 19), Pirata (tema 20) y Jaguar (tema 21)
- 8 dic 2026 — Ventana de fin de partida nueva, con monedas que vuelan
- 8 dic 2026 — Tienda, Colección y Provincia arriba en el inicio
- 8 dic 2026 — Tienda y Colección futuristas, con la mesa en 3D
- 9 dic 2026 — Marco nuevo «Billar Real»
- 9 dic 2026 — Las máquinas lucen los marcos de la Tienda
- 9 dic 2026 — Arreglo del marco Billar Real y de las filas con marco
- 10 dic 2026 — Mesa nueva «Clásica Pro» (tema 22), gratis para todos
- 10 dic 2026 — Huecos redondos completos
- 10 dic 2026 — Platino Real hecha por Grok sobre la base
- 10 dic 2026 — Platino Real (Rey II) con la otra versión de Grok
- 10 dic 2026 — Platino Real alineada al píxel
- 10 dic 2026 — Cocodrilo (tema 10) hecho sobre la base de la Clásica Pro
- 10 dic 2026 — Pirata (tema 20) hecho sobre la base de la Clásica Pro
- 10 dic 2026 — Mesa nueva «Galaxia» (tema 23), hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Neón Urbano (tema 17) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Diamante (tema 19) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Jaguar (tema 21) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Playa Caribe (tema 18) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Cobra (tema 16) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Hielo (tema 14) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Volcán (tema 13) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Tiburón (tema 12) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Águila Real (tema 11) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Carnaval (tema 9) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Quisqueya (tema 8) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — Dragón Rojo (tema 7) nuevo, hecho sobre la base de la Clásica Pro
- 10 dic 2026 — Futurista (tema 1) nueva, hecha sobre la base de la Clásica Pro
- 10 dic 2026 — La Clásica (tema 22) con la imagen del dueño, hecha sobre la base
- 10 dic 2026 — Amigos de verdad con su marco, su rango y su nivel
- 10 dic 2026 — La vista previa del taco Calavera de Fuego, prendida
- 11 dic 2026 — Eventos en el inicio: «Invita y gana»
- 11 dic 2026 — La vista previa de mesas y tacos ya no muestra las bolas de la última partida
- 11 dic 2026 — Marco de perfil «Amistad» = premio 6 de «Invita y gana»
- 11 dic 2026 — Taco «Amistad» (26) = premio 7 de «Invita y gana»
- 11 dic 2026 — El pase de «Invita y gana» con vida
- 11 dic 2026 — Mesa «Amistad» (27) = premio 8 de «Invita y gana», y la etiqueta «PERMANENTE»
- 11 dic 2026 — Regalos de la temporada y el Taco de Oro (28)
- 11 dic 2026 — Taco de Platino (29), segundo regalo de la Temporada 1, y el Taco de Oro sin el destello del escudo
- 11 dic 2026 — Taco de Diamante (30), tercer regalo de la Temporada 1
- 11 dic 2026 — Taco del Retador (31), cuarto regalo de la Temporada 1, con fuego que se mueve
- 11 dic 2026 — Taco de la Corona V (32), quinto regalo de la Temporada 1, con brillos que se mueven
- 11 dic 2026 — Taco de la Corona IV (33), sexto regalo de la Temporada 1
- 11 dic 2026 — Taco de la Corona III (34), séptimo regalo de la Temporada 1
- 11 dic 2026 — Taco de la Corona II (35), octavo regalo de la Temporada 1, con fuego azul radiante
- 11 dic 2026 — Premio 1 de «Invita y gana»: 500 monedas
- 11 dic 2026 — Premio 3 de «Invita y gana»: 1000 monedas
- 11 dic 2026 — Premios 4 y 5 de «Invita y gana» por 10 días: Taco Calavera de Fuego y Mesa Dragón Rojo
- 11 dic 2026 — Premio 2 de «Invita y gana»: Marco Dragón por 10 días
- 11 dic 2026 — Los premios de «Invita y gana» se recogen, y los Amistad a la venta
- 11 dic 2026 — Mesa, taco y marco «Rosa» en la Tienda
- 11 dic 2026 — Marcos de las filas cortados en las orillas
- 11 dic 2026 — Sección «ÉPICOS» en Tienda → Tacos
- 11 dic 2026 — Taco Cupido (25) sin parpadeo y con humo rosado que le da la vuelta
- 13 dic 2026 — Mapa de Reyes: Regalos arriba, corona del Rey en su tarjeta y el Guardián a una sola partida
- 13 dic 2026 — Marcador de la partida más moderno: bolitas de verdad, tu marco y Abandonar nuevo
- 13 dic 2026 — Tienda y Colección sin la pantalla vacía
- 7 dic 2026 — Mesa y taco del Rey #1
- 7 dic 2026 — Clásica nueva, Tienda de mesas, Futurista a la Tienda y Dragón Rojo
- 7 dic 2026 — Marcos de la Tienda con fondo de pantalla
- 7 dic 2026 — Monedas del juego
