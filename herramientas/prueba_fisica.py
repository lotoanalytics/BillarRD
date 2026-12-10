# Uso: python3 herramientas/prueba_fisica.py variantes.json  (JSON: {"nombre": [["texto viejo", "texto nuevo"], ...]}; {"actual": []} prueba el juego tal cual)
# Prueba de física: genera variantes del juego (radio de bola, rozamiento, freno, fuerza máxima) y mide
# (1) si entran los tiros de prueba a las troneras y (2) cómo corre un tiro fuerte (velocidad, tiempo, distancia, bandas).
import subprocess, time, sys, json, shutil, os
from playwright.sync_api import sync_playwright

BASE = '/home/claude/billarrd/web'
HOOK = r"""
window.__prueba=()=>{
  const mk=(n,x,y)=>({n,x,y,vx:0,vy:0,wx:0,wy:0,wz:0,in:false});
  const tiro=(cx,cy,tx,ty,pi,pw,extra)=>{const P=PV[pi],ux=P[0]-tx,uy=P[1]-ty,d=Math.hypot(ux,uy),gx=tx-ux/d*2*R,gy=ty-uy/d*2*R,a=Math.atan2(gy-cy,gx-cx);
    const src=[mk(0,cx,cy),mk(1,tx,ty)].concat(extra||[]);const r=simShot(src,null,a,pw/UNIT,0);return r.pocketed.includes(1)};
  const res={};
  const cas={esq_diagonal:[250,500,120,120,0],esq_corte30:[300,330,110,150,0],esq_corte45:[330,260,120,170,0],esq_lejos:[260,700,160,160,0],esq_pegada_banda:[R+1,600,R+1,250,0],esq_pegada_arriba:[400,R+1,200,R+1,0],
    medio_recto:[250,H/2,120,H/2,2],medio_angulo:[300,300,100,430,2],medio_cerrado:[300,700,90,560,2],medio_lejos:[400,150,120,420,2]};
  for(const[k,c]of Object.entries(cas)){res[k]=[1.2,2.5,4].map(ms=>tiro(c[0],c[1],c[2],c[3],c[4],ms)?1:0).join('')}
  // bola pegada a la banda que pasa por la boca del medio: debe seguir de largo
  {const src=[mk(0,R+1,250)];const r=simShot(src,null,Math.PI/2,2.5/UNIT,0);res.pasa_medio_sigue=!r.pocketed.includes(0)?'si':'no'}
  // tiro fuerte por la mesa
  const med=(pw)=>{const L=[mk(0,250,800)];const c=L[0];const a=-Math.PI/2+.35;c.vx=Math.cos(a)*powerToSpeed(pw);c.vy=Math.sin(a)*powerToSpeed(pw);
    SIM.r={first:null,pocketed:[],pidx:{},L};let f=0,dist=0,px=c.x,py=c.y,band=0,pv=[c.vx,c.vy];const ev={pocket:()=>{},rail:()=>{band++},hit:()=>{}};
    for(;f<3000;f++){if(!physTick(L,ev))break;dist+=Math.hypot(c.x-px,c.y-py);px=c.x;py=c.y;if(c.in)break}
    return {pw,vmax_ms:+(powerToSpeed(pw)*UNIT).toFixed(2),seg:+(f/60).toFixed(2),dist:Math.round(dist),bandas:band}};
  res.fuerte=[med(50),med(75),med(100)];
  res.R=R;
  return res};
"""

def variante(nombre, cambios):
    d = '/tmp/fis_' + nombre
    shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(BASE, d)
    p = d + '/jugar/index.html'
    s = open(p).read()
    for a, b in cambios:
        assert s.count(a) == 1, (nombre, a)
        s = s.replace(a, b)
    s = s.replace('function aimAndShoot(', HOOK + 'function aimAndShoot(', 1)
    open(p, 'w').write(s)
    return d

def correr(d, puerto):
    srv = subprocess.Popen(['python3', '-m', 'http.server', str(puerto), '-d', d], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    err = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
            ctx = b.new_context(service_workers='block', viewport={'width': 915, 'height': 412})
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: err.append(str(e)))
            pg.goto('http://127.0.0.1:%d/jugar/' % puerto)
            pg.wait_for_timeout(1500)
            r = pg.evaluate('__prueba()')
            b.close()
    finally:
        srv.kill()
    return r, err

if __name__ == '__main__':
    variantes = json.loads(open(sys.argv[1]).read())
    puerto = 8960
    for nombre, cambios in variantes.items():
        d = variante(nombre, cambios)
        r, err = correr(d, puerto); puerto += 1
        print('==', nombre, 'R', r['R'], '| errores:', err)
        print('   ', ' '.join('%s=%s' % (k, v) for k, v in r.items() if k not in ('fuerte', 'R')))
        for m in r['fuerte']:
            print('   fuerza %(pw)s%%: %(vmax_ms)s m/s, para en %(seg)s s, recorre %(dist)s, %(bandas)s bandas' % m)
