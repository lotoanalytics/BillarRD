# Billar RD — Índice de la guía (LEER PRIMERO)

La guía está dividida por tema para gastar menos. **Regla:** antes de cualquier cambio, leer este índice y **solo** el documento del tema que toca. La guía completa (`docs/GUIA.md` en GitHub) queda como historial y respaldo; no hace falta leerla entera.

## Documentos por tema

| Tema | Documento |
|---|---|
| Mira, línea de apuntar | `billar-rd-mira` |
| Taco, fuerza (JALA), efecto, poderes, gemas | `billar-rd-taco-y-poderes` |
| Bolas, física, bandas, troneras, números de las bolas | `billar-rd-bolas-y-fisica` |
| Mesa, 3D, vistas, brillo, calidad (alta/liviana), parpadeos de la mesa | `billar-rd-mesa-y-graficos` |
| Pantallas, menús, ventanas, inicio, parpadeos al cambiar de pantalla | `billar-rd-pantallas-y-menus` |
| Sonido, música, vibración | `billar-rd-sonido` |
| Servidor, partidas en línea, trampas, compras, subir al servidor | `billar-rd-servidor-y-en-linea` |
| App de Android, página, caché, versión de prueba, sin internet | `billar-rd-app-y-sin-internet` |
| Mapa de Reyes, Guardianes, fondos e íconos de provincia | `billar-rd-guardianes-y-mapa` |
| Tienda, Colección, Cofre, mesas y tacos de la tienda | `billar-rd-tienda-y-coleccion` |
| Clanes y Torneo de Clanes | `billar-rd-clanes-y-torneo` |
| Ligas, estrellas, niveles, medallas, temporada | `billar-rd-ligas-y-niveles` |
| Amigos y perfil | `billar-rd-amigos-y-perfil` |
| Cómo se pegan imágenes (mesas, tacos, marcos, íconos) | `billar-rd-imagenes-como-se-pegan` |

Documentos de detalle que ya existían: `billar-rd-clanes`, `billar-rd-ligas`, `billar-rd-escudos-ligas`, `billar-rd-niveles`, `billar-rd-amigos`, `billar-rd-monedas`, `billar-rd-marcos-perfil`, `billar-rd-tienda-mesas`, `billar-rd-mesas-metodo`, `billar-rd-musica`, `billar-rd-guardian-voz`, `billar-rd-guardianes-prompts`, `billar-rd-iconos-provincias`, `vision-juego-economia`.

Los mismos documentos están en GitHub en `docs/temas/`.

## Reglas de trabajo (del dueño)

1. **Todo en español**, cero inglés (mensajes, botones, avisos, commits).
2. **Solo el repositorio `lotoanalytics/BillarRD`.** Ningún otro.
3. **Máximo cuidado:** analizar el impacto antes de cambiar, nada apresurado; si hay duda que pueda dañar algo, preguntar al dueño antes.
4. Si un mensaje del dueño no se entiende, preguntar; no adivinar.
5. **Probar antes de subir:** revisar sintaxis, abrir el juego en tamaño de celular (915 × 412, y con `device_scale_factor` 2.625 como el Galaxy A72 del dueño), vista 3D y Arriba, sin errores de página. Comparar fotos de antes y después.
6. Imágenes como archivos aparte; imagen cambiada → nombre nuevo o subir `CACHE`.
7. Coordinación: si algo cambia cómo se ve, revisar todos los lugares donde sale.
8. Lo que va al servidor se deja en `docs/GUIA.md` 9.0 y se sube con el dueño, un paso a la vez.

## Cómo se publica

- `web/` → Cloudflare publica solo al subir a `main`. El juego: `web/jugar/index.html` (todo el código) + `web/jugar/img/`.
- Después de cada cambio: subir `CACHE` en `web/jugar/sw.js`, copiar a la prueba (`python3 herramientas/prueba.py copiar`), commit en español, push.

## Cómo se actualiza la guía (barato)

1. Se cambian **solo las líneas** de «Cómo funciona ahora» del documento del tema (lo viejo se borra).
2. Se agrega **una línea** arriba en «Cambios» del tema: fecha · versión · qué fallaba → cómo se arregló.
3. En `docs/GUIA.md` sección 8 va la entrada con el detalle (historial).
4. Se suben al proyecto solo los documentos que cambiaron, con ediciones (no el documento entero).

## Cómo probar (herramientas)

- Recorrido de pantallas: `python3 herramientas/revisar_juego.py 8900 915 412 lado` (0 errores).
- Aguante de partidas: `python3 herramientas/partidas_seguidas.py 8950 facil 220` (ver `docs/GUIA.md` 10.2 para los ganchos).
- Servidor local de prueba: copiar `servidor/*.js`, Postgres de prueba, `PUERTO=8781`.
