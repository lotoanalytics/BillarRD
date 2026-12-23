// Servidor de Billar RD: cuentas (entrar con Google), monedas, tienda, lo que tiene cada jugador,
// su progreso y la conexión en vivo. El servidor es el DUEÑO de las monedas y de las cosas compradas:
// el celular solo pide; aquí se revisa y se guarda.
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Pool } = require('pg');
const torneoDeClanes = require('./torneo');
const VG = require('./vigilancia');
const { COFRE_DENTRO, TACO_BASE, GEMA_TIPOS, GEMA_NIVEL, CATALOGO, DE_PLAY, GRATIS, PAGO_MAQUINA, PAGO_LIGA, PAGO_GUARDIAN, MONEDAS_INICIO, META_INV, PREMIOS_INV } = require('./catalogo');

const PUERTO = process.env.PUERTO || 3000;
const GOOGLE_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
// cuentas del dueño (10 dic 2026): sus correos van en el .env del servidor (DUENOS), nunca en GitHub.
// Esas cuentas tienen todo abierto: todas las mesas, tacos y marcos sin pagar, y el modo prueba de rango.
const DUENOS = new Set((process.env.DUENOS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean));
const esDueno = j => !!(j && j.correo && DUENOS.has(String(j.correo).toLowerCase()));
const TODO = () => [...Object.keys(CATALOGO), ...[2, 3, 4, 5, 6].flatMap(n => ['mesa:' + n, 'taco:' + n])];
const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
let dbOk = false;

/* ---------- base de datos ---------- */
async function prepararDB() {
  for (let i = 0; i < 30; i++) {
    try {
      await db.query(`create table if not exists jugadores(
        id bigserial primary key,
        creado timestamptz not null default now(),
        nombre text not null,
        proveedor text,
        proveedor_id text,
        unique (proveedor, proveedor_id))`);
      // columnas nuevas (se agregan solas si faltan)
      await db.query(`alter table jugadores
        add column if not exists foto text,
        add column if not exists correo text,
        add column if not exists monedas bigint not null default ${MONEDAS_INICIO},
        add column if not exists mesa int not null default 0,
        add column if not exists taco int not null default 0,
        add column if not exists marco text not null default '',
        add column if not exists foto_propia bytea,
        add column if not exists foto_google text,
        add column if not exists foto_v int not null default 0,
        add column if not exists progreso jsonb not null default '{}'::jsonb,
        add column if not exists ultima_vez timestamptz not null default now(),
        add column if not exists ultimo_pago timestamptz`);
      // 23 dic 2026: la foto de Google se guarda aparte (para volver a ella si el jugador quita la suya)
      await db.query(`update jugadores set foto_google=foto where foto_google is null and foto like 'http%' and foto not like '%/api/foto%'`);
      await db.query(`create table if not exists sesiones(
        llave text primary key,           -- huella (sha256) del pase; el pase completo solo lo tiene el celular
        jugador bigint not null references jugadores(id) on delete cascade,
        creado timestamptz not null default now())`);
      await db.query(`create table if not exists cosas(
        jugador bigint not null references jugadores(id) on delete cascade,
        objeto text not null,             -- mesa:21, taco:21, marco:dragon
        precio int not null,
        comprado timestamptz not null default now(),
        primary key (jugador, objeto))`);
      await db.query(`create table if not exists pagos_play(   -- 13 dic 2026: compras con dinero en Google Play (cada recibo se usa una sola vez)
        recibo text primary key,          -- purchaseToken de Google
        jugador bigint references jugadores(id) on delete set null,
        producto text not null,           -- mesa_21
        orden text,                       -- GPA.xxxx
        centavos int,
        fecha timestamptz not null default now())`);
      await db.query(`create table if not exists gemas(   -- 16 dic 2026: rayas que las gemas le suman a cada barra de un taco
        jugador bigint not null references jugadores(id) on delete cascade,
        taco int not null,                -- tema del taco (39 = Láser)
        tipo text not null,               -- f fuerza, p puntería, g giro, t tiempo
        rayas int not null default 0,
        primary key (jugador, taco, tipo))`);
      await db.query(`create table if not exists gemas_bolsa(   -- 16 dic 2026: gemas sueltas (del cofre) que todavía no se han puesto a un taco
        jugador bigint not null references jugadores(id) on delete cascade,
        gema text not null,               -- f2 = Mediana de Fuerza
        n int not null default 0,
        primary key (jugador, gema))`);
      await db.query(`create table if not exists movimientos(
        id bigserial primary key,
        jugador bigint not null references jugadores(id) on delete cascade,
        cantidad bigint not null,         -- + entra, − sale
        motivo text not null,
        saldo bigint not null,
        creado timestamptz not null default now())`);
      await db.query(`create table if not exists apuestas(
        id bigserial primary key,
        jugador bigint not null references jugadores(id) on delete cascade,
        monto bigint not null,
        estado text not null default 'abierta',   -- abierta, ganada, perdida
        creado timestamptz not null default now())`);
      // código de 4 dígitos de cada jugador (para buscarlo y agregarlo de amigo) y la lista de amigos
      await db.query('alter table jugadores add column if not exists codigo int unique');
      await db.query('alter table jugadores add column if not exists vg jsonb');   // 19 dic 2026: el cuaderno de la vigilancia contra trampas (vigilancia.js)
      await db.query(`create table if not exists amigos(
        jugador bigint not null references jugadores(id) on delete cascade,
        amigo bigint not null references jugadores(id) on delete cascade,
        creado timestamptz not null default now(),
        primary key (jugador, amigo))`);
      // 11 dic 2026: cosas por tiempo (premios de 10 días): vence = cuándo se acaba; null = para siempre
      await db.query('alter table cosas add column if not exists vence timestamptz');
      // 11 dic 2026: evento «Invita y gana». Cada persona que entra por el enlace de un jugador (…/?r=CÓDIGO) cuenta una vez:
      // un celular (huella al azar que guarda el celular) y una conexión (ip, guardada solo como huella) por cada jugador.
      await db.query(`create table if not exists invitaciones(
        id bigserial primary key,
        jugador bigint not null references jugadores(id) on delete cascade,
        huella text not null,
        ip text not null,
        creado timestamptz not null default now(),
        unique(jugador, huella))`);
      // 12 dic 2026: clanes de verdad. Un jugador está en un solo clan; el líder y los administradores aceptan las solicitudes.
      await db.query(`create table if not exists clanes(
        id bigserial primary key,
        nombre text not null,
        tag text not null,
        prov text not null default '',
        lema text not null default '',
        col jsonb not null default '[0,1]'::jsonb,
        aura text not null default '',
        fondo bytea,                      -- imagen de fondo del clan (JPG, 1600 × 480)
        fondo_v int not null default 0,   -- sube cada vez que se cambia el fondo (para que los celulares bajen el nuevo)
        creado timestamptz not null default now())`);
      await db.query('create unique index if not exists clanes_nombre on clanes (lower(nombre))');
      await db.query('alter table clanes add column if not exists trofeos int not null default 0');
      await db.query('alter table clanes add column if not exists fondo_color int not null default 0');   // 21 dic 2026: color del fondo con bolas (0 a 9)   // 19 dic 2026: cruces ganados en el Torneo de Clanes
      await db.query(`create table if not exists clan_miembros(
        jugador bigint primary key references jugadores(id) on delete cascade,
        clan bigint not null references clanes(id) on delete cascade,
        rol text not null default 'miembro',   -- lider, admin, miembro
        desde timestamptz not null default now())`);
      await db.query(`create table if not exists clan_solicitudes(
        jugador bigint primary key references jugadores(id) on delete cascade,   -- una solicitud a la vez
        clan bigint not null references clanes(id) on delete cascade,
        creado timestamptz not null default now())`);
      // 19 dic 2026: visitas (cuántas personas entran a la página y al juego; una por celular por día y lugar)
      await db.query(`create table if not exists visitas(dia date not null, quien text not null, lugar text not null, primary key (dia, quien, lugar))`);
      // 19 dic 2026: invitar amigos al clan (cualquiera del clan invita a un amigo suyo; el amigo entra con un toque)
      await db.query(`create table if not exists clan_invitaciones(
        jugador bigint not null references jugadores(id) on delete cascade,
        clan bigint not null references clanes(id) on delete cascade,
        por bigint references jugadores(id) on delete set null,
        creado timestamptz not null default now(),
        primary key (jugador, clan))`);
      // 21 dic 2026: el Buzón. jugador = para quién (null = mensaje del sistema para todos). tipo: 'sistema' o 'amigo'.
      await db.query(`create table if not exists buzon(
        id bigserial primary key,
        jugador bigint references jugadores(id) on delete cascade,
        tipo text not null,
        titulo text not null default '',
        texto text not null default '',
        datos jsonb,
        creado timestamptz not null default now())`);
      await db.query('create index if not exists buzon_jugador on buzon(jugador, creado desc)');
      await db.query(`create unique index if not exists buzon_bienvenida on buzon(jugador) where tipo='bienvenida'`);   // una sola bienvenida por jugador
      await db.query('alter table jugadores add column if not exists buzon_visto timestamptz');   // hasta cuándo ya vio el buzón (el punto rojo)
      // 21 dic 2026: la amistad es una solicitud que el otro acepta (se queda 30 días en su Buzón y en Amigos)
      await db.query(`create table if not exists amigo_solicitudes(
        de bigint not null references jugadores(id) on delete cascade,
        para bigint not null references jugadores(id) on delete cascade,
        creado timestamptz not null default now(),
        primary key (de, para))`);
      for (const r of (await db.query('select id from jugadores where codigo is null')).rows) await darCodigo(db, r.id);
      dbOk = true;
      console.log('Base de datos lista');
      return;
    } catch (e) {
      console.log('Esperando la base de datos…', e.message);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}

/* ---------- entrar con Google: se revisa la firma del pase que da Google ---------- */
let llavesG = { k: {}, hasta: 0 };
async function llaveGoogle(kid) {
  if (!llavesG.k[kid] || Date.now() > llavesG.hasta) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    const j = await r.json();
    llavesG = { k: Object.fromEntries(j.keys.map(k => [k.kid, k])), hasta: Date.now() + 3600e3 };
  }
  const jwk = llavesG.k[kid];
  if (!jwk) throw new Error('llave de Google desconocida');
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
}
const b64 = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
async function verificarGoogle(cred) {
  if (!GOOGLE_ID) throw new Error('Falta GOOGLE_CLIENT_ID en el servidor');
  const [h, p, f] = String(cred || '').split('.');
  if (!h || !p || !f) throw new Error('pase incompleto');
  const cab = JSON.parse(b64(h)), dat = JSON.parse(b64(p));
  if (cab.alg !== 'RS256') throw new Error('pase raro');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), await llaveGoogle(cab.kid), b64(f));
  if (!ok) throw new Error('firma falsa');
  if (dat.aud !== GOOGLE_ID) throw new Error('el pase no es para este juego');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(dat.iss)) throw new Error('el pase no es de Google');
  if (dat.exp * 1000 < Date.now()) throw new Error('el pase ya venció');
  return dat;   // sub, name, picture, email
}

/* ---------- Google Play: revisar compras con la cuenta de servicio (13 dic 2026) ----------
   El archivo de la cuenta de servicio (JSON de Google Cloud) vive SOLO en el servidor, nunca en GitHub:
   PLAY_CUENTA=/app/secreto/play.json en el .env. Sin él, las compras con dinero dicen que todavía no están activas. */
const PLAY_APP = process.env.PLAY_APP || 'com.billarrd.app';
let playTok = { t: null, hasta: 0 };
async function playToken() {
  if (playTok.t && Date.now() < playTok.hasta) return playTok.t;
  let cta;
  try { cta = JSON.parse(require('fs').readFileSync(process.env.PLAY_CUENTA || '', 'utf8')); }
  catch (_) { throw Object.assign(new Error('Las compras con dinero todavía no están activas'), { codigo: 503 }); }
  const ahora = Math.floor(Date.now() / 1000), u = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const cuerpo = u({ alg: 'RS256', typ: 'JWT' }) + '.' + u({ iss: cta.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600 });
  const firma = crypto.sign('RSA-SHA256', Buffer.from(cuerpo), cta.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + cuerpo + '.' + firma });
  const d = await r.json();
  if (!d.access_token) throw Object.assign(new Error('Google no dejó revisar la compra'), { codigo: 502 });
  playTok = { t: d.access_token, hasta: Date.now() + (d.expires_in - 120) * 1000 };
  return playTok.t;
}
const playUrl = (producto, recibo) => `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PLAY_APP}/purchases/products/${encodeURIComponent(producto)}/tokens/${encodeURIComponent(recibo)}`;
async function playCompra(producto, recibo) {
  const r = await fetch(playUrl(producto, recibo), { headers: { authorization: 'Bearer ' + await playToken() } });
  if (r.status === 400 || r.status === 404 || r.status === 410) throw Object.assign(new Error('Google no reconoce esa compra'), { codigo: 400 });
  if (!r.ok) throw Object.assign(new Error('No se pudo revisar la compra con Google'), { codigo: 502 });
  return r.json();
}
async function playConfirmar(producto, recibo) {
  const r = await fetch(playUrl(producto, recibo) + ':acknowledge', { method: 'POST', headers: { authorization: 'Bearer ' + await playToken(), 'content-type': 'application/json' }, body: '{}' });
  if (!r.ok && r.status !== 400) throw new Error('acknowledge ' + r.status);
}

// 19 dic 2026: el Cofre Misterioso se compra en Google Play y se puede comprar muchas veces: hay que «consumir» la compra
async function playConsumir(producto, recibo) {
  const r = await fetch(playUrl(producto, recibo) + ':consume', { method: 'POST', headers: { authorization: 'Bearer ' + await playToken(), 'content-type': 'application/json' }, body: '{}' });
  if (!r.ok && r.status !== 400) throw new Error('consume ' + r.status);
}
const COFRE_PLAY = 'cofre_misterioso', COFRE_USD = 499;   // US$4.99 (decisión del dueño)
// escoge y entrega un premio del cofre: lo exclusivo (mesa, taco, marco) que ya tiene no le vuelve a salir; si ya lo tiene todo, gemas
async function darCofre(cx, jid) {
  const tiene = new Set((await cx.query('select objeto from cosas where jugador=$1 and (vence is null or vence>now())', [jid])).rows.map(x => x.objeto));
  const lista = COFRE_DENTRO.filter(x => x.startsWith('gema:') || !tiene.has(x));
  const premio = lista[crypto.randomInt(lista.length)];
  if (premio.startsWith('gema:')) await cx.query(`insert into gemas_bolsa(jugador,gema,n) values($1,$2,1) on conflict (jugador,gema) do update set n=gemas_bolsa.n+1`, [jid, premio.slice(5)]);
  else await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict (jugador,objeto) do update set vence=null', [jid, premio]);
  return premio;
}

/* ---------- código de 4 dígitos (1000 a 9999), distinto para cada jugador ---------- */
async function darCodigo(cx, id) {
  for (let i = 0; i < 200; i++) {
    const c = 1000 + crypto.randomInt(9000);
    try { const r = await cx.query('update jugadores set codigo=$2 where id=$1 and codigo is null and not exists (select 1 from jugadores where codigo=$2) returning codigo', [id, c]); if (r.rowCount) return c; }
    catch (_) { /* choque con otro al mismo tiempo: se prueba otro número */ }
  }
  throw new Error('Se acabaron los códigos de 4 dígitos');
}

/* ---------- ayudas ---------- */
const huella = t => crypto.createHash('sha256').update(t).digest('hex');
const limpioNombre = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);
function enviar(res, codigo, obj) {
  res.writeHead(codigo, {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, OPTIONS'
  });
  res.end(JSON.stringify(obj));
}
function leerCuerpo(req, max = 64 * 1024) {
  return new Promise((ok, mal) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > max) { mal(new Error('demasiado grande')); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { mal(new Error('datos dañados')); } });
  });
}
async function quienEs(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const r = await db.query(`select j.* from sesiones s join jugadores j on j.id=s.jugador
    where s.llave=$1 and s.creado > now() - interval '60 days'`, [huella(t)]);
  return r.rows[0] || null;
}
// premios de «Invita y gana»: al llegar a los amigos de una casilla, la cosa de premio pasa a ser suya (se da una sola vez)
// Recoger el premio de una casilla de «Invita y gana» (11 dic 2026). Se da una sola vez: se anota «premio_inv:N» en
// cosas y solo si se pudo anotar se da el premio. Los de tiempo («tiempo:taco:24:10») vencen 10 días DESPUÉS DE
// RECOGERLOS; si ya lo tenía para siempre (comprado) no se toca. Los permanentes quedan para siempre (aunque antes
// los hubiera tenido por tiempo). Devuelve { premio, monedas (saldo) , vence }.
async function recogerPremio(id, i) {
  const obj = PREMIOS_INV[i];
  if (!obj) throw Object.assign(new Error('Esa casilla no tiene premio'), { codigo: 400 });
  if (await contarInvitados(id) < META_INV[i]) throw Object.assign(new Error('Todavía no llegas a esa casilla'), { codigo: 400 });
  return enTransaccion(async cx => {
    const r = await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict do nothing', [id, 'premio_inv:' + i]);
    if (!r.rowCount) throw Object.assign(new Error('Ya recogiste ese premio'), { codigo: 400 });
    const out = { premio: obj, monedas: null, vence: null };
    if (obj.startsWith('monedas:')) {
      out.monedas = await mover(cx, id, Number(obj.split(':')[1]), 'premio invita y gana ' + (Number(i) + 1));
    } else if (obj.startsWith('tiempo:')) {
      const [, tipo, val, dias] = obj.split(':'), cosa = tipo + ':' + val;
      const v = await cx.query(`insert into cosas(jugador,objeto,precio,vence) values($1,$2,0,now()+($3||' days')::interval)
        on conflict (jugador,objeto) do update set vence=excluded.vence where cosas.vence is not null returning vence`, [id, cosa, String(Number(dias))]);
      out.cosa = cosa; out.vence = v.rows[0] && v.rows[0].vence ? new Date(v.rows[0].vence).getTime() : null;
    } else {
      await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict (jugador,objeto) do update set vence=null', [id, obj]);
      out.cosa = obj;
    }
    return out;
  });
}
async function bolsaDe(id) { const r = await db.query('select gema, n from gemas_bolsa where jugador=$1 and n>0', [id]); const o = {}; for (const x of r.rows) o[x.gema] = x.n; return o; }
async function contarInvitados(id) { return (await db.query('select count(*)::int n from invitaciones where jugador=$1', [id])).rows[0].n; }
async function yoDe(j) {
  const inv = await contarInvitados(j.id);
  const c = await db.query('select objeto, vence from cosas where jugador=$1 and (vence is null or vence>now())', [j.id]);
  const vence = {}; for (const x of c.rows) if (x.vence) vence[x.objeto] = new Date(x.vence).getTime();
  const dueno = esDueno(j);
  const gm = await db.query('select taco, tipo, rayas from gemas where jugador=$1', [j.id]);
  const gemas = {}; for (const x of gm.rows) (gemas[x.taco] = gemas[x.taco] || {})[x.tipo] = x.rayas;
  return {
    gemas, bolsa: await bolsaDe(j.id),
    id: j.id, nombre: j.nombre, foto: j.foto, codigo: j.codigo, monedas: Number(j.monedas), dueno, invitados: inv,
    cosas: dueno ? [...new Set([...c.rows.map(x => x.objeto), ...TODO()])] : c.rows.map(x => x.objeto), mesa: j.mesa, taco: j.taco, marco: j.marco, progreso: j.progreso, vence,
    recogidos: c.rows.filter(x => x.objeto.startsWith('premio_inv:')).map(x => Number(x.objeto.split(':')[1]))
  };
}
// mueve monedas dentro de una transacción y lo anota en el cuaderno (movimientos)
async function mover(cx, jugador, cantidad, motivo) {
  const r = await cx.query('update jugadores set monedas=monedas+$2 where id=$1 returning monedas', [jugador, cantidad]);
  const saldo = Number(r.rows[0].monedas);
  await cx.query('insert into movimientos(jugador,cantidad,motivo,saldo) values($1,$2,$3,$4)', [jugador, cantidad, motivo, saldo]);
  return saldo;
}
async function enTransaccion(fn) {
  const cx = await db.connect();
  try { await cx.query('begin'); const r = await fn(cx); await cx.query('commit'); return r; }
  catch (e) { await cx.query('rollback').catch(() => {}); throw e; }
  finally { cx.release(); }
}

/* ---------- clanes de verdad (12 dic 2026) ----------
   Cada jugador está en un solo clan. El que lo crea es el líder; el líder nombra administradores.
   Para entrar se manda una solicitud (una a la vez) y la acepta el líder o un administrador.
   Lo que se manda de un clan: { id, n, tag, prov, lema, col, aura, m (miembros), copas (partidas ganadas de sus miembros), fondo (versión) } */
const MAX_CLAN = 50;
const mal = (t, c = 400) => Object.assign(new Error(t), { codigo: c });
const qs = req => new URL(req.url, 'http://x').searchParams;
function ganadas(p) { const S = leer(p || {}, 'billar_stats') || {}; return Math.round(S.w || S.ganadas || 0); }
async function clanDelDueno(id) {   // 21 dic 2026: ¿el clan tiene entre sus miembros una cuenta del dueño?
  const m = (await db.query('select j.correo from clan_miembros m join jugadores j on j.id=m.jugador where m.clan=$1', [id])).rows;
  return m.some(x => x.correo && DUENOS.has(String(x.correo).toLowerCase()));
}
async function clanPub(id) {
  const c = (await db.query('select id, nombre, tag, prov, lema, col, aura, fondo_v, fondo_color, trofeos from clanes where id=$1', [id])).rows[0];
  if (!c) return null;
  const m = (await db.query('select j.progreso, j.correo from clan_miembros m join jugadores j on j.id=m.jugador where m.clan=$1', [id])).rows;
  const delDueno = m.some(x => x.correo && DUENOS.has(String(x.correo).toLowerCase()));
  // 21 dic 2026 (regla del dueño): mientras no haya revisión de imágenes, solo el clan del dueño muestra su imagen de fondo;
  // los demás llevan el fondo con bolas del color que escojan (fcol)
  return { id: Number(c.id), n: c.nombre, tag: c.tag, prov: c.prov, lema: c.lema, col: c.col, aura: c.aura, fondo: delDueno ? c.fondo_v : 0, fcol: Number(c.fondo_color) || 0, m: m.length, copas: m.reduce((a, x) => a + ganadas(x.progreso), 0),
    trofeos: Number(c.trofeos) || 0, todo: delDueno };   // todo = el clan del dueño: todas las alas y los relámpagos
}
async function miembro(jid) { return (await db.query('select clan, rol from clan_miembros where jugador=$1', [jid])).rows[0] || null; }
// el clan con sus jugadores (y, si el que pregunta es líder o administrador, las solicitudes)
async function clanDetalle(id, j) {
  const c = await clanPub(id); if (!c) return null;
  const ms = (await db.query(`select j.id, j.nombre, j.foto, j.marco, j.progreso, m.rol from clan_miembros m join jugadores j on j.id=m.jugador
    where m.clan=$1 order by case m.rol when 'lider' then 0 when 'admin' then 1 else 2 end, m.desde`, [id])).rows;
  c.miembros = ms.map(x => ({ ...pubRango(x), rol: x.rol, enLinea: enLinea(x.id), yo: !!j && Number(x.id) === Number(j.id) }));
  const yoM = j ? ms.find(x => Number(x.id) === Number(j.id)) : null;
  c.miRol = yoM ? yoM.rol : '';
  if (yoM && yoM.rol !== 'miembro') {
    const ss = (await db.query(`select j.id, j.nombre, j.foto, j.marco, j.progreso from clan_solicitudes s join jugadores j on j.id=s.jugador
      where s.clan=$1 order by s.creado`, [id])).rows;
    c.sols = ss.map(x => ({ ...pubRango(x), enLinea: enLinea(x.id) }));
  }
  if (j && !yoM) {
    const s = (await db.query('select clan from clan_solicitudes where jugador=$1', [j.id])).rows[0];
    c.miSol = !!(s && Number(s.clan) === Number(id));
  }
  return c;
}
// avisar a todos los del clan (o solo a los que aceptan solicitudes)
async function avisarClan(clan, msg, soloJefes) {
  const r = await db.query(`select jugador from clan_miembros where clan=$1 ${soloJefes ? "and rol<>'miembro'" : ''}`, [clan]);
  for (const x of r.rows) avisar(x.jugador, msg);
}
function datosEscudo(b) {
  const tag = String(b.tag || '').toUpperCase().replace(/[^0-9A-ZÑ]/g, '').slice(0, 4);
  const col = (Array.isArray(b.col) ? b.col : []).slice(0, 5).map(x => Math.max(-1, Math.min(9, Math.round(+x || 0))));
  // 19 dic 2026: el aura puede ser alas + relámpagos («plata+rayo»)
  let [base, extra] = String(b.aura || '').split('+');
  if (base === 'oro') base = 'fuego';
  base = ['', 'plata', 'platino', 'diamante', 'fuego', 'rayo'].includes(base) ? base : '';
  const aura = base && extra === 'rayo' && base !== 'rayo' ? base + '+rayo' : base;
  return { tag, col: JSON.stringify(col.length >= 2 ? col : [0, 1]), aura };
}
// 19 dic 2026 (reglas del dueño): las alas se ganan con trofeos del Torneo de Clanes (1 trofeo por cada cruce ganado):
// plateadas 10, moradas 20, azules 30, de fuego 40. Los relámpagos, solo el clan del dueño. El clan del dueño tiene todo abierto.
const ALAS_TROFEOS = { plata: 10, diamante: 20, platino: 30, fuego: 40 };
function auraPermitida(aura, trofeos, todo) {
  if (!aura || todo) return;
  const [base, extra] = aura.split('+');
  if (base === 'rayo' || extra === 'rayo') throw mal('Los relámpagos todavía no están abiertos.');
  const t = ALAS_TROFEOS[base];
  if (t && trofeos < t) throw mal(`Esas alas se abren con ${t} trofeos del Torneo de Clanes. Tu clan tiene ${trofeos}.`);
}
// el clan de varias personas a la vez (para su perfil): id de jugador → { id, n, tag, col, aura, lema, prov, m }
async function clanesDe(ids) {
  const out = {}; if (!ids.length) return out;
  const r = await db.query(`select m.jugador, c.id, c.nombre, c.tag, c.col, c.aura, c.lema, c.prov,
    (select count(*)::int from clan_miembros x where x.clan=c.id) n from clan_miembros m join clanes c on c.id=m.clan where m.jugador = any($1::bigint[])`, [ids.map(Number)]);
  for (const x of r.rows) out[Number(x.jugador)] = { id: Number(x.id), n: x.nombre, tag: x.tag, col: x.col, aura: x.aura, lema: x.lema, prov: x.prov, m: x.n };
  return out;
}
const conClan = async lista => { const cs = await clanesDe(lista.map(x => x.id)); for (const x of lista) if (cs[Number(x.id)]) x.clan = cs[Number(x.id)]; return lista; };
const RUTAS_CLAN = {
  'GET /api/clanes': async req => {   // buscar clanes (por nombre, siglas o provincia); los más grandes primero
    const q = String(qs(req).get('q') || '').trim().toLowerCase().slice(0, 30);
    const r = await db.query(`select c.id from clanes c left join clan_miembros m on m.clan=c.id
      where $1='' or lower(c.nombre) like '%'||$1||'%' or lower(c.tag) like '%'||$1||'%' or lower(c.prov) like '%'||$1||'%'
      group by c.id order by c.trofeos desc, count(m.jugador) desc, c.id limit 60`, [q]);   // 19 dic 2026: los de más trofeos primero
    const lista = []; for (const x of r.rows) { const c = await clanPub(x.id); if (c) lista.push(c); }
    return { clanes: lista };
  },
  'GET /api/clan': async req => {     // ver un clan por dentro (libre; si viene el pase, se sabe si eres de él)
    const c = await clanDetalle(Number(qs(req).get('id')), await quienEs(req).catch(() => null));
    if (!c) throw mal('Ese clan ya no existe', 404);
    return { clan: c };
  },
  'GET /api/miclan': async (req, b, j) => {
    const m = await miembro(j.id);
    const s = (await db.query('select clan from clan_solicitudes where jugador=$1', [j.id])).rows[0];
    // 19 dic 2026: si no tiene clan, las invitaciones que le hicieron sus amigos
    const inv = m ? [] : (await db.query(`select i.clan, c.nombre, c.tag, c.col, c.aura, p.nombre por, (select count(*)::int from clan_miembros x where x.clan=c.id) n
      from clan_invitaciones i join clanes c on c.id=i.clan left join jugadores p on p.id=i.por where i.jugador=$1 order by i.creado desc limit 10`, [j.id])).rows
      .map(x => ({ id: Number(x.clan), n: x.nombre, tag: x.tag, col: x.col, aura: x.aura, por: x.por || '', m: x.n }));
    return { clan: m ? await clanDetalle(m.clan, j) : null, sol: s ? Number(s.clan) : null, inv };
  },
  // 19 dic 2026: invitar al clan (cualquiera del clan). 21 dic 2026: a cualquier jugador (desde su perfil), no solo amigos;
  // hasta 30 invitaciones por día por persona para que nadie llene buzones.
  'POST /api/clan/invitar': async (req, b, j) => {
    const m = await miembro(j.id); if (!m) throw mal('No estás en un clan');
    const otro = Number(b.jugador);
    if (!otro || otro === Number(j.id)) throw mal('No puedes invitarte a ti');
    if (!(await db.query('select 1 from jugadores where id=$1', [otro])).rowCount) throw mal('Ese jugador ya no existe', 404);
    if (await miembro(otro)) throw mal('Esa persona ya está en un clan');
    const hoy = (await db.query(`select count(*)::int n from clan_invitaciones where por=$1 and creado > now() - interval '1 day'`, [j.id])).rows[0].n;
    if (hoy >= 30) throw mal('Ya invitaste a 30 personas hoy. Mañana puedes invitar más.');
    const c = await clanPub(m.clan);
    if (c.m >= MAX_CLAN) throw mal('Tu clan está lleno (' + MAX_CLAN + ')');
    await db.query(`insert into clan_invitaciones(jugador,clan,por) values($1,$2,$3) on conflict (jugador,clan) do update set por=excluded.por, creado=now()`, [otro, m.clan, j.id]);
    avisar(otro, { t: 'clan-invita', clan: { id: Number(m.clan), n: c.n, tag: c.tag }, por: j.nombre });
    return { ok: true };
  },
  // 19 dic 2026: aceptar o rechazar una invitación (aceptar = entrar al clan directo, sin esperar al líder)
  'POST /api/clan/invitacion': async (req, b, j) => {
    const id = Number(b.clan);
    const i = (await db.query('select 1 from clan_invitaciones where jugador=$1 and clan=$2', [j.id, id])).rows[0];
    if (!i) throw mal('Esa invitación ya no está');
    if (!b.acepta) { await db.query('delete from clan_invitaciones where jugador=$1 and clan=$2', [j.id, id]); return { ok: true }; }
    if (await miembro(j.id)) throw mal('Ya estás en un clan. Sal de tu clan para entrar a otro.');
    const c = await clanPub(id); if (!c) { await db.query('delete from clan_invitaciones where clan=$1', [id]); throw mal('Ese clan ya no existe', 404); }
    if (c.m >= MAX_CLAN) throw mal('Ese clan está lleno');
    await enTransaccion(async cx => {
      const r = await cx.query(`insert into clan_miembros(jugador,clan,rol) values($1,$2,'miembro') on conflict do nothing`, [j.id, id]);
      if (!r.rowCount) throw mal('Ya estás en un clan');
      await cx.query('delete from clan_invitaciones where jugador=$1', [j.id]);
      await cx.query('delete from clan_solicitudes where jugador=$1', [j.id]);
    });
    avisarClan(id, { t: 'clan-cambio' });
    return { clan: await clanDetalle(id, j) };
  },
  'POST /api/clan/crear': async (req, b, j) => {
    const n = String(b.n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 22);
    const e = datosEscudo(b);
    if (n.length < 3) throw mal('Ponle un nombre de 3 letras o más');
    if (e.tag.length < 2) throw mal('Ponle siglas de 2 a 4 letras');
    if (await miembro(j.id)) throw mal('Ya estás en un clan');
    const id = await enTransaccion(async cx => {
      let c;
      auraPermitida(e.aura, 0, esDueno(j));
      try { c = (await cx.query('insert into clanes(nombre,tag,prov,lema,col,aura) values($1,$2,$3,$4,$5,$6) returning id',
        [n, e.tag, String(b.prov || '').slice(0, 40), String(b.lema || '').slice(0, 60), e.col, e.aura])).rows[0]; }
      catch (x) { if (x.code === '23505') throw mal('Ya hay un clan con ese nombre'); throw x; }
      await cx.query(`insert into clan_miembros(jugador,clan,rol) values($1,$2,'lider')`, [j.id, c.id]);
      await cx.query('delete from clan_solicitudes where jugador=$1', [j.id]);
      return c.id;
    });
    return { clan: await clanDetalle(id, j) };
  },
  'POST /api/clan/editar': async (req, b, j) => {   // escudo (siglas, colores, efecto) y lema: solo el líder
    const m = await miembro(j.id); if (!m || m.rol !== 'lider') throw mal('Solo el líder puede cambiar el escudo', 403);
    const e = datosEscudo(b); if (e.tag.length < 2) throw mal('Ponle siglas de 2 a 4 letras');
    { const cp = await clanPub(m.clan); auraPermitida(e.aura, cp ? cp.trofeos : 0, esDueno(j) || (cp && cp.todo)); }
    await db.query('update clanes set tag=$2, col=$3, aura=$4, lema=coalesce($5,lema) where id=$1', [m.clan, e.tag, e.col, e.aura, b.lema == null ? null : String(b.lema).slice(0, 60)]);
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { clan: await clanDetalle(m.clan, j) };
  },
  'POST /api/clan/fondo': async (req, b, j) => {   // poner o quitar la imagen de fondo: solo el líder
    // 21 dic 2026: el color del fondo con bolas (líder o administradores)
    if (b.color !== undefined) {
      const m = await miembro(j.id); if (!m || (m.rol !== 'lider' && m.rol !== 'admin')) throw mal('Solo el líder y los administradores pueden cambiar el color', 403);
      const n = Math.max(0, Math.min(9, Math.round(Number(b.color) || 0)));
      await db.query('update clanes set fondo_color=$2 where id=$1', [m.clan, n]);
      avisarClan(m.clan, { t: 'clan-cambio' });
      return { clan: await clanDetalle(m.clan, j) };
    }
    const m = await miembro(j.id); if (!m || m.rol !== 'lider') throw mal('Solo el líder puede cambiar el fondo', 403);
    let img = null;
    if (b.img) {
      // 21 dic 2026 (regla del dueño): hasta que haya revisión automática de imágenes, solo el clan del dueño puede subir imagen
      if (!(await clanDelDueno(m.clan))) throw mal('Por ahora los fondos con imagen están apagados. Escoge un color para tu fondo.', 403);
      const t = String(b.img); if (!t.startsWith('data:image/jpeg;base64,')) throw mal('La imagen tiene que ser JPG');
      img = Buffer.from(t.slice(23), 'base64'); if (img.length > 900 * 1024) throw mal('La imagen pesa mucho');
    }
    await db.query('update clanes set fondo=$2, fondo_v=fondo_v+1 where id=$1', [m.clan, img]);
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { clan: await clanDetalle(m.clan, j) };
  },
  'POST /api/clan/solicitar': async (req, b, j) => {
    const id = Number(b.id);
    if (await miembro(j.id)) throw mal('Ya estás en un clan. Sal de tu clan para pedir entrar a otro.');
    const c = await clanPub(id); if (!c) throw mal('Ese clan ya no existe', 404);
    if (c.m >= MAX_CLAN) throw mal('Ese clan está lleno');
    await db.query('insert into clan_solicitudes(jugador,clan) values($1,$2) on conflict (jugador) do update set clan=excluded.clan, creado=now()', [j.id, id]);
    avisarClan(id, { t: 'clan-sol', nombre: j.nombre, clan: c.n }, true);
    return { ok: true };
  },
  'POST /api/clan/cancelar': async (req, b, j) => {
    const s = (await db.query('delete from clan_solicitudes where jugador=$1 returning clan', [j.id])).rows[0];
    if (s) avisarClan(s.clan, { t: 'clan-cambio' }, true);
    return { ok: true };
  },
  'POST /api/clan/responder': async (req, b, j) => {   // el líder o un administrador acepta o rechaza
    const m = await miembro(j.id); if (!m || m.rol === 'miembro') throw mal('Solo el líder y los administradores aceptan solicitudes', 403);
    const otro = Number(b.jugador);
    const s = (await db.query('select clan from clan_solicitudes where jugador=$1 and clan=$2', [otro, m.clan])).rows[0];
    if (!s) throw mal('Esa solicitud ya no está');
    const c = await clanPub(m.clan);
    if (!b.acepta) {
      await db.query('delete from clan_solicitudes where jugador=$1', [otro]);
      avisar(otro, { t: 'clan-rechazado', clan: c.n });
    } else {
      if (c.m >= MAX_CLAN) throw mal('Tu clan está lleno (' + MAX_CLAN + ')');
      await enTransaccion(async cx => {
        await cx.query('delete from clan_solicitudes where jugador=$1', [otro]);
        const r = await cx.query(`insert into clan_miembros(jugador,clan,rol) values($1,$2,'miembro') on conflict do nothing`, [otro, m.clan]);
        if (!r.rowCount) throw mal('Esa persona ya entró a otro clan');
      });
      avisar(otro, { t: 'clan-aceptado', clan: c.n });
    }
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { clan: await clanDetalle(m.clan, j) };
  },
  'POST /api/clan/rol': async (req, b, j) => {   // el líder hace o quita administradores
    const m = await miembro(j.id); if (!m || m.rol !== 'lider') throw mal('Solo el líder nombra administradores', 403);
    const otro = Number(b.jugador); if (otro === Number(j.id)) throw mal('Tú eres el líder');
    const r = await db.query(`update clan_miembros set rol=$3 where jugador=$1 and clan=$2 and rol<>'lider'`, [otro, m.clan, b.admin ? 'admin' : 'miembro']);
    if (!r.rowCount) throw mal('Esa persona ya no está en tu clan');
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { clan: await clanDetalle(m.clan, j) };
  },
  'POST /api/clan/sacar': async (req, b, j) => {   // el líder saca a cualquiera; un administrador, solo a los miembros
    const m = await miembro(j.id); if (!m || m.rol === 'miembro') throw mal('No puedes sacar a nadie', 403);
    const otro = Number(b.jugador), o = await miembro(otro);
    if (!o || Number(o.clan) !== Number(m.clan) || otro === Number(j.id)) throw mal('Esa persona ya no está en tu clan');
    if (o.rol === 'lider' || (m.rol === 'admin' && o.rol !== 'miembro')) throw mal('No puedes sacar a esa persona', 403);
    await db.query('delete from clan_miembros where jugador=$1', [otro]);
    const c = await clanPub(m.clan);
    avisar(otro, { t: 'clan-sacado', clan: c.n });
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { clan: await clanDetalle(m.clan, j) };
  },
  'POST /api/clan/salir': async (req, b, j) => {   // si sale el líder, pasa a ser líder un administrador (o el más viejo); si no queda nadie, el clan se borra
    const m = await miembro(j.id); if (!m) return { ok: true };
    let nuevo = null;
    await enTransaccion(async cx => {
      await cx.query('delete from clan_miembros where jugador=$1', [j.id]);
      if (m.rol === 'lider') {
        const s = (await cx.query(`select m.jugador, j.nombre from clan_miembros m join jugadores j on j.id=m.jugador where m.clan=$1
          order by case m.rol when 'admin' then 0 else 1 end, m.desde limit 1`, [m.clan])).rows[0];
        if (s) { await cx.query(`update clan_miembros set rol='lider' where jugador=$1`, [s.jugador]); nuevo = s.nombre; }
        else await cx.query('delete from clanes where id=$1', [m.clan]);
      }
    });
    avisarClan(m.clan, { t: 'clan-cambio' });
    return { ok: true, nuevoLider: nuevo };
  }
};

/* ---------- cada pedido ---------- */
const URL_PUBLICA = process.env.URL_PUBLICA || 'https://billarapi.guaninstudio.com';   // 23 dic 2026: para la dirección de las fotos de galería
const FOTO_CAMBIOS = new Map();
const RUTAS = {
  'GET /salud': async () => {
    let registrados = null;
    try { registrados = (await db.query('select count(*)::int n from jugadores')).rows[0].n; dbOk = true; } catch (e) { dbOk = false; }
    return { ok: true, juego: 'Billar RD', conectados: wss.clients.size, baseDeDatos: dbOk ? 'bien' : 'sin conexión',
      jugadoresRegistrados: registrados, googleListo: !!GOOGLE_ID, hora: new Date().toISOString() };
  },
  'GET /api/config': async () => ({ googleClientId: GOOGLE_ID || null }),
  // 19 dic 2026: una visita (la página o el juego). «quien» es un número al azar guardado en el celular: cuenta una vez por día y lugar
  'POST /api/visita': async (req, b) => {
    const quien = String(b.quien || ''), lugar = ['pagina', 'juego', 'prueba'].includes(b.lugar) ? b.lugar : '';
    if (!/^[a-z0-9]{8,40}$/i.test(quien) || !lugar) return { ok: false };
    await db.query(`insert into visitas(dia, quien, lugar) values ((now() at time zone 'America/Santo_Domingo')::date, $1, $2) on conflict do nothing`, [quien, lugar]);
    return { ok: true };
  },
  // 19 dic 2026: el panel del dueño (se abre tocando 5 veces el ícono de la página). La clave vive solo en el .env del servidor (ADMIN_CLAVE).
  // 5 claves malas seguidas desde el mismo internet = 15 minutos sin poder probar.
  'POST /api/admin': async (req, b) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const f = ADMIN_FALLOS.get(ip);
    if (f && f.n >= 5 && Date.now() - f.t < 15 * 60e3) throw Object.assign(new Error('Muchos intentos. Espera 15 minutos.'), { codigo: 429 });
    const clave = process.env.ADMIN_CLAVE || '';
    if (clave.length < 6) throw Object.assign(new Error('Todavía no hay clave puesta en el servidor (ADMIN_CLAVE en el .env)'), { codigo: 503 });
    const a = Buffer.from(String(b.clave || '')), c = Buffer.from(clave);
    if (a.length !== c.length || !require('crypto').timingSafeEqual(a, c)) {
      ADMIN_FALLOS.set(ip, { n: (f && Date.now() - f.t < 15 * 60e3 ? f.n : 0) + 1, t: Date.now() });
      throw Object.assign(new Error('Clave incorrecta'), { codigo: 403 });
    }
    ADMIN_FALLOS.delete(ip);
    // 21 dic 2026: mensajes del sistema para el Buzón de todos los jugadores
    if (b.accion === 'mensaje') {
      const titulo = String(b.titulo || '').trim().slice(0, 80), texto = String(b.texto || '').trim().slice(0, 1000);
      if (!titulo || !texto) throw mal('Pon el título y el mensaje');
      await db.query(`insert into buzon(jugador,tipo,titulo,texto) values(null,'sistema',$1,$2)`, [titulo, texto]);
      for (const id of SOCK.keys()) avisar(id, { t: 'buzon' });   // los conectados ven el punto rojo al momento
    } else if (b.accion === 'borrar-mensaje') {
      await db.query(`delete from buzon where id=$1 and jugador is null`, [Number(b.id)]);
    }
    const mensajes = (await db.query(`select id, titulo, texto, creado from buzon where jugador is null order by creado desc limit 20`)).rows.map(x => ({ ...x, id: Number(x.id) }));
    const q = async (sql) => (await db.query(sql)).rows[0];
    const hoy = `(now() at time zone 'America/Santo_Domingo')::date`;
    const v = await q(`select
      count(*) filter (where dia=${hoy} and lugar='pagina')::int pag_hoy, count(*) filter (where dia=${hoy} and lugar='juego')::int jue_hoy,
      count(distinct quien) filter (where dia=${hoy})::int per_hoy,
      count(distinct quien) filter (where dia>${hoy}-7)::int per_7, count(distinct quien) filter (where dia>${hoy}-30)::int per_30,
      count(distinct quien)::int per_todo from visitas`);
    const j = await q(`select count(*)::int total, count(*) filter (where (creado at time zone 'America/Santo_Domingo')::date=${hoy})::int nuevos_hoy,
      count(*) filter (where ultima_vez > now() - interval '1 day')::int activos_dia, count(*) filter (where ultima_vez > now() - interval '7 days')::int activos_7 from jugadores`);
    const dias = (await db.query(`select to_char(dia,'DD/MM') d, count(distinct quien)::int n from visitas where dia>${hoy}-14 group by dia order by dia`)).rows;
    return { ok: true, enLinea: SOCK.size, conectados: wss.clients.size, jugando: PARTIDAS.size * 2, buscando: COLA.size,
      visitas: v, jugadores: j, dias, mensajes, hora: new Date().toISOString() };
  },
  // evento «Invita y gana»: alguien entró por el enlace de un jugador (ruta libre, también sin cuenta)
  'POST /api/invitacion': async (req, b) => {
    const codigo = Number(b.codigo), disp = String(b.huella || '');
    if (!(codigo >= 1000 && codigo <= 9999) || !/^[a-z0-9]{12,64}$/i.test(disp)) throw Object.assign(new Error('Enlace no válido'), { codigo: 400 });
    const r = await db.query('select id from jugadores where codigo=$1', [codigo]);
    const ref = r.rows[0];
    if (!ref) return { ok: false, motivo: 'no existe' };
    const yo = await quienEs(req);
    if (yo && Number(yo.id) === Number(ref.id)) return { ok: false, motivo: 'es tu propio enlace' };
    const ip = huella(String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim() + '|billar');
    const ya = await db.query('select 1 from invitaciones where jugador=$1 and (huella=$2 or ip=$3) limit 1', [ref.id, disp, ip]);
    if (ya.rows.length) return { ok: false, motivo: 'ya contado' };
    await db.query('insert into invitaciones(jugador,huella,ip) values($1,$2,$3) on conflict do nothing', [ref.id, disp, ip]);
    const n = await contarInvitados(ref.id);
    avisar(ref.id, { t: 'invitado', n });   // si el que invitó está conectado, su barra sube al momento
    return { ok: true, contado: true };
  },
  'GET /api/invitados': async (req, b, j) => ({ n: await contarInvitados(j.id) }),
  'POST /api/recoger': async (req, b, j) => recogerPremio(j.id, Number(b.casilla)),
  'GET /api/tienda': async () => ({ catalogo: CATALOGO }),

  // entrar con Google: crea la cuenta la primera vez (500 monedas) y da un pase para el celular
  'POST /api/entrar': async (req, cuerpo) => {
    const g = await verificarGoogle(cuerpo.credencial);
    const r = await enTransaccion(async cx => {
      let j = (await cx.query(`select * from jugadores where proveedor='google' and proveedor_id=$1`, [g.sub])).rows[0];
      let nuevo = false;
      if (!j) {
        nuevo = true;
        j = (await cx.query(`insert into jugadores(nombre,proveedor,proveedor_id,foto,correo,monedas)
          values($1,'google',$2,$3,$4,0) returning *`, [limpioNombre(g.name) || 'Jugador', g.sub, g.picture || null, g.email || null])).rows[0];
        await cx.query('update jugadores set foto_google=$2 where id=$1', [j.id, g.picture || null]);
        await mover(cx, j.id, MONEDAS_INICIO, 'regalo de bienvenida');
        await darCodigo(cx, j.id);
        j = (await cx.query('select * from jugadores where id=$1', [j.id])).rows[0];
      } else {
        // 23 dic 2026: la foto de Google se guarda aparte; solo se pone como foto si el jugador no escogió una suya (galería o ícono)
        await cx.query(`update jugadores set ultima_vez=now(), foto_google=coalesce($2,foto_google),
          foto=case when foto_propia is null and coalesce(foto,'') not like 'img/%' then coalesce($2,foto) else foto end where id=$1`, [j.id, g.picture || null]);
      }
      const pase = crypto.randomBytes(32).toString('hex');
      await cx.query('insert into sesiones(llave,jugador) values($1,$2)', [huella(pase), j.id]);
      return { pase, nuevo, j };
    });
    return { pase: r.pase, nuevo: r.nuevo, yo: await yoDe(r.j) };
  },

  'GET /api/yo': async (req, c, j) => ({ yo: await yoDe(j) }),

  'POST /api/salir': async (req, c, j) => {
    const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    await db.query('delete from sesiones where llave=$1', [huella(t)]);
    return { ok: true };
  },

  // cambiar el nombre (de 2 a 18 letras)
  // 23 dic 2026 (regla del dueño: la cuenta es la misma en la web y en la app): la foto del jugador vive en la cuenta.
  // {img:'data:image/jpeg;base64,...'} foto de la galería (la ven todos) · {icono:'img/prov_x.webp'} ícono del juego · {quitar:true} vuelve la de Google.
  // jugadores.foto queda con lo que se debe ver (dirección de la foto, el ícono o la de Google) y así sale igual en todas partes.
  'POST /api/foto': async (req, c, j) => {
    const hoy = new Date().toISOString().slice(0, 10), k = j.id + '|' + hoy;
    FOTO_CAMBIOS.set(k, (FOTO_CAMBIOS.get(k) || 0) + 1);
    if (FOTO_CAMBIOS.get(k) > 30) throw Object.assign(new Error('Cambiaste la foto muchas veces hoy. Prueba mañana.'), { codigo: 429 });
    if (FOTO_CAMBIOS.size > 20000) FOTO_CAMBIOS.clear();
    if (c.quitar) {
      const r = (await db.query('update jugadores set foto_propia=null, foto=foto_google where id=$1 returning foto', [j.id])).rows[0];
      return { foto: (r && r.foto) || '' };
    }
    if (typeof c.icono === 'string') {
      if (!/^img\/[a-z0-9_]+\.webp$/.test(c.icono)) throw Object.assign(new Error('Ese ícono no existe'), { codigo: 400 });
      await db.query('update jugadores set foto_propia=null, foto=$2 where id=$1', [j.id, c.icono]);
      return { foto: c.icono };
    }
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(c.img || ''));
    if (!m) throw Object.assign(new Error('La foto no se pudo leer'), { codigo: 400 });
    const bytes = Buffer.from(m[1], 'base64');
    if (bytes.length < 200 || bytes.length > 120 * 1024 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw Object.assign(new Error('La foto no es válida'), { codigo: 400 });
    const r = (await db.query('update jugadores set foto_propia=$2, foto_v=foto_v+1 where id=$1 returning foto_v', [j.id, bytes])).rows[0];
    const url = URL_PUBLICA + '/api/foto?id=' + j.id + '&v=' + r.foto_v;
    await db.query('update jugadores set foto=$2 where id=$1', [j.id, url]);
    return { foto: url };
  },
  'POST /api/nombre': async (req, c, j) => {
    const n = limpioNombre(c.nombre);
    if (n.length < 2) throw Object.assign(new Error('El nombre debe tener al menos 2 letras'), { codigo: 400 });
    // 19 dic 2026 (regla del dueño): un nombre que ya tiene otro jugador (o un clan) no se puede usar
    const otro = await db.query('select 1 from jugadores where lower(nombre)=lower($1) and id<>$2 limit 1', [n, j.id]);
    if (otro.rowCount) throw Object.assign(new Error('Ese nombre ya lo tiene otro jugador. Escoge otro.'), { codigo: 400 });
    await db.query('update jugadores set nombre=$2 where id=$1', [j.id, n]);
    return { nombre: n };
  },

  // comprar: el servidor revisa que exista, que no la tengas y que te alcance; descuenta y te la da
  'POST /api/comprar': async (req, c, j) => {
    const obj = String(c.objeto || ''), item = CATALOGO[obj];
    if (!item) throw Object.assign(new Error('Eso no se vende en la tienda'), { codigo: 400 });
    if (esDueno(j)) return { monedas: Number(j.monedas), objeto: obj };   // el dueño ya lo tiene todo, sin pagar
    if (!item.precio) throw Object.assign(new Error('Esto se compra con dinero en la app de Android'), { codigo: 400 });   // 13 dic 2026   // el dueño ya lo tiene todo, sin pagar
    const r = await enTransaccion(async cx => {
      const yo = (await cx.query('select monedas from jugadores where id=$1 for update', [j.id])).rows[0];
      // si la tenía por tiempo (premio) y se venció, se borra para poder comprarla; si todavía le queda, ya la tiene
      await cx.query('delete from cosas where jugador=$1 and objeto=$2 and vence is not null and vence<=now()', [j.id, obj]);
      const ya = (await cx.query('select 1 from cosas where jugador=$1 and objeto=$2', [j.id, obj])).rowCount;
      if (ya) throw Object.assign(new Error('Ya lo tienes'), { codigo: 400 });
      if (Number(yo.monedas) < item.precio) throw Object.assign(new Error('No te alcanzan las monedas'), { codigo: 400 });
      await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,$3) on conflict (jugador,objeto) do update set vence=null, precio=excluded.precio', [j.id, obj, item.precio]);
      return mover(cx, j.id, -item.precio, 'compra ' + obj);
    });
    return { monedas: r, objeto: obj };
  },

  // 16 dic 2026: comprar una gema y ponérsela a un taco. Chica +1 raya, Mediana +2, Grande +3; la barra no pasa de 10.
  // El Taco Clásico no lleva gemas. Al dueño no le cobra.
  'POST /api/gema': async (req, c, j) => {
    const taco = Number(c.taco), tipo = String(c.tipo || ''), niv = GEMA_NIVEL[Number(c.nivel)];
    const base = TACO_BASE[taco];
    if (!base) throw Object.assign(new Error('Ese taco no lleva gemas'), { codigo: 400 });
    if (!GEMA_TIPOS.includes(tipo) || !niv) throw Object.assign(new Error('Gema desconocida'), { codigo: 400 });
    const b = base[GEMA_TIPOS.indexOf(tipo)];
    const r = await enTransaccion(async cx => {
      const yo = (await cx.query('select monedas from jugadores where id=$1 for update', [j.id])).rows[0];
      const ya = Number(((await cx.query('select rayas from gemas where jugador=$1 and taco=$2 and tipo=$3', [j.id, taco, tipo])).rows[0] || {}).rayas || 0);
      if (b + ya + niv.rayas > 10) throw Object.assign(new Error(b + ya >= 10 ? 'Esa barra ya está llena' : 'No cabe: a esa barra le faltan ' + (10 - b - ya) + ' rayas'), { codigo: 400 });
      if (c.bolsa) {   // 16 dic 2026: ponerse una gema de la bolsa (del cofre): no cuesta monedas
        const u = await cx.query('update gemas_bolsa set n=n-1 where jugador=$1 and gema=$2 and n>0 returning n', [j.id, tipo + Number(c.nivel)]);
        if (!u.rowCount) throw Object.assign(new Error('No tienes esa gema en la bolsa'), { codigo: 400 });
        await cx.query(`insert into gemas(jugador,taco,tipo,rayas) values($1,$2,$3,$4)
          on conflict (jugador,taco,tipo) do update set rayas=gemas.rayas+excluded.rayas`, [j.id, taco, tipo, niv.rayas]);
        return Number(yo.monedas);
      }
      const gratis = esDueno(j);
      if (!gratis && Number(yo.monedas) < niv.precio) throw Object.assign(new Error('No te alcanzan las monedas'), { codigo: 400 });
      await cx.query(`insert into gemas(jugador,taco,tipo,rayas) values($1,$2,$3,$4)
        on conflict (jugador,taco,tipo) do update set rayas=gemas.rayas+excluded.rayas`, [j.id, taco, tipo, niv.rayas]);
      return gratis ? Number(yo.monedas) : mover(cx, j.id, -niv.precio, 'gema ' + tipo + niv.rayas + ' taco:' + taco);
    });
    const gm = await db.query('select taco, tipo, rayas from gemas where jugador=$1', [j.id]);
    const gemas = {}; for (const x of gm.rows) (gemas[x.taco] = gemas[x.taco] || {})[x.tipo] = x.rayas;
    return { monedas: r, gemas, bolsa: await bolsaDe(j.id) };
  },

  // 16 dic 2026: abrir el Cofre Misterioso. Lo escoge el servidor al azar de COFRE_DENTRO. Por ahora SOLO el dueño
  // (modo prueba: todavía no tiene precio). Las gemas van a la bolsa; mesa, taco y marco a sus cosas.
  'POST /api/cofre/abrir': async (req, c, j) => {
    if (!esDueno(j)) throw Object.assign(new Error('¡El Cofre Misterioso sale muy pronto!'), { codigo: 400 });
    const premio = await darCofre(db, j.id);
    return { premio, bolsa: await bolsaDe(j.id) };
  },

  // 19 dic 2026: abrir el cofre pagado con Google Play (US$4.99). El celular manda el recibo; el servidor lo revisa con Google,
  // que no se haya usado, entrega el premio y «consume» la compra para que se pueda volver a comprar.
  'POST /api/cofre/play': async (req, c, j) => {
    const recibo = String(c.recibo || '');
    if (!recibo || recibo.length > 600) throw Object.assign(new Error('Compra desconocida'), { codigo: 400 });
    const usado = (await db.query('select jugador, producto from pagos_play where recibo=$1', [recibo])).rows[0];
    if (usado) {
      if (Number(usado.jugador) !== Number(j.id)) throw Object.assign(new Error('Ese recibo ya se usó en otra cuenta'), { codigo: 400 });
      playConsumir(COFRE_PLAY, recibo).catch(() => {});
      return { ya: true, bolsa: await bolsaDe(j.id) };   // ya se le había entregado
    }
    const g = await playCompra(COFRE_PLAY, recibo);
    if (g.purchaseState !== 0) throw Object.assign(new Error(g.purchaseState === 2 ? 'El pago todavía está pendiente' : 'Ese pago no se completó'), { codigo: 400 });
    if (g.consumptionState === 1) throw Object.assign(new Error('Ese recibo ya se usó'), { codigo: 400 });
    const premio = await enTransaccion(async cx => {
      const r = await cx.query('insert into pagos_play(recibo,jugador,producto,orden,centavos) values($1,$2,$3,$4,$5) on conflict do nothing', [recibo, j.id, COFRE_PLAY, g.orderId || null, COFRE_USD]);
      if (!r.rowCount) throw Object.assign(new Error('Ese recibo ya se usó'), { codigo: 400 });
      return darCofre(cx, j.id);
    });
    await playConsumir(COFRE_PLAY, recibo).catch(e => console.error('Play: no se pudo consumir el cofre', e.message));
    return { premio, bolsa: await bolsaDe(j.id) };
  },

  // 13 dic 2026: compra con dinero en Google Play. El celular manda el recibo; el servidor le pregunta a Google si está pagado
  // de verdad, que no se haya usado antes, entrega la cosa y le dice a Google que ya se entregó (si no, Google devuelve el dinero en 3 días).
  'POST /api/play/canjear': async (req, c, j) => {
    const producto = String(c.producto || ''), recibo = String(c.recibo || '');
    const obj = DE_PLAY[producto];
    if (!obj || !recibo || recibo.length > 600) throw Object.assign(new Error('Compra desconocida'), { codigo: 400 });
    const usado = (await db.query('select jugador from pagos_play where recibo=$1', [recibo])).rows[0];
    if (usado) {
      if (Number(usado.jugador) !== Number(j.id)) throw Object.assign(new Error('Ese recibo ya se usó en otra cuenta'), { codigo: 400 });
      return { objeto: obj, ya: true };   // ya se le había entregado (el celular volvió a preguntar)
    }
    const g = await playCompra(producto, recibo);
    if (g.purchaseState !== 0) throw Object.assign(new Error(g.purchaseState === 2 ? 'El pago todavía está pendiente' : 'Ese pago no se completó'), { codigo: 400 });
    if (g.consumptionState === 1) throw Object.assign(new Error('Ese recibo ya se usó'), { codigo: 400 });
    await enTransaccion(async cx => {
      const r = await cx.query('insert into pagos_play(recibo,jugador,producto,orden,centavos) values($1,$2,$3,$4,$5) on conflict do nothing', [recibo, j.id, producto, g.orderId || null, CATALOGO[obj].usd]);
      if (!r.rowCount) throw Object.assign(new Error('Ese recibo ya se usó'), { codigo: 400 });
      await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict (jugador,objeto) do update set vence=null', [j.id, obj]);
    });
    if (g.acknowledgementState !== 1) await playConfirmar(producto, recibo).catch(e => console.error('Play: no se pudo confirmar', producto, e.message));
    return { objeto: obj };
  },

  // ponerse una mesa, un taco o un marco (gratis, comprado o de corona)
  'POST /api/usar': async (req, c, j) => {
    const obj = String(c.objeto || ''), [tipo, val] = obj.split(':');
    const corona = (tipo === 'mesa' || tipo === 'taco') && +val >= 2 && +val <= 6;
    if (!['mesa', 'taco', 'marco'].includes(tipo)) throw Object.assign(new Error('Tipo desconocido'), { codigo: 400 });
    if (corona && !esDueno(j)) {   // 19 dic 2026 (vigilancia): la mesa y el taco de corona son solo del Rey de esa corona (con un puesto de margen)
      const r = await puestoRey(j.id);
      if (!r || Math.abs(mesaDePuesto(r) - +val) > 1) throw Object.assign(new Error('Esa corona no es tuya'), { codigo: 403 });
    }
    if (!GRATIS.has(obj) && !corona && !esDueno(j)) {
      const tiene = (await db.query('select 1 from cosas where jugador=$1 and objeto=$2 and (vence is null or vence>now())', [j.id, obj])).rowCount;
      if (!tiene) throw Object.assign(new Error('Primero tienes que comprarlo'), { codigo: 403 });
    }
    const col = tipo === 'marco' ? 'marco' : tipo;
    await db.query(`update jugadores set ${col}=$2 where id=$1`, [j.id, tipo === 'marco' ? (val || '') : +val]);
    return { ok: true };
  },

  // apostar en Buscar partida: el servidor guarda la apuesta y la descuenta al empezar
  'POST /api/apuesta': async (req, c, j) => {
    const monto = Math.floor(+c.monto || 0);
    if (monto <= 0) throw Object.assign(new Error('Apuesta inválida'), { codigo: 400 });
    return enTransaccion(async cx => {
      const yo = (await cx.query('select monedas from jugadores where id=$1 for update', [j.id])).rows[0];
      if (Number(yo.monedas) < monto) throw Object.assign(new Error('No te alcanzan las monedas'), { codigo: 400 });
      const a = (await cx.query('insert into apuestas(jugador,monto) values($1,$2) returning id', [j.id, monto])).rows[0];
      const saldo = await mover(cx, j.id, -monto, 'apuesta #' + a.id);
      return { apuesta: a.id, monedas: saldo };
    });
  },

  // 22 dic 2026: cancelar «Buscar partida» antes de que empiece: se devuelve lo apostado (y se sale de la cola)
  'POST /api/apuesta/cancelar': async (req, c, j) => {
    const w = SOCK.get(Number(j.id)) || SOCK.get(String(j.id));
    if (w && w.partida) throw Object.assign(new Error('Ya estás en una partida'), { codigo: 409 });
    COLA.delete(Number(j.id)); COLA.delete(String(j.id));
    return enTransaccion(async cx => {
      const a = (await cx.query(`select * from apuestas where id=$1 and jugador=$2 and estado='abierta' for update`, [+c.apuesta, j.id])).rows[0];
      if (!a) { const m = (await cx.query('select monedas from jugadores where id=$1', [j.id])).rows[0]; return { ok: true, monedas: Number(m.monedas) }; }
      await cx.query(`update apuestas set estado='devuelta' where id=$1`, [a.id]);
      const saldo = await mover(cx, j.id, Number(a.monto), 'devolución de la apuesta #' + a.id + ' (canceló la búsqueda)');
      return { ok: true, monedas: saldo };
    });
  },
  // 19 dic 2026 (vigilancia): al EMPEZAR una partida contra la máquina el celular avisa; al terminar, si no pasaron 30 segundos, no se paga ni se cuenta
  'POST /api/partida/empieza': async (req, c, j) => { INICIOS.set(Number(j.id), Date.now()); return { ok: true }; },

  // al terminar una partida: el servidor calcula el premio con su propia tabla
  // 19 dic 2026: solo si avisó el principio (30 s antes como mínimo), con tope por día (150 ganadas y 30,000 monedas) y se anota en el cuaderno
  'POST /api/partida': async (req, c, j) => {
    const gano = !!c.gano, ini = INICIOS.get(Number(j.id));
    INICIOS.delete(Number(j.id));
    const valida = esDueno(j) || (ini && Date.now() - ini >= VG.MIN_PARTIDA);
    return enTransaccion(async cx => {
      const yo = (await cx.query('select monedas, ultimo_pago, vg from jugadores where id=$1 for update', [j.id])).rows[0];
      const vg = yo.vg || {};
      let pago = 0, motivo = '', aviso = '';
      const modo = ['guardian', 'liga', 'casual', 'maquina'].includes(c.modo) ? c.modo : 'maquina';
      const cuenta = valida && VG.anotar(vg, gano, modo);
      if (!valida) aviso = ini ? 'Esta partida no cuenta: terminó en menos de 30 segundos' : 'Esta partida no cuenta: no se vio cuándo empezó';
      else if (!cuenta) aviso = 'Ya llegaste al tope de partidas ganadas de hoy: esta no cuenta';
      if (c.apuesta) {
        const a = (await cx.query(`select * from apuestas where id=$1 and jugador=$2 and estado='abierta' for update`, [+c.apuesta, j.id])).rows[0];
        if (!a) throw Object.assign(new Error('Esa apuesta no existe o ya se cobró'), { codigo: 400 });
        const ok = gano && cuenta;
        await cx.query('update apuestas set estado=$2 where id=$1', [a.id, ok ? 'ganada' : gano ? 'devuelta' : 'perdida']);
        if (ok) { pago = Number(a.monto) + VG.pagable(vg, Number(a.monto)); motivo = 'ganó la apuesta #' + a.id; }
        else if (gano) { pago = Number(a.monto); motivo = 'devolución de la apuesta #' + a.id + ' (no contó)'; }   // no se pierde lo apostado
      } else if (gano && cuenta) {
        // una partida de verdad dura más de 15 segundos: así nadie cobra mil veces seguidas a mano
        if (yo.ultimo_pago && Date.now() - new Date(yo.ultimo_pago).getTime() < 15000)
          throw Object.assign(new Error('Muy rápido'), { codigo: 429 });
        const base = modo === 'guardian' ? PAGO_GUARDIAN
          : (modo === 'liga' || modo === 'casual') ? (PAGO_LIGA[+c.lvl] ?? PAGO_LIGA[0])
          : (PAGO_MAQUINA[+c.dif] ?? PAGO_MAQUINA[0]);
        pago = esDueno(j) ? base : VG.pagable(vg, base);
        if (!pago) aviso = 'Ya ganaste el máximo de monedas de hoy (' + VG.DIA_MONEDAS.toLocaleString('en-US') + ')';
        motivo = 'ganó (' + modo + ')';
      }
      let saldo = Number(yo.monedas);
      if (pago > 0) {
        saldo = await mover(cx, j.id, pago, motivo);
        await cx.query('update jugadores set ultimo_pago=now() where id=$1', [j.id]);
      }
      await cx.query('update jugadores set vg=$2 where id=$1', [j.id, vg]);
      return { pago, monedas: saldo, aviso: aviso || undefined };
    });
  },

  // borrar la cuenta y todo lo suyo (lo pide Google/Facebook y la política de privacidad); no se puede deshacer
  'POST /api/borrar-cuenta': async (req, c, j) => {
    if (c.confirmo !== 'BORRAR') throw Object.assign(new Error('Falta confirmar'), { codigo: 400 });
    await db.query('delete from jugadores where id=$1', [j.id]);   // sesiones, cosas, movimientos y apuestas se borran solas
    console.log('Cuenta borrada', j.id);
    return { ok: true };
  },

  // ---- amigos de verdad (por el código de 4 dígitos) ----
  'POST /api/buscar-codigo': async (req, c, j) => {
    const cod = parseInt(c.codigo, 10);
    const r0 = (await db.query('select id, nombre, foto, codigo, marco, progreso from jugadores where codigo=$1', [cod])).rows[0];
    const r = r0 && { ...pubRango(r0), codigo: r0.codigo };
    if (!r) throw Object.assign(new Error('No hay nadie con ese código'), { codigo: 404 });
    const ya = (await db.query('select 1 from amigos where jugador=$1 and amigo=$2', [j.id, r.id])).rowCount;
    await conClan([r]);
    return { jugador: { ...r, soyYo: String(r.id) === String(j.id), yaEsAmigo: !!ya, enLinea: enLinea(r.id) } };
  },
  'POST /api/amigos/agregar': async (req, c, j) => {
    const cod = parseInt(c.codigo, 10);
    const r = (await db.query('select id, nombre from jugadores where codigo=$1', [cod])).rows[0];
    if (!r) throw Object.assign(new Error('No hay nadie con ese código'), { codigo: 404 });
    if (String(r.id) === String(j.id)) throw Object.assign(new Error('Ese es tu propio código'), { codigo: 400 });
    // 21 dic 2026: ya no queda de una vez: se le manda una SOLICITUD que acepta en Amigos o en su Buzón (30 días).
    // Si el otro ya te había mandado una a ti, quedan amigos de una vez.
    if (await sonAmigos(j.id, r.id)) return { ok: true, nombre: r.nombre, amigos: true };
    if ((await db.query(`select 1 from amigo_solicitudes where de=$1 and para=$2 and creado > now() - interval '30 days'`, [r.id, j.id])).rowCount) {
      await hacerAmigos(r.id, j.id);
      return { ok: true, nombre: r.nombre, amigos: true };
    }
    const hoy = (await db.query(`select count(*)::int n from amigo_solicitudes where de=$1 and creado > now() - interval '1 day'`, [j.id])).rows[0].n;
    if (hoy >= 50) throw Object.assign(new Error('Ya mandaste 50 solicitudes hoy. Mañana puedes mandar más.'), { codigo: 429 });
    await db.query(`insert into amigo_solicitudes(de,para) values($1,$2) on conflict (de,para) do update set creado=now()`, [j.id, r.id]);
    avisar(r.id, { t: 'amigo-sol', de: { id: Number(j.id), nombre: j.nombre } });
    return { ok: true, nombre: r.nombre, enviada: true };
  },
  // 19 dic 2026: las personas reales en Amigos › Buscar (arriba de los jugadores de prueba, en una sola lista).
  // Primero los que están en línea, después los que jugaron en los últimos 7 días, y por nivel (experiencia). Hasta 60.
  'GET /api/jugadores': async (req, c, j) => {
    const q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').trim().slice(0, 40);
    const r = await db.query(`select id, nombre, foto, codigo, marco, progreso, (ultima_vez > now() - interval '7 days') activo
      from jugadores where id<>$1 and codigo is not null and ultima_vez > now() - interval '60 days'
        and ($2 = '' or nombre ilike '%'||$2||'%' or coalesce(progreso->>'billar_prov','') ilike '%'||$2||'%')
      order by activo desc, ultima_vez desc limit 500`, [j.id, q.replace(/[%_\\]/g, '')]);
    const am = new Set((await db.query('select amigo from amigos where jugador=$1', [j.id])).rows.map(x => Number(x.amigo)));
    const en = new Set((await db.query('select para from amigo_solicitudes where de=$1', [j.id])).rows.map(x => Number(x.para)));
    const lista = r.rows.map(x => ({ ...pubRango(x), codigo: x.codigo, activo: !!x.activo, enLinea: enLinea(x.id), jugando: jugando(x.id), yaEsAmigo: am.has(Number(x.id)), enviada: en.has(Number(x.id)) }))
      .sort((a, b) => (b.enLinea - a.enLinea) || (b.activo - a.activo) || (b.xp - a.xp)).slice(0, 60);
    return { jugadores: await conClan(lista) };
  },
  // 21 dic 2026: aceptar o rechazar una solicitud de amistad
  'POST /api/amigos/responder': async (req, c, j) => {
    const de = Number(c.de);
    const s = (await db.query(`delete from amigo_solicitudes where de=$1 and para=$2 returning 1`, [de, j.id])).rowCount;
    if (!s) throw Object.assign(new Error('Esa solicitud ya no está'), { codigo: 404 });
    if (c.acepta) await hacerAmigos(de, j.id);
    return { ok: true };
  },
  // 21 dic 2026: el Buzón: mensajes del sistema (para todos), solicitudes de amistad, «aceptó tu solicitud» y las invitaciones a clanes
  'GET /api/buzon': async (req, c, j) => {
    await vencerSolicitudes();
    // 21 dic 2026: mensaje de bienvenida, una sola vez a cada jugador (los nuevos y los que ya tenían cuenta)
    await db.query(`insert into buzon(jugador,tipo,titulo,texto) values($1,'bienvenida',$2,$3) on conflict (jugador) where tipo='bienvenida' do nothing`,
      [j.id, `¡Bienvenido a Billar RD, ${String(j.nombre || 'jugador').slice(0, 40)}! 🎱`,
       'Gracias por jugar con nosotros. Aquí te llegan las novedades del juego, las solicitudes de amistad y las invitaciones a clanes.\nEmpieza jugando contra la máquina, sube de nivel y entra al Mapa de Reyes para pelear la corona de tu provincia. ¡Suerte en la mesa!']);
    const yo = (await db.query('select buzon_visto from jugadores where id=$1', [j.id])).rows[0] || {};
    const it = (await db.query(`select id, tipo, titulo, texto, datos, creado from buzon
      where (jugador=$1 or jugador is null) and creado > now() - interval '60 days' order by creado desc limit 40`, [j.id])).rows
      .map(x => ({ id: Number(x.id), tipo: x.tipo, titulo: x.titulo, texto: x.texto, datos: x.datos || {}, creado: x.creado, mio: x.tipo !== 'sistema' && x.tipo !== 'bienvenida' }));
    const m = await miembro(j.id);
    const inv = m ? [] : (await db.query(`select i.clan, i.creado, c.nombre, c.tag, c.col, c.aura, p.nombre por, (select count(*)::int from clan_miembros x where x.clan=c.id) n
      from clan_invitaciones i join clanes c on c.id=i.clan left join jugadores p on p.id=i.por where i.jugador=$1 and i.creado > now() - interval '30 days' order by i.creado desc limit 10`, [j.id])).rows
      .map(x => ({ id: Number(x.clan), n: x.nombre, tag: x.tag, col: x.col, aura: x.aura, por: x.por || '', m: x.n, creado: x.creado }));
    const sols = await solicitudesPara(j.id);
    return { visto: yo.buzon_visto || null, items: it, inv, sols };
  },
  'POST /api/buzon/visto': async (req, c, j) => { await db.query('update jugadores set buzon_visto=now() where id=$1', [j.id]); return { ok: true }; },
  'POST /api/buzon/borrar': async (req, c, j) => {   // solo lo tuyo (los mensajes del sistema no se borran)
    await db.query('delete from buzon where id=$1 and jugador=$2', [Number(c.id), j.id]); return { ok: true };
  },
  'POST /api/amigos/quitar': async (req, c, j) => {
    await db.query('delete from amigos where (jugador=$1 and amigo=$2) or (jugador=$2 and amigo=$1)', [j.id, +c.id]);
    return { ok: true };
  },
  'GET /api/amigos': async (req, c, j) => {
    await vencerSolicitudes();
    const sols = await solicitudesPara(j.id);
    const env = (await db.query('select para from amigo_solicitudes where de=$1', [j.id])).rows.map(x => Number(x.para));
    const r = await db.query(`select p.id, p.nombre, p.foto, p.codigo, p.marco, p.progreso from amigos a join jugadores p on p.id=a.amigo
      where a.jugador=$1 order by p.nombre`, [j.id]);
    return { amigos: await conClan(r.rows.map(x => ({ ...pubRango(x), codigo: x.codigo, enLinea: enLinea(x.id), jugando: jugando(x.id) }))), sols, enviadas: env };
  },

  // guardar el progreso (nivel, liga, coronas…); por ahora lo manda el celular
  'POST /api/progreso': async (req, c, j) => {
    const datos = c.datos && typeof c.datos === 'object' ? c.datos : {};
    if (JSON.stringify(datos).length > 200 * 1024)   // 19 dic 2026: antes 32 KB; a un jugador con mucho guardado se le rechazaba y su nivel se quedaba viejo para los demás
    throw Object.assign(new Error('Progreso muy grande'), { codigo: 400 });
    // 19 dic 2026 (vigilancia): el servidor no acepta subidas imposibles (nivel, ganadas, liga, coronas); devuelve lo corregido
    const r = await enTransaccion(async cx => {
      const yo = (await cx.query('select progreso, vg, ultima_vez from jugadores where id=$1 for update', [j.id])).rows[0];
      const confiar = !!yo.ultima_vez && new Date(yo.ultima_vez).getTime() < Date.parse('2026-12-19T14:30:00Z');   // ver revisarProgreso
      const rev = VG.revisarProgreso(yo.progreso || {}, datos, yo.vg, esDueno(j), confiar);
      await cx.query('update jugadores set progreso=$2, vg=$3, ultima_vez=now() where id=$1', [j.id, rev.datos, rev.vg]);
      if (Object.keys(rev.corregido).length) console.log('Vigilancia: progreso corregido', j.id, Object.keys(rev.corregido).join(','));
      return { antes: yo.progreso, rev };
    });
    if (llaveRango(r.rev.datos) !== llaveRango(r.antes)) avisarClasificacion();   // alguien subió o bajó: que los demás lo vean al instante
    const corregido = r.rev.corregido;
    return Object.keys(corregido).length ? { ok: true, corregido } : { ok: true };
  },

  // Clasificación de personas reales (10 dic 2026): liga, estrellas y puntos, y Reyes y Retadores, de todos los que jugaron en 60 días.
  // El juego las mezcla con los jugadores de prueba en la Clasificación y en el Mapa de Reyes.
  'GET /api/clasificacion': async () => {
    const r = await db.query(`select id, nombre, foto, marco, progreso from jugadores
      where progreso ? 'billar_liga' and ultima_vez > now() - interval '60 days' order by ultima_vez desc limit 1000`);
    const lista = [];
    for (const x of r.rows) { const f = filaRango(x); if (f) lista.push(f); }
    await conClan(lista);
    return { lista, hora: Date.now() };
  }
};
Object.assign(RUTAS, RUTAS_CLAN);
const LIBRES = new Set(['POST /api/visita', 'POST /api/admin', 'GET /api/clanes', 'GET /api/clan', 'GET /salud', 'GET /api/config', 'GET /api/tienda', 'POST /api/entrar', 'GET /api/clasificacion', 'POST /api/invitacion']);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return enviar(res, 200, {});
  if (req.method === 'GET' && req.url.startsWith('/api/foto?')) {   // 23 dic 2026: la foto de galería de un jugador (la ven todos)
    try {
      const id = Number(new URL(req.url, 'http://x').searchParams.get('id'));
      const f = id > 0 ? (await db.query('select foto_propia from jugadores where id=$1', [id])).rows[0] : null;
      if (!f || !f.foto_propia) { res.writeHead(404, { 'access-control-allow-origin': '*' }); return res.end(); }
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' });
      return res.end(f.foto_propia);
    } catch (e) { res.writeHead(500); return res.end(); }
  }
  if (req.method === 'GET' && req.url.startsWith('/api/clan/fondo?')) {   // la imagen de fondo de un clan (la ven todos)
    try {
      const id = Number(new URL(req.url, 'http://x').searchParams.get('id'));
      const f = (await clanDelDueno(id)) ? (await db.query('select fondo from clanes where id=$1', [id])).rows[0] : null;   // 21 dic 2026: solo el del dueño
      if (!f || !f.fondo) { res.writeHead(404, { 'access-control-allow-origin': '*' }); return res.end(); }
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' });
      return res.end(f.fondo);
    } catch (e) { res.writeHead(500); return res.end(); }
  }
  const ruta = req.method + ' ' + req.url.split('?')[0], fn = RUTAS[ruta];
  if (!fn) {
    if (ruta === 'GET /') { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Servidor de Billar RD encendido. Para ver cómo está: /salud'); }
    return enviar(res, 404, { error: 'No existe' });
  }
  try {
    const cuerpo = req.method === 'POST' ? await leerCuerpo(req, ruta === 'POST /api/clan/fondo' ? 1200 * 1024 : ruta === 'POST /api/foto' ? 200 * 1024 : ruta === 'POST /api/progreso' ? 260 * 1024 : 64 * 1024) : {};
    let j = null;
    if (!LIBRES.has(ruta)) { j = await quienEs(req); if (!j) return enviar(res, 401, { error: 'Tienes que entrar con tu cuenta' }); }
    enviar(res, 200, await fn(req, cuerpo, j));
  } catch (e) {
    const codigo = e.codigo || (ruta === 'POST /api/entrar' ? 401 : 500);
    if (codigo === 500) console.error(ruta, e);
    enviar(res, codigo, { error: codigo === 500 ? 'Algo falló en el servidor' : e.message });
  }
});

/* ---------- conexión en vivo: amigos en línea, retos y partidas entre dos personas ----------
   Cada celular se conecta a /ws y se identifica con su pase. El servidor:
   - sabe quién está en línea (para la lista de amigos);
   - pasa los retos ("X te reta") y las respuestas;
   - en una partida, pasa los tiros de un celular al otro (cada celular mueve las bolas con la misma física
     y el que tiró manda cómo quedó todo, así nunca se desacomodan);
   - si alguien se va o se desconecta, le avisa al otro (gana el que se quedó). */
const SOCK = new Map();          // jugador → conexión
const RETOS = new Map();         // reto → { de, a, hasta }
const ADMIN_FALLOS = new Map(); // 19 dic 2026: internet → claves malas del panel del dueño
const QUEJAS = new Map();        // 19 dic 2026: jugador → cuántas partidas mandó a anular hoy
const INICIOS = new Map();       // 19 dic 2026: jugador → cuándo empezó su partida contra la máquina (vigilancia)
const PARTIDAS = new Map();      // partida → { j: [id1, id2], monto, ap: {jugador: apuesta}, res: {jugador: ganó?} }
const COLA = new Map();          // los que están en «Buscar partida» esperando a otra persona: jugador → { ws, monto, apuesta, desde }
let numReto = 0, numPartida = 0;
// ojo: la base de datos devuelve los números de cuenta (bigint) como texto ("3"); aquí todo se pasa a número
const enLinea = id => SOCK.has(Number(id));
const jugando = id => { const w = SOCK.get(Number(id)); return !!(w && w.partida); };
// lo que importa del progreso para la Clasificación
function leer(p, k) { try { const v = p && p[k]; return typeof v === 'string' ? JSON.parse(v) : (v || null); } catch (e) { return null; } }
function llaveRango(p) { const L = leer(p, 'billar_liga') || {}; return [L.fase, L.l, L.e, L.pts, L.rp].join('|'); }
function filaRango(x) {
  const p = x.progreso || {}, L = leer(p, 'billar_liga'), S = leer(p, 'billar_stats') || {}, R = leer(p, 'billar_reino') || {};
  if (!L || (L.fase === 'liga' && !(L.l >= 0))) return null;    // sin liga todavía (clasificación)
  const yoE = Array.isArray(R.elite) ? R.elite.find(e => e && e.id === 'yo') : null;
  let prov = typeof p.billar_prov === 'string' ? p.billar_prov : ''; try { if (prov.startsWith('"')) prov = JSON.parse(prov); } catch (e) {}
  const foto = typeof p.billar_foto === 'string' && p.billar_foto.startsWith('img/') ? p.billar_foto : (x.foto || '');
  return { id: Number(x.id), n: x.nombre, foto, pm: x.marco || '', fase: L.fase || 'liga', l: L.l, e: L.e || 1, pts: Math.max(0, Math.round(L.pts || 0)),
    rp: Math.round(L.rp || 0), t: yoE && yoE.t || 0, prov: String(prov || '').slice(0, 40), xp: Math.round(S.xp || 0), w: Math.round(S.w || S.ganadas || 0), l2: Math.round(S.l || S.perdidas || 0) };
}
// lo que se muestra de una persona (amigos y búsqueda): su ícono, su marco, su rango, nivel y récord (10 dic 2026)
function pubRango(x) {
  const f = filaRango(x);
  if (f) return { ...f, nombre: x.nombre };
  const p = x.progreso || {}, S = leer(p, 'billar_stats') || {};
  const foto = typeof p.billar_foto === 'string' && p.billar_foto.startsWith('img/') ? p.billar_foto : (x.foto || '');
  // 21 dic 2026: también la provincia de quien todavía no tiene liga (antes solo salía la de los que tenían división)
  let prov = typeof p.billar_prov === 'string' ? p.billar_prov : ''; try { if (prov.startsWith('"')) prov = JSON.parse(prov); } catch (e) {}
  return { id: Number(x.id), n: x.nombre, nombre: x.nombre, foto, pm: x.marco || '', fase: 'cal', prov: String(prov || '').slice(0, 40), xp: Math.round(S.xp || 0), w: Math.round(S.w || 0), l2: Math.round(S.l || 0) };
}
let tmClasif = null;
function avisarClasificacion() {   // se junta: si varios cambian a la vez, un solo aviso
  if (tmClasif) return;
  tmClasif = setTimeout(() => { tmClasif = null; const m = JSON.stringify({ t: 'clasif' }); for (const w of wss.clients) if (w.readyState === 1) w.send(m); }, 1500);
}
// 19 dic 2026: cuando alguien se conecta o se va, a sus amigos les llega al momento (antes lo veían cada 20 s, al refrescar)
async function avisarPresencia(id, en) {
  // 21 dic 2026: también a los de su clan (el punto verde en el cuadro del clan)
  try { const r = await db.query(`select jugador from amigos where amigo=$1 union select m2.jugador from clan_miembros m1 join clan_miembros m2 on m2.clan=m1.clan where m1.jugador=$1 and m2.jugador<>$1`, [Number(id)]);
    for (const x of r.rows) avisar(x.jugador, { t: 'amigo-linea', id: Number(id), en: !!en }); } catch (e) {}
}
function avisar(id, msg) { const w = SOCK.get(Number(id)); if (w && w.readyState === 1) w.send(JSON.stringify(msg)); }
// 21 dic 2026: solicitudes de amistad
async function hacerAmigos(de, para) {   // la amistad de los dos lados; al que la mandó le llega el aviso y queda en su Buzón
  await db.query('insert into amigos(jugador,amigo) values($1,$2),($2,$1) on conflict do nothing', [de, para]);
  await db.query('delete from amigo_solicitudes where (de=$1 and para=$2) or (de=$2 and para=$1)', [de, para]);
  const p = (await db.query('select nombre from jugadores where id=$1', [para])).rows[0] || {};
  await db.query(`insert into buzon(jugador,tipo,datos) values($1,'amigo-ok',$2)`, [de, JSON.stringify({ id: Number(para), nombre: p.nombre || '' })]);
  avisar(de, { t: 'amigo-acepto', de: { id: Number(para), nombre: p.nombre || '' } });
  avisar(para, { t: 'amigo-nuevo-ok' });
}
async function solicitudesPara(id) {
  const r = await db.query(`select s.creado, j.id, j.nombre, j.foto, j.codigo, j.marco, j.progreso from amigo_solicitudes s join jugadores j on j.id=s.de
    where s.para=$1 and s.creado > now() - interval '30 days' order by s.creado desc limit 30`, [id]);
  return conClan(r.rows.map(x => ({ ...pubRango(x), codigo: x.codigo, enLinea: enLinea(x.id), creado: x.creado })));
}
let ultVence = 0;
async function vencerSolicitudes() {   // lo que pasa de 30 días se borra solo (una vez por hora como mucho)
  if (Date.now() - ultVence < 3600e3) return; ultVence = Date.now();
  try {
    await db.query(`delete from amigo_solicitudes where creado < now() - interval '30 days'`);
    await db.query(`delete from clan_invitaciones where creado < now() - interval '30 days'`);
  } catch (e) {}
}
async function sonAmigos(a, b) { return (await db.query('select 1 from amigos where jugador=$1 and amigo=$2', [a, b])).rowCount > 0; }
// paga la apuesta de una partida entre dos personas: el ganador se lleva las dos; si no se sabe quién ganó, se le devuelve a cada uno lo suyo
async function liquidar(p, ganador) {
  try {
    await enTransaccion(async cx => {
      for (const id of p.j) {
        const ap = p.ap[id]; if (!ap) continue;
        let estado = 'perdida';
        if (ganador == null) { await mover(cx, id, p.monto, 'devolución de la apuesta #' + ap); estado = 'devuelta'; }
        else if (Number(ganador) === Number(id)) { await mover(cx, id, 2 * p.monto, 'ganó la apuesta #' + ap + ' contra una persona'); estado = 'ganada'; }
        await cx.query('update apuestas set estado=$2 where id=$1', [ap, estado]);
      }
    });
    for (const id of p.j) {
      const m = (await db.query('select monedas from jugadores where id=$1', [id])).rows[0];
      if (m) avisar(id, { t: 'liquidado', monedas: Number(m.monedas), gano: ganador != null && Number(ganador) === Number(id), devuelta: ganador == null, monto: p.monto });
    }
  } catch (e) { console.error('liquidar', e); }
}
// cierra la partida; si llevaba apuesta, la paga (ganador = número de cuenta, o null para devolver)
async function cerrarPartida(pid, ganador) {
  const p = PARTIDAS.get(pid); if (!p) return;
  PARTIDAS.delete(pid); clearTimeout(p.tm);
  for (const id of p.j) { const w = SOCK.get(Number(id)); if (w && w.partida === pid) w.partida = null; }
  if (p.monto > 0) await liquidar(p, ganador);
  if (p.duelo) await TORNEO.resultado(p, ganador).catch(e => console.error('torneo', e));   // 15 dic 2026: partida del Torneo de Clanes
  if (ganador != null && !p.anulada) await anotarEnLinea(p, ganador).catch(e => console.error('vigilancia', e));
}
// 19 dic 2026 (vigilancia): las partidas en línea las cuenta el servidor (récord, experiencia, liga) y él mismo paga
// el premio de ganar en Buscar partida sin apuesta y en el Mapa de Reyes (50 monedas). Antes lo cobraba el celular con /api/partida.
async function anotarEnLinea(p, ganador) {
  const modo = p.duelo ? 'torneo' : p.modo === 'liga' ? 'liga' : p.modo === 'casual' ? 'casual' : '';
  if (!modo) return;   // las amistosas no cuentan
  for (const id of p.j) {
    const gano = Number(id) === Number(ganador);
    const r = await enTransaccion(async cx => {
      const yo = (await cx.query('select monedas, vg, correo from jugadores where id=$1 for update', [id])).rows[0]; if (!yo) return null;
      const vg = yo.vg || {}, cuenta = VG.anotar(vg, gano, modo);
      let pago = 0, saldo = Number(yo.monedas);
      if (gano && cuenta && !(p.monto > 0) && modo !== 'torneo') {
        pago = esDueno(yo) ? PAGO_LIGA[0] : VG.pagable(vg, PAGO_LIGA[0]);
        if (pago) saldo = await mover(cx, id, pago, 'ganó en línea (' + modo + ')');
      }
      await cx.query('update jugadores set vg=$2 where id=$1', [id, vg]);
      return { pago, saldo };
    });
    if (r && r.pago) avisar(id, { t: 'pagado', pago: r.pago, monedas: r.saldo });
  }
}
// 19 dic 2026 (vigilancia): ¿qué taco puede usar de verdad? (el que dice, si es suyo; si no, el Clásico) y sus rayas con gemas
async function poderReal(id, taco) {
  const j = (await db.query('select id, correo, progreso from jugadores where id=$1', [id])).rows[0]; if (!j) return { f: 0, p: 0, g: 0, t: 0 };
  taco = Math.floor(+taco || 0);
  let suyo = esDueno(j) || GRATIS.has('taco:' + taco);
  if (!suyo && taco >= 2 && taco <= 6) { const L = leer(j.progreso, 'billar_liga'); suyo = !!L && (L.fase === 'rey' || L.fase === 'retador'); }   // corona: basta con ser de la élite
  if (!suyo) suyo = (await db.query('select 1 from cosas where jugador=$1 and objeto=$2 and (vence is null or vence>now())', [id, 'taco:' + taco])).rowCount > 0;
  if (!suyo) return { f: 0, p: 0, g: 0, t: 0, taco: 0 };
  const gm = await db.query('select tipo, rayas from gemas where jugador=$1 and taco=$2', [id, taco]);
  const g = {}; for (const x of gm.rows) g[x.tipo] = x.rayas;
  return { ...VG.poderTaco(taco, g), taco };
}
// 19 dic 2026: el puesto de Rey (1–32) según lo que guardó cada uno (lo mismo que ve el juego en el Mapa de Reyes); 0 = no es Rey
async function puestoRey(id) {
  const r = await db.query(`select id, nombre, foto, marco, progreso from jugadores
    where progreso ? 'billar_liga' and ultima_vez > now() - interval '60 days'`);
  const elite = r.rows.map(filaRango).filter(f => f && (f.fase === 'rey' || f.fase === 'retador'))
    .sort((a, b) => b.rp - a.rp || (a.t || 0) - (b.t || 0));
  const i = elite.findIndex(f => Number(f.id) === Number(id));
  return i >= 0 && i < 32 ? i + 1 : 0;
}
const mesaDePuesto = r => r === 1 ? 2 : r <= 3 ? 3 : r <= 8 ? 4 : r <= 16 ? 5 : 6;   // igual que tableForRank del juego
function finDe(ws, yo, d) {
  const pid = ws.partida, p = PARTIDAS.get(pid); if (!p) return;
  // 19 dic 2026 (vigilancia): en todas las partidas se espera lo que dicen los dos (antes las sin apuesta se cerraban sin ganador)
  const otro = p.j.find(x => x !== yo); p.res[yo] = !!d.gano; ws.partida = null;
  if (p.res[otro] !== undefined)   // los dos dijeron: si están de acuerdo se paga; si no, se devuelve a cada uno
    return cerrarPartida(pid, p.res[yo] !== p.res[otro] ? (p.res[yo] ? yo : otro) : null);
  clearTimeout(p.tm); p.tm = setTimeout(() => cerrarPartida(pid, p.res[yo] ? yo : otro), 30000);
}
async function relevar(pid, ws, yo, d) {
  const p = PARTIDAS.get(pid); if (!p) return;
  const otro = p.j.find(x => x !== yo);
  const dd = d.d && typeof d.d === 'object' ? d.d : {};
  // 19 dic 2026 (vigilancia): el equipo lo pone el servidor (rayas y tiempo del taco que de verdad tiene, y su récord guardado)
  if (dd.k === 'equipo') {
    try {
      const pw = await poderReal(yo, dd.taco); (p.pw = p.pw || {})[yo] = pw;
      dd.pw = { f: pw.f, p: pw.p, g: pw.g, t: pw.t }; dd.tt = 30 + 2 * pw.t; if (pw.taco === 0) dd.taco = 0;
      const pr = (await db.query('select progreso from jugadores where id=$1', [yo])).rows[0];
      const S = leer(pr && pr.progreso, 'billar_stats') || {};
      dd.pf = { ...(dd.pf && typeof dd.pf === 'object' ? dd.pf : {}), xp: Math.round(+S.xp || 0), w: Math.round(+S.w || 0), l: Math.round(+S.l || 0), elite: !!S.elite };
    } catch (e) { console.error('Vigilancia: no se pudo revisar el equipo (se pasa igual)', e.message); }
  }

  // cada tiro se revisa: fuerza, giro y potencia no pueden pasar de lo que da su taco. Si pasa, perdió por trampa.
  // v299: si la revisión misma falla (un error del servidor), el tiro se pasa igual: un error nuestro nunca debe parar la partida
  if (dd.k === 'tiro') {
    let malo = '';
    try {
      if (!(p.pw && p.pw[yo])) (p.pw = p.pw || {})[yo] = await poderReal(yo, ((await db.query('select taco from jugadores where id=$1', [yo])).rows[0] || {}).taco);
      const rompe = !p.tiros; p.tiros = (p.tiros || 0) + 1;
      malo = VG.tiroMalo(dd, p.pw[yo], rompe);
    } catch (e) { console.error('Vigilancia: no se pudo revisar el tiro (se pasa igual)', e.message); }
    if (malo) return trampa(p, pid, yo, 'tiro imposible (' + malo + ')');
  }
  avisar(otro, { t: 'p', d: dd });
  if (p.duelo) TORNEO.relevo(p, yo, dd);   // 15 dic 2026: torneo: también a los que están mirando
}
// 19 dic 2026 (vigilancia): el servidor vio un tiro imposible: el que lo mandó pierde y queda anotado
async function trampa(p, pid, quien, por) {
  const otro = p.j.find(x => x !== quien);
  console.log('Vigilancia: trampa', quien, por, 'partida', pid);
  try { await db.query(`update jugadores set vg = jsonb_set(coalesce(vg,'{}'::jsonb), '{trampas}', to_jsonb(coalesce((vg->>'trampas')::int,0)+1)) where id=$1`, [quien]); } catch (e) {}
  avisar(quien, { t: 'anulada', motivo: 'Perdiste: tu celular mandó un tiro que no es posible con tu taco.' });
  avisar(otro, { t: 'abandono', motivo: 'trampa' });
  return cerrarPartida(pid, otro);
}
// alguien se fue a la mitad (botón Inicio o se le cayó la conexión): gana el otro
function seFue(ws, motivo) {
  const pid = ws.partida, p = PARTIDAS.get(pid); if (!p) { ws.partida = null; return; }
  const yo = ws.jug.id, otro = p.j.find(x => x !== yo);
  if (p.res[yo] !== undefined) return;                 // ya había terminado y avisado su resultado: no es abandono
  if (p.res[otro] !== undefined) return cerrarPartida(pid, p.res[otro] ? otro : yo);
  avisar(otro, { t: 'abandono', motivo: motivo || 'salio' });   // 14 dic 2026: el otro sabe si el rival se fue o se le cayó la conexión
  cerrarPartida(pid, otro);
}
// 14 dic 2026: si a alguien se le cae la conexión a la mitad, NO pierde enseguida: tiene GRACIA para volver.
// Antes cualquier corte de 1 o 2 segundos (señal floja, salir un momento de la app) daba la partida por ganada al otro.
const GRACIA = 45000;
function seCorto(id, pid) {
  const p = PARTIDAS.get(pid); if (!p) return;
  const otro = p.j.find(x => x !== id);
  if (p.res[id] !== undefined || p.res[otro] !== undefined) {   // ya habían terminado: se cierra como antes
    if (p.res[id] !== undefined) return;
    return cerrarPartida(pid, p.res[otro] ? otro : id);
  }
  p.fuera = p.fuera || {}; clearTimeout(p.fuera[id]);
  avisar(otro, { t: 'rival-cortado', seg: GRACIA / 1000 });
  p.fuera[id] = setTimeout(() => {
    if (PARTIDAS.get(pid) !== p) return;
    delete p.fuera[id];
    avisar(otro, { t: 'abandono', motivo: 'conexion' });
    cerrarPartida(pid, otro);
  }, GRACIA);
}
const TURNO_MESA = new Map();   // pareja de jugadores → cuántas partidas han jugado (para turnar la mesa)
function nuevaPartida(a, b, extra) {   // a rompe
  const pid = ++numPartida, semilla = crypto.randomInt(1, 2 ** 31);
  PARTIDAS.set(pid, { j: [a.jug.id, b.jug.id], monto: 0, ap: {}, res: {}, semilla, rompe: a.jug.id, ...extra });
  a.partida = pid; b.partida = pid;
  const pub = w => ({ id: w.jug.id, nombre: w.jug.nombre, foto: w.jug.foto });
  const modo = extra && extra.modo || 'amigo', monto = extra && extra.monto || 0;
  // mesa (10 dic 2026): los dos juegan en la misma mesa; entre los mismos dos jugadores se turna: una partida en la mesa de uno, la siguiente en la del otro
  const llave = [a.jug.id, b.jug.id].map(Number).sort((x, y) => x - y).join('-'), n = TURNO_MESA.get(llave) || 0;
  TURNO_MESA.set(llave, n + 1);
  const dueMesa = n % 2 === 0 ? a.jug.id : b.jug.id;
  const tor = extra && extra.torneo;   // 15 dic 2026: partida del Torneo de Clanes: cuál partida del duelo es y cómo va
  avisar(a.jug.id, { t: 'empieza', vig: 2, partida: pid, semilla, rompes: true, rival: pub(b), modo, monto, tuMesa: dueMesa === a.jug.id, torneo: tor ? { n: tor.n, una: !!tor.una, desempate: !!tor.desempate, yo: tor.g[a.jug.id] || 0, el: tor.g[b.jug.id] || 0 } : undefined });
  avisar(b.jug.id, { t: 'empieza', vig: 2, partida: pid, semilla, rompes: false, rival: pub(a), modo, monto, tuMesa: dueMesa === b.jug.id, torneo: tor ? { n: tor.n, una: !!tor.una, desempate: !!tor.desempate, yo: tor.g[b.jug.id] || 0, el: tor.g[a.jug.id] || 0 } : undefined });
  if (tor) TORNEO.nueva(pid);   // a los que están mirando ese duelo
}
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });
wss.on('connection', ws => {
  ws.vivo = true; ws.jug = null; ws.partida = null;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('message', async m => {
    let d; try { d = JSON.parse(m); } catch (_) { return; }
    try {
      if (d.t === 'ping') return ws.send(JSON.stringify({ t: 'pong', conectados: wss.clients.size }));
      if (d.t === 'auth') {
        const j = await quienEs({ headers: { authorization: 'Bearer ' + (d.pase || '') } });
        if (!j) return ws.send(JSON.stringify({ t: 'auth-mal' }));
        const viejo = SOCK.get(Number(j.id));   // 14 dic 2026: con Number (la base devuelve el número como texto y antes nunca lo encontraba)
        if (viejo && viejo !== ws) {
          // 14 dic 2026: si volvió a conectarse a la mitad de una partida (se le cayó la señal), la partida vieja se cierra y al otro se le avisa.
          // Antes se borraba sin avisar y el otro se quedaba trancado esperando su turno.
          // Desde la tarde: no se cierra; tiene GRACIA para pedir volver a la partida (mensaje 'volver').
          if (viejo.partida) { const pid = viejo.partida; viejo.partida = null; seCorto(Number(j.id), pid); }
          const c = COLA.get(Number(j.id)); if (c && c.ws === viejo) COLA.delete(Number(j.id));
          viejo.jug = null; viejo.close();
        }
        ws.jug = { id: Number(j.id), nombre: j.nombre, foto: j.foto, codigo: j.codigo };
        const yaEstaba = !!viejo;
        SOCK.set(ws.jug.id, ws);
        if (!yaEstaba) avisarPresencia(ws.jug.id, true);
        return ws.send(JSON.stringify({ t: 'auth-ok' }));
      }
      if (!ws.jug) return;
      const yo = ws.jug.id;
      if (d.t === 'retar') {
        const a = Number(d.a);
        if (!(await sonAmigos(yo, a))) return ws.send(JSON.stringify({ t: 'reto-error', error: 'Solo puedes retar a tus amigos' }));
        if (!enLinea(a)) return ws.send(JSON.stringify({ t: 'reto-error', error: 'Tu amigo no está en línea ahora' }));
        if (jugando(a)) return ws.send(JSON.stringify({ t: 'reto-error', error: 'Tu amigo está jugando otra partida' }));
        const id = ++numReto; RETOS.set(id, { de: yo, a, hasta: Date.now() + 30000 });
        avisar(a, { t: 'reto', reto: id, de: { id: yo, nombre: ws.jug.nombre, foto: ws.jug.foto } });
        return ws.send(JSON.stringify({ t: 'reto-enviado', reto: id }));
      }
      if (d.t === 'cancelar-reto') { const r = RETOS.get(d.reto); if (r && r.de === yo) { RETOS.delete(d.reto); avisar(r.a, { t: 'reto-cancelado', reto: d.reto }); } return; }
      if (d.t === 'responder') {
        const r = RETOS.get(d.reto); if (!r || r.a !== yo) return ws.send(JSON.stringify({ t: 'reto-error', error: 'Ese reto ya no existe' }));
        RETOS.delete(d.reto);
        if (!d.acepta) return avisar(r.de, { t: 'reto-rechazado', reto: d.reto, nombre: ws.jug.nombre });
        const wd = SOCK.get(Number(r.de)); if (!wd || wd.partida) return ws.send(JSON.stringify({ t: 'reto-error', error: 'Tu amigo ya no está disponible' }));
        COLA.delete(yo); COLA.delete(wd.jug.id);
        return nuevaPartida(wd, ws, { modo: 'amigo' });   // rompe el que retó
      }
      if (d.t === 'p') {   // algo de la partida (tiro, estado, apuntar): se le pasa al otro (19 dic 2026: en orden, uno detrás de otro, porque ahora se revisa)
        const pid = ws.partida; ws.pq = (ws.pq || Promise.resolve()).then(() => relevar(pid, ws, yo, d)).catch(e => console.error('relevar', e));
        return;
      }
      // «Buscar partida»: primero se busca a otra persona que esté buscando con la misma apuesta
      if (d.t === 'buscar') {
        if (ws.partida) return ws.send(JSON.stringify({ t: 'busqueda-cancelada' }));
        // 13 dic 2026: modo 'liga' = «Buscar partida» del Mapa de Reyes: solo personas, sin apuesta, y se juntan solo entre ellos
        const modo = d.modo === 'liga' ? 'liga' : 'casual';
        const monto = modo === 'liga' ? 0 : Math.max(0, Math.floor(+d.monto || 0));
        let apuesta = null;
        if (monto > 0) {   // la apuesta ya la descontó /api/apuesta; aquí se revisa que sea suya, que esté abierta y que sea de ese monto
          const a = (await db.query(`select id from apuestas where id=$1 and jugador=$2 and estado='abierta' and monto=$3`, [+d.apuesta, yo, monto])).rows[0];
          if (!a) return ws.send(JSON.stringify({ t: 'busqueda-cancelada' }));
          apuesta = a.id;
        }
        COLA.delete(yo);
        let par = null;
        for (const [id, c] of COLA) {
          if (c.monto !== monto || (c.modo || 'casual') !== modo) continue;
          if (c.ws.readyState !== 1 || SOCK.get(id) !== c.ws || c.ws.partida) { COLA.delete(id); continue; }
          par = [id, c]; break;   // el que lleva más tiempo esperando va primero
        }
        if (!par) { COLA.set(yo, { ws, monto, apuesta, modo, desde: Date.now() }); return ws.send(JSON.stringify({ t: 'buscando' })); }
        const [oid, c] = par; COLA.delete(oid);
        const ap = {};
        if (monto > 0) {   // las dos apuestas quedan guardadas por el servidor hasta que se sepa quién ganó
          await db.query(`update apuestas set estado='en-partida' where id in ($1, $2)`, [apuesta, c.apuesta]);
          ap[yo] = apuesta; ap[oid] = c.apuesta;
        }
        return nuevaPartida(c.ws, ws, { modo, monto, ap });   // rompe el que llevaba más rato buscando
      }
      if (d.t === 'dejar-buscar') { if (COLA.get(yo) && COLA.get(yo).ws === ws) { COLA.delete(yo); ws.send(JSON.stringify({ t: 'busqueda-cancelada' })); } return; }
      if (d.t === 'fin') {   // terminó normal: cada celular dice si ganó (19 dic 2026: en la misma fila que los tiros, para que llegue después del último)
        ws.pq = (ws.pq || Promise.resolve()).then(() => finDe(ws, yo, d)).catch(e => console.error('fin', e));
        return;
      }
      if (d.t === 'trampa') {   // 19 dic 2026: el celular vio que el tiro del otro no da lo que dice (bolas metidas desde lejos): la partida se anula
        const pid = ws.partida, p = PARTIDAS.get(pid); if (!p) return;
        const otro = p.j.find(x => x !== yo), hoy = VG.diaRD();
        const q = QUEJAS.get(yo); const n = q && q.dia === hoy ? q.n + 1 : 1; QUEJAS.set(yo, { dia: hoy, n });
        console.log('Vigilancia: aviso de trampa', yo, 'contra', otro, String(d.por || '').slice(0, 80), 'aviso #' + n);
        if (n > 3) return ws.send(JSON.stringify({ t: 'trampa-ignorada' }));   // el que avisa demasiado (más de 3 al día) ya no anula nada: sigue la partida
        p.anulada = true;
        for (const id of p.j) avisar(id, { t: 'anulada', motivo: Number(id) === Number(yo) ? 'Se anuló: el tiro del otro jugador no era posible.' : 'Se anuló la partida: tu celular mandó un tiro que no coincide.' });
        return cerrarPartida(pid, null);
      }
      if (d.t === 'torneo-listo') return TORNEO.listo(ws);
      if (d.t === 'mirar') return TORNEO.mirar(ws, d);          // mirar un duelo del torneo sin jugar
      if (d.t === 'mirar-salir') return TORNEO.dejar(ws);   // 15 dic 2026: «¡Estoy listo!» para el duelo del Torneo de Clanes
      if (d.t === 'salir') return seFue(ws);  // se fue a la mitad
      if (d.t === 'volver') {   // 14 dic 2026: se le cayó la conexión y volvió a tiempo: sigue en la misma partida
        const pid = Number(d.partida), p = PARTIDAS.get(pid);
        if (!p || !p.j.includes(yo) || ws.partida || p.res[yo] !== undefined) return ws.send(JSON.stringify({ t: 'sin-partida' }));
        if (p.fuera) { clearTimeout(p.fuera[yo]); delete p.fuera[yo]; }
        ws.partida = pid;
        ws.send(JSON.stringify({ t: 'volviste' }));
        return avisar(p.j.find(x => x !== yo), { t: 'rival-volvio' });
      }
    } catch (e) { console.error('ws', e); }
  });
  ws.on('close', () => {
    TORNEO.dejar(ws);
    if (ws.jug) { if (ws.partida) { const pid = ws.partida; ws.partida = null; seCorto(ws.jug.id, pid); } const c = COLA.get(ws.jug.id); if (c && c.ws === ws) COLA.delete(ws.jug.id); if (SOCK.get(ws.jug.id) === ws) { SOCK.delete(ws.jug.id); avisarPresencia(ws.jug.id, false); } }
  });
  ws.send(JSON.stringify({ t: 'hola', conectados: wss.clients.size }));
});
setInterval(() => {   // cada 10 s se sacan las conexiones muertas (celular sin señal, app cerrada). 14 dic 2026: antes 30 s; así el rival se entera en 20 s como mucho
  // 14 dic 2026 (noche): se corta solo si no contesta dos veces seguidas (20 s), no a la primera
  for (const ws of wss.clients) { if (!ws.vivo) { ws.faltas = (ws.faltas || 0) + 1; if (ws.faltas >= 2) { ws.terminate(); continue; } } else ws.faltas = 0; ws.vivo = false; ws.ping(); }
}, 10000);
setInterval(() => {   // los retos que nadie contestó en 30 s se vencen
  const ahora = Date.now();
  for (const [id, r] of RETOS) if (ahora > r.hasta) { RETOS.delete(id); avisar(r.de, { t: 'reto-expiro', reto: id }); avisar(r.a, { t: 'reto-cancelado', reto: id }); }
}, 5000);

// 15 dic 2026: Torneo de Clanes (servidor/torneo.js)
const TORNEO = torneoDeClanes({ db, avisar, SOCK, PARTIDAS, nuevaPartida, clanPub, esDueno, mal, leer, miembro });
Object.assign(RUTAS, TORNEO.rutas);
prepararDB().then(() => TORNEO.iniciar()).catch(e => console.error('torneo', e));
server.listen(PUERTO, () => console.log('Servidor de Billar RD en el puerto', PUERTO, GOOGLE_ID ? '(Google listo)' : '(falta GOOGLE_CLIENT_ID)'));
process.on('SIGTERM', () => { server.close(); db.end(); process.exit(0); });
