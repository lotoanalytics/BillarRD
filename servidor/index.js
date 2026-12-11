// Servidor de Billar RD: cuentas (entrar con Google), monedas, tienda, lo que tiene cada jugador,
// su progreso y la conexión en vivo. El servidor es el DUEÑO de las monedas y de las cosas compradas:
// el celular solo pide; aquí se revisa y se guarda.
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Pool } = require('pg');
const { CATALOGO, GRATIS, PAGO_MAQUINA, PAGO_LIGA, PAGO_GUARDIAN, MONEDAS_INICIO, META_INV, PREMIOS_INV } = require('./catalogo');

const PUERTO = process.env.PUERTO || 3000;
const GOOGLE_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
// cuentas del dueño (10 dic 2026): sus correos van en el .env del servidor (DUENOS), nunca en GitHub.
// Esas cuentas tienen todo abierto: todas las mesas, tacos y marcos sin pagar, y el modo prueba de rango.
const DUENOS = new Set((process.env.DUENOS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean));
const esDueno = j => !!(j && j.correo && DUENOS.has(String(j.correo).toLowerCase()));
const TODO = () => [...Object.keys(CATALOGO), ...[2, 3, 4, 5, 6].flatMap(n => ['mesa:' + n, 'taco:' + n]), ...Object.values(PREMIOS_INV).filter(o => !o.startsWith('monedas:') && !o.startsWith('tiempo:'))];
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
        add column if not exists progreso jsonb not null default '{}'::jsonb,
        add column if not exists ultima_vez timestamptz not null default now(),
        add column if not exists ultimo_pago timestamptz`);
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
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 64 * 1024) { mal(new Error('demasiado grande')); req.destroy(); } });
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
// Los premios de monedas se dan una sola vez: se anota «premio_inv:N» en cosas y solo si se pudo anotar se suman.
// Devuelve { monedas: cuántas se dieron ahora, saldo } (saldo null si no se dio nada).
async function darPremiosInv(id, n) {
  let dadas = 0, saldo = null;
  for (const [i, obj] of Object.entries(PREMIOS_INV)) {
    if (n < META_INV[i]) continue;
    if (obj.startsWith('monedas:')) {
      const cant = Number(obj.split(':')[1]);
      await enTransaccion(async cx => {
        const r = await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict do nothing', [id, 'premio_inv:' + i]);
        if (r.rowCount) { saldo = await mover(cx, id, cant, 'premio invita y gana ' + (Number(i) + 1)); dadas += cant; }
      });
    } else if (obj.startsWith('tiempo:')) {
      // «tiempo:taco:24:10» = el taco 24 por 10 días, una sola vez (marca premio_inv:N). Si ya lo tenía para
      // siempre (comprado) no se toca; si lo tenía vencido, vuelve a tenerlo 10 días.
      const [, tipo, val, dias] = obj.split(':'), cosa = tipo + ':' + val;
      await enTransaccion(async cx => {
        const r = await cx.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict do nothing', [id, 'premio_inv:' + i]);
        if (!r.rowCount) return;
        await cx.query(`insert into cosas(jugador,objeto,precio,vence) values($1,$2,0,now()+($3||' days')::interval)
          on conflict (jugador,objeto) do update set vence=excluded.vence where cosas.vence is not null`, [id, cosa, String(Number(dias))]);
      });
    } else await db.query('insert into cosas(jugador,objeto,precio) values($1,$2,0) on conflict do nothing', [id, obj]);
  }
  return { monedas: dadas, saldo };
}
async function contarInvitados(id) { return (await db.query('select count(*)::int n from invitaciones where jugador=$1', [id])).rows[0].n; }
async function yoDe(j) {
  const inv = await contarInvitados(j.id);
  const pr = await darPremiosInv(j.id, inv);   // por si llegó a una casilla antes de que existiera el premio
  if (pr.saldo !== null) j.monedas = pr.saldo;
  const c = await db.query('select objeto, vence from cosas where jugador=$1 and (vence is null or vence>now())', [j.id]);
  const vence = {}; for (const x of c.rows) if (x.vence) vence[x.objeto] = new Date(x.vence).getTime();
  const dueno = esDueno(j);
  return {
    id: j.id, nombre: j.nombre, foto: j.foto, codigo: j.codigo, monedas: Number(j.monedas), dueno, invitados: inv,
    cosas: dueno ? [...new Set([...c.rows.map(x => x.objeto), ...TODO()])] : c.rows.map(x => x.objeto), mesa: j.mesa, taco: j.taco, marco: j.marco, progreso: j.progreso, vence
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

/* ---------- cada pedido ---------- */
const RUTAS = {
  'GET /salud': async () => {
    let registrados = null;
    try { registrados = (await db.query('select count(*)::int n from jugadores')).rows[0].n; dbOk = true; } catch (e) { dbOk = false; }
    return { ok: true, juego: 'Billar RD', conectados: wss.clients.size, baseDeDatos: dbOk ? 'bien' : 'sin conexión',
      jugadoresRegistrados: registrados, googleListo: !!GOOGLE_ID, hora: new Date().toISOString() };
  },
  'GET /api/config': async () => ({ googleClientId: GOOGLE_ID || null }),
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
    const pr = await darPremiosInv(ref.id, n);
    avisar(ref.id, { t: 'invitado', n });
    if (pr.monedas) avisar(ref.id, { t: 'premio_inv', monedas: pr.saldo, cant: pr.monedas });   // si el que invitó está conectado, su barra sube al momento
    return { ok: true, contado: true };
  },
  'GET /api/invitados': async (req, b, j) => ({ n: await contarInvitados(j.id) }),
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
        await mover(cx, j.id, MONEDAS_INICIO, 'regalo de bienvenida');
        await darCodigo(cx, j.id);
        j = (await cx.query('select * from jugadores where id=$1', [j.id])).rows[0];
      } else {
        await cx.query('update jugadores set ultima_vez=now(), foto=coalesce($2,foto) where id=$1', [j.id, g.picture || null]);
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
  'POST /api/nombre': async (req, c, j) => {
    const n = limpioNombre(c.nombre);
    if (n.length < 2) throw Object.assign(new Error('El nombre debe tener al menos 2 letras'), { codigo: 400 });
    await db.query('update jugadores set nombre=$2 where id=$1', [j.id, n]);
    return { nombre: n };
  },

  // comprar: el servidor revisa que exista, que no la tengas y que te alcance; descuenta y te la da
  'POST /api/comprar': async (req, c, j) => {
    const obj = String(c.objeto || ''), item = CATALOGO[obj];
    if (!item) throw Object.assign(new Error('Eso no se vende en la tienda'), { codigo: 400 });
    if (esDueno(j)) return { monedas: Number(j.monedas), objeto: obj };   // el dueño ya lo tiene todo, sin pagar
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

  // ponerse una mesa, un taco o un marco (gratis, comprado o de corona)
  'POST /api/usar': async (req, c, j) => {
    const obj = String(c.objeto || ''), [tipo, val] = obj.split(':');
    const corona = (tipo === 'mesa' || tipo === 'taco') && +val >= 2 && +val <= 6;
    if (!['mesa', 'taco', 'marco'].includes(tipo)) throw Object.assign(new Error('Tipo desconocido'), { codigo: 400 });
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

  // al terminar una partida: el servidor calcula el premio con su propia tabla
  'POST /api/partida': async (req, c, j) => {
    const gano = !!c.gano;
    return enTransaccion(async cx => {
      const yo = (await cx.query('select monedas, ultimo_pago from jugadores where id=$1 for update', [j.id])).rows[0];
      let pago = 0, motivo = '';
      if (c.apuesta) {
        const a = (await cx.query(`select * from apuestas where id=$1 and jugador=$2 and estado='abierta' for update`, [+c.apuesta, j.id])).rows[0];
        if (!a) throw Object.assign(new Error('Esa apuesta no existe o ya se cobró'), { codigo: 400 });
        await cx.query('update apuestas set estado=$2 where id=$1', [a.id, gano ? 'ganada' : 'perdida']);
        if (gano) { pago = 2 * Number(a.monto); motivo = 'ganó la apuesta #' + a.id; }
      } else if (gano) {
        // una partida de verdad dura más de 15 segundos: así nadie cobra mil veces seguidas a mano
        if (yo.ultimo_pago && Date.now() - new Date(yo.ultimo_pago).getTime() < 15000)
          throw Object.assign(new Error('Muy rápido'), { codigo: 429 });
        const modo = String(c.modo || '');
        pago = modo === 'guardian' ? PAGO_GUARDIAN
          : (modo === 'liga' || modo === 'casual') ? (PAGO_LIGA[+c.lvl] ?? PAGO_LIGA[0])
          : (PAGO_MAQUINA[+c.dif] ?? PAGO_MAQUINA[0]);
        motivo = 'ganó (' + (modo || 'maquina') + ')';
      }
      let saldo = Number(yo.monedas);
      if (pago > 0) {
        saldo = await mover(cx, j.id, pago, motivo);
        await cx.query('update jugadores set ultimo_pago=now() where id=$1', [j.id]);
      }
      return { pago, monedas: saldo };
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
    return { jugador: { ...r, soyYo: String(r.id) === String(j.id), yaEsAmigo: !!ya, enLinea: enLinea(r.id) } };
  },
  'POST /api/amigos/agregar': async (req, c, j) => {
    const cod = parseInt(c.codigo, 10);
    const r = (await db.query('select id, nombre from jugadores where codigo=$1', [cod])).rows[0];
    if (!r) throw Object.assign(new Error('No hay nadie con ese código'), { codigo: 404 });
    if (String(r.id) === String(j.id)) throw Object.assign(new Error('Ese es tu propio código'), { codigo: 400 });
    // la amistad queda de los dos lados
    await db.query('insert into amigos(jugador,amigo) values($1,$2),($2,$1) on conflict do nothing', [j.id, r.id]);
    avisar(r.id, { t: 'amigo-nuevo', de: { id: j.id, nombre: j.nombre } });
    return { ok: true, nombre: r.nombre };
  },
  'POST /api/amigos/quitar': async (req, c, j) => {
    await db.query('delete from amigos where (jugador=$1 and amigo=$2) or (jugador=$2 and amigo=$1)', [j.id, +c.id]);
    return { ok: true };
  },
  'GET /api/amigos': async (req, c, j) => {
    const r = await db.query(`select p.id, p.nombre, p.foto, p.codigo, p.marco, p.progreso from amigos a join jugadores p on p.id=a.amigo
      where a.jugador=$1 order by p.nombre`, [j.id]);
    return { amigos: r.rows.map(x => ({ ...pubRango(x), codigo: x.codigo, enLinea: enLinea(x.id), jugando: jugando(x.id) })) };
  },

  // guardar el progreso (nivel, liga, coronas…); por ahora lo manda el celular
  'POST /api/progreso': async (req, c, j) => {
    const datos = c.datos && typeof c.datos === 'object' ? c.datos : {};
    if (JSON.stringify(datos).length > 32 * 1024) throw Object.assign(new Error('Progreso muy grande'), { codigo: 400 });
    const antes = llaveRango(j.progreso);
    await db.query('update jugadores set progreso=$2, ultima_vez=now() where id=$1', [j.id, datos]);
    if (llaveRango(datos) !== antes) avisarClasificacion();   // alguien subió o bajó: que los demás lo vean al instante
    return { ok: true };
  },

  // Clasificación de personas reales (10 dic 2026): liga, estrellas y puntos, y Reyes y Retadores, de todos los que jugaron en 60 días.
  // El juego las mezcla con los jugadores de prueba en la Clasificación y en el Mapa de Reyes.
  'GET /api/clasificacion': async () => {
    const r = await db.query(`select id, nombre, foto, marco, progreso from jugadores
      where progreso ? 'billar_liga' and ultima_vez > now() - interval '60 days' order by ultima_vez desc limit 1000`);
    const lista = [];
    for (const x of r.rows) { const f = filaRango(x); if (f) lista.push(f); }
    return { lista, hora: Date.now() };
  }
};
const LIBRES = new Set(['GET /salud', 'GET /api/config', 'GET /api/tienda', 'POST /api/entrar', 'GET /api/clasificacion', 'POST /api/invitacion']);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return enviar(res, 200, {});
  const ruta = req.method + ' ' + req.url.split('?')[0], fn = RUTAS[ruta];
  if (!fn) {
    if (ruta === 'GET /') { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Servidor de Billar RD encendido. Para ver cómo está: /salud'); }
    return enviar(res, 404, { error: 'No existe' });
  }
  try {
    const cuerpo = req.method === 'POST' ? await leerCuerpo(req) : {};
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
  return { id: Number(x.id), n: x.nombre, nombre: x.nombre, foto, pm: x.marco || '', fase: 'cal', xp: Math.round(S.xp || 0), w: Math.round(S.w || 0), l2: Math.round(S.l || 0) };
}
let tmClasif = null;
function avisarClasificacion() {   // se junta: si varios cambian a la vez, un solo aviso
  if (tmClasif) return;
  tmClasif = setTimeout(() => { tmClasif = null; const m = JSON.stringify({ t: 'clasif' }); for (const w of wss.clients) if (w.readyState === 1) w.send(m); }, 1500);
}
function avisar(id, msg) { const w = SOCK.get(Number(id)); if (w && w.readyState === 1) w.send(JSON.stringify(msg)); }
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
}
// alguien se fue a la mitad (botón Inicio o se le cayó la conexión): gana el otro
function seFue(ws) {
  const pid = ws.partida, p = PARTIDAS.get(pid); if (!p) { ws.partida = null; return; }
  const yo = ws.jug.id, otro = p.j.find(x => x !== yo);
  if (p.res[yo] !== undefined) return;                 // ya había terminado y avisado su resultado: no es abandono
  if (p.res[otro] !== undefined) return cerrarPartida(pid, p.res[otro] ? otro : yo);
  avisar(otro, { t: 'abandono' });
  cerrarPartida(pid, otro);
}
const TURNO_MESA = new Map();   // pareja de jugadores → cuántas partidas han jugado (para turnar la mesa)
function nuevaPartida(a, b, extra) {   // a rompe
  const pid = ++numPartida, semilla = crypto.randomInt(1, 2 ** 31);
  PARTIDAS.set(pid, { j: [a.jug.id, b.jug.id], monto: 0, ap: {}, res: {}, ...extra });
  a.partida = pid; b.partida = pid;
  const pub = w => ({ id: w.jug.id, nombre: w.jug.nombre, foto: w.jug.foto });
  const modo = extra && extra.modo || 'amigo', monto = extra && extra.monto || 0;
  // mesa (10 dic 2026): los dos juegan en la misma mesa; entre los mismos dos jugadores se turna: una partida en la mesa de uno, la siguiente en la del otro
  const llave = [a.jug.id, b.jug.id].map(Number).sort((x, y) => x - y).join('-'), n = TURNO_MESA.get(llave) || 0;
  TURNO_MESA.set(llave, n + 1);
  const dueMesa = n % 2 === 0 ? a.jug.id : b.jug.id;
  avisar(a.jug.id, { t: 'empieza', partida: pid, semilla, rompes: true, rival: pub(b), modo, monto, tuMesa: dueMesa === a.jug.id });
  avisar(b.jug.id, { t: 'empieza', partida: pid, semilla, rompes: false, rival: pub(a), modo, monto, tuMesa: dueMesa === b.jug.id });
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
        const viejo = SOCK.get(j.id); if (viejo && viejo !== ws) { viejo.jug = null; viejo.close(); }
        ws.jug = { id: Number(j.id), nombre: j.nombre, foto: j.foto, codigo: j.codigo };
        SOCK.set(ws.jug.id, ws);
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
      if (d.t === 'p') {   // algo de la partida (tiro, estado, apuntar): se le pasa al otro tal cual
        const p = PARTIDAS.get(ws.partida); if (!p) return;
        const otro = p.j.find(x => x !== yo); return avisar(otro, { t: 'p', d: d.d });
      }
      // «Buscar partida»: primero se busca a otra persona que esté buscando con la misma apuesta
      if (d.t === 'buscar') {
        if (ws.partida) return ws.send(JSON.stringify({ t: 'busqueda-cancelada' }));
        const monto = Math.max(0, Math.floor(+d.monto || 0));
        let apuesta = null;
        if (monto > 0) {   // la apuesta ya la descontó /api/apuesta; aquí se revisa que sea suya, que esté abierta y que sea de ese monto
          const a = (await db.query(`select id from apuestas where id=$1 and jugador=$2 and estado='abierta' and monto=$3`, [+d.apuesta, yo, monto])).rows[0];
          if (!a) return ws.send(JSON.stringify({ t: 'busqueda-cancelada' }));
          apuesta = a.id;
        }
        COLA.delete(yo);
        let par = null;
        for (const [id, c] of COLA) {
          if (c.monto !== monto) continue;
          if (c.ws.readyState !== 1 || SOCK.get(id) !== c.ws || c.ws.partida) { COLA.delete(id); continue; }
          par = [id, c]; break;   // el que lleva más tiempo esperando va primero
        }
        if (!par) { COLA.set(yo, { ws, monto, apuesta, desde: Date.now() }); return ws.send(JSON.stringify({ t: 'buscando' })); }
        const [oid, c] = par; COLA.delete(oid);
        const ap = {};
        if (monto > 0) {   // las dos apuestas quedan guardadas por el servidor hasta que se sepa quién ganó
          await db.query(`update apuestas set estado='en-partida' where id in ($1, $2)`, [apuesta, c.apuesta]);
          ap[yo] = apuesta; ap[oid] = c.apuesta;
        }
        return nuevaPartida(c.ws, ws, { modo: 'casual', monto, ap });   // rompe el que llevaba más rato buscando
      }
      if (d.t === 'dejar-buscar') { if (COLA.get(yo) && COLA.get(yo).ws === ws) { COLA.delete(yo); ws.send(JSON.stringify({ t: 'busqueda-cancelada' })); } return; }
      if (d.t === 'fin') {   // terminó normal: cada celular dice si ganó
        const pid = ws.partida, p = PARTIDAS.get(pid); if (!p) return;
        if (!(p.monto > 0)) return cerrarPartida(pid);
        const otro = p.j.find(x => x !== yo); p.res[yo] = !!d.gano;
        if (p.res[otro] !== undefined)   // los dos dijeron: si están de acuerdo se paga; si no, se devuelve a cada uno
          return cerrarPartida(pid, p.res[yo] !== p.res[otro] ? (p.res[yo] ? yo : otro) : null);
        clearTimeout(p.tm); p.tm = setTimeout(() => cerrarPartida(pid, p.res[yo] ? yo : otro), 30000);
        return;
      }
      if (d.t === 'salir') return seFue(ws);  // se fue a la mitad
    } catch (e) { console.error('ws', e); }
  });
  ws.on('close', () => {
    if (ws.jug) { if (ws.partida) seFue(ws); const c = COLA.get(ws.jug.id); if (c && c.ws === ws) COLA.delete(ws.jug.id); if (SOCK.get(ws.jug.id) === ws) SOCK.delete(ws.jug.id); }
  });
  ws.send(JSON.stringify({ t: 'hola', conectados: wss.clients.size }));
});
setInterval(() => {   // cada 30 s se sacan las conexiones muertas (celular sin señal, app cerrada)
  for (const ws of wss.clients) { if (!ws.vivo) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); }
}, 30000);
setInterval(() => {   // los retos que nadie contestó en 30 s se vencen
  const ahora = Date.now();
  for (const [id, r] of RETOS) if (ahora > r.hasta) { RETOS.delete(id); avisar(r.de, { t: 'reto-expiro', reto: id }); avisar(r.a, { t: 'reto-cancelado', reto: id }); }
}, 5000);

prepararDB();
server.listen(PUERTO, () => console.log('Servidor de Billar RD en el puerto', PUERTO, GOOGLE_ID ? '(Google listo)' : '(falta GOOGLE_CLIENT_ID)'));
process.on('SIGTERM', () => { server.close(); db.end(); process.exit(0); });
