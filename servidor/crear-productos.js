/* Crea (o actualiza) en Google Play todos los productos que se compran con dinero: mesas, tacos y marcos.
   14 dic 2026. Así el dueño no tiene que escribir 37 productos a mano en Play Console.
   Precios (decisión del dueño, 13 dic 2026): US$5 mesas Volcán, Dragón Rojo y Galaxia y tacos épicos Cupido, Láser y Calavera de Fuego;
   US$2 todos los marcos; US$3 todo lo demás. Google pone solo el precio de los otros países a partir del de dólares.
   Se corre en el servidor (necesita /opt/billar/secreto/play.json montado en el contenedor):
     docker compose exec servidor node crear-productos.js          → enseña la lista, no cambia nada
     docker compose exec servidor node crear-productos.js --crear  → los crea de verdad */
const crypto = require('crypto'), fs = require('fs');
const { CATALOGO } = require('./catalogo');
const APP = process.env.PLAY_APP || 'com.billarrd.app', CREAR = process.argv.includes('--crear');
const TIPO = { mesa: 'Mesa', taco: 'Taco', marco: 'Marco' };

async function token() {
  const cta = JSON.parse(fs.readFileSync(process.env.PLAY_CUENTA || '/secreto/play.json', 'utf8'));
  const ahora = Math.floor(Date.now() / 1000), u = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const cuerpo = u({ alg: 'RS256', typ: 'JWT' }) + '.' + u({ iss: cta.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600 });
  const firma = crypto.sign('RSA-SHA256', Buffer.from(cuerpo), cta.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + cuerpo + '.' + firma });
  const d = await r.json();
  if (!d.access_token) throw new Error('Google no dio permiso: ' + JSON.stringify(d));
  return d.access_token;
}

(async () => {
  const lista = Object.entries(CATALOGO).filter(([, it]) => it.usd && it.play);
  console.log(lista.length + ' productos con dinero:');
  for (const [, it] of lista) console.log('  ' + it.play.padEnd(14) + ' US$' + (it.usd / 100).toFixed(2) + '  ' + TIPO[it.tipo] + ' ' + it.n);
  if (!CREAR) { console.log('\nNo se cambió nada. Para crearlos: node crear-productos.js --crear'); return; }
  const tk = await token(), base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP}/inappproducts`;
  let bien = 0;
  for (const [, it] of lista) {
    const nombre = (TIPO[it.tipo] + ' ' + it.n).slice(0, 55);
    const cuerpo = { packageName: APP, sku: it.play, status: 'active', purchaseType: 'managedUser', defaultLanguage: 'es-419',
      defaultPrice: { priceMicros: String(it.usd * 10000), currency: 'USD' },
      listings: { 'es-419': { title: nombre, description: (nombre + ' para Billar RD. Es tuyo para siempre y queda en tu cuenta.').slice(0, 200) } } };
    const h = { authorization: 'Bearer ' + tk, 'content-type': 'application/json' };
    let r = await fetch(base + '?autoConvertMissingPrices=true', { method: 'POST', headers: h, body: JSON.stringify(cuerpo) });
    if (r.status === 409) r = await fetch(base + '/' + it.play + '?autoConvertMissingPrices=true', { method: 'PATCH', headers: h, body: JSON.stringify(cuerpo) });   // ya existía: se actualiza
    if (r.ok) { bien++; console.log('  listo  ' + it.play); }
    else console.log('  ERROR  ' + it.play + ' → ' + r.status + ' ' + (await r.text()).slice(0, 300));
  }
  console.log('\n' + bien + ' de ' + lista.length + ' productos listos en Google Play.');
})().catch(e => { console.error('No se pudo:', e.message); process.exit(1); });
