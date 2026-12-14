/* Crea (o actualiza) en Google Play todos los productos que se compran con dinero: mesas, tacos y marcos.
   14 dic 2026. Así el dueño no tiene que escribir 37 productos a mano en Play Console.
   Usa la API nueva de Google (productos de compra única, «onetimeproducts»): la vieja («inappproducts») Google ya no la deja usar.
   Precios (decisión del dueño, 13 dic 2026): US$5 mesas Volcán, Dragón Rojo y Galaxia y tacos épicos Cupido, Láser y Calavera de Fuego;
   US$2 todos los marcos; US$3 todo lo demás. El precio de los otros países lo calcula Google a partir del de dólares (convertRegionPrices).
   Cada producto tiene una sola forma de compra («compra», compatible con la forma vieja de cobrar, que es la que usa la app) y queda activa.
   Se corre en el servidor (necesita /opt/billar/secreto/play.json montado en el contenedor):
     docker compose exec servidor node crear-productos.js          → enseña la lista, no cambia nada
     docker compose exec servidor node crear-productos.js --crear  → los crea de verdad */
const crypto = require('crypto'), fs = require('fs');
const { CATALOGO } = require('./catalogo');
const APP = process.env.PLAY_APP || 'com.billarrd.app', CREAR = process.argv.includes('--crear');
const TIPO = { mesa: 'Mesa', taco: 'Taco', marco: 'Marco' };
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP}`;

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
  const tk = await token(), h = { authorization: 'Bearer ' + tk, 'content-type': 'application/json' };
  const pedir = async (metodo, url, cuerpo) => {
    const r = await fetch(url, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (_) {}
    if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 400));
    return d;
  };
  // precios de todos los países a partir del precio en dólares (uno por cada precio distinto: 2, 3 y 5)
  const precios = {};
  for (const c of [...new Set(lista.map(([, it]) => it.usd))]) {
    precios[c] = await pedir('POST', API + '/pricing:convertRegionPrices', { price: { currencyCode: 'USD', units: String(Math.floor(c / 100)), nanos: (c % 100) * 1e7 } });
    console.log('Precios de US$' + (c / 100).toFixed(2) + ' calculados para ' + Object.keys(precios[c].convertedRegionPrices || {}).length + ' países.');
  }
  let bien = 0;
  for (const [, it] of lista) {
    const nombre = (TIPO[it.tipo] + ' ' + it.n).slice(0, 55), P = precios[it.usd], ver = P.regionVersion && P.regionVersion.version || '2022/02';
    const regiones = Object.values(P.convertedRegionPrices || {}).map(x => ({ regionCode: x.regionCode, price: x.price, availability: 'AVAILABLE' }));
    const producto = {
      packageName: APP, productId: it.play,
      listings: [{ languageCode: 'es-419', title: nombre, description: (nombre + ' para Billar RD. Es tuyo para siempre y queda en tu cuenta.').slice(0, 200) }],
      purchaseOptions: [{ purchaseOptionId: 'compra', buyOption: { legacyCompatible: true, multiQuantityEnabled: false },
        regionalPricingAndAvailabilityConfigs: regiones,
        newRegionsConfig: { usdPrice: P.convertedOtherRegionsPrice.usdPrice, eurPrice: P.convertedOtherRegionsPrice.eurPrice, availability: 'AVAILABLE' } }],
    };
    try {
      await pedir('PATCH', API + '/onetimeproducts/' + it.play + '?allowMissing=true&updateMask=listings,purchaseOptions&regionsVersion.version=' + encodeURIComponent(ver), producto);
      await pedir('POST', API + '/oneTimeProducts/' + it.play + '/purchaseOptions:batchUpdateStates',
        { requests: [{ activatePurchaseOptionRequest: { packageName: APP, productId: it.play, purchaseOptionId: 'compra' } }] });
      bien++; console.log('  listo  ' + it.play + '  (' + regiones.length + ' países)');
    } catch (e) { console.log('  ERROR  ' + it.play + ' → ' + e.message); if (!bien) { console.log('\nSe paró en el primero para no repetir el mismo error 37 veces.'); break; } }
  }
  console.log('\n' + bien + ' de ' + lista.length + ' productos listos en Google Play.');
})().catch(e => { console.error('No se pudo:', e.message); process.exit(1); });
