# Billar RD — App de Android, página, caché y juego sin internet

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Google Play Juegos (logros, v331):** solo en la app. Proyecto de juegos **384608199866** (Play Console → Servicios de juegos de Play; credenciales Android «billarRD» = cliente «Play actual» y «billarRD 2» = cliente «Play»). `android/armar.sh` agrega la librería `play-services-games-v2:22.1.0`, el número del proyecto en el manifiesto y el complemento `PlayJuegosPlugin` (`estado`, `entrar`, `desbloquear({id})`, `verLogros`). El juego (`LOGROS` en `web/jugar/index.html`) revisa al abrir, al volver al inicio y al terminar cada partida y desbloquea: Primera victoria, Tiguere de la mesa (50), Leyenda del billar (500), Racha caliente (5 seguidas), Nivel 10, Nivel 50, Liga Oro, Liga Diamante, Venciste al Guardián, Rey de tu provincia, Trono Dorado (#1), Del coro (entrar a un clan), Cruce ganado (trofeo del torneo). En el menú sale «Logros» (abre la lista de Google). Los códigos de los logros son `CgkIusm945gLEAIQ` + letras (en el orden de la lista de Play Console).
- **Página:** `web/index.html` (`billar.guaninstudio.com`), botón de Google Play, panel del dueño. **Juego:** `/jugar/`. **Versión de prueba:** `/prueba/` (`python3 herramientas/prueba.py copiar|pasar`).
- Cloudflare publica solo al subir a `main` (proyecto `billarrd`, carpeta `web/`).
- **Caché (`web/jugar/sw.js`):** `CACHE` (sube con cada cambio; el número actual está en `sw.js`) + caché fija de imágenes `IMG`. Imagen cambiada → **nombre de archivo nuevo** (mejor) o subir `CACHE`.
- **App de Android** (Capacitor, `com.billarrd.app`): abre el juego publicado. Al cambiar algo en `android/`, GitHub arma APK y `.aab` (versión = número de corrida). Trae una copia del juego para jugar contra la máquina **sin internet** (`android/sinred.txt`: si una imagen de esa lista cambia de nombre, se cambia ahí también).
- El dueño sube el `.aab` a Play Console él mismo.

## Cambios (los más nuevos arriba)

- v331 · 22 dic 2026 — Google Play Juegos con 13 logros y «Logros» en el menú (necesita la app nueva)
- v214 · 14 dic 2026 — La pantalla de carga espera todo
- v212 · 13 dic 2026 — Entrar con Google en la app: segundo intento con la ventana de abajo
- v211 · 13 dic 2026 — Entrar con Google en la app: sin el paso extra de permisos
- v210 · 13 dic 2026 — Entrar con Google en la app: se enseña el detalle del error
- v208 · 13 dic 2026 — Dominio propio: guaninstudio.com
- 8 dic 2026 — Menú a pantalla completa
- 8 dic 2026 — Revisión de ortografía de todo el juego y de la página
- 9 dic 2026 — Modo prueba: escoger mi rango
- 10 dic 2026 — Mesa con relieve: solo el Trono Dorado, de prueba
- 7 dic 2026 — Pantalla completa y barra de arriba nueva
- 7 dic 2026 — Juego en horizontal (de lado)
- 7 dic 2026 — Primera app de Android armada
- 7 dic 2026 — Página del juego y app de Android
- 7 dic 2026 — App instalable y repositorio
- 14 dic 2026 — Entrar con Google en la app: la huella verdadera
- 14 dic 2026 — La app de Play: el visor pinta por adelantado
