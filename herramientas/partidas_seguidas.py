# Prueba de aguante: juega partidas seguidas solo (tú tiras al azar, la máquina responde)
# y avisa si el juego se traba más de 40 s o sale un error de código.
# Necesita una copia de web/ en /tmp/pvweb con los ganchos __st y __yoTiro
# (ver docs/GUIA.md, sección 10 "Cómo probar").
# Uso: python3 herramientas/partidas_seguidas.py <puerto> <facil|dificil|casual|guardian> <segundos>
import threading,http.server,functools,socketserver,sys,time
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
socketserver.TCPServer.allow_reuse_address=True
port=int(sys.argv[1]);modo=sys.argv[2];dur=int(sys.argv[3])
srv=socketserver.TCPServer(('127.0.0.1',port),functools.partial(Q,directory='/tmp/pvweb'));threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':740,'height':360})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.add_init_script("sessionStorage.setItem('billar_sincuenta','1')");pg.goto('http://127.0.0.1:%d/jugar/'%port)
    pg.evaluate("localStorage.setItem('billar_prov','Santiago')");pg.reload();pg.wait_for_timeout(1500)
    def empezar():
        if modo=='facil':pg.evaluate("document.getElementById('diff').value=0;homePlay.ok=true;homePlay()")
        elif modo=='dificil':pg.evaluate("document.getElementById('diff').value=2;homePlay.ok=true;homePlay()")
        elif modo=='casual':pg.evaluate("APUESTA=0;buscarCasual()");pg.wait_for_timeout(2800)
        elif modo=='guardian':pg.evaluate("localStorage.setItem('billar_liga',JSON.stringify({v:2,cal:10,calW:8,l:4,e:3,pts:100,serie:{w:0,l:0},fase:'liga',rp:0,racha:0}))");pg.reload();pg.wait_for_timeout(1500);pg.evaluate("buscarLiga()");pg.wait_for_timeout(800)
        pg.wait_for_timeout(600)
    empezar();t0=time.time();partidas=0;tiros=0;ultimo=time.time();ult_st=None;trabas=[]
    while time.time()-t0<dur:
        st=pg.evaluate("__st()")
        if st['ov']:
            partidas+=1;pg.evaluate("document.getElementById('over').hidden=true");
            pg.evaluate("document.getElementById('tohome').click()");pg.wait_for_timeout(300);empezar();ultimo=time.time();continue
        if st['state']=='aim' and st['turn']==0:
            if pg.evaluate("__yoTiro()"):tiros+=1;ultimo=time.time()
        key=(st['state'],st['turn'],st['left'])
        if key!=ult_st:ult_st=key;ultimo=time.time()
        if time.time()-ultimo>40:trabas.append(dict(st));ultimo=time.time();print('TRABADO',st)
        pg.wait_for_timeout(400)
    print(modo,'partidas terminadas:',partidas,'· mis tiros:',tiros,'· trabas:',len(trabas),'· errores:',errs[:5])
    b.close()
srv.shutdown()
