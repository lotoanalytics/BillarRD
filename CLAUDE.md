# Billar RD — instrucciones para Claude

- **Lee primero `docs/temas/billar-rd-00-indice.md`** y después **solo** el documento del tema que vas a tocar (mira, taco, mesa, pantallas, servidor…). Así se gasta menos. `docs/GUIA.md` es el historial completo con el porqué de cada cambio: no hace falta leerlo entero, solo buscar ahí lo que haga falta.
- Al terminar un cambio: actualizar solo las líneas que cambiaron en el documento del tema («Cómo funciona ahora» + una línea en «Cambios»), anotar el detalle en `docs/GUIA.md` (sección 8) y subir al proyecto de Claude solo los documentos que cambiaron.
- **Todo en español** (mensajes al dueño, textos del juego, mensajes de commit). El dueño no entiende inglés.
- **Solo se trabaja en este repositorio** (`lotoanalytics/BillarRD`). No tocar ningún otro repositorio de la cuenta.
- Las imágenes van siempre como archivos aparte en `img/`, nunca dentro del código.
- Si se cambia una imagen que ya existía: nombre de archivo nuevo o subir `CACHE` en `sw.js`.
- Probar antes de subir (captura en tamaño de celular, sin errores) y anotar cada cambio (ver arriba).
- El sitio se publica solo con Cloudflare (proyecto `billarrd`, carpeta `web/` según `wrangler.jsonc`) al subir a `main`. El juego está en `web/jugar/`, la página del juego en `web/index.html`, la app de Android en `android/`.
- **Coordinación (regla del dueño):** cuando se cambia algo, revisar todos los lugares del juego donde sale lo mismo (Clasificación, perfil, tarjeta de liga, búsqueda de rival, Divisiones, mapa, inicio…) para que se vea igual en todas partes.
