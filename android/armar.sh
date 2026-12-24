#!/bin/bash
# Arma la app de Android de Billar RD (APK de prueba, firmado de depuración).
# 13 dic 2026: con los secretos LLAVE_APP y CLAVE_LLAVE puestos, también sale el paquete para Google Play (.aab).
# La app abre por dentro el juego publicado (dirección en sitio.txt + /jugar/).
set -e -o pipefail
cd "$(dirname "$0")"
SITIO=$(tr -d ' \n\r' < sitio.txt)
if [ "$SITIO" = "PENDIENTE" ] || [ -z "$SITIO" ]; then echo "Falta la dirección del juego en android/sitio.txt"; exit 1; fi
node -e "const f='capacitor.config.json',c=require('./'+f);c.server.url='$SITIO'.replace(/\/$/,'')+'/jugar/';require('fs').writeFileSync(f,JSON.stringify(c,null,2))"
# 23 dic 2026 (regla del dueño: lo que necesita app nueva se prueba primero): con PRUEBA=1 se arma la APP DE PRUEBA, aparte de la de Play:
# otro paquete (com.billarrd.prueba, se instala al lado de la de Play), nombre «Billar RD Prueba», abre /prueba/ y se firma con una
# llave fija de depuración (android/prueba-depuracion.keystore, no es secreta) para poder instalar una encima de otra.
# No sale paquete para Play. En la de prueba NO funcionan: entrar con Google, Play Juegos ni compras (son del paquete de Play).
if [ "$PRUEBA" = "1" ]; then
  node -e "const f='capacitor.config.json',c=require('./'+f);c.appId='com.billarrd.prueba';c.appName='Billar RD Prueba';c.server.url='$SITIO'.replace(/\/$/,'')+'/prueba/';require('fs').writeFileSync(f,JSON.stringify(c,null,2))"
  sed -i 's#/jugar/#/prueba/#g' www/index.html
  mkdir -p ~/.android && cp prueba-depuracion.keystore ~/.android/debug.keystore
  LLAVE_APP=""; CLAVE_LLAVE=""
  echo "APP DE PRUEBA: $(node -p "require('./capacitor.config.json').appId") abre $(node -p "require('./capacitor.config.json').server.url")"
fi
echo "La app abrirá: $(node -p "require('./capacitor.config.json').server.url")"
# 19 dic 2026 (v298): copia del juego DENTRO de la app para jugar contra la máquina sin internet (www/juego/, lista en sinred.txt)
rm -rf www/juego && mkdir -p www/juego
grep -v '^#' sinred.txt | while read -r f; do [ -n "$f" ] && [ -f "../web/jugar/$f" ] && mkdir -p "www/juego/$(dirname "$f")" && cp "../web/jugar/$f" "www/juego/$f"; done
echo "Copia sin internet: $(find www/juego -type f | wc -l) archivos, $(du -sh www/juego | cut -f1)"
# 23 dic 2026 (lo vio el dueño): en la app de prueba, «Volvió el internet · Reconectar» de la copia mandaba al juego de todos (/jugar/,
# la versión vieja) y ahí ya no se enteraba si se iba el internet otra vez. En la de prueba, la copia vuelve a /prueba/.
if [ "$PRUEBA" = "1" ]; then sed -i 's#guaninstudio.com/jugar/#guaninstudio.com/prueba/#g' www/juego/index.html; echo "Copia de prueba vuelve a: $(grep -o 'guaninstudio.com/prueba/' www/juego/index.html | head -1)"; fi
npm install --no-audit --no-fund
npx cap add android
npx @capacitor/assets generate --android --iconBackgroundColor '#050913' --splashBackgroundColor '#050913' || echo "AVISO: no se pudo generar el ícono"
npx cap sync android
# Pantalla siempre horizontal (de lado), como se juega
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<activity#<activity android:screenOrientation="sensorLandscape"#' $M
grep -n "screenOrientation" $M || true
# 23 dic 2026: permiso para saber si hay internet (vigilarRed); es normal, no le sale ningún aviso al jugador
grep -q ACCESS_NETWORK_STATE $M || sed -i '0,/<uses-permission/s##<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n    &#' $M
grep -c ACCESS_NETWORK_STATE $M || true
mkdir -p android/app/src/main/res/values && printf '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="splash_fondo">#050913</color>\n</resources>\n' > android/app/src/main/res/values/splash_fondo.xml
sed -i 's#<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">#&\n        <item name="windowSplashScreenBackground">@color/splash_fondo</item>#' android/app/src/main/res/values/styles.xml || true
# Pantalla completa: se esconden la barra de arriba (hora, batería) y la de abajo (flechita, botones).
# Salen un momento si deslizas desde la orilla y se vuelven a esconder solas.
MA=$(find android/app/src/main/java -name MainActivity.java | head -1)
PAQ=$(grep -m1 '^package ' "$MA")
cat > "$MA" <<JAVA
$PAQ

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.InputStream;
import com.google.android.gms.games.PlayGamesSdk;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 22 dic 2026: Google Play Juegos (logros). Se prepara antes que todo y se registra el complemento PlayJuegos
        try { PlayGamesSdk.initialize(this); } catch (Exception e) {}
        registerPlugin(PlayJuegosPlugin.class);
        // 23 dic 2026 (versión 21): en la versión 20 se ponía la pantalla completa ANTES de super.onCreate, y eso armaba la ventana
        // con el tema de arranque: salía una barra de título «Billar RD» con la corona arriba, fija. Nunca tocar la ventana antes de super.onCreate.
        super.onCreate(savedInstanceState);
        pantallaCompleta();
        afinarVisor();
        esperarPagina = true;
        ponerCortina();
        copiaLocal();
        sinInternet();
        vigilarRed();
    }

    // 23 dic 2026 (el dueño probó la app de prueba: se le fue el internet y el juego seguía dejando «Buscar partida»).
    // El visor de Android no se entera solo de que se fue el internet: aquí la app vigila la conexión (que de verdad
    // llegue a internet, no solo el wifi encendido) y se lo avisa al visor; el juego recibe «offline»/«online» y decide.
    private void vigilarRed() {
        try {
            final ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return;
            cm.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities nc) { hilo.post(() -> avisarRed()); }
                @Override public void onLost(Network n) { hilo.post(() -> avisarRed()); }
            });
        } catch (Exception e) {
            // si algo falla, igual queda la revisión cada 2 s
        }
    }

    // 23 dic 2026 (el dueño probó con modo avión: la primera vez salió el aviso y la segunda no). El aviso del visor no es seguro;
    // por eso, mientras la app está en pantalla, cada 2 s se mira si hay internet de verdad y se le dice al juego (window.__red).
    private boolean hayRed() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null || cm.getActiveNetwork() == null) return false;
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception e) { return true; }   // si no se puede saber, no se molesta al jugador
    }
    private void avisarRed() {
        try {
            boolean hay = hayRed();
            WebView w = getBridge().getWebView();
            w.setNetworkAvailable(hay);
            w.evaluateJavascript("window.__red&&window.__red(" + hay + ")", null);
        } catch (Exception e) {}
    }
    private boolean revisando = false;
    private final Runnable revisarRed = new Runnable() {
        @Override public void run() {
            if (!revisando) return;
            avisarRed();
            hilo.postDelayed(this, 2000);
        }
    };

    // 19 dic 2026 (v298, «sin conexión la pantalla se queda negra»): si al abrir no hay internet, la app no intenta bajar el juego
    // (se quedaba negra esperando): abre la página de la app con «Jugar contra la máquina» (copia del juego dentro de la app).
    // 22 dic 2026 (el dueño probó la versión 17 sin internet: pantalla negra). Con server.url puesto, Capacitor solo sirve desde la app
    // la página de error exacta (https://localhost/index.html); todo lo demás de https://localhost/... (la copia del juego en juego/,
    // sus imágenes) lo trata de bajar de internet y falla. Aquí todo lo que pida https://localhost/ se sirve de la copia que va
    // dentro de la app (assets/public = carpeta www). Lo del sitio de internet sigue igual que siempre.
    private void copiaLocal() {
        try {
            getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                    try {
                        Uri u = req.getUrl();
                        if ("localhost".equalsIgnoreCase(u.getHost())) {
                            // 23 dic 2026: el juego avisa «ya está el Cargando… en su sitio» pidiendo https://localhost/__listo
                            // (funciona desde la primera carga; el aviso de antes, addJavascriptInterface, no llegaba a la página ya abierta)
                            if ("/__listo".equals(u.getPath())) {
                                hilo.post(() -> listoJuego());
                                return new WebResourceResponse("image/gif", null, 204, "No Content", new java.util.HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0]));
                            }
                            WebResourceResponse r = archivoLocal(u.getPath());
                            if (r != null) return r;
                        }
                    } catch (Exception e) {}
                    return super.shouldInterceptRequest(view, req);
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    try { if (url != null && url.startsWith("https://localhost/") && !url.contains("/juego/")) hilo.postDelayed(() -> listoJuego(), 200); } catch (Exception e) {}
                }

                // 22 dic 2026 (versión 19): al tocar «Jugar sin conexión» Capacitor abría https://localhost/juego/ en Chrome
                // (lo trata como un sitio de afuera). Las páginas de la copia se abren dentro de la app.
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                    try {
                        if ("localhost".equalsIgnoreCase(req.getUrl().getHost())) return false;
                    } catch (Exception e) {}
                    return super.shouldOverrideUrlLoading(view, req);
                }
            });
        } catch (Exception e) {
            // si algo falla, la app sigue como siempre
        }
    }

    private WebResourceResponse archivoLocal(String ruta) {
        if (ruta == null || ruta.isEmpty() || ruta.equals("/")) ruta = "/index.html";
        if (ruta.endsWith("/")) ruta = ruta + "index.html";
        if (ruta.contains("..")) return null;
        try {
            InputStream in = getAssets().open("public" + ruta);
            String r = ruta.toLowerCase();
            String tipo = r.endsWith(".html") ? "text/html" : r.endsWith(".js") ? "application/javascript" : r.endsWith(".css") ? "text/css"
                : r.endsWith(".json") ? "application/json" : r.endsWith(".webp") ? "image/webp" : r.endsWith(".png") ? "image/png"
                : (r.endsWith(".jpg") || r.endsWith(".jpeg")) ? "image/jpeg" : r.endsWith(".svg") ? "image/svg+xml"
                : r.endsWith(".mp3") ? "audio/mpeg" : r.endsWith(".ogg") ? "audio/ogg" : r.endsWith(".wav") ? "audio/wav"
                : r.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            boolean texto = tipo.startsWith("text/") || tipo.contains("javascript") || tipo.contains("json") || tipo.contains("svg");
            return new WebResourceResponse(tipo, texto ? "utf-8" : null, in);
        } catch (Exception e) {
            return null;   // no está en la copia: que siga como siempre
        }
    }

    private void sinInternet() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            boolean hay = false;
            if (cm != null && cm.getActiveNetwork() != null) {
                NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
                hay = nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
            }
            if (hay) return;
            String url = null;
            try { url = (String) getBridge().getClass().getMethod("getErrorUrl").invoke(getBridge()); } catch (Exception e) {}
            if (url == null) {
                try { url = getBridge().getClass().getMethod("getLocalUrl").invoke(getBridge()) + "/index.html"; } catch (Exception e) {}
            }
            if (url == null) url = "https://localhost/index.html";
            getBridge().getWebView().loadUrl(url);
        } catch (Exception e) {
            // si algo falla, la app sigue como siempre
        }
    }

    // 14 dic 2026: en la app de Play se veían parpadeos al abrir ventanas y al arrancar, y en el navegador (Chrome) no.
    // El visor de Android (WebView) por defecto solo pinta lo que está en pantalla en ese momento; Chrome pinta por adelantado.
    // Con «pintar por adelantado» (OffscreenPreRaster) el visor tiene listas las ventanas y las fotos antes de mostrarlas.
    // El fondo del visor va oscuro como el juego, para que nunca salga un destello claro.
    private void afinarVisor() {
        try {
            WebView w = getBridge().getWebView();
            w.setBackgroundColor(0xFF04070F);
            // 23 dic 2026: el fondo de la ventana del mismo oscuro que el visor y que la orilla de la pantalla de carga: si al abrir
            // queda una franja donde estaban las barras del celular (o el recorte de la cámara), no se ve negra ni gris
            getWindow().getDecorView().setBackgroundColor(0xFF04070F);
            w.getSettings().setOffscreenPreRaster(true);
        } catch (Exception e) {
            // si algo falla, la app sigue normal
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !pantallaLista) pantallaCompleta();
    }

    // 14 dic 2026: la pantalla completa se pone una vez (y al volver a la app); antes se volvía a poner cada vez que la ventana
    // recibía el foco, y cada vez el juego tenía que acomodarse de nuevo (otro posible parpadeo).
    private boolean pantallaLista = false;

    @Override
    public void onResume() {
        super.onResume();
        pantallaLista = false;
        if (estuvoParada && !esperarPagina) { esperarPagina = true; volviendo = true; ponerCortina(); }
        // no llegó a irse (solo hubo una ventana encima un momento): se destapa enseguida
        else if (!estuvoParada && tapadoAlSalir && !esperarPagina) { try { getBridge().getWebView().setAlpha(1f); } catch (Exception e) {} }
        tapadoAlSalir = false;
        // 23 dic 2026 (pedido del dueño): al volver de otra app, la tapa espera a que el juego enseñe «Cargando…» en su sitio, y el juego
        // lo quita cuando todo está acomodado. Se le dice al juego cuánto tiempo estuvo fuera.
        { final long fuera = estuvoParada ? System.currentTimeMillis() - tParada : 0; try { getBridge().getWebView().evaluateJavascript("window.__vuelve&&window.__vuelve(" + fuera + ")", null); } catch (Exception e) {} }
        revisando = true; hilo.removeCallbacks(revisarRed); hilo.postDelayed(revisarRed, 1000);
        estuvoParada = false;
    }

    // 23 dic 2026: al salir (antes de que el celular tome la foto del juego para la lista de apps) se pone el «Cargando…»
    @Override
    public void onPause() {
        tParada = System.currentTimeMillis();
        try { getBridge().getWebView().evaluateJavascript("window.__sale&&window.__sale()", null); } catch (Exception e) {}   // antes de pausar el visor
        // 23 dic 2026 (video del dueño, app de prueba 36): al volver se veía el «Cargando…» medio transparente con el inicio detrás.
        // Es la animación del celular: mezcla la foto del juego que tomó al salir (el inicio) con la pantalla nueva («Cargando…»).
        // El «Cargando…» del juego no alcanzaba a pintarse antes de esa foto. Ahora la app pone el visor transparente al salir (eso es
        // inmediato): la foto queda del fondo oscuro, y al volver la mezcla es oscuro con oscuro, sin el inicio detrás.
        // Si el jugador acaba de tocar el juego (abre una compra, Google, compartir: ventanas encima), no se tapa.
        if (System.currentTimeMillis() - ultimoToque > 1500) {
            try { WebView w = getBridge().getWebView(); w.animate().cancel(); w.setAlpha(0f); tapadoAlSalir = true; } catch (Exception e) {}
        }
        super.onPause();
    }

    private long ultimoToque = 0;
    private boolean tapadoAlSalir = false;
    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent ev) {
        ultimoToque = System.currentTimeMillis();
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onStop() {
        super.onStop();
        estuvoParada = true;   // solo cuando la app se fue de verdad (no con la ventana de compra o de Google encima)
        revisando = false; hilo.removeCallbacks(revisarRed);
    }

    // 23 dic 2026 (videos del dueño comparando con 8 Ball Pool): al abrir, y al volver de otra app, el juego se veía un momento
    // desacomodado (franja, logo corrido) y se acomodaba de golpe; 8 Ball Pool enseña una pantalla negra limpia y entra ya en su sitio.
    // CORTINA: una tapa del mismo oscuro que el juego encima de todo. Se quita (desvanecido corto) cuando el visor dejó de cambiar
    // de tamaño: 250 ms después del último cambio, 350 ms si no cambia nada, y como máximo 1.5 s.
    private boolean estuvoParada = false;
    private final Handler hilo = new Handler(Looper.getMainLooper());
    // 23 dic 2026 (video del dueño, app de prueba 35: una franja azul en la orilla al abrir y el «Cargando…» que no salía al abrir).
    // LA TAPA: en vez de una vista encima (que a veces dejaba una franja sin tapar mientras el celular giraba la pantalla), ahora se
    // hace TRANSPARENTE el visor del juego y se ve el fondo de la ventana, del mismo color que la pantalla de entrada. El juego sigue
    // dibujando debajo. Se destapa cuando el juego avisa que el «Cargando…» está en su sitio (listoJuego).
    private final Runnable quitarCortina = () -> {
        try {
            WebView w = getBridge().getWebView();
            w.animate().cancel();
            if (w.getAlpha() < 1f) w.animate().alpha(1f).setDuration(180).start();
        } catch (Exception e) {}
    };
    private final Runnable quitarSiempre = () -> { esperarPagina = false; quitarCortina.run(); };
    private boolean esperarPagina = false;
    private boolean volviendo = false;
    private long tParada = 0;
    private boolean oyendoTamano = false;
    void listoJuego() { if (esperarPagina) { esperarPagina = false; hilo.removeCallbacks(quitarSiempre); quitarCortina.run(); } }
    private void ponerCortina() {
        try {
            WebView w = getBridge().getWebView();
            getWindow().getDecorView().setBackgroundColor(0xFF050913);
            try { findViewById(android.R.id.content).setBackgroundColor(0xFF050913); } catch (Exception e) {}
            if (!oyendoTamano) {
                oyendoTamano = true;
                w.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, orr, ob) -> {
                    if (!esperarPagina && v.getAlpha() < 1f && (r - l != orr - ol || b - t != ob - ot)) {
                        hilo.removeCallbacks(quitarCortina);
                        hilo.postDelayed(quitarCortina, 250);
                    }
                });
            }
            w.animate().cancel();
            w.setAlpha(0f);
            hilo.removeCallbacks(quitarCortina);
            hilo.removeCallbacks(quitarSiempre);
            if (esperarPagina) {
                hilo.postDelayed(quitarSiempre, volviendo ? 4000 : 6000);
                volviendo = false;
            } else {
                hilo.postDelayed(quitarCortina, 350);
                hilo.postDelayed(quitarSiempre, 1500);
            }
        } catch (Exception e) {
            // si algo falla, la app sigue normal sin la tapa
        }
    }

    private void pantallaCompleta() {
        pantallaLista = true;
        try {
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                getWindow().setAttributes(lp);
            }
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.hide(WindowInsetsCompat.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } catch (Exception e) {
            // si algo falla, la app sigue normal con las barras
        }
    }
}
JAVA
echo "--- MainActivity:"; cat "$MA"
# 22 dic 2026: Google Play Juegos (logros). Proyecto de juegos 384608199866 (Play Console → Servicios de juegos de Play).
# El juego (web/jugar/index.html, LOGROS) llama a Capacitor.Plugins.PlayJuegos: estado, entrar, desbloquear({id}), verLogros.
cat > "$(dirname "$MA")/PlayJuegosPlugin.java" <<JAVA
$PAQ

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.PlayGames;

@CapacitorPlugin(name = "PlayJuegos")
public class PlayJuegosPlugin extends Plugin {
    private void responder(PluginCall call, boolean entro) {
        JSObject r = new JSObject();
        r.put("entro", entro);
        call.resolve(r);
    }

    // ¿el jugador ya entró a Play Juegos? (la app intenta entrar sola al abrir)
    @PluginMethod
    public void estado(PluginCall call) {
        try {
            PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(t ->
                responder(call, t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated()));
        } catch (Exception e) { responder(call, false); }
    }

    // entrar a mano (cuando toca «Logros» en el menú y no había entrado)
    @PluginMethod
    public void entrar(PluginCall call) {
        try {
            PlayGames.getGamesSignInClient(getActivity()).signIn().addOnCompleteListener(t ->
                responder(call, t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated()));
        } catch (Exception e) { responder(call, false); }
    }

    @PluginMethod
    public void desbloquear(PluginCall call) {
        String id = call.getString("id");
        if (id == null || id.isEmpty()) { call.reject("Falta el código del logro"); return; }
        try {
            PlayGames.getAchievementsClient(getActivity()).unlock(id);
            call.resolve();
        } catch (Exception e) { call.reject("No se pudo desbloquear: " + e.getMessage()); }
    }

    // la lista de logros de Google
    @PluginMethod
    public void verLogros(PluginCall call) {
        try {
            PlayGames.getAchievementsClient(getActivity()).getAchievementsIntent()
                .addOnSuccessListener(i -> { getActivity().startActivityForResult(i, 9001); call.resolve(); })
                .addOnFailureListener(e -> call.reject("No se pudo abrir la lista de logros: " + e.getMessage()));
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
}
JAVA
echo "--- PlayJuegosPlugin:"; head -3 "$(dirname "$MA")/PlayJuegosPlugin.java"
# la librería de Play Juegos, el número del proyecto y el aviso en el manifiesto
sed -i '0,/^dependencies {/s//dependencies {\n    implementation "com.google.android.gms:play-services-games-v2:22.1.0"/' android/app/build.gradle
grep -n "play-services-games-v2" android/app/build.gradle
printf '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="game_services_project_id" translatable="false">384608199866</string>\n</resources>\n' > android/app/src/main/res/values/juegos.xml
sed -i 's#</application>#    <meta-data android:name="com.google.android.gms.games.APP_ID" android:value="@string/game_services_project_id" />\n    </application>#' $M
grep -n "games.APP_ID" $M
# Número de versión: cada armada sube uno (Google Play no acepta dos veces el mismo número)
V=${VERSION:-1}
sed -i "s/versionCode [0-9]*/versionCode $V/; s/versionName \"[^\"]*\"/versionName \"1.$V\"/" android/app/build.gradle
grep -n "versionCode\|versionName" android/app/build.gradle
cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon
if [ "$PRUEBA" = "1" ]; then cp app/build/outputs/apk/debug/app-debug.apk /tmp/BillarRD-Prueba.apk && echo "App de prueba lista (versión $V)"; fi
# 13 dic 2026: paquete para Google Play (.aab), firmado con la llave de subida. La llave NO está en GitHub:
# llega por los secretos del repositorio (LLAVE_APP en base64 y CLAVE_LLAVE). Sin ellos, solo se arma el APK de prueba.
if [ -n "$LLAVE_APP" ] && [ -n "$CLAVE_LLAVE" ]; then
  ./gradlew bundleRelease --no-daemon
  echo "$LLAVE_APP" | base64 -d > /tmp/subida.jks
  AAB=app/build/outputs/bundle/release/app-release.aab
  jarsigner -keystore /tmp/subida.jks -storepass "$CLAVE_LLAVE" -keypass "$CLAVE_LLAVE" -sigalg SHA256withRSA -digestalg SHA-256 "$AAB" subida
  jarsigner -verify "$AAB" | tail -1
  cp "$AAB" /tmp/BillarRD-tienda.aab && rm -f /tmp/subida.jks
  echo "Paquete para Google Play listo (versión $V)"
fi
