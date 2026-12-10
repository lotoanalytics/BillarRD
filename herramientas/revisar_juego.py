# Revisión automática del juego completo (Billar RD).
# Abre el juego en un celular simulado, toca todas las pantallas y anota:
# errores de código, imágenes que no cargan y botones que no aparecen.
# Uso:  python3 herramientas/revisar_juego.py <puerto> <ancho> <alto> <nombre>
# Ej.:  python3 herramientas/revisar_juego.py 8900 915 412 lado
# Las capturas quedan en /tmp/qa/<nombre>/ para mirarlas una por una.
# Necesita: pip install playwright && playwright install chromium
import threading,http.server,functools,socketserver,sys,json,os
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
socketserver.TCPServer.allow_reuse_address=True
port=int(sys.argv[1]);W,H=int(sys.argv[2]),int(sys.argv[3]);tag=sys.argv[4]
srv=socketserver.TCPServer(('127.0.0.1',port),functools.partial(Q,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')));threading.Thread(target=srv.serve_forever,daemon=True).start()
os.makedirs('/tmp/qa/'+tag,exist_ok=True)
problemas=[];n=[0]
def shot(pg,nombre):
    n[0]+=1;pg.screenshot(path='/tmp/qa/%s/%02d_%s.png'%(tag,n[0],nombre))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=1,has_touch=True,is_mobile=True)
    paso=['inicio']
    pg.on('pageerror',lambda e:problemas.append(('ERROR JS',paso[0],str(e)[:200])))
    pg.on('console',lambda m:problemas.append(('consola',paso[0],m.text[:200])) if m.type=='error' else None)
    pg.on('response',lambda r:problemas.append(('archivo %d'%r.status,paso[0],r.url[-60:])) if r.status>=400 else None)
    pg.on('requestfailed',lambda r:problemas.append(('no cargó',paso[0],r.url[-60:])))
    def t(sel,nombre=None,espera=400,opcional=False):
        paso[0]=nombre or sel
        el=pg.query_selector(sel)
        if not el or not el.is_visible():
            problemas.append(('no se ve el botón' if not opcional else 'aviso: no estaba',paso[0],sel))
            return False
        try:el.tap(timeout=3000)
        except Exception as e:problemas.append(('no se pudo tocar',paso[0],str(e)[:120]));return False
        pg.wait_for_timeout(espera);return True
    pg.goto('http://127.0.0.1:%d/jugar/'%port);pg.wait_for_timeout(1500)
    # sin cuenta (modo prueba): se cierra la ventana de «Entrar con Google»
    pg.evaluate("sessionStorage.setItem('billar_sincuenta','1');const e=document.getElementById('pentrar');if(e)e.hidden=true");pg.wait_for_timeout(500);shot(pg,'inicio')
    # ---- inicio: tarjetas
    t('.hcard[data-m=maquina]','tarjeta máquina');shot(pg,'dificultad');t('#pdx','cerrar dificultad')
    t('.hcard[data-m=online]','tarjeta buscar partida');shot(pg,'apuesta');t('#papx','cerrar apuesta')
    t('#hsp .hstabs [data-t=a]','pestaña amigos');t('#hsmas','agregar amigos');shot(pg,'amigos');t('#mx','cerrar menú')
    t('#hsp .hstabs [data-t=c]','pestaña clan');t('#hsmas','ver clan');shot(pg,'clanes');t('#mx','cerrar menú')
    # ---- menú: cada opción
    for op in ['tienda','prov','amigos','cosas','reglas','ajustes']:
        if op in('tienda','prov','cosas'):t('#htop [data-p="%s"]'%op,'arriba '+op,500)  # Tienda, Colección y Provincia están arriba en el inicio
        else:t('#hmenu','abrir menú');t('#mlist [data-p="%s"]'%op,'menú '+op,500)
        shot(pg,'menu_'+op)
        if op=='tienda':
            for tab in ['t','f','m']:
                t('#ttabs [data-t="%s"]'%tab,'tienda pestaña '+tab,300,opcional=True)
            pg.evaluate("document.querySelectorAll('#ttabs button').forEach(b=>b.click())")
            t('#tgrid [data-k]','tienda ver mesa',1500,opcional=True);shot(pg,'vista_mesa');t('#pvview','ver desde arriba',800,opcional=True);t('#pvback','volver tienda',500,opcional=True)
        if op=='cosas':
            pg.evaluate("document.querySelectorAll('#ctabs button').forEach(b=>b.click())");pg.wait_for_timeout(300);shot(pg,'coleccion_marcos')
        if op=='amigos':
            t('#fme','ver cómo me ven',500,opcional=True);shot(pg,'mi_perfil');t('#fx','cerrar perfil',300,opcional=True)
            t('.frow','abrir perfil amigo',500,opcional=True);t('#fsend','enviar solicitud',2600,opcional=True);shot(pg,'perfil_amigo');t('#fx','cerrar perfil',300,opcional=True)
        if op=='prov':
            t('#mpbody .pgrid button','escoger provincia',400,opcional=True);shot(pg,'provincia')
        if op=='ajustes':
            pg.evaluate("document.querySelectorAll('#mpbody .tg').forEach(b=>{b.click();b.click()})")
        t('#mback','volver menú',300,opcional=True);t('#mx','cerrar menú',300,opcional=True)
    # ---- mapa
    t('.hcard[data-m=reyes]','abrir mapa',900);shot(pg,'mapa')
    for prov in ['La Altagracia','Santiago','Pedernales']:
        t('.pin[data-p="%s"]'%prov,'tocar '+prov,300,opcional=True)
    shot(pg,'mapa_tocado')
    vis=pg.evaluate("({mapa:!document.getElementById('mapa').hidden,mcard:!document.getElementById('mcard').hidden})")
    if not vis['mapa'] or vis['mcard']:problemas.append(('mapa raro tras tocar provincias',str(vis),''))
    t('#mrank','clasificación',500);shot(pg,'clasificacion')
    t('#vdiv','ver divisiones',500);shot(pg,'divisiones');pg.evaluate("document.getElementById('pdiv')&&(document.getElementById('pdiv').hidden=true)")
    t('.tr.tj','perfil top10',500,opcional=True);shot(pg,'perfil_top');t('#fx','cerrar perfil',300,opcional=True)
    t('#mrank','volver al mapa',400)
    # partida de clasificación
    t('#mchal','buscar partida liga',4500);shot(pg,'partida_liga')
    pg.wait_for_timeout(9000);shot(pg,'partida_liga_rival')
    pg.evaluate("over(0,'Prueba.')");pg.wait_for_timeout(1200);shot(pg,'fin_liga')
    t('#tomap','volver al mapa',800,opcional=True);t('#mclose','inicio',600)
    # partida contra la máquina difícil
    t('.hcard[data-m=maquina]','máquina');t('.pdb button[data-d="2"]','difícil',1500);shot(pg,'partida_dificil')
    # tirar: jalar la barra
    bb=pg.query_selector('#pbar').bounding_box()
    if bb:
        pg.mouse.move(bb['x']+bb['width']/2,bb['y']+10);pg.mouse.down();pg.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']*.7,steps=8);pg.mouse.up()
    paso[0]='primer tiro y turno de la máquina';pg.wait_for_timeout(15000);shot(pg,'despues_tiro')
    t('#hmenu','menú en partida',400,opcional=True);t('#mx','cerrar',300,opcional=True)
    pg.evaluate("over(1,'Prueba.')");pg.wait_for_timeout(1200);shot(pg,'fin_maquina');t('#tohome','inicio',600)
    # buscar partida con apuesta
    t('.hcard[data-m=online]','buscar partida');t('.apchips button[data-a="50"]','50');t('#apgo','buscar',4500);shot(pg,'partida_apuesta')
    pg.wait_for_timeout(8000);pg.evaluate("over(0,'Prueba.')");pg.wait_for_timeout(1200);shot(pg,'fin_apuesta');t('#tohome','inicio',600)
    shot(pg,'inicio_final')
    b.close()
srv.shutdown()
json.dump(problemas,open('/tmp/qa/%s/problemas.json'%tag,'w'),ensure_ascii=False,indent=1)
print(tag,'capturas',n[0],'problemas',len(problemas))
for x in problemas:print(' ',x)
