# Billar RD — App de Android, página, caché y juego sin internet

Parte de la guía dividida por tema. **Antes de cambiar algo de este tema, leer solo este documento.** El detalle completo de cada cambio está en `docs/GUIA.md` (sección 8) de GitHub: buscar el título.

Cómo se actualiza: al arreglar algo, se cambian solo las líneas de «Cómo funciona ahora» que cambiaron y se agrega una línea arriba en «Cambios» (fecha · versión · qué fallaba → cómo se arregló).

## Cómo funciona ahora

- **Sin internet (app 18–19):** con `server.url` puesto, Capacitor solo sirve de la app la página de error exacta; por eso `MainActivity.copiaLocal()` pone un `BridgeWebViewClient` que sirve todo `https://localhost/<ruta>` desde `assets/public` (carpeta `www`) y lo abre dentro de la app (no en Chrome). `sinInternet()` pide red validada. El botón dice «🎱 Jugar sin conexión».
- **Modo sin conexión (v334, app 22):** en la copia de la app (`https://localhost/juego/`, `SINRED`) solo se juega contra la máquina y sin monedas: no se ven monedas, Tienda/Colección/Provincia, eventos, amigos/clan ni esas opciones del menú; Buscar partida, Mapa de Reyes y Torneo salen en gris con «📡 Sin internet» y al tocarlos avisan «Sin conexión». Ganar no da monedas.
- **Se cae el internet con el juego abierto (v340, rama `sin-conexion`):** la app revisa cada 2 s, mientras está en pantalla (y además cuando el celular avisa un cambio), si hay internet de verdad (`hayRed()`, `NET_CAPABILITY_VALIDATED`) y se lo dice al juego con `window.__red(true/false)` (v341: solo el aviso del visor fallaba la segunda vez con modo avión). En el navegador se usa `navigator.onLine`. En la copia, el botón dice «📶 Volvió el internet · Reconectar». Tras 3 s seguidos sin internet sale sola la pantalla «Sin internet» (en la app la de la app, `https://localhost/index.html`; en el navegador `#psinred`, igual). Si está jugando contra la máquina, sale al terminar la partida. «Intentar de nuevo con internet»: si hay internet entra al juego normal; si no, se queda con el aviso «Todavía no hay internet». «Jugar sin conexión»: solo contra la máquina, sin monedas. Ya no se queda en el inicio dejando «Buscar partida».
- **Regla:** nunca tocar la ventana (`getWindow()`, pantalla completa) antes de `super.onCreate` en `MainActivity` (la app 20 salió con una barra de título fija).
- **Google Play Juegos (logros, v331):** solo en la app. Proyecto de juegos **384608199866** (Play Console → Servicios de juegos de Play; credenciales Android «billarRD» = cliente «Play actual» y «billarRD 2» = cliente «Play»). `android/armar.sh` agrega la librería `play-services-games-v2:22.1.0`, el número del proyecto en el manifiesto y el complemento `PlayJuegosPlugin` (`estado`, `entrar`, `desbloquear({id})`, `verLogros`). El juego (`LOGROS` en `web/jugar/index.html`) revisa al abrir, al volver al inicio y al terminar cada partida y desbloquea: Primera victoria, Tiguere de la mesa (50), Leyenda del billar (500), Racha caliente (5 seguidas), Nivel 10, Nivel 50, Liga Oro, Liga Diamante, Venciste al Guardián, Rey de tu provincia, Trono Dorado (#1), Del coro (entrar a un clan), Cruce ganado (trofeo del torneo). En el menú sale «Logros» (abre la lista de Google). Los códigos de los logros son `CgkIusm945gLEAIQ` + letras (en el orden de la lista de Play Console).
- **Página:** `web/index.html` (`billar.guaninstudio.com`), botón de Google Play, panel del dueño. **Juego:** `/jugar/`. **Versión de prueba:** `/prueba/` (`python3 herramientas/prueba.py copiar|pasar`).
- Cloudflare publica solo al subir a `main` (proyecto `billarrd`, carpeta `web/`).
- **Caché (`web/jugar/sw.js`):** `CACHE` (sube con cada cambio; el número actual está en `sw.js`) + caché fija de imágenes `IMG`. Imagen cambiada → **nombre de archivo nuevo** (mejor) o subir `CACHE`.
- **App de Android** (Capacitor, `com.billarrd.app`): abre el juego publicado. Al cambiar algo en `android/`, GitHub arma APK y `.aab` (versión = número de corrida). Trae una copia del juego para jugar contra la máquina **sin internet** (`android/sinred.txt`: si una imagen de esa lista cambia de nombre, se cambia ahí también).
- El dueño sube el `.aab` a Play Console él mismo.
- **App de prueba aparte (APK, `com.billarrd.prueba`, «Billar RD Prueba»):** se arma a mano (Actions → «Armar app de Android» → Run workflow con «Armar la APP DE PRUEBA» marcado, rama donde estén los arreglos). Abre `/prueba/`, trae la misma copia sin internet y la cortina que la de Play, se instala al lado sin tocarla y las nuevas van encima (llave fija `android/prueba-depuracion.keystore`, clave `android`, no es secreta). El armado la deja en Releases «prueba» con enlace fijo `https://github.com/lotoanalytics/BillarRD/releases/download/prueba/BillarRD-Prueba.apk`; el botón **«📲 Instalar APK»** del panel del dueño la baja. No funcionan entrar con Google, Play Juegos ni compras. Regla: los arreglos que necesitan versión nueva en Play se prueban primero aquí.

## Cambios (los más nuevos arriba)

- App de prueba 38 · 23 dic 2026 — Al volver se veía el «Cargando…» medio transparente con el inicio detrás (la animación del celular mezcla la foto tomada al salir) → al salir la app pone el visor transparente (foto oscura); no si el jugador acaba de tocar el juego
- v349 / app de prueba 37 · 23 dic 2026 — Salida suave del «Cargando…» (salirSuave): logo fuera 0.3 s, después el fondo oscuro deja ver el inicio 0.45 s
- v348 / app de prueba 36 · 23 dic 2026 — El aviso «listo» del juego a la app nunca llegaba (addJavascriptInterface no entra en la página ya abierta): la tapa esperaba siempre el máximo y el juego no sabía que estaba en la app (avisos dobles). Ahora el juego pide https://localhost/__listo (la app lo ve) y la tapa es el visor transparente (sin franja)
- v347 / app de prueba 35 · 23 dic 2026 — Al volver desde la lista de apps el celular pausa y reanuda otra vez; esa segunda vuelta («0») quitaba el «Cargando…» a medio camino → mientras corren sus 3 s no lo toca nada
- v346 / app de prueba 34 · 23 dic 2026 — Al volver se veía el inicio partido con el «Cargando…» (la foto que el celular toma al salir era el inicio) → la app avisa al salir (onPause, `__sale`) y el «Cargando…» se pone antes; no se pone si el jugador acaba de tocar algo (compra, Google, compartir)
- v345 / app de prueba 33 · 23 dic 2026 — «Cargando…» al volver: salía dos veces o no salía (dos avisos) → una sola fuente (en la app, `__vuelve(ms)` de onResume; en el navegador, oculto/visible); mínimo 3 s, también la carga del arranque
- v344 / app de prueba 32 · 23 dic 2026 — Al volver de otra app sale «Cargando…» (#cargavuelta) hasta que la pantalla está acomodada; el juego no se reinicia
- v343 / app de prueba 31 · 23 dic 2026 — Arranque: la tapa de la app (color de la pantalla de entrada, sobre toda la ventana) espera a que el juego avise que el logo de «Cargando…» está puesto (BillarApp.listo); ya no queda el fondo azul vacío entre la entrada y el logo
- v342 · 23 dic 2026 — Sin internet la Tienda tampoco abre: sale el aviso «Sin conexión» (Colección, Provincia y Ajustes sí abren)
- App de prueba 29 · 23 dic 2026 — En la de prueba, «Reconectar» mandaba al juego de todos (/jugar/, versión vieja) y ya no avisaba el siguiente corte → la copia de prueba vuelve a /prueba/
- v341 / app de prueba 28 · 23 dic 2026 — Modo avión con la app abierta: la segunda vez no salía el aviso → la app revisa cada 2 s y se lo dice al juego; botón «Volvió el internet · Reconectar»
- v340 / app de prueba 27 · 23 dic 2026 — Sin internet: la pantalla «Sin internet» sale sola cuando se cae la conexión; Cancelar al buscar partida sin cuenta
- App de prueba 25–26 · 23 dic 2026 — APK de prueba aparte que se instala directo; botón «Instalar APK» en el panel del dueño
- v334 / app 22 · 23 dic 2026 — Sin conexión: solo contra la máquina y sin monedas
- App 21 · 23 dic 2026 — Quitada la barra de título de la app 20; fondo de la ventana oscuro
- App 19 · 22 dic 2026 — «Jugar sin conexión» se abre dentro de la app
- App 18 · 22 dic 2026 — Sin internet salía pantalla negra → la copia se sirve desde la app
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
