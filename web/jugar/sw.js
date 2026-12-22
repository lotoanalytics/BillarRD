// Billar RD: guarda el juego en el celular para que abra rápido y funcione sin internet.
// El código (index.html) se busca primero en internet para recibir las actualizaciones;
// las imágenes se toman del celular si ya están guardadas.
// 19 dic 2026 (v298, «sin conexión la pantalla se queda negra»): antes, cada vez que se subía CACHE se BORRABA todo lo guardado,
// también las imágenes, y sin internet el juego abría sin nada. Ahora las imágenes, sonidos y letras van en su propia caja que no
// se borra con las actualizaciones (IMG); se sirven del celular al momento y, si hay internet, se revisan por detrás para tener
// siempre la última (así una imagen cambiada llega sola a la siguiente vez, aunque no se cambie CACHE).
const CACHE='billar-rd-v325';
const IMG='billar-rd-img-1',VISTO=new Set();   // VISTO: lo ya revisado en esta abierta (cada cosa se revisa una vez, no en cada uso)
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icono-192.png','./icono-512.png'])));self.skipWaiting()});
// al actualizar: lo que ya estaba guardado en las cajas viejas (imágenes) se pasa a la caja que no se borra, y después se borran las viejas
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const img=await caches.open(IMG);
  for(const k of await caches.keys()){if(k===CACHE||k===IMG)continue;
    try{const c=await caches.open(k);for(const q of await c.keys()){if(/\.(html|webmanifest)$|\/$/.test(q.url))continue;const res=await c.match(q);if(res&&!(await img.match(q)))await img.put(q,res)}}catch(_){}
    await caches.delete(k)}})());self.clients.claim()});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  const pagina=r.mode==='navigate'||r.url.endsWith('.html')||r.url.endsWith('/');
  if(pagina){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(x=>x||caches.match('./index.html'))));return}
  // imágenes, sonidos y demás: del celular al momento; por detrás se baja la última si hay internet
  e.respondWith(caches.open(IMG).then(c=>c.match(r).then(x=>{
    const red=()=>fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>x||caches.match(r).then(y=>y||Response.error()));
    if(x){if(!VISTO.has(r.url)){VISTO.add(r.url);e.waitUntil(red().catch(()=>{}))}return x}
    return red()})))});
